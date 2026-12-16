"use client";
import { useState } from "react";
import Snowfall from "../snowfall";
export default function SnowWidget({ initial }: { initial: boolean }) {
  const [enabled, setEnabled] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function toggle() {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/access", {
        method: "POST",
        body: new URLSearchParams({ action: "snowfall", enabled: String(!enabled) }),
      });
      if (response.status !== 204) throw Error();
      setEnabled(!enabled);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="winter-widget" aria-labelledby="snow-title">
      <div className="winter-preview">
        <Snowfall preview />
        <strong aria-hidden="true">❄︎</strong>
      </div>
      <div>
        <h2 id="snow-title">Snowfall</h2>
        <p>Show falling snowflakes on the homepage and Coming Soon screen.</p>
        {error && <p role="alert">Couldn’t save the effect. Refresh and try again.</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-label="Snowfall"
        aria-checked={enabled}
        disabled={busy}
        onClick={toggle}
      >
        {busy ? "Saving…" : enabled ? "On" : "Off"}
        <span />
      </button>
    </section>
  );
}
