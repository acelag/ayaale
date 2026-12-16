"use client";
import { PageView, track } from "../metrics";
import Link from "next/link";
import { useEffect, useState } from "react";
import "./currency.css";

const defaults = ["USD", "LKR", "MYR", "THB", "AUD", "VND"];
const key = "ayaale.currency.v1";
const names = new Intl.DisplayNames(["en"], { type: "currency" });
const label = (code: string) => code + " · " + names.of(code);
type Feed = { rates: Record<string, number>; time_last_update_unix: number };
function valid(data: Feed) {
  return (
    data?.rates?.USD === 1 &&
    Number.isFinite(data.time_last_update_unix) &&
    defaults.every((c) => data.rates[c] > 0) &&
    Object.entries(data.rates).every(
      ([c, v]) => /^[A-Z]{3}$/.test(c) && Number.isFinite(v) && v > 0,
    )
  );
}
function format(value: number) {
  return value.toLocaleString(
    "en-US",
    value !== 0 && value < 0.01
      ? { maximumSignificantDigits: 4 }
      : { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  );
}
export default function Converter({ preview }: { preview: boolean }) {
  const [amount, setAmount] = useState("100");
  const [codes, setCodes] = useState(defaults);
  const [feed, setFeed] = useState<Feed>();
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [source, ...targets] = codes;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (!retry) {
        try {
          const saved = JSON.parse(localStorage.getItem(key) || "null");
          if (
            Array.isArray(saved) &&
            saved.length >= 2 &&
            saved.every((c) => typeof c === "string" && /^[A-Z]{3}$/.test(c))
          )
            setCodes([...new Set<string>(saved)]);
        } catch {}
      }
      let cached: Feed | undefined;
      try {
        const data = JSON.parse(localStorage.getItem(key + ".rates") || "null");
        if (valid(data)) {
          cached = data;
          setFeed(data);
        }
      } catch {}
      try {
        if (!retry && cached && Date.now() - cached.time_last_update_unix * 1000 < 86400000) return;
        const response = await fetch("https://open.er-api.com/v6/latest/USD", {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        });
        const data: Feed = await response.json();
        if (!response.ok || !valid(data)) throw Error();
        setFeed(data);
        try {
          localStorage.setItem(key + ".rates", JSON.stringify(data));
        } catch {}
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load();
    });
    return () => controller.abort();
  }, [retry]);
  function choose(next: string[]) {
    track("Currency selection");
    setCodes(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  function swap(code: string) {
    choose(codes.map((c) => (c === code ? source : c === source ? code : c)));
  }
  const available = Object.keys(feed?.rates ?? {}).sort();
  const number = Number(amount);
  const usable = amount !== "" && number >= 0 && number <= 1e15;
  return (
    <div className="fx">
      <header>
        <nav>
          <Link className="wordmark" href="/">
            ayaale.
          </Link>
          <Link href="/trips">My trips</Link>
          {preview && (
            <form method="post" action="/access">
              <button name="action" value="logout">
                Sign out
              </button>
            </form>
          )}
        </nav>
      </header>
      <main>
        <PageView page="Converter" />
        <div className="eyebrow">Travel tools</div>
        <h1>Currency converter</h1>
        <p>Compare one amount across your destinations.</p>
        <section className="fx-source">
          <div>
            <label htmlFor="money">Amount</label>
            <input
              id="money"
              type="number"
              inputMode="decimal"
              min="0"
              max="1000000000000000"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="from">From</label>
            <select
              id="from"
              value={source}
              disabled={!feed}
              onChange={(e) => swap(e.target.value)}
            >
              {(available.length ? available : [source]).map((c) => (
                <option key={c} value={c}>
                  {label(c)}
                </option>
              ))}
            </select>
          </div>
        </section>
        {!usable && amount !== "" && (
          <p role="alert">Enter a positive amount up to 10¹⁵ or zero.</p>
        )}
        <div className="fx-toolbar">
          <h2>Convert to</h2>
          <select
            aria-label="Add currency"
            disabled={!feed}
            value=""
            onChange={(e) => choose([...codes, e.target.value])}
          >
            <option disabled value="">
              ＋ Add currency
            </option>
            {available
              .filter((c) => !codes.includes(c))
              .map((c) => (
                <option value={c} key={c}>
                  {label(c)}
                </option>
              ))}
          </select>
        </div>
        <div className="fx-grid" aria-live="polite">
          {targets.map((c) => {
            const rate = feed && feed.rates[c] / feed.rates[source];
            return (
              <article key={c}>
                <div className="fx-row">
                  <strong>{c}</strong>
                  {targets.length > 1 && (
                    <button
                      aria-label={"Remove " + c}
                      onClick={() => choose(codes.filter((x) => x !== c))}
                    >
                      ×
                    </button>
                  )}
                </div>
                <p>{names.of(c)}</p>
                <output>{rate && usable ? format(rate * number) : "—"}</output>
                <p>
                  {rate
                    ? "1 " +
                      source +
                      " = " +
                      rate.toLocaleString("en-US", { maximumSignificantDigits: 6 }) +
                      " " +
                      c
                    : busy
                      ? "Loading…"
                      : "Rate unavailable"}
                </p>
                <button onClick={() => swap(c)}>⇄ Use as source</button>
              </article>
            );
          })}
        </div>
        <div className="fx-meta">
          <div role="status">
            {busy
              ? "Checking rates…"
              : failed
                ? feed
                  ? "Refresh failed. Showing saved rates."
                  : "Rates unavailable. Check your connection."
                : null}
            {feed && (
              <p>
                Rates dated{" "}
                {new Date(feed.time_last_update_unix * 1000).toLocaleDateString("en-GB", {
                  dateStyle: "long",
                  timeZone: "UTC",
                })}{" "}
                (UTC)
              </p>
            )}
          </div>
          <button
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setFailed(false);
              setRetry((n) => n + 1);
            }}
          >
            ↻ Refresh rates
          </button>
        </div>
        <p>
          Daily estimates from <a href="https://www.exchangerate-api.com/">ExchangeRate-API</a>.
          Your bank may apply different rates and fees.
        </p>
      </main>
    </div>
  );
}
