export const categories = ["Flight", "Stay", "Activity", "Transport", "Food", "Other"] as const;
export type Item = {
  id: string;
  type: (typeof categories)[number];
  title: string;
  day: number;
  until: number;
  time: string;
  end: string;
  from: string;
  to: string;
  cost: number;
  notes: string;
  booked: boolean;
};
export type Trip = {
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
add(1, "14:00", "Stay", "District 1 · 3 nights", 27000, "Ho Chi Minh City", "", "11:00", 4);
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
add(4, "15:00", "Stay", "My Khe Beach · 3 nights", 24000, "Da Nang", "", "10:00", 7);
add(4, "18:00", "Food", "Dinner by the Han River", 4800, "Da Nang");
add(5, "08:00", "Activity", "Marble Mountains", 3700, "Da Nang");
add(5, "15:00", "Activity", "Old town and lantern walk", 6900, "Hoi An");
add(6, "07:00", "Activity", "Ba Na Hills and Golden Bridge", 16500, "Da Nang");
add(7, "11:30", "Flight", "Fly to Hanoi", 16000, "Da Nang (DAD)", "Hanoi (HAN)", "12:55");
add(7, "14:30", "Stay", "Old Quarter · 4 nights", 36000, "Hanoi", "", "10:00", 11);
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
        categories.includes(i.type) &&
        Number.isInteger(i.day) &&
        Number.isInteger(i.until) &&
        i.day >= 0 &&
        i.until >= i.day &&
        i.until < t.days &&
        Number.isFinite(i.cost) &&
        i.cost >= 0 &&
        typeof i.booked === "boolean",
    ) &&
    new Set(t.items.map((i) => i.id)).size === t.items.length
  );
}
