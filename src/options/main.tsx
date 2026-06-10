import React from "react";
import { createRoot } from "react-dom/client";
import "../sidepanel/styles.css";

function Options() {
  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <div className="brand">BetterThanSimply</div>
          <div className="subtitle">Privacy and automation controls</div>
        </div>
      </header>
      <section className="pageContext">
        <strong>Reliability model</strong>
        <span>Autofill is deterministic, sensitive questions are never guessed, and the extension does not auto-submit applications.</span>
      </section>
      <section className="pageContext">
        <strong>Local data</strong>
        <span>The profile vault is encrypted locally with AES-GCM using a passphrase-derived key. Remove the extension to remove local extension storage.</span>
      </section>
      <section className="pageContext">
        <strong>Permissions</strong>
        <span>Known ATS domains are enabled by default. Other sites require an explicit host-permission prompt from the side panel.</span>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Options />
  </React.StrictMode>
);
