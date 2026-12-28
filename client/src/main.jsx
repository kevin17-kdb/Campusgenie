import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import "./themes.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {window.self !== window.top && location.hostname.endsWith(".hf.space") && (
      <a href={location.origin} target="_blank" rel="noopener noreferrer"
        style={{display:"block",textAlign:"center",padding:10,background:"var(--soft)",color:"var(--accent)"}}>
        Trouble signing in? Open CampusGenie in a new tab ↗
      </a>
    )}
    <App />
  </React.StrictMode>
);
