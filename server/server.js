import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { example } from "./example.js";
import { chatLimiter } from "./middleware/rateLimit.js";

import { accounts, student } from "./students.js";
const app = express();
const token = () => randomBytes(24).toString("hex");
const ttl = 7 * 86400000;
const memory = new Map();
const pending = new Map();
const uri = process.env.MONGO_URI;
const Workspace = mongoose.model(
  "Workspace",
  new mongoose.Schema({
    _id: String,
    data: Object,
    expires: { type: Date, expires: 0 },
  }),
);
if (uri) await mongoose.connect(uri);

function prune(map, limit) {
  for (const [k, v] of map) if (v.expires <= Date.now()) map.delete(k);
  while (map.size >= limit) map.delete(map.keys().next().value);
}
async function save(id, data) {
  const expires = new Date(Date.now() + ttl);
  if (uri)
    return Workspace.updateOne(
      { _id: id },
      { $set: { data, expires } },
      { upsert: true },
    );
  prune(memory, 100);
  memory.set(id, { data, expires });
}
async function load(id) {
  const row = uri ? await Workspace.findById(id).lean() : memory.get(id);
  if (!row || row.expires <= Date.now()) return null;
  const w = row.data;
  // Upgrade the original full OU demo without overriding custom selections.
  if (
    w.sample &&
    w.docs.length === 6 &&
    example.slice(0, 6).every((e) => w.docs.some((d) => d.url === e.url))
  ) {
    return { ...w, docs: [...w.docs, example[6]] };
  }
  return w;
}
function summary(w) {
  return (
    w && {
      name: w.name,
      version: w.version,
      created: w.created,
      failed: w.failed,
      sample: w.sample,
      accounts,
      profile: student(w.studentId),
      docs: w.docs.map(({ title, url }) => ({ title, url })),
    }
  );
}
async function agent(path, payload) {
  const resp = await fetch(
    (process.env.AGENT_SERVICE_URL || "http://127.0.0.1:8100") + path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(75000),
    },
  );
  const data = await resp.json();
  if (!resp.ok) throw Object.assign(new Error(data.error), { status: 422 });
  return data;
}
const space = Boolean(process.env.SPACE_ID);
if (space || process.env.RENDER === "true") app.set("trust proxy", 1);
app.get("/healthz", async (_req, res) => {
  try {
    const check = await fetch(
      (process.env.AGENT_SERVICE_URL || "http://127.0.0.1:8100") + "/provider",
      { method: "POST", body: "{}", signal: AbortSignal.timeout(2500) },
    );
    await check.text();
    res.sendStatus(check.ok ? 200 : 503);
  } catch {
    res.sendStatus(503);
  }
});
app.use(express.json({ limit: "12kb" }));
app.use("/api", chatLimiter, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const id =
    req.headers.cookie?.match(/(?:^|; )cg=([a-f0-9]{48})(?:;|$)/)?.[1] ||
    token();
  res.cookie("cg", id, {
    httpOnly: true,
    sameSite: space ? "none" : "strict",
    partitioned: space,
    maxAge: ttl,
    secure: space || req.secure || req.headers["x-forwarded-proto"] === "https",
  });
  const fail = (error, status = 400) => res.status(status).json({ error });
  try {
    if (req.method === "GET" && req.path === "/workspace")
      return res.json({ workspace: summary(await load(id)) });
    if (req.method !== "POST" || !req.is("application/json"))
      return fail("Use JSON.");
    const { url, query, approval, selected, version } = req.body;
    if (req.path === "/provider") {
      const w = await load(id);
      if (!w?.studentId || w.version !== version)
        return fail("Sign in first.", 401);
      return res.json(await agent("/provider", {}));
    }
    if (req.path === "/preview") {
      if (typeof url !== "string" || !url.trim())
        return fail("Enter a website.");
      const sample = url === "example";
      const info = sample
        ? {
            name: "Osmania University",
            choices: example.map(({ title, url }) => ({ title, url })),
          }
        : await agent("/preview", { url });
      prune(pending, 500);
      const draft = {
        ...info,
        sample,
        approval: token(),
        expires: Date.now() + 600000,
      };
      pending.set(id, draft);
      return res.json(draft);
    }
    if (req.path === "/cancel" || req.path === "/approve") {
      const draft = pending.get(id);
      if (!draft || draft.approval !== approval || draft.expires <= Date.now())
        return fail("Preview expired. Review the link again.", 409);
      pending.delete(id);
      if (req.path === "/cancel") return res.json({ cancelled: true });
      if (
        !Array.isArray(selected) ||
        !selected.length ||
        selected.length > 12 ||
        selected.some((i) => !Number.isInteger(i) || !draft.choices[i])
      )
        return fail("Select 1–12 pages.");
      const urls = [...new Set(selected.map((i) => draft.choices[i].url))];
      const { docs, failed } = draft.sample
        ? { docs: example.filter((d) => urls.includes(d.url)), failed: [] }
        : await agent("/collect", { urls });
      const w = {
        docs,
        failed,
        name: draft.name,
        sample: draft.sample,
        version: token(),
        created: Date.now(),
      };
      await save(id, w);
      return res.json({ workspace: summary(w) });
    }
    if (req.path === "/clear") {
      pending.delete(id);
      if (uri) await Workspace.deleteOne({ _id: id });
      else memory.delete(id);
      return res.json({ workspace: null });
    }
    if (req.path === "/login" || req.path === "/logout") {
      const w = await load(id);
      if (!w || w.version !== version)
        return fail("Reload the current college.", 409);
      const login = req.path === "/login";
      if (login && (!student(req.body.id) || req.body.pin !== "2026"))
        return fail("Select a demo student and enter the demo PIN.", 401);
      const next = {
        ...w,
        studentId: login ? req.body.id : null,
        version: token(),
      };
      await save(id, next);
      return res.json({ workspace: summary(next) });
    }
    if (req.path === "/ask") {
      const w = await load(id);
      if (!w || w.version !== version)
        return fail("Your college changed or expired. Reload this tab.", 409);
      const profile = student(w.studentId);
      if (!profile) return fail("Sign in to the demo portal first.", 401);
      if (typeof query !== "string" || !query.trim() || query.length > 600)
        return fail("Ask a question of up to 600 characters.");
      return res.json(
        await agent("/ask", {
          docs: w.docs,
          profile,
          live: req.body.live === true,
          query,
          cloud: req.body.cloud === true,
        }),
      );
    }
    return fail("Unknown endpoint.", 404);
  } catch (e) {
    return e.status === 422
      ? fail(e.message, 422)
      : fail("Campus service unavailable. Wait a moment and try again.", 503);
  }
});
app.use(
  express.static(fileURLToPath(new URL("../client/dist/", import.meta.url))),
);
app.listen(process.env.PORT || 5000, () => console.log("CampusGenie ready"));
