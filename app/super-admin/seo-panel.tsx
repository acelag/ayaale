"use client";
import { useState } from "react";
import { builtins, copy, routes, type SeoConfig } from "../seo";
import "./seo-panel.css";
export default function SeoPanel({ initial, locked }: { initial: SeoConfig; locked: boolean }) {
  const [seo, set] = useState(initial);
  const [status, notify] = useState("");
  const [pending, busy] = useState(false);
  const preview = copy("/", seo, locked);
  function patch(changes: Partial<SeoConfig>) {
    set({ ...seo, ...changes });
    notify("Unsaved changes");
  }
  return (
    <details className="seo-panel">
      <summary>
        Search visibility <span>{locked ? "Maintenance mode" : "SEO settings"}</span>
      </summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          busy(true);
          try {
            const res = await fetch("/access", {
              method: "POST",
              body: new URLSearchParams({ action: "seo", settings: JSON.stringify(seo) }),
            });
            if (res.status !== 204) throw Error();
            notify("Saved. Search engines update after recrawling.");
          } catch {
            notify("Couldn’t save. Check your session and try again.");
          } finally {
            busy(false);
          }
        }}
      >
        <fieldset disabled={pending}>
          <label>
            <input
              type="checkbox"
              checked={seo.enabled}
              onChange={(e) => patch({ enabled: e.target.checked })}
            />
            Allow search engines to index public pages
          </label>
          <p>
            {locked
              ? "Only the Coming Soon homepage is eligible during maintenance. Other settings take effect after launch."
              : "New public pages appear automatically. Private accounts and personal plans stay excluded."}
          </p>
          <div className="seo-grid">
            <div>
              <label htmlFor="seo-title">Homepage title</label>
              <input
                id="seo-title"
                type="text"
                placeholder={builtins["/"].title}
                value={seo.title}
                maxLength={90}
                onChange={(e) => patch({ title: e.target.value })}
              />
              <label htmlFor="seo-description">Homepage description after launch</label>
              <textarea
                id="seo-description"
                rows={4}
                placeholder={builtins["/"].description}
                maxLength={220}
                value={seo.description}
                onChange={(e) => patch({ description: e.target.value })}
              />
              <p>Leave either field blank to use the automatic text.</p>
            </div>
            <div>
              <h3>Search preview</h3>
              <div className="seo-preview">
                <b>Ayaale · ayaale.com</b>
                <div>{preview.title}</div>
                <p>{preview.description}</p>
              </div>
              <p>Search engines may display different wording.</p>
            </div>
          </div>
          <h3>Include in search and sitemap</h3>
          <fieldset disabled={!seo.enabled}>
            <label>
              <input
                type="checkbox"
                checked={seo.offers}
                onChange={(e) => patch({ offers: e.target.checked })}
              />
              Active hotel offers
            </label>
            {routes
              .filter((path) => path !== "/")
              .map((path) => (
                <label key={path}>
                  <input
                    type="checkbox"
                    checked={!seo.hidden.includes(path)}
                    onChange={(e) =>
                      patch({
                        hidden: e.target.checked
                          ? seo.hidden.filter((h) => h !== path)
                          : [...seo.hidden, path],
                      })
                    }
                  />
                  {path === "/trips" ? "Trip planner (guest page only)" : path}
                </label>
              ))}
          </fieldset>
          <div className="seo-actions">
            <button className="publish">{pending ? "Saving…" : "Save SEO settings"}</button>
            <a href="/sitemap.xml" target="_blank" rel="noreferrer">
              View sitemap ↗
            </a>
            <a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">
              Search Console ↗
            </a>
          </div>
          <p role="status">{status}</p>
        </fieldset>
      </form>
    </details>
  );
}
