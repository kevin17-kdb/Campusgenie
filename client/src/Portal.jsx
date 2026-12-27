import { useState } from "react";
import "./portal.css";

const rupees = (n) => "₹" + n.toLocaleString("en-IN");
export function Login({ campus, login, busy, change }) {
  const [id, setId] = useState(campus.accounts[0].id);
  const [pin, setPin] = useState("");
  return (
    <section className="entryPage">
      <div className="studentArt">
        <div className="eyebrow">STUDENT PORTAL</div>
        <h2>{campus.name}</h2>
        <img src="/college.svg" alt="" />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          login(id, pin);
        }}
      >
        <div className="eyebrow">DEMO ACCESS</div>
        <h2>Student sign in</h2>
        <p>
          Explore five fictional records for this college. Never enter a real
          college password.
        </p>
        <label>
          Student account
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {campus.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.branch} · {a.id}
              </option>
            ))}
          </select>
        </label>
        <label>
          Demo PIN
          <input
            required
            type="password"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Use 2026"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        </label>
        <small>
          All five demo accounts use PIN <b>2026</b>.
        </small>
        <button className="primary" disabled={busy}>
          Sign in to dashboard →
        </button>
        <button type="button" onClick={change} disabled={busy}>
          Choose another college
        </button>
      </form>
    </section>
  );
}

export function Dashboard({ campus, open }) {
  const p = campus.profile;
  const [tab, show] = useState("Marksheet");
  const [day, pick] = useState(0);
  const bill = p.tuition - p.balance;
  return (
    <section className="dash">
      <div className="profile">
        <div>
          <div className="eyebrow">{campus.name} · DEMO STUDENT</div>
          <h2>Welcome, {p.name.split(" ")[0]}.</h2>
          <div>
            {p.name}　/　{p.id}　/　{p.branch} – {p.section}　/　Semester{" "}
            {p.semester}
          </div>
        </div>
        <button onClick={open}>Open Orchestrator →</button>
      </div>
      <div className="metrics">
        {[
          ["CGPA", p.cgpa, "out of 10", "Marksheet"],
          [
            "Attendance",
            p.attendance + "%",
            "across five courses",
            "Attendance",
          ],
          ["Courses", p.courses.length, "this semester", "Timetable"],
          [
            "Fees due",
            rupees(p.balance),
            p.balance ? "payment pending" : "paid in full",
            "Fees",
          ],
        ].map(([label, num, hint, t]) => (
          <button key={label} onClick={() => show(t)}>
            <span>{label}</span>
            <b>{num}</b>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      <div className="panels">
        <div className="panel">
          <div className="tabs">
            {["Marksheet", "Attendance", "Timetable", "Fees"].map((label) => (
              <button
                key={label}
                className={label === tab ? "on" : ""}
                onClick={() => show(label)}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "Marksheet" && (
            <>
              <div className="line">
                <h3>Internal marks</h3>
                <button onClick={() => window.print()}>Print marksheet</button>
              </div>
              {p.courses.map((c) => (
                <div className="line" key={c.title}>
                  <span>{c.title}</span>
                  <strong>{c.marks} / 100</strong>
                </div>
              ))}
            </>
          )}
          {tab === "Attendance" &&
            p.courses.map((c) => (
              <div className="line" key={c.title}>
                <span>
                  {c.title}
                  <small>
                    {c.attended} of {c.held} classes
                  </small>
                </span>
                <strong>{(c.attended * 100) / c.held}%</strong>
              </div>
            ))}
          {tab === "Timetable" && (
            <>
              <div className="tabs days">
                {p.timetable.map((d, i) => (
                  <button
                    className={day === i ? "on" : ""}
                    onClick={() => pick(i)}
                    key={d.day}
                  >
                    {d.day.slice(0, 3)}
                  </button>
                ))}
              </div>
              {p.timetable[day].slots.map((c) => (
                <div key={c.time} className="line">
                  <strong>{c.time}</strong>
                  <span>{c.title}</span>
                  <small>{c.room}</small>
                </div>
              ))}
            </>
          )}
          {tab === "Fees" &&
            [
              ["Semester tuition", p.tuition],
              ["Paid", bill],
              ["Outstanding", p.balance],
            ].map(([k, n]) => (
              <div className="line" key={k}>
                {k}
                <strong>{rupees(n)}</strong>
              </div>
            ))}
          <small>Demo record · For illustration only</small>
        </div>
        <aside className="panel">
          <div className="eyebrow">ACADEMIC HISTORY</div>
          <h3>Semester GPA</h3>
          {p.history.map((g, i) => (
            <div className="gpa" key={i}>
              Sem {i + 1}
              <meter min="0" max="10" value={g} />
              <strong>{g.toFixed(2)}</strong>
            </div>
          ))}
          <hr />
          <small>Academic advisor</small>
          <h3>{p.advisor}</h3>
          <button onClick={open}>Ask about my record →</button>
        </aside>
      </div>
    </section>
  );
}

const agents = {
  Admissions: "Admission eligibility",
  Academics: "My attendance",
  Exams: "How can I see my marksheet?",
  Finance: "My fee balance",
  Careers: "Are there placements for CSE students at Google?",
  Library: "Library hours",
  Housing: "Hostel rules",
  Transport: "Bus routes",
  "Student life": "Upcoming campus events",
  "Student services": "Student welfare contact",
};
export function Agents({ messages, choose, busy }) {
  const recent = messages.at(-1)?.answers.map((a) => a.agent) || [];
  return (
    <details className="agentlist">
      <summary>
        10 specialist agents ·{" "}
        {recent.length
          ? "Last routing — " + [...new Set(recent)].join(", ")
          : "Explore topics"}
      </summary>
      <p>
        Choose a topic to fill in a question. The Orchestrator routes each part
        when you send it.
      </p>
      <div>
        {Object.entries(agents).map(([name, q]) => (
          <button
            key={name}
            disabled={busy}
            className={recent.includes(name) ? "active" : ""}
            onClick={() => choose(q)}
          >
            {name}
          </button>
        ))}
      </div>
    </details>
  );
}
