import { home } from "./rates";
export { home };
/** The first two are the main pair. The rest follow the main countries visitors come from. */
export const defaults = [home, "USD", "INR", "GBP", "EUR", "RUB", "CNY", "AUD"];

/** Puts rupees in the main pair, so lists saved before rupees came first still work. */
export function arrange(codes: string[]) {
  const all = [...new Set(codes)];
  const [first, ...rest] = all.filter((c) => c !== home);
  if (!first) return defaults;
  return all[0] === home ? [home, first, ...rest] : [first, home, ...rest];
}
/** Changes the visitor's currency. It trades places with the old one if it was listed below. */
export function replace(codes: string[], code: string) {
  const mine = codes[0] === home ? codes[1] : codes[0];
  return codes.map((c) => (c === mine ? code : c === code ? mine : c));
}
/** Everyday amounts. Other currencies scale to about the same value, such as 10 USD or 1,000 INR. */
export function quickAmounts(code: string, perDollar = 1) {
  if (code === home) return [1000, 5000, 10000, 50000];
  const scale = 10 ** Math.max(0, Math.round(Math.log10(perDollar)));
  return [10, 50, 100, 500].map((n) => n * scale);
}
/** Everyday rupee amounts for the price guide, from a snack to a hotel night. */
export const guideAmounts = [100, 500, 1000, 2000, 5000, 10000, 20000, 50000];
/** A converted value as text for the amount box, never in the 3e-7 style. */
export const typed = (value: number) =>
  value !== 0 && value < 0.01
    ? value.toLocaleString("en-US", { useGrouping: false, maximumSignificantDigits: 4 })
    : String(Number(value.toFixed(2)));
export function format(value: number) {
  return value.toLocaleString(
    "en-US",
    value !== 0 && value < 0.01
      ? { maximumSignificantDigits: 4 }
      : value >= 100000
        ? { maximumFractionDigits: 0 }
        : { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  );
}

/** Reads a typed or pasted amount: "LKR 25,000.50" becomes "25000.50". */
export function clean(text: string, pasted = false) {
  // Many countries write 1.000,50 for one thousand and a half.
  if (pasted && (/\..*,\d*\s*$/.test(text) || /^[^,]*,\d{1,2}\s*$/.test(text)))
    text = text.replace(/\./g, "").replace(",", ".");
  const [whole, ...decimals] = text.replace(/[^\d.]/g, "").split(".");
  return whole.replace(/^0+(?=\d)/, "") + (decimals.length ? "." + decimals.join("") : "");
}
/** Adds commas for display. */
export function group(amount: string) {
  const [whole, decimals] = amount.split(".");
  return whole.replace(/\B(?=(\d{3})+$)/g, ",") + (decimals === undefined ? "" : "." + decimals);
}

// Browsers have no name for these and would show only the code.
const missing: Record<string, string> = {
  CLF: "Chilean Unit of Account",
  CNH: "Chinese Yuan (offshore)",
  FOK: "Faroese Króna",
  GGP: "Guernsey Pound",
  IMP: "Isle of Man Pound",
  JEP: "Jersey Pound",
  KID: "Kiribati Dollar",
  SLE: "Sierra Leonean Leone",
  TVD: "Tuvaluan Dollar",
  XCG: "Caribbean Guilder",
  ZWG: "Zimbabwean Gold",
};
const names = new Intl.DisplayNames(["en"], { type: "currency" });
export const nameOf = (code: string) => missing[code] ?? names.of(code) ?? code;

export const popular = [...defaults.slice(1), "CAD", "JPY", "SGD", "AED"];
// Words people search for that are not in the currency's name.
const places: Record<string, string> = {
  AED: "uae dubai emirates",
  AUD: "australia",
  CAD: "canada",
  CHF: "switzerland",
  CNY: "china rmb",
  EUR: "europe germany france italy spain netherlands belgium austria ireland portugal greece finland",
  GBP: "uk united kingdom england scotland wales sterling",
  INR: "india",
  JPY: "japan",
  LKR: "sri lanka",
  MVR: "maldives",
  NZD: "new zealand",
  RUB: "russia rouble",
  SAR: "saudi arabia",
  SEK: "sweden",
  SGD: "singapore",
  THB: "thailand",
  USD: "usa united states america",
};
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
/** Currencies where every word typed starts a word of the code, name or country. Codes first. */
export function search(codes: string[], query: string) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const byName = [...codes].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "en"));
  if (!words.length) return byName;
  const rank = (code: string) =>
    code.toLowerCase().startsWith(words[0]) ? 0 : popular.includes(code) ? 1 : 2;
  return byName
    .filter((code) => {
      const text = " " + plain(code + " " + nameOf(code) + " " + (places[code] ?? ""));
      return words.every((w) => text.replace("(", "").includes(" " + w));
    })
    .sort((a, b) => rank(a) - rank(b));
}
