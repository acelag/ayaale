"use client";
import { useState } from "react";
import { builtins, copy, routes, type SeoConfig } from "../seo";
import { SaveBar } from "./ui";
import "./seo-panel.css";
const names: Record<string, string> = {
  "/trips": "Trip planner (guest page only)",
  "/map": "Map",
  "/calendar": "Holiday calendar",
  "/currency-converter": "Currency converter",
};
export default function SeoPanel({ initial, locked }: { initial: SeoConfig; locked: boolean }) {
  const [seo, set] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [status, notify] = useState("");
  const [pending, busy] = useState(false);
  const preview = copy("/", seo, locked);
  function patch(changes: Partial<SeoConfig>) {
    set({ ...seo, ...changes });
    notify("");
  }
  async function save() {
    busy(true);
    try {
      const res = await fetch("/access", {
        method: "POST",
        body: new URLSearchParams({ action: "seo", settings: JSON.stringify(seo) }),
      });
      if (res.status !== 204) throw Error();
      setSaved(seo);
      notify("Saved. Search engines pick up changes the next time they visit.");
    } catch {
      notify("Couldn’t save. Check your session and try again.");
    } finally {
      busy(false);
    }
  }
  return (
    <section className="seo-panel">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={pending}>
          <label className="switch">
            <input
              type="checkbox"
              role="switch"
              checked={seo.enabled}
              onChange={(e) => patch({ enabled: e.target.checked })}
            />
            Let search engines list Ayaale
          </label>
          <p>
            {locked
              ? "While maintenance mode is on, only the Coming Soon page can be listed, with words that don’t say what Ayaale does. The rest applies once you open the site."
              : "New public pages are added by themselves. Accounts and personal trips are never listed."}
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
              <p>Leave either one blank to use the automatic wording.</p>
            </div>
            <div>
              <h3>Search preview</h3>
              <div className="seo-preview">
                <b>Ayaale · ayaale.com</b>
                <div>{preview.title}</div>
                <p>{preview.description}</p>
              </div>
              <p>Search engines sometimes show different words.</p>
            </div>
          </div>
          <h3>Pages to list</h3>
          <fieldset disabled={!seo.enabled} className="seo-pages">
            <label>
              <input
                type="checkbox"
                checked={seo.offers}
                onChange={(e) => patch({ offers: e.target.checked })}
              />
              Live offers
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
                  {names[path] ?? path}
                </label>
              ))}
          </fieldset>
          <div className="seo-actions">
            <a href="/sitemap.xml" target="_blank" rel="noreferrer">
              View sitemap ↗
            </a>
            <a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">
              Search Console ↗
            </a>
          </div>
        </fieldset>
      </form>
      <SaveBar
        dirty={JSON.stringify(seo) !== JSON.stringify(saved)}
        busy={pending}
        message={status}
        onSave={() => void save()}
        onDiscard={() => {
          set(saved);
          notify("");
        }}
      />
    </section>
  );
}
