"use client";
import { useEffect, useState } from "react";

const services = [
  {
    id: "render",
    name: "Render",
    resource: "ayaale.onrender.com",
    link: "https://dashboard.render.com/web/srv-dbd0lagm7kps73d6afeg",
  },
  {
    id: "supabase",
    name: "Supabase",
    resource: "ayaale-development",
    link: "https://supabase.com/dashboard/project/buntpenbggavsoskhfnu",
  },
  {
    id: "github",
    name: "GitHub",
    resource: "acelag/ayaale",
    link: "https://github.com/acelag/ayaale/tree/codex/ayaale-v1-preview",
  },
] as const;
type Result = { label: string; detail: string; checked: number; ms?: number };
const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", timeStyle: "medium" });
export default function Status() {
  const [results, setResults] = useState<Record<string, Result>>({});
  const [busy, setBusy] = useState(true);
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    let nextGithub = 0;
    async function refresh() {
      if (running || document.hidden) return;
      running = true;
      setBusy(true);
      await Promise.all(
        services.map(async ({ id }) => {
          if (id === "github") {
            if (Date.now() < nextGithub) return;
            nextGithub = Date.now() + 120000;
          }
          let result: Result;
          try {
            const res = await fetch("/api/service-status?service=" + id, {
              cache: "no-store",
              signal: controller.signal,
            });
            if (res.status === 403) {
              window.location.reload();
              return;
            }
            if (!res.ok) throw Error();
            result = await res.json();
          } catch {
            result = {
              label: "Unknown",
              detail: "Unable to reach the status service",
              checked: Date.now(),
            };
          }
          if (!controller.signal.aborted) setResults((old) => ({ ...old, [id]: result }));
        }),
      );
      running = false;
      if (!controller.signal.aborted) setBusy(false);
    }
    void refresh();
    const interval = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [cycle]);
  return (
    <section aria-label="Service status" className="monitor">
      <div className="access-heading">
        <h2>Service status</h2>
        <button disabled={busy} onClick={() => setCycle((n) => n + 1)}>
          {busy ? "Checking…" : "↻ Refresh"}
        </button>
      </div>
      <div className="services" aria-live="polite">
        {services.map(({ id, name, resource, link }) => {
          const result = results[id];
          return (
            <section className="service" key={id}>
              <div className="service-title">
                <h3>{name}</h3>
                <span data-state={result?.label}>{result?.label ?? "Checking…"}</span>
              </div>
              <a href={link} target="_blank" rel="noreferrer">
                {resource}
                {id === "github" ? " · codex/ayaale-v1-preview" : ""} ↗
              </a>
              <p>
                {result?.detail ?? "Waiting for response"}
                {result?.ms !== undefined && <b> · {result.ms.toLocaleString()} ms</b>}
              </p>
              <small>
                {result
                  ? "Checked at " + time.format(result.checked) + " Sri Lanka time"
                  : "Checking now"}
              </small>
            </section>
          );
        })}
      </div>
      <small>
        While this tab is visible, Render and Supabase refresh every minute and GitHub every two
        minutes.
      </small>
    </section>
  );
}
