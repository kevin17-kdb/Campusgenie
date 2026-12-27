import { Theme } from "./Charts";
import { Login, Dashboard, Agents } from "./Portal";
import { useEffect, useState, useRef } from "react";

const paths = {
  book: "M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21",
  globe:
    "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M2 12H22M12 2Q3 12 12 22Q21 12 12 2",
  arrow: "M4 12H20M13 5L20 12L13 19",
  school: "M2 8L12 2L22 8ZM5 11V18M10 11V18M14 11V18M19 11V18M2 21H22",
  chat: "M3 4H21V17H10L4 21V17H3Z M7 9H17M7 13H13",
  plus: "M12 4V20M4 12H20",
  link: "M6 18L19 5M7 5H19V17",
  star: "M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z",
  close: "M5 5L19 19M19 5L5 19",
};
function Icon({ id }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[id]} />
    </svg>
  );
}
async function api(path, body) {
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await response.json();
  if (!response.ok)
    throw Error(
      typeof data.error === "string" ? data.error : "Request failed.",
    );
  return data;
}
function Source({ doc }) {
  return (
    <a
      className="source"
      href={doc.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Icon id="book" />
      <span>
        {doc.title}
        <small>{doc.url}</small>
      </span>
      <Icon id="link" />
    </a>
  );
}
export default function App() {
  const [campus, setCampus] = useState(null),
    [view, setView] = useState("loading");
  const [draft, setDraft] = useState(null),
    [selected, select] = useState([]);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const [url, setUrl] = useState(""),
    [query, setQuery] = useState(""),
    [messages, update] = useState([]);
  const [cloud, setCloud] = useState(false);
  const [live, setLive] = useState(true);
  const [provider, setProvider] = useState("checking");
  useEffect(() => {
    if (view !== "chat" || !campus?.profile) return;
    let current = true;
    setProvider("checking");
    api("provider", { version: campus.version })
      .then((d) => {
        if (current) {
          setProvider(d.configured ? "configured" : "missing");
          if (!d.configured) setCloud(false);
        }
      })
      .catch(() => {
        if (current) setProvider("offline");
      });
    return () => {
      current = false;
    };
  }, [view, campus]);
  const end = useRef(null);
  function go(page) {
    setView(page);
    setError("");
    setDraft(null);
  }
  function switchTo(w) {
    setCampus(w);
    update([]);
    setQuery("");
    setUrl("");
    setCloud(false);
    go(w ? (w.profile ? "dashboard" : "login") : "setup");
  }
  async function run(label, fn) {
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (e) {
      if (draft) setDraft(null);
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    run("Connecting", async () => switchTo((await api("workspace")).workspace));
  }, []);
  useEffect(() => {
    if (messages.length)
      end.current?.previousElementSibling?.scrollIntoView({ block: "start" });
  }, [messages]);
  function preview(value) {
    run("Reading website", async () => {
      const d = await api("preview", { url: value });
      setDraft(d);
      select(d.choices.slice(0, 8).map((_, i) => i));
    });
  }
  function ask(q) {
    if (!q.trim() || busy) return;
    run("Checking sources", async () => {
      const { answers } = await api("ask", {
        version: campus.version,
        query: q,
        cloud: cloud && provider === "configured",
        live,
      });
      update((old) => [...old, { q, answers }]);
      setQuery("");
    });
  }
  const prompts = [
    "Is the library open now?",
    "How can I see my marksheet?",
    "My attendance and my fee balance",
    "Any placements for CSE students at Google?",
  ];
  const home = campus ? (campus.profile ? "dashboard" : "login") : "setup";
  const signin = (id, pin) =>
    run("Signing in", async () =>
      switchTo(
        (await api("login", { id, pin, version: campus.version })).workspace,
      ),
    );
  const logout = () =>
    run("Signing out", async () =>
      switchTo((await api("logout", { version: campus.version })).workspace),
    );
  return (
    <>
      <header>
        <button className="logo" disabled={!!busy} onClick={() => go(home)}>
          <i>
            <Icon id="book" />
          </i>
          CampusGenie
        </button>
        {campus?.profile ? (
          <nav>
            {[
              ["dashboard", "Dashboard", "school"],
              ["chat", "Orchestrator", "chat"],
              ["sources", "Sources", "book"],
              ["setup", "Switch college", "plus"],
            ].map(([page, label, id]) => (
              <button
                key={page}
                disabled={!!busy}
                className={view === page ? "active" : ""}
                onClick={() => go(page)}
              >
                <Icon id={id} />
                {label}
              </button>
            ))}
            <button disabled={!!busy} onClick={logout}>
              Sign out
            </button>
          </nav>
        ) : (
          <span className="tag">College assistant</span>
        )}
        <Theme />
      </header>
      <main aria-busy={!!busy}>
        {view === "login" && (
          <Login
            campus={campus}
            busy={!!busy}
            login={signin}
            change={() => go("setup")}
          />
        )}
        {view === "dashboard" && (
          <Dashboard campus={campus} open={() => go("chat")} />
        )}
        {view === "loading" && !busy && (
          <button onClick={() => location.reload()}>Retry connection</button>
        )}
        {view === "setup" && !draft && (
          <section className="welcome">
            <div className="intro">
              <div className="eyebrow">
                <Icon id="star" /> YOUR CAMPUS ASSISTANT
              </div>
              <h1>
                Your campus,
                <br />
                <em>in one place.</em>
              </h1>
              <p>
                Choose your college, sign in to a demo dashboard and ask about
                marks, attendance or placements.
              </p>
              <form
                className="entry"
                onSubmit={(e) => {
                  e.preventDefault();
                  preview(url);
                }}
              >
                <Icon id="globe" />
                <input
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  aria-label="College website"
                  placeholder="Enter your college website"
                />
                <button className="primary" disabled={!!busy}>
                  Choose college <Icon id="arrow" />
                </button>
              </form>
              <div className="try">
                Just exploring?{" "}
                <button disabled={!!busy} onClick={() => preview("example")}>
                  Try Osmania University <Icon id="link" />
                </button>
              </div>
            </div>
            <img src="/college.svg" alt="" />
          </section>
        )}
        {draft && (
          <section className="sheet">
            <div className="eyebrow">REVIEW SOURCES</div>
            <h2>{draft.name}</h2>
            <p>
              {draft.sample
                ? "These are reference notes from public OU pages, not a live crawl."
                : "Choose up to 12 public pages. Only the selected pages will be imported."}{" "}
              {campus && "Approval replaces your current sources and chat."}
            </p>
            <div className="rows">
              {draft.choices.map((doc, i) => (
                <div className="choice" key={doc.url}>
                  <input
                    type="checkbox"
                    aria-label={doc.title}
                    checked={selected.includes(i)}
                    disabled={
                      !!busy || (!selected.includes(i) && selected.length >= 12)
                    }
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...selected, i]
                          : selected.filter((k) => k !== i),
                      )
                    }
                  />
                  <Source doc={doc} />
                </div>
              ))}
            </div>
            <div className="tools">
              <button
                disabled={!!busy}
                onClick={() =>
                  run("Cancelling", async () => {
                    await api("cancel", { approval: draft.approval });
                    go(home);
                  })
                }
              >
                Cancel
              </button>
              <button
                className="primary"
                disabled={!!busy || !selected.length}
                onClick={() =>
                  run("Importing sources", async () =>
                    switchTo(
                      (
                        await api("approve", {
                          selected,
                          approval: draft.approval,
                        })
                      ).workspace,
                    ),
                  )
                }
              >
                Approve import ({selected.length}) <Icon id="arrow" />
              </button>
            </div>
          </section>
        )}
        {view === "sources" && (
          <section className="sheet">
            <div className="eyebrow">SOURCE LIBRARY</div>
            <h2>{campus.name}</h2>
            <p>
              {campus.sample ? "Example notes" : "Website snapshot"} ·{" "}
              {new Date(campus.created).toLocaleString()} · Use Switch college
              to refresh or replace these pages.
            </p>
            {campus.docs.map((doc) => (
              <Source key={doc.url} doc={doc} />
            ))}
            {!!campus.failed.length && (
              <details>
                <summary>Skipped pages ({campus.failed.length})</summary>
                {campus.failed.map((u) => (
                  <p key={u}>{u}</p>
                ))}
              </details>
            )}
            <div className="tools">
              <button
                disabled={!!busy}
                onClick={() => {
                  if (confirm("Remove this college and clear chat?"))
                    run("Removing", async () => {
                      await api("clear", {});
                      switchTo(null);
                    });
                }}
              >
                Remove college
              </button>
              <button className="primary" onClick={() => go("chat")}>
                Ask a question <Icon id="arrow" />
              </button>
            </div>
          </section>
        )}
        {view === "chat" && (
          <section className="chat">
            <div className="context">
              <Icon id="school" />
              <strong>{campus.name}</strong>
              <button disabled={!!busy} onClick={() => go("sources")}>
                {campus.docs.length} {campus.sample ? "example notes" : "pages"}
                {campus.failed.length
                  ? " · " + campus.failed.length + " skipped"
                  : ""}
              </button>
              {!!messages.length && (
                <button disabled={!!busy} onClick={() => update([])}>
                  <Icon id="plus" />
                  New chat
                </button>
              )}
            </div>
            <Agents
              messages={messages}
              busy={!!busy}
              choose={(q) => {
                setQuery(q);
                document.querySelector('[aria-label="Question"]').focus();
              }}
            />
            <label className="cloud">
              <input
                type="checkbox"
                checked={live}
                disabled={!!busy}
                onChange={(e) => setLive(e.target.checked)}
              />
              <strong>Web search</strong>
              <small>
                Search college notices and public internship boards in India.
              </small>
            </label>
            <label className="cloud">
              <input
                type="checkbox"
                checked={cloud && provider === "configured"}
                disabled={!!busy || provider !== "configured"}
                onChange={(event) => setCloud(event.target.checked)}
              />
              <strong>Groq AI</strong>
              <small>
                {provider === "checking"
                  ? "Checking the server key…"
                  : provider === "offline"
                    ? "Couldn’t check the agent service. Reopen Orchestrator to retry."
                    : provider === "missing"
                      ? "Key missing on this server. Restart Codespaces after adding the secret, or set GROQ_API_KEY in the local .env and restart."
                      : cloud
                        ? "Key loaded · Groq summarizes retrieved passages. Records and schedules use direct answers."
                        : "Key loaded · enable summaries for matching campus sources."}
              </small>
            </label>
            {!messages.length && (
              <div className="hello">
                <i>
                  <Icon id="star" />
                </i>
                <h2>Orchestrator</h2>
                <p>
                  Ask about your academic record or college. Combine up to five
                  questions.
                </p>
                <div className="prompts">
                  {prompts.map((q, i) => (
                    <button key={i} disabled={!!busy} onClick={() => ask(q)}>
                      {q}
                      <Icon id="arrow" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map(({ q, answers }, i) => (
              <article key={i}>
                <div className="bubble">{q}</div>
                {answers.map((a, k) => (
                  <div className="reply" key={k}>
                    <div className="eyebrow">
                      <Icon id="star" />
                      {a.agent} · {a.mode}
                    </div>
                    {answers.length > 1 && <strong>{a.question}</strong>}
                    <p>{a.answer}</p>
                    {a.mode === "Demo student record" && (
                      <button onClick={() => go("dashboard")}>
                        View dashboard →
                      </button>
                    )}
                    {a.sources.map(
                      ({ job, url }, j) =>
                        job && (
                          <section className="jobCard" key={url}>
                            <div className="jobMeta">
                              <strong>
                                {job.company} · {job.location}
                              </strong>
                              <span>
                                [{j + 1}] {job.provider}
                              </span>
                            </div>
                            <h3>{job.role}</h3>
                            <dl>
                              {job.duration && (
                                <>
                                  <dt>Duration</dt>
                                  <dd>{job.duration}</dd>
                                </>
                              )}
                              {job.skills && (
                                <>
                                  <dt>Skills</dt>
                                  <dd>{job.skills}</dd>
                                </>
                              )}
                              {job.eligibility && (
                                <>
                                  <dt>Eligibility</dt>
                                  <dd>{job.eligibility}</dd>
                                </>
                              )}
                              {job.stipend && (
                                <>
                                  <dt>Stipend</dt>
                                  <dd>{job.stipend}</dd>
                                </>
                              )}
                              {job.deadline && (
                                <>
                                  <dt>Deadline</dt>
                                  <dd>{job.deadline}</dd>
                                </>
                              )}
                            </dl>
                            {(!job.eligibility ||
                              !job.stipend ||
                              !job.deadline) && (
                              <div className="jobNote">
                                Check the listing for{" "}
                                {[
                                  !job.eligibility && "eligibility",
                                  !job.stipend && "stipend",
                                  !job.deadline && "deadline",
                                ]
                                  .filter(Boolean)
                                  .join(", ")}
                                .
                              </div>
                            )}
                            <div className="jobMeta">
                              <small>
                                Checked{" "}
                                {new Date(job.checked).toLocaleString("en-IN")}
                              </small>
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                View &amp; apply <Icon id="link" />
                              </a>
                            </div>
                          </section>
                        ),
                    )}
                    {a.links?.map((link) => (
                      <a
                        className="source"
                        key={link.url}
                        href={link.url}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {link.label} <Icon id="link" />
                      </a>
                    ))}
                    {a.sources.map((s, j) => (
                      <details key={j}>
                        <summary>
                          [{j + 1}] {s.title}
                        </summary>
                        <blockquote>{s.excerpt}</blockquote>
                        <Source doc={s} />
                      </details>
                    ))}
                  </div>
                ))}
              </article>
            ))}
            <div ref={end} />
            <div className="composer">
              <form
                className="entry"
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(query);
                }}
              >
                <input
                  maxLength={600}
                  aria-label="Question"
                  value={query}
                  disabled={!!busy}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask about marks, classes or placements…"
                />
                <button
                  aria-label="Send question"
                  className="primary"
                  disabled={!!busy || !query.trim()}
                >
                  <Icon id="arrow" />
                </button>
              </form>
              <small>
                Answers use your selected sources. Check the original notice for
                updates.
              </small>
            </div>
          </section>
        )}
        {(error || busy) && (
          <div className="status" role="status">
            {error || busy + "…"}
            {error && (
              <button aria-label="Dismiss" onClick={() => setError("")}>
                <Icon id="close" />
              </button>
            )}
          </div>
        )}
      </main>
    </>
  );
}
