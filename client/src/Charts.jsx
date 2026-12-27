import { useState, useEffect } from "react";

export function Theme() {
  const options = ["Iris", "Lagoon", "Sunset", "Midnight"];
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("campus-theme") || "Iris";
    } catch {
      return "Iris";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("campus-theme", theme);
    } catch {
      /* Storage disabled */
    }
  }, [theme]);
  return (
    <label className="palette">
      <svg
        aria-hidden="true"
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      >
        <path d="M12 2a10 10 0 1 0 0 20q4 0 2-4t3-4q5 1 5-3A10 10 0 0 0 12 2Z" />
        {[
          [6, 12],
          [9, 7],
          [15, 7],
          [18, 11],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="1" fill="currentColor" />
        ))}
      </svg>
      <select
        value={theme}
        aria-label="Theme"
        onChange={(e) => setTheme(e.target.value)}
      >
        {options.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </label>
  );
}

export function BannerArt() {
  return (
    <svg
      className="bannerArt"
      viewBox="0 0 800 190"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffedc7" />
          <stop offset="1" stopColor="#ff9980" />
        </linearGradient>
      </defs>
      <circle cx="410" cy="94" r="55" fill="url(#sun)" />
      {[70, 90, 115, 143].map((r) => (
        <circle
          key={r}
          cx="410"
          cy="94"
          r={r}
          fill="none"
          stroke="white"
          opacity=".16"
        />
      ))}
      <path
        fill="var(--hill)"
        d="M40 200Q150 152 271 89T480 96T640 87T840 65V200Z"
      />
      <path
        fill="var(--ridge)"
        d="M150 200Q285 75 408 111T626 94T840 106V200Z"
      />
      <path
        fill="var(--night)"
        d="M60 200Q160 105 290 131T522 135T800 90V200Z"
      />
      <g fill="var(--night)">
        <path d="M300 151v-30h15v-11h33V97h12V81a24 24 0 0 1 48 0v16h12v13h33v11h15v34Z" />
        <path d="M354 82h60v4h-60zM382 48h4v16h-4zM342 97l42-15 42 15Z" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
          <path
            key={i}
            transform={"translate(" + (324 + i * 12) + " 116)"}
            d="M0 13V4a3 3 0 1 1 6 0v9Z"
            fill="#ffe7a6"
            opacity={i % 3 === 0 ? ".8" : ".35"}
          />
        ))}
        {Array.from({ length: 15 }, (_, i) => (
          <path
            key={i}
            d="M0 0l-10 42h20Z"
            transform={
              "translate(" +
              (i < 7 ? 144 + i * 23 : 491 + (i - 7) * 28) +
              " " +
              (85 + Math.sin(i * 8) * 12) +
              ") scale(1 1.6)"
            }
          />
        ))}
      </g>
      <g fill="#fff5dc">
        {[
          [180, 60],
          [236, 28],
          [300, 54],
          [470, 35],
          [530, 68],
          [585, 22],
          [95, 80],
        ].map(([x, y]) => (
          <path
            key={x}
            transform={"translate(" + x + " " + y + ")"}
            d="M0-5L1-1 5 0 1 1 0 5-1 1-5 0-1-1Z"
          />
        ))}
      </g>
    </svg>
  );
}

export function Ring({ value, icon }) {
  return (
    <svg className="ring" viewBox="0 0 54 54" aria-hidden="true">
      <circle
        cx="27"
        cy="27"
        r="22"
        fill="none"
        stroke="var(--track)"
        strokeWidth="6"
      />
      <circle
        cx="27"
        cy="27"
        r="22"
        pathLength="100"
        transform="rotate(-90 27 27)"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
        strokeDasharray={value + " 100"}
      />
      <path d={icon} stroke="currentColor" strokeWidth="2.6" fill="none" />
    </svg>
  );
}

export function History({ values }) {
  const low = Math.floor((Math.min(...values) - 0.1) * 2) / 2;
  const high = Math.min(10, Math.ceil((Math.max(...values) + 0.1) * 2) / 2);
  const y = (n) => 160 - (128 * (n - low)) / (high - low);
  const x = (i) => 58 + (296 * i) / (values.length - 1);
  const points = values.map((v, i) => x(i) + "," + y(v)).join(" ");
  const delta = values.at(-1) - values[0];
  return (
    <div className="history">
      <div className="eyebrow">ACADEMIC HISTORY</div>
      <div className="historyTitle">
        <h3>Semester GPA</h3>
        <span>
          {delta > 0 ? "+" : ""}
          {delta.toFixed(2)} since S1
        </span>
      </div>
      <svg
        viewBox="0 0 388 201"
        role="img"
        aria-label={"GPA by semester: " + values.join(", ")}
      >
        <defs>
          <linearGradient id="gpaFill" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".36" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[high, (high + low) / 2, low].map((n) => (
          <g key={n}>
            <text x="2" y={y(n) + 5}>
              {n.toFixed(2)}
            </text>
            <path
              d={"M48 " + y(n) + "H378"}
              stroke="var(--border)"
              strokeDasharray="5 4"
            />
          </g>
        ))}
        <polygon
          points={"58,160 " + points + " 354,160"}
          fill="url(#gpaFill)"
        />
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {values.map((v, i) => (
          <g key={i}>
            <circle
              cx={x(i)}
              cy={y(v)}
              r="6"
              fill="var(--card)"
              stroke="currentColor"
              strokeWidth="3"
            />
            <text className="pt" x={x(i)} y={y(v) - 14} textAnchor="middle">
              {v.toFixed(2)}
            </text>
            <text x={x(i)} y="189" textAnchor="middle">
              Sem {i + 1}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Bar({ value, index = 0 }) {
  return (
    <span className="bar" aria-hidden="true">
      <span
        style={{
          width: value + "%",
          background: "var(--c" + (index % 5) + ")",
        }}
      />
    </span>
  );
}

export function Metrics({ p, show }) {
  const total = p.courses.reduce((n, c) => n + c.held, 0);
  const classes = p.courses.reduce((n, c) => n + c.attended, 0);
  const paid = 100 * (1 - p.balance / p.tuition);
  const avg = p.courses.reduce((n, c) => n + c.marks, 0) / p.courses.length;
  return (
    <div className="metrics">
      {[
        [
          "CGPA",
          p.cgpa,
          "Out of 10 · " + p.history.length + " semesters",
          "Marksheet",
          <Ring value={10 * p.cgpa} icon="M17 33l7-8 6 4 8-10m-8 0h8v8" />,
        ],
        [
          "Attendance",
          p.attendance + "%",
          classes + " of " + total + " classes",
          "Attendance",
          <Ring value={+p.attendance} icon="M19 27l5 5 11-11" />,
        ],
        [
          "Average marks",
          avg.toFixed(1) + "%",
          p.courses.length + " active courses",
          "Marksheet",
          <span className="tinybars" aria-hidden="true">
            {p.courses.map((c, i) => (
              <span
                key={i}
                style={{
                  height: c.marks + "%",
                  background: "var(--c" + i + ")",
                }}
              />
            ))}
          </span>,
        ],
        [
          "Fees due",
          "₹" + p.balance.toLocaleString("en-IN"),
          paid.toFixed(1) + "% paid",
          "Fees",
          <Ring
            value={paid}
            icon="M20 18h14M20 23h14M21 18c10 0 10 11 0 11l9 8"
          />,
        ],
      ].map(([title, num, hint, tab, glyph], i) => (
        <button
          key={title}
          onClick={() => show(tab)}
          style={{ "--tone": "var(--c" + i + ")" }}
        >
          <span>{title}</span>
          <b>{num}</b>
          <small>{hint}</small>
          {glyph}
        </button>
      ))}
    </div>
  );
}
