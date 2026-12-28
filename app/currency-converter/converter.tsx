"use client";
import { PageView, track } from "../metrics";

import { useEffect, useState } from "react";
import {
  arrange,
  clean,
  defaults,
  format,
  group,
  home,
  nameOf,
  quickAmounts,
  replace,
  typed,
} from "./currencies";
import Picker from "./picker";
import "./currency.css";

const key = "ayaale.currency.v1";
type Feed = { rates: Record<string, number>; time_last_update_unix: number };
function valid(data: Feed) {
  return (
    data?.rates?.USD === 1 &&
    Number.isFinite(data.time_last_update_unix) &&
    data.rates[home] > 0 &&
    Object.entries(data.rates).every(
      ([c, v]) => /^[A-Z]{3}$/.test(c) && Number.isFinite(v) && v > 0,
    )
  );
}
export default function Converter() {
  const [amount, setAmount] = useState("10000");
  const [codes, setCodes] = useState(defaults);
  const [feed, setFeed] = useState<Feed>();
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  // The amount before the last swap, so swapping back does not pick up rounding.
  const [before, setBefore] = useState<{ shown: string; was: string }>();
  const [picking, setPicking] = useState<"mine" | "add">();
  const [source, target, ...others] = codes;
  const mine = source === home ? target : source;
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
          ) {
            const next = arrange(saved);
            setCodes(next);
            if (next[0] !== home) setAmount("100");
          }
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
  const available = Object.keys(feed?.rates ?? {});
  const number = Number(amount);
  const usable = /\d/.test(amount) && number <= 1e15;
  const convert = (code: string) =>
    feed && usable && feed.rates[code] && feed.rates[source]
      ? (number * feed.rates[code]) / feed.rates[source]
      : undefined;
  function edit({ target: box, nativeEvent }: React.ChangeEvent<HTMLInputElement>) {
    const { data, inputType } = nativeEvent as InputEvent;
    let caret = box.selectionStart ?? box.value.length;
    let text = box.value;
    // Some phone keypads have a comma where others have a decimal point.
    if (data === ",") text = text.slice(0, caret - 1) + "." + text.slice(caret);
    const next = clean(text, inputType === "insertFromPaste");
    // Adding commas moves the text, so keep the cursor before the same digits.
    const after = clean("1" + text.slice(caret)).length - 1;
    const shown = group(next);
    caret = shown.length;
    for (let left = after; left > 0 && caret > 0; caret--) if (shown[caret - 1] !== ",") left--;
    box.value = shown;
    box.setSelectionRange(caret, caret);
    setAmount(next);
  }
  function swap() {
    const value = convert(target);
    const next =
      before?.shown === amount ? before.was : value === undefined ? amount : typed(value);
    setBefore({ shown: next, was: amount });
    setAmount(next);
    choose([target, source, ...others]);
  }
  function change(code: string) {
    setBefore(undefined);
    choose(replace(codes, code));
  }
  function start(code: string) {
    const value = convert(code);
    if (value !== undefined) setAmount(typed(value));
    setBefore(undefined);
    choose(arrange([code, ...replace(codes, code)]));
  }
  const currency = (code: string) =>
    code === home ? (
      <span className="fx-home">
        {home}
        <span> · {nameOf(home)}</span>
      </span>
    ) : (
      <button
        type="button"
        className="fx-mine"
        aria-label={"Your currency: " + mine + ", " + nameOf(mine)}
        aria-haspopup="dialog"
        disabled={!feed}
        onClick={() => setPicking("mine")}
      >
        <span>
          {mine}
          <span> · {nameOf(mine)}</span>
        </span>
      </button>
    );
  const value = convert(target);
  const result = value === undefined ? "—" : format(value);
  const mineRate = feed && feed.rates[home] / feed.rates[mine];
  return (
    <div className="fx">
      <main>
        <PageView page="Converter" />
        <div className="eyebrow">Travel tools</div>
        <h1>Currency converter</h1>
        <p>See Sri Lankan prices in your money, or your money in rupees.</p>
        <section className="fx-source">
          <div className="fx-side">
            <label htmlFor="money">Amount</label>
            <div className="fx-pair">
              <input
                id="money"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={group(amount)}
                onChange={edit}
              />
              {currency(source)}
            </div>
          </div>
          <button type="button" className="fx-swap" aria-label="Swap currencies" onClick={swap}>
            ⇄
          </button>
          <div className="fx-side">
            <label htmlFor="result">Converts to about</label>
            <div className="fx-pair">
              <output
                id="result"
                htmlFor="money"
                className={result.length > 9 ? "fx-long" : undefined}
              >
                {result}
              </output>
              {currency(target)}
            </div>
          </div>
          <div className="fx-quick" role="group" aria-label={"Quick amounts in " + source}>
            {quickAmounts(source, feed?.rates[source]).map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={amount !== "" && number === n}
                onClick={() => setAmount(String(n))}
              >
                {source} {n.toLocaleString("en-US")}
              </button>
            ))}
          </div>
          {!!mineRate && (
            <p className="fx-rate">
              1 {mine} = {mineRate.toLocaleString("en-US", { maximumSignificantDigits: 6 })} {home}
            </p>
          )}
        </section>
        {number > 1e15 && <p role="alert">That amount is too large. Try a smaller one.</p>}
        <div className="fx-toolbar">
          <h2>Other currencies</h2>
          <button
            type="button"
            className="fx-add"
            aria-haspopup="dialog"
            disabled={!feed}
            onClick={() => setPicking("add")}
          >
            ＋ Add currency
          </button>
        </div>
        <div className="fx-grid" aria-live="polite">
          {others.map((c) => {
            const rate = feed && feed.rates[c] / feed.rates[source];
            const value = convert(c);
            return (
              <article key={c}>
                <div className="fx-row">
                  <strong>{c}</strong>
                  <button
                    aria-label={"Remove " + c}
                    onClick={() => choose(codes.filter((x) => x !== c))}
                  >
                    ×
                  </button>
                </div>
                <p>{nameOf(c)}</p>
                <output>{value === undefined ? "—" : format(value)}</output>
                <p>
                  {rate
                    ? // "1 GBP = 420 LKR" reads better than "1 LKR = 0.00238 GBP".
                      "1 " +
                      (source === home ? c : source) +
                      " = " +
                      (source === home ? 1 / rate : rate).toLocaleString("en-US", {
                        maximumSignificantDigits: 6,
                      }) +
                      " " +
                      (source === home ? home : c)
                    : busy
                      ? "Loading…"
                      : "Rate unavailable"}
                </p>
                <button onClick={() => start(c)}>Convert from {c}</button>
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
                  ? "Could not update. Showing the last saved rates."
                  : "Could not load rates. Check your connection and try again."
                : null}
            {feed && (
              <p>
                Rates from{" "}
                {new Date(feed.time_last_update_unix * 1000).toLocaleDateString("en-GB", {
                  dateStyle: "long",
                  timeZone: "UTC",
                })}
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
            ↻ Update rates
          </button>
        </div>
        <p>
          Daily estimates from <a href="https://www.exchangerate-api.com/">ExchangeRate-API</a>.
          Your bank may apply different rates and fees.
        </p>
      </main>
      {picking && (
        <Picker
          title={picking === "mine" ? "Choose your currency" : "Add a currency"}
          codes={available.filter((c) => (picking === "mine" ? c !== home : !codes.includes(c)))}
          current={picking === "mine" ? mine : undefined}
          pick={picking === "mine" ? change : (c) => choose([...codes, c])}
          close={() => setPicking(undefined)}
        />
      )}
    </div>
  );
}
