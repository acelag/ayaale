import { validPoint, type Point } from "./route-points";
export const categories = ["Flight", "Stay", "Activity", "Transport", "Food", "Other"] as const;
export type Item = {
  id: string;
  type: (typeof categories)[number];
  title: string;
  day: number;
  until: number;
  time: string;
  end: string;
  fromPin?: Point;
  toPin?: Point;
  from: string;
  to: string;
  cost: number;
  notes: string;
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
function itinerary() {
const items: Item[] = [];
function add(
  day: number,
  time: string,
  type: Item["type"],
  title: string,
  cost: number,
  from: string,
  to = "",
  end = "",
  until = day,
) {
  items.push({
    ...empty,
    id: String(items.length),
    day: day - 1,
    until: until - 1,
    time,
    type,
    title,
    cost,
    from,
    to,
    end,
  });
}
return {items, add};
}
const {items, add} = itinerary();
add(
  1,
  "01:00",
  "Flight",
  "Outbound via Kuala Lumpur",
  58000,
  "Colombo (CMB)",
  "Ho Chi Minh City (SGN)",
  "12:30",
);
add(1, "14:00", "Stay", "Saigon Lantern House", 27000, "Ben Thanh, District 1, Ho Chi Minh City", "", "11:00", 4);
add(1, "17:00", "Food", "Street food walk", 4500, "Ben Thanh Market");
add(2, "09:00", "Activity", "Central Post Office and Book Street", 1500, "Ho Chi Minh City");
add(2, "15:00", "Activity", "War Remnants Museum", 2200, "Ho Chi Minh City");
add(3, "07:30", "Activity", "Mekong Delta day trip", 12500, "My Tho", "", "17:00");
add(
  4,
  "12:30",
  "Flight",
  "Fly to Da Nang",
  15000,
  "Ho Chi Minh City (SGN)",
  "Da Nang (DAD)",
  "13:55",
);
add(4, "15:00", "Stay", "Blue Kite Beach Hotel", 24000, "My Khe Beach, Da Nang", "", "10:00", 7);
add(4, "18:00", "Food", "Dinner by the Han River", 4800, "Da Nang");
add(5, "08:00", "Activity", "Marble Mountains", 3700, "Da Nang");
add(5, "15:00", "Activity", "Old town and lantern walk", 6900, "Hoi An");
add(6, "07:00", "Activity", "Ba Na Hills and Golden Bridge", 16500, "Da Nang");
add(7, "11:30", "Flight", "Fly to Hanoi", 16000, "Da Nang (DAD)", "Hanoi (HAN)", "12:55");
add(7, "14:30", "Stay", "Lotus Courtyard Inn", 36000, "Old Quarter, Hoan Kiem, Hanoi", "", "10:00", 11);
add(7, "17:00", "Activity", "Hoan Kiem Lake walk", 0, "Hanoi");
add(8, "07:00", "Activity", "Trang An boat ride and viewpoint", 13000, "Ninh Binh");
add(9, "08:00", "Activity", "Ha Long Bay day cruise", 22000, "Ha Long Bay");
add(10, "09:30", "Activity", "Temple of Literature", 2100, "Hanoi");
add(10, "16:00", "Food", "Old Quarter coffee and food tour", 5500, "Hanoi");
add(11, "10:00", "Transport", "Airport transfer", 3800, "Hanoi", "Noi Bai Airport");
add(
  11,
  "14:00",
  "Flight",
  "Return via Kuala Lumpur",
  56000,
  "Hanoi (HAN)",
  "Colombo (CMB)",
  "22:30",
);
export const sample: Trip = {
  ...blank,
  id: "vietnam",
  samplesVersion: 2,
  name: "Vietnam",
  start: "2026-12-12",
  days: 11,
  budget: 350000,
  items,
  sample: true,
  notes:
    "Ho Chi Minh City → Da Nang → Hanoi. Allow extra for daily meals, local transport, visas and insurance. Confirm flight schedules before booking.",
};
export function valid(t: Trip) {
  const str = (v: unknown) => typeof v === "string";
  const positive = (v: number) => Number.isInteger(v) && v > 0;
  return (
    t &&
    (t.preferences === undefined || (Array.isArray(t.preferences) && t.preferences.every(str))) &&
    (t.bags === undefined || (Array.isArray(t.bags) && t.bags.every(b =>
      b && str(b.name) && [b.height,b.width,b.depth,b.weight,b.limit].every(
        n => n === undefined || (Number.isFinite(n) && n > 0)
      ) && Array.isArray(b.contents) && b.contents.every(c => c && str(c.name) && typeof c.packed === "boolean")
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
        [i.title, i.from, i.to, i.id, i.time, i.end, i.notes].every(str) &&
        (i.fromPin === undefined || validPoint(i.fromPin)) &&
        (i.toPin === undefined || validPoint(i.toPin)) &&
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

const thai = itinerary();
thai.add(1, "01:30", "Flight", "Colombo to Bangkok", 52000, "Colombo (CMB)", "Bangkok (BKK)", "06:30");
thai.add(1, "09:00", "Activity", "Explore the Grand Palace and Wat Pho", 8000, "Bangkok");
thai.add(1, "14:00", "Stay", "Riverlight Bangkok", 23000, "Riverside, Bang Rak, Bangkok", "", "09:00", 3);
thai.add(1, "18:00", "Food", "Chinatown street food", 3500, "Bangkok");
thai.add(2, "09:00", "Activity", "Wat Arun and a canal boat ride", 6000, "Bangkok");
thai.add(2, "16:00", "Activity", "Siam shopping and evening markets", 5000, "Bangkok");
thai.add(3, "09:30", "Transport", "Coach to Pattaya", 2500, "Bangkok", "Pattaya", "12:00");
thai.add(3, "14:00", "Stay", "Coral Palm Suites", 12000, "Beach Road, Central Pattaya", "", "07:30", 4);
thai.add(3, "15:00", "Activity", "Sanctuary of Truth and sunset by the beach", 6000, "Pattaya");
thai.add(4, "08:00", "Transport", "Transfer to Suvarnabhumi Airport", 10000, "Pattaya", "Bangkok (BKK)", "10:30");
thai.add(4, "13:30", "Flight", "Bangkok to Phuket", 17000, "Bangkok (BKK)", "Phuket (HKT)", "15:00");
thai.add(4, "16:30", "Stay", "Indigo Shutters Hotel", 36000, "Old Town, Phuket", "", "09:00", 7);
thai.add(4, "18:00", "Food", "Old Town dinner walk", 3500, "Phuket");
thai.add(5, "08:30", "Transport", "Ferry from Rassada Pier", 6500, "Rassada Pier", "Phi Phi Island", "10:30");
thai.add(5, "11:00", "Activity", "Phi Phi Don viewpoint and beach lunch", 5000, "Phi Phi Island", "", "14:30");
thai.add(5, "15:30", "Transport", "Return ferry to Phuket", 6500, "Phi Phi Island", "Rassada Pier", "17:30");
thai.add(6, "10:00", "Activity", "Kata Beach and Karon viewpoint", 5000, "Kata Beach");
thai.add(6, "18:00", "Food", "Phuket farewell dinner", 4500, "Phuket");
thai.add(7, "09:30", "Transport", "Airport transfer", 6000, "Phuket", "Phuket (HKT)", "10:30");
thai.add(7, "13:30", "Flight", "Return via Kuala Lumpur", 55000, "Phuket (HKT)", "Colombo (CMB)", "21:30");
export const thailand: Trip = {
  ...blank, id: "thailand", name: "Thailand", start: "2027-01-11", days: 7,
  sample: true, budget: 320000, items: thai.items,
  notes: "Bangkok → Pattaya → Phuket → Phi Phi Island. Six nights across three hotels, with a day trip to Phi Phi Don. Confirm ferry times and flight connections before booking.",
};

const previousHotels: [string, string, string, string, string][] = [["District 1 hotel", "Ho Chi Minh City", "Saigon Lantern House", "Ben Thanh, District 1, Ho Chi Minh City", "District 1 · 3 nights"],
  ["My Khe Beach hotel", "Da Nang", "Blue Kite Beach Hotel", "My Khe Beach, Da Nang", "My Khe Beach · 3 nights"],
  ["Old Quarter hotel", "Hanoi", "Lotus Courtyard Inn", "Old Quarter, Hoan Kiem, Hanoi", "Old Quarter · 4 nights"],
  ["Bangkok riverside hotel", "Bangkok", "Riverlight Bangkok", "Riverside, Bang Rak, Bangkok", ""],
  ["Pattaya beach hotel", "Pattaya", "Coral Palm Suites", "Beach Road, Central Pattaya", ""],
  ["Phuket Old Town hotel", "Phuket", "Indigo Shutters Hotel", "Old Town, Phuket", ""]];

function refreshSampleHotels(t: Trip): Trip {
  if (!t.sample) return t;
  return {...t, items: t.items.map(item => {
    if (item.type !== "Stay" || item.fromPin || item.to) return item;
    const match = previousHotels.find(([old, city, , , alt]) =>
      item.from === city && (item.title === old || (!!alt && item.title === alt))
    );
    return match ? {...item, title: match[2], from: match[3]} : item;
  })};
}

export function withSamples(saved: Trip[]) {
  const list = saved.map(refreshSampleHotels);
  const legacy = list.find(t => t.id === "vietnam" && t.sample && !t.samplesVersion);
  if (!legacy) return list;
  const upgraded = list.map(t => t === legacy ? {...t, samplesVersion: 2} : t);
  if (!list.some(t => t.id === thailand.id || t.name.trim().toLowerCase() === "thailand")) upgraded.push(thailand);
  return upgraded;
}
