import { useSyncExternalStore } from "react";
import { due, perRupee, valid, type Feed } from "./currency-converter/rates";

const ratesKey = "ayaale.currency.v1.rates";
const shownKey = "ayaale.currency.offers";

/** The rates this browser saved last. */
export function savedRates() {
  try {
    const data = JSON.parse(localStorage.getItem(ratesKey) || "null");
    if (valid(data)) return data as Feed;
  } catch {}
}
let loading: Promise<Feed> | undefined;
/** Today's rates, from this browser when it has them. Fails when they can't be updated. */
export function loadRates(force = false) {
  const saved = savedRates();
  if (!force && saved && !due(saved, Date.now())) return Promise.resolve(saved);
  loading ??= (async () => {
    const response = await fetch("/api/rates", {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const data: Feed = await response.json();
    if (!response.ok || !valid(data)) throw Error();
    try {
      localStorage.setItem(ratesKey, JSON.stringify(data));
    } catch {}
    return data;
  })().finally(() => (loading = undefined));
  return loading;
}

type Mine = { code: string; rate?: number };
const none: Mine = { code: "" };
let mine = none;
const watching = new Set<() => void>();
function update() {
  let code = "";
  try {
    code = localStorage.getItem(shownKey) ?? "";
  } catch {}
  if (!/^[A-Z]{3}$/.test(code)) mine = none;
  else mine = { code, rate: perRupee(savedRates(), code, Date.now()) };
  watching.forEach((changed) => changed());
  return !!mine.code;
}
function check() {
  if (update()) loadRates().then(update, () => {});
}
function changedElsewhere(e: StorageEvent) {
  if (e.key === shownKey || e.key === null) check();
}
function watch(changed: () => void) {
  watching.add(changed);
  if (watching.size === 1) {
    window.addEventListener("storage", changedElsewhere);
    check();
  } else changed();
  return () => {
    watching.delete(changed);
    if (!watching.size) window.removeEventListener("storage", changedElsewhere);
  };
}
/** The currency to show beside offer prices, once the visitor has chosen one. */
export const useMyCurrency = () =>
  useSyncExternalStore(
    watch,
    () => mine,
    () => none,
  );
/** Shows offer prices in this currency too, or only in rupees when empty. */
export function showOffersIn(code: string) {
  try {
    if (code) localStorage.setItem(shownKey, code);
    else localStorage.removeItem(shownKey);
  } catch {}
  check();
}
