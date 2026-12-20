"use client";
import { useState } from "react";
import { holidays, sources, type Year } from "./holidays";
import "./calendar.css";

const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2026, i, 1).toLocaleString("en-GB", { month: "long" }),
);
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export default function Calendar({ today }: { today: string }) {
  const [yy, mm, dd] = today.split("-").map(Number);
  const supported = yy === 2026 || yy === 2027;
  const [period, setPeriod] = useState(supported ? (yy - 2026) * 12 + mm - 1 : yy < 2026 ? 0 : 23);
  const [annual, setAnnual] = useState(false);
  const [selected, select] = useState(0);
  const year: Year = period < 12 ? 2026 : 2027;
  const m = period % 12;
  const [mercantileOnly, setMercantileOnly] = useState(false);
  const events = holidays(year).filter((e) => !mercantileOnly || e.mercantile);
  const list = events.filter((e) => annual || e.month === m + 1);
  const offset = (new Date(year, m, 1).getDay() + 6) % 7;
  const days = new Date(year, m + 1, 0).getDate();
  const current = year === yy && m + 1 === mm;
  function go(p: number) {
    setPeriod(p);
    select(0);
  }
  return (
    <main className="holiday-page">
      <header>
        <div>
          <h1>Sri Lanka holiday calendar</h1>
          <p>Find Poya days, public holidays and your next long weekend.</p>
        </div>
        <div className="cal-switch">
          {["Month", "Year"].map((label, i) => (
            <button
              key={label}
              aria-pressed={annual === !!i}
              onClick={() => {
                setAnnual(!!i);
                select(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      <div className="cal-layout">
        <section className="cal-sheet">
          <div className="cal-tools">
            <button
              aria-label={annual ? "Previous year" : "Previous month"}
              disabled={annual ? year === 2026 : period === 0}
              onClick={() => go(period - (annual ? 12 : 1))}
            >
              ‹
            </button>
            {!annual && (
              <select
                aria-label="Month"
                value={m}
                onChange={(e) => go(period - m + Number(e.target.value))}
              >
                {months.map((name, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => go((Number(e.target.value) - 2026) * 12 + m)}
            >
              {Object.keys(sources).map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
            <button
              aria-label={annual ? "Next year" : "Next month"}
              disabled={annual ? year === 2027 : period === 23}
              onClick={() => go(period + (annual ? 12 : 1))}
            >
              ›
            </button>
            {supported && (
              <button
                className="cal-today"
                onClick={() => {
                  go((yy - 2026) * 12 + mm - 1);
                  setAnnual(false);
                }}
              >
                Today
              </button>
            )}
          </div>
          <label className="cal-filter">
            <input
              type="checkbox"
              checked={mercantileOnly}
              onChange={(e) => {
                setMercantileOnly(e.target.checked);
                select(0);
              }}
            />
            Show only mercantile holidays
          </label>
          {annual ? (
            <div className="cal-months">
              {months.map((name, i) => (
                <button
                  key={name}
                  onClick={() => {
                    go(period - m + i);
                    setAnnual(false);
                  }}
                >
                  {name}
                  <small>{events.filter((e) => e.month === i + 1).length} holidays</small>
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="cal-grid">
                {weekdays.map((w) => (
                  <strong key={w}>{w}</strong>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                  <span key={-i - 1} />
                ))}
                {Array.from({ length: days }, (_, i) => {
                  const day = i + 1,
                    items = list.filter((e) => e.day === day),
                    now = current && day === dd;
                  const weekend = (offset + i) % 7 >= 5;
                  return (
                    <button
                      key={day}
                      disabled={!items.length}
                      className={items.length ? "cal-event" : weekend ? "cal-weekend" : ""}
                      aria-current={now ? "date" : undefined}
                      aria-pressed={items.length ? selected === day : undefined}
                      aria-label={[
                        day + " " + months[m],
                        ...items.map((e) =>
                          e.mercantile ? e.name + ", mercantile holiday" : e.name,
                        ),
                        weekend ? "Bank holiday" : "",
                      ].join(" ")}
                      onClick={() => select(selected === day ? 0 : day)}
                    >
                      <b>{day}</b>
                      {items.map((e) => (
                        <i key={e.name} className={e.poya ? "moon" : ""} />
                      ))}
                      {items.some((e) => e.mercantile) && <i className="mercantile" />}
                    </button>
                  );
                })}
              </div>
              <div className="cal-key">
                <span>
                  <i />
                  Public holiday
                </span>
                <span>
                  <i className="moon" />
                  Full moon Poya
                </span>
                <span>
                  <i className="mercantile" />
                  Mercantile
                </span>
              </div>
            </>
          )}
        </section>
        <aside aria-live="polite">
          <h2>
            {annual ? year : months[m]} {mercantileOnly ? "mercantile holidays" : "holidays"}{" "}
            <span>{list.length}</span>
          </h2>
          {!list.length && <p>No mercantile holidays this month.</p>}
          {list.map((e) => (
            <button
              className="cal-row"
              key={e.name}
              aria-pressed={!annual && selected === e.day}
              onClick={() => {
                go(period - m + e.month - 1);
                setAnnual(false);
                select(!annual && selected === e.day ? 0 : e.day);
              }}
            >
              <span>
                <small>
                  {annual ? months[e.month - 1].slice(0, 3) : weekdays[(offset + e.day - 1) % 7]}
                </small>
                {e.day}
              </span>
              <span>
                {e.name}
                <small>Public · Bank{e.mercantile ? " · Mercantile" : ""}</small>
              </span>
            </button>
          ))}
        </aside>
      </div>
      <p className="cal-note">
        All Saturdays and Sundays are bank holidays. Dates may change. Check the{" "}
        <a href={sources[year]} target="_blank" rel="noreferrer">
          Central Bank of Sri Lanka’s {year} calendar ↗
        </a>{" "}
        before booking.
      </p>
    </main>
  );
}
