export const feeLabels = {
  local: "Local adult",
  foreign: "Foreign adult",
  child: "Local child",
  foreignChild: "Foreign child",
  parkingFee: "Parking",
};
export const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export type Visit = {
  entryNotApplicable?: boolean;
  foreignCurrency?: "LKR" | "USD";
  si?: string;
  ta?: string;
  aliases?: string;
  parking?: string;
  tips?: string;
  phone?: string;
  best?: string;
  season?: string;
  opens?: string;
  closes?: string;
  last?: string;
  week?: number[];
  duration?: number;
  closedFrom?: string;
  closedTo?: string;
  source?: string;
  checked?: string;
  review?: string;
  entrance?: boolean;
} & Partial<Record<keyof typeof feeLabels, number>>;
const minute = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export function visitFits(
  v: Visit | undefined,
  date: string,
  start?: number,
  length = v?.duration ?? 90,
) {
  if (!v) return true;
  if (v.week?.length && !v.week.includes(new Date(date).getUTCDay())) return false;
  if (v.closedFrom && v.closedTo && date >= v.closedFrom && date <= v.closedTo) return false;
  const at = start ?? (v.opens ? minute(v.opens) : 0);
  return (
    (!v.opens || at >= minute(v.opens)) &&
    (!v.last || at <= minute(v.last)) &&
    (!v.closes || at + length <= minute(v.closes))
  );
}
export function readVisit(form: FormData): Visit {
  const v: Visit = { entrance: form.has("entrance") };
  const text = (key: string) => String(form.get(key) ?? "").trim();
  for (const key of [
    "si",
    "ta",
    "aliases",
    "parking",
    "tips",
    "phone",
    "best",
    "season",
    "source",
  ] as const) {
    const s = text(key);
    if (s.length > 500) throw Error("Keep each visitor detail under 501 characters.");
    if (s) v[key] = s;
  }
  if (v.source && (!URL.canParse(v.source) || !/^https?:\/\//i.test(v.source)))
    throw Error("Enter a valid source URL.");
  for (const key of ["checked", "review", "closedFrom", "closedTo"] as const) {
    const d = text(key);
    if (!d) continue;
    if (
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      !Number.isFinite(Date.parse(d)) ||
      !new Date(d).toISOString().startsWith(d)
    )
      throw Error("Check the dates.");
    v[key] = d;
  }
  if (!!v.closedFrom !== !!v.closedTo || (v.closedFrom && v.closedTo && v.closedFrom > v.closedTo))
    throw Error("Choose both closure dates in order.");
  if (v.checked && v.checked > new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" }))
    throw Error("The check date cannot be in the future.");
  if (v.review && v.checked && v.review <= v.checked)
    throw Error("The review must be after the last check.");
  for (const key of ["opens", "closes", "last"] as const) {
    const t = text(key);
    if (!t) continue;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) throw Error("Check the opening hours.");
    v[key] = t;
  }
  if (
    (v.opens && v.closes && v.opens >= v.closes) ||
    (v.last && ((v.opens && v.last < v.opens) || (v.closes && v.last > v.closes)))
  )
    throw Error("Check opening, last admission and closing times.");
  const week = form.getAll("weekday").map(Number);
  if (week.some((n) => !Number.isInteger(n) || n < 0 || n > 6)) throw Error("Invalid weekday.");
  if (week.length) v.week = [...new Set(week)].sort();
  const duration = Number(text("duration"));
  if (text("duration")) {
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440)
      throw Error("Enter a visit duration between 1 and 1440 minutes.");
    v.duration = duration;
  }
  const entry = text("entryNotApplicable").toLowerCase();
  if (["true", "on", "yes", "1"].includes(entry)) v.entryNotApplicable = true;
  else if (!["", "false", "no", "0"].includes(entry))
    throw Error("Use yes or no for entryNotApplicable.");
  const currency = v.entryNotApplicable ? "" : text("foreignCurrency");
  if (currency && currency !== "LKR" && currency !== "USD")
    throw Error("Choose LKR or USD for foreign tickets.");
  if (currency === "USD") v.foreignCurrency = currency;
  for (const k of Object.keys(feeLabels) as (keyof typeof feeLabels)[]) {
    if (!text(k)) continue;
    if (v.entryNotApplicable && k !== "parkingFee")
      throw Error("Leave ticket prices blank when entry fees do not apply.");
    const n = Number(text(k));
    if (!Number.isFinite(n) || n < 0 || n > 1e8) throw Error("Check the visitor fees.");
    v[k] = n;
  }
  return v;
}

export function visitorFee(visit: Visit, key: keyof typeof feeLabels) {
  if (visit.entryNotApplicable && key !== "parkingFee") return "Not applicable";
  const amount = visit[key];
  if (amount === undefined) return "Unknown";
  if (amount === 0) return "Free";
  const usd = (key === "foreign" || key === "foreignChild") && visit.foreignCurrency === "USD";
  return (
    (usd ? "USD " : "LKR ") +
    amount.toLocaleString("en-US", { minimumFractionDigits: usd ? 2 : 0, maximumFractionDigits: 2 })
  );
}

export const isMapSource = (source: string) => source.startsWith("https://gisapps.nsdi.gov.lk/");
