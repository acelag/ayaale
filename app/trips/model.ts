import { guideOK, type Guide, isCity } from "./sri-lanka";
import { validPoint, type Point } from "./route-points";
export const categories = ["Flight", "Stay", "Activity", "Transport", "Food", "Other"] as const;
export type Item = {
  offerId?: string;
  id: string;
  type: (typeof categories)[number];
  title: string;
  day: number;
  until: number;
  time: string;
  end: string;
  phone?: string;
  address?: string;
  closes?: string;
  parking?: number;
  travel?: number;
  fromPin?: Point;
  toPin?: Point;
  from: string;
  to: string;
  cost: number;
  notes: string;
  done?: boolean;
  spent?: number;
  confirmed?: boolean;
  area?: string;
  spot?: string;
  locked?: boolean;
  booked: boolean;
};
export type Home = { place: string; time: string; previous: boolean; pin?: Point };
export type Bag = {
  name: string;
  height?: number;
  width?: number;
  depth?: number;
  weight?: number;
  limit?: number;
  contents: { name: string; packed: boolean }[];
};
export type Trip = {
  dismissedOffers?: string[];
  guide?: Guide;
  draft?: boolean;
  revisions?: { at: string; items: Item[]; budget: number }[];
  preferences?: string[];
  samplesVersion?: number;
  bags?: Bag[];
  home?: Home;
  id: string;
  name: string;
  start: string;
  days: number;
  people: number;
  budget: number;
  items: Item[];
  notes: string;
  sample: boolean;
};
export const shift = (start: string, n: number) =>
  new Date(Date.parse(start) + n * 86400000).toISOString().slice(0, 10);
export const distance = (start: string, end: string) =>
  Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
export const display = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const amount = (n: number) =>
  "LKR " + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const empty: Item = {
  id: "",
  type: "Activity",
  title: "",
  day: 0,
  until: 0,
  time: "09:00",
  end: "",
  from: "",
  to: "",
  cost: 0,
  notes: "",
  booked: false,
};
export const blank: Trip = {
  id: "",
  name: "",
  start: "",
  days: 5,
  people: 1,
  budget: 0,
  items: [],
  notes: "",
  sample: false,
};
export function valid(t: Trip): boolean {
  const str = (v: unknown) => typeof v === "string";
  const positive = (v: number) => Number.isInteger(v) && v > 0;
  return (
    t &&
    (t.dismissedOffers === undefined ||
      (Array.isArray(t.dismissedOffers) &&
        t.dismissedOffers.every((v) => typeof v === "string" && v.length <= 100))) &&
    (t.guide === undefined || guideOK(t.guide, t.days)) &&
    (t.draft === undefined || typeof t.draft === "boolean") &&
    (t.revisions === undefined ||
      (Array.isArray(t.revisions) &&
        t.revisions.length <= 5 &&
        t.revisions.every(
          (r) =>
            r &&
            str(r.at) &&
            valid({ ...t, revisions: undefined, items: r.items, budget: r.budget }),
        ))) &&
    (t.preferences === undefined || (Array.isArray(t.preferences) && t.preferences.every(str))) &&
    (t.bags === undefined ||
      (Array.isArray(t.bags) &&
        t.bags.every(
          (b) =>
            b &&
            str(b.name) &&
            [b.height, b.width, b.depth, b.weight, b.limit].every(
              (n) => n === undefined || (Number.isFinite(n) && n > 0),
            ) &&
            Array.isArray(b.contents) &&
            b.contents.every((c) => c && str(c.name) && typeof c.packed === "boolean"),
        ))) &&
    (t.home === undefined ||
      (t.home &&
        str(t.home.place) &&
        t.home.place.trim().length > 0 &&
        str(t.home.time) &&
        (!t.home.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(t.home.time)) &&
        typeof t.home.previous === "boolean" &&
        (t.home.pin === undefined || validPoint(t.home.pin)))) &&
    str(t.name) &&
    str(t.id) &&
    str(t.notes) &&
    str(t.start) &&
    /^\d{4}-\d{2}-\d{2}$/.test(t.start) &&
    Number.isFinite(Date.parse(t.start)) &&
    positive(t.days) &&
    t.days <= 366 &&
    positive(t.people) &&
    Number.isFinite(t.budget) &&
    t.budget >= 0 &&
    Array.isArray(t.items) &&
    t.items.every(
      (i) =>
        i &&
        (i.offerId === undefined ||
          (typeof i.offerId === "string" && /^[- \w]{1,64}$/.test(i.offerId))) &&
        [i.title, i.from, i.to, i.id, i.time, i.end, i.notes].every(str) &&
        (i.phone === undefined || (str(i.phone) && i.phone.length <= 40)) &&
        (i.address === undefined || (str(i.address) && i.address.length <= 240)) &&
        (i.closes === undefined ||
          (str(i.closes) && (!i.closes || /^([01]\d|2[0-3]):[0-5]\d$/.test(i.closes)))) &&
        [i.parking, i.travel].every(
          (v) => v === undefined || (Number.isInteger(v) && v >= 0 && v <= 1440),
        ) &&
        (i.fromPin === undefined || validPoint(i.fromPin)) &&
        (i.toPin === undefined || validPoint(i.toPin)) &&
        [i.done, i.confirmed].every((v) => v === undefined || typeof v === "boolean") &&
        (i.spent === undefined || (Number.isFinite(i.spent) && i.spent >= 0)) &&
        (i.area === undefined || isCity(i.area)) &&
        (i.spot === undefined || str(i.spot)) &&
        categories.includes(i.type) &&
        Number.isInteger(i.day) &&
        Number.isInteger(i.until) &&
        i.day >= 0 &&
        i.until >= i.day &&
        i.until < t.days &&
        Number.isFinite(i.cost) &&
        i.cost >= 0 &&
        (i.locked === undefined || typeof i.locked === "boolean") &&
        typeof i.booked === "boolean",
    ) &&
    new Set(t.items.map((i) => i.id)).size === t.items.length
  );
}
