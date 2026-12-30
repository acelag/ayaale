"use client";
import HotelLogo from "../hotel-logo";
import { useState, useEffect } from "react";
import "./analytics.css";
import { measurementId } from "../google";
type Report = {
  days: string[];
  rows: { day: string; metric: string; label: string; hits: number }[] | null;
  items: { id: string; name: string; logo?: string; active: boolean; views: number }[];
};
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const short = (day: string) => date.format(new Date(day + "T00:00:00Z"));
export default function Analytics() {
  const [range, setRange] = useState(7);
  const [report, setReport] = useState<Report>();
  const [failed, setFailed] = useState(false);
  const [version, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch("/api/analytics?days=" + range, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!controller.signal.aborted) {
          setReport(data);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [range, version]);
  return (
    <section className="analytics">
      <div className="analytics-head">
        <div>
          <h2>
            {!report
              ? "Visitors"
              : report.days.length === 1
                ? "Today, " + short(report.days[0])
                : short(report.days[0]) + " – " + short(report.days.at(-1)!)}
          </h2>
        </div>
        <div>
          <select
            aria-label="Analytics period"
            value={range}
            onChange={(e) => {
              setRange(+e.target.value);
              setReport(undefined);
              setFailed(false);
            }}
          >
            <option value={1}>Today</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <button
            onClick={() => {
              setFailed(false);
              refresh((n) => n + 1);
            }}
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {failed ? (
        <p role="alert">Analytics unavailable. Refresh or sign in again.</p>
      ) : !report ? (
        <p role="status">Loading analytics…</p>
      ) : (
        <Results report={report} />
      )}
      <details className="ga-note">
        <summary>About these numbers</summary>
        <p>
          Ayaale counts these itself, in Sri Lanka time, and updates them every minute. Signed-in
          admins are left out, and totals start from when counting was switched on. A contact click
          doesn’t confirm a booking.
        </p>
        <p>
          <a href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">
            Google Analytics ↗
          </a>{" "}
          ({measurementId}) reports visitors who opted in separately.
        </p>
      </details>
    </section>
  );
}
function Results({ report }: { report: Report }) {
  const { items, days, rows } = report;
  const count = (metric: string, label?: string, day?: string) =>
    (rows ?? []).reduce(
      (n, r) =>
        n +
        (r.metric === metric &&
        (label === undefined || label === r.label) &&
        (!day || r.day === day)
          ? r.hits
          : 0),
      0,
    );
  const contacts = (id?: string) => count("Call", id) + count("WhatsApp", id);
  const line = days.map((day) => count("Page", undefined, day));
  const peak = Math.max(1, ...line);
  const ranked = items
    .map((i) => ({ ...i, hits: count("Offer", i.id), clicks: contacts(i.id) }))
    .sort((a, b) => b.hits - a.hits || b.clicks - a.clicks || b.views - a.views);
  const total = items.reduce((n, i) => n + i.views, 0);
  return (
    <>
      {rows ? (
        <>
          <div className="stat-grid">
            {Object.entries({
              "Page views": count("Page"),
              "Offer views": count("Offer"),
              "Contact clicks": contacts(),
              "Active offers": items.filter((i) => i.active).length,
            }).map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value.toLocaleString()}</strong>
              </div>
            ))}
          </div>
          <div className="insights">
            <div>
              <h3>Daily page views</h3>
              {count("Page") ? (
                <>
                  <div className="trend">
                    {line.map((n, i) => (
                      <div
                        key={days[i]}
                        title={short(days[i]) + " · " + n + " views"}
                        aria-label={short(days[i]) + " · " + n + " views"}
                        role="img"
                        style={{
                          height: Math.max(2, (n / peak) * 100) + "%",
                          opacity: n ? 1 : 0.15,
                        }}
                      />
                    ))}
                  </div>
                  <div className="axis">
                    <span>{short(days[0])}</span>
                    <span>Peak {peak}</span>
                    <span>{short(days.at(-1)!)}</span>
                  </div>
                </>
              ) : (
                <p>No page views recorded in this period.</p>
              )}
            </div>
            {Object.entries({
              Pages: ["Page", "Home", "Offer", "Trips", "Converter"],
              "Traffic sources": ["Source", "Direct", "Search", "Social", "Referral", "Internal"],
              "Screen sizes": ["Screen", "Small", "Medium", "Large"],
            }).map(([title, [metric, ...labels]]) => (
              <div key={title}>
                <h3>{title}</h3>
                {labels.map((label) => (
                  <div className="stat-line" key={label}>
                    <span>{label}</span>
                    <b>{count(metric, label).toLocaleString()}</b>
                    <meter
                      aria-label={label + " share"}
                      min={0}
                      max={Math.max(1, count(metric))}
                      value={count(metric, label)}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
          <h3>Visitor actions</h3>
          <div className="events">
            {[
              "Call",
              "WhatsApp",
              "Save",
              "Share",
              "Trip created",
              "Currency selection",
              "Trip offer view",
              "Trip offer saved",
              "Booking marked",
            ].map((m, i) => (
              <span key={m}>
                {
                  [
                    "Call clicks",
                    "WhatsApp clicks",
                    "Saves",
                    "Share / copy clicks",
                    "Trips created",
                    "Currency changes",
                    "Trip offer previews",
                    "Offers saved to trips",
                    "Marked booked by travellers",
                  ][i]
                }{" "}
                <b>{count(m)}</b>
              </span>
            ))}
          </div>
        </>
      ) : (
        <p role="alert">Period data unavailable. Check the analytics database migration.</p>
      )}
      <div className="analytics-head">
        <h3>Offer performance</h3>
        <span>
          {total.toLocaleString()} lifetime views across {items.length} listed offers
        </span>
      </div>
      {!items.length && <p>No offers yet.</p>}
      <div className="analytics-table" hidden={!items.length}>
        <table>
          <thead>
            <tr>
              <th>Offer</th>
              <th>Views</th>
              <th>Calls</th>
              <th>WhatsApp</th>
              <th>Lifetime views</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((i) => (
              <tr key={i.id}>
                <td>
                  <HotelLogo logo={i.logo} />
                  {i.active ? (
                    <a href={"/offers/" + encodeURIComponent(i.id)}>{i.name}</a>
                  ) : (
                    i.name + " · Not live"
                  )}
                </td>
                <td>{rows ? i.hits : "—"}</td>
                <td>{rows ? count("Call", i.id) : "—"}</td>
                <td>{rows ? count("WhatsApp", i.id) : "—"}</td>
                <td>{i.views}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
