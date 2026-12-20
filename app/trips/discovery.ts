import { blank, empty, type Trip, type Item } from "./model";
import { locate, type Point } from "./route-points";

export const destinations = {
  Thailand: ["Bangkok", "Pattaya", "Phuket"],
  Vietnam: ["Ho Chi Minh City", "Da Nang", "Hanoi"],
};
export type Country = keyof typeof destinations;
export const vibes = ["Culture", "Food", "Nature", "Beach", "Shopping", "Hidden gems"];
type Place = [string, string, number, number, string, boolean?];
// Approximate demo pins, not routing coordinates.
export const places: Place[] = [
  ["Bangkok", "Grand Palace", 13.75, 100.492, "Culture"],
  ["Bangkok", "Wat Arun", 13.744, 100.489, "Culture"],
  ["Bangkok", "Kudi Chin neighbourhood", 13.74, 100.493, "Culture", true],
  ["Bangkok", "Talat Noi", 13.731, 100.513, "Food", true],
  ["Bangkok", "Lumphini Park", 13.73, 100.542, "Nature"],
  ["Bangkok", "Yaowarat Road", 13.74, 100.51, "Food"],
  ["Bangkok", "Siam Square", 13.745, 100.534, "Shopping"],
  ["Bangkok", "Bang Krachao", 13.69, 100.566, "Nature", true],
  ["Pattaya", "Sanctuary of Truth", 12.972, 100.889, "Culture"],
  ["Pattaya", "Jomtien Beach", 12.89, 100.875, "Beach"],
  ["Pattaya", "Wong Amat Beach", 12.96, 100.886, "Beach", true],
  ["Pattaya", "Pratumnak viewpoint", 12.92, 100.866, "Nature"],
  ["Pattaya", "Thepprasit Market", 12.91, 100.89, "Food", true],
  ["Pattaya", "Terminal 21 Pattaya", 12.95, 100.89, "Shopping"],
  ["Phuket", "Kata Beach", 7.819, 98.298, "Beach"],
  ["Phuket", "Phuket Old Town", 7.885, 98.389, "Culture"],
  ["Phuket", "Ao Yon Beach", 7.81, 98.397, "Beach", true],
  ["Phuket", "Karon viewpoint", 7.797, 98.302, "Nature"],
  ["Phuket", "Soi Romanee", 7.886, 98.39, "Culture", true],
  ["Phuket", "Chillva Market", 7.91, 98.37, "Food"],
  ["Phuket", "Nai Harn Beach", 7.775, 98.306, "Beach"],
  ["Phuket", "Rang Hill", 7.895, 98.38, "Nature", true],
  ["Ho Chi Minh City", "Ben Thanh Market", 10.772, 106.698, "Shopping"],
  ["Ho Chi Minh City", "Central Post Office", 10.78, 106.7, "Culture"],
  ["Ho Chi Minh City", "Ho Thi Ky food street", 10.766, 106.675, "Food", true],
  ["Ho Chi Minh City", "Tao Dan Park", 10.775, 106.691, "Nature"],
  ["Ho Chi Minh City", "Book Street", 10.78, 106.701, "Culture", true],
  ["Ho Chi Minh City", "Nguyen Hue walking street", 10.774, 106.703, "Food"],
  ["Da Nang", "My Khe Beach", 16.055, 108.247, "Beach"],
  ["Da Nang", "Marble Mountains", 16.003, 108.264, "Nature"],
  ["Da Nang", "Man Thai Beach", 16.09, 108.25, "Beach", true],
  ["Da Nang", "Con Market", 16.068, 108.214, "Food", true],
  ["Da Nang", "Dragon Bridge", 16.061, 108.228, "Culture"],
  ["Da Nang", "Han Market", 16.068, 108.225, "Shopping"],
  ["Hanoi", "Hoan Kiem Lake", 21.028, 105.852, "Nature"],
  ["Hanoi", "Temple of Literature", 21.028, 105.836, "Culture"],
  ["Hanoi", "Truc Bach Lake", 21.046, 105.84, "Nature", true],
  ["Hanoi", "Chau Long Market", 21.045, 105.843, "Food", true],
  ["Hanoi", "Dong Xuan Market", 21.038, 105.85, "Shopping"],
  ["Hanoi", "Old Quarter", 21.034, 105.85, "Food"],
];
export function parseRequest(text: string) {
  const country = (Object.keys(destinations) as Country[]).find((c) =>
    [c, ...destinations[c]].some((x) => text.toLowerCase().includes(x.toLowerCase())),
  );
  return {
    country,
    days: Number(text.match(/(\d+)\s*-?\s*days?\b/i)?.[1]),
    cities: country
      ? destinations[country]
          .filter((x) => text.toLowerCase().includes(x.toLowerCase()))
          .sort(
            (a, b) =>
              text.toLowerCase().indexOf(a.toLowerCase()) -
              text.toLowerCase().indexOf(b.toLowerCase()),
          )
      : [],
    preferences: vibes.filter((v) => text.toLowerCase().includes(v.toLowerCase())),
  };
}
function rank(p: Place, prefs: string[]) {
  return Number(prefs.includes(p[4])) + Number(p[5] && prefs.includes("Hidden gems"));
}
function activity(p: Place, day: number, time: string): Item {
  return {
    ...empty,
    day,
    until: day,
    time,
    type: p[4] === "Food" ? "Food" : "Activity",
    title: p[1],
    from: p[1] + ", " + p[0],
    fromPin: [p[2], p[3]],
  };
}
export function buildPlan(
  country: Country,
  cities: string[],
  start: string,
  days: number,
  people: number,
  budget: number,
  prefs: string[],
  pace: number,
  order?: number[],
): Trip {
  const items: Item[] = [];
  const used = new Set<string>();
  for (let day = 0; day < days; day++) {
    const index = Math.floor((day * cities.length) / days),
      city = cities[index];
    const transfer = day > 0 && Math.floor(((day - 1) * cities.length) / days) !== index;
    if (transfer)
      items.push({
        ...empty,
        type: "Transport",
        day,
        until: day,
        from: cities[index - 1],
        to: city,
        title: "Transfer to " + city,
        notes: "Confirm travel time and transport.",
      });
    const options = (order ? order.map(id => places[id]) : places)
      .filter((p) => p[0] === city && !used.has(p[1]))
      ;
    if (!order) options.sort((a, b) => rank(b, prefs) - rank(a, prefs));
    const times = transfer ? ["16:00"] : ["09:00", "13:00", "16:00"].slice(0, pace);
    // Leave two alternatives per city and spread visits across the remaining days.
    const remainingDays = Math.ceil(((index + 1) * days) / cities.length) - day;
    const slots = Math.min(times.length, Math.ceil((options.length - 2) / remainingDays));
    if (slots <= 0)
      items.push({ ...empty, day, until: day, title: "Free time in " + city, from: city });
    options.slice(0, Math.max(0, slots)).forEach((p, i) => {
      used.add(p[1]);
      items.push(activity(p, day, times[i]));
    });
  }
  return {
    ...blank,
    id: crypto.randomUUID(),
    name: country + " · " + cities.join(" / "),
    start,
    days,
    people,
    budget,
    preferences: prefs,
    items: items.map((i) => ({ ...i, id: crypto.randomUUID() })),
    notes:
      "Suggested route. Check opening hours, dates and transfers. Add your flights, hotels and actual costs before travelling.",
  };
}
function km(a: Point, b: Point) {
  const r = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a[0] - b[0]) * r) / 2) ** 2 +
            Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((a[1] - b[1]) * r) / 2) ** 2,
        ),
      ),
    )
  );
}
export function nearby(trip: Trip, plans: Item[]) {
  const anchor = [...plans]
    .reverse()
    .find((i) => i.fromPin || locate(i.from) || i.toPin || locate(i.to));
  if (!anchor) return;
  const point = anchor.toPin ?? locate(anchor.to) ?? anchor.fromPin ?? locate(anchor.from);
  if (!point) return;
  const time =
    ["10:30", "12:00", "14:30", "17:00", "18:30"].find(
      (t) => t > (anchor.end || anchor.time) && !plans.some((i) => i.time === t),
    ) ?? "10:30";
  const choices = places
    .filter(
      (p) =>
        !trip.items.some(
          (i) => i.title === p[1] || i.from === p[1] || i.from.startsWith(p[1] + ", "),
        ),
    )
    .map((p) => ({
      item: activity(p, anchor.day, time),
      hidden: p[5],
      tag: p[4],
      distance: km(point, [p[2], p[3]]),
      score: rank(p, trip.preferences ?? []),
    }))
    .filter((x) => x.distance < 40)
    .sort((a, b) => b.score - a.score || a.distance - b.distance)
    .slice(0, 3);
  return { choices, origin: anchor.to || anchor.from };
}
