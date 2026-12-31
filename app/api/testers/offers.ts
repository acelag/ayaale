import type { Hotel } from "../../card";
import type { Contact } from "../../contact";

const day = 86400000;
const photo = (name: string) => "https://ayaale.com/map/" + name + ".webp";
type Draft = Omit<Hotel, "id" | "expires" | "starts"> & {
  /** Days until its last day, counting today as 0. */
  ends: number;
  starts?: number;
};
const beach = {
  name: "Test Bay Hotel",
  city: "Unawatuna",
  district: "Galle",
  category: "Beach",
  image: photo("galle-unawatuna-beach"),
};
const hills = {
  city: "Nuwara Eliya",
  district: "Nuwara Eliya",
  category: "Hill country",
  image: photo("nuwara-eliya-gregory-lake"),
};
const ella = {
  city: "Ella",
  district: "Badulla",
  category: "Hill country",
  image: photo("ella-nine-arch-bridge"),
};
const city = {
  city: "Colombo",
  district: "Colombo",
  category: "City",
  image: photo("colombo-galle-face-green"),
};
/** One of every kind of offer a hotel can make, and of every state it can be in. */
const drafts: Draft[] = [
  // Rooms
  {
    ...beach,
    kind: "Stays",
    room: "Ocean view room",
    meal: "Breakfast included",
    rate: 28000,
    discount: 20,
    ends: 30,
  },
  {
    ...beach,
    kind: "Stays",
    room: "Family room",
    meal: "Half board",
    rate: 42000,
    discount: 15,
    ends: 2,
    terms: { capacity: 4 },
  },
  {
    ...beach,
    kind: "Stays",
    room: "Weekday room, no Fridays or Saturdays",
    meal: "Room only",
    rate: 22000,
    discount: 35,
    ends: 45,
    terms: { weekdays: [5, 6] },
  },
  {
    ...beach,
    kind: "Stays",
    room: "Suite, starts in 3 days",
    meal: "Full board",
    rate: 60000,
    discount: 25,
    starts: 3,
    ends: 40,
  },
  {
    ...beach,
    kind: "Stays",
    room: "Paused room",
    meal: "Breakfast included",
    rate: 25000,
    discount: 10,
    ends: 30,
    enabled: false,
  },
  {
    ...beach,
    kind: "Stays",
    room: "Room that ended yesterday",
    meal: "Breakfast included",
    rate: 25000,
    discount: 10,
    ends: -1,
  },
  // Whole villas, for different group sizes
  {
    ...hills,
    name: "Test Hill Bungalow",
    kind: "Stays",
    room: "Two-bedroom bungalow",
    meal: "Room only",
    rate: 38000,
    discount: 20,
    ends: 30,
    sold: { by: "villa", guests: 4 },
  },
  {
    ...beach,
    name: "Test Lagoon Villa",
    kind: "Stays",
    room: "Four-bedroom pool villa",
    meal: "Breakfast included",
    rate: 95000,
    discount: 25,
    ends: 30,
    sold: { by: "villa", guests: 10 },
  },
  {
    ...hills,
    name: "Test Grand Estate",
    kind: "Stays",
    room: "Eight-bedroom estate with a cook",
    meal: "Half board",
    rate: 180000,
    discount: 30,
    ends: 60,
    sold: { by: "villa", guests: 20 },
  },
  // Packages with a stay
  {
    ...ella,
    name: "Test Ella Lodge",
    kind: "Stays",
    room: "Ella for two: hike and stay",
    meal: "Half board",
    rate: 45000,
    discount: 20,
    ends: 30,
    sold: { by: "package", guests: 2, nights: 1 },
  },
  {
    ...ella,
    name: "Test Ella Lodge",
    kind: "Stays",
    room: "Group adventure weekend",
    meal: "Full board",
    rate: 190000,
    discount: 25,
    ends: 45,
    sold: { by: "package", guests: 10, nights: 1 },
  },
  {
    ...beach,
    name: "Test Bay Hotel",
    kind: "Stays",
    room: "Company getaway by the beach",
    meal: "Full board",
    rate: 620000,
    discount: 30,
    ends: 60,
    sold: { by: "package", guests: 20, nights: 2 },
  },
  // Restaurants
  {
    ...city,
    name: "Test Spice Kitchen",
    kind: "Dining",
    room: "Sunday lunch buffet",
    meal: "Rice and curry buffet lunch",
    rate: 6500,
    discount: 20,
    ends: 30,
    terms: { opens: "12:00", closes: "15:00", duration: 90 },
  },
  {
    ...city,
    name: "Test Spice Kitchen",
    kind: "Dining",
    room: "Dinner table for ten",
    meal: "Set seafood dinner",
    rate: 75000,
    discount: 25,
    ends: 30,
    sold: { by: "package", guests: 10 },
  },
  // Day outs
  {
    ...beach,
    name: "Test Bay Hotel",
    kind: "Day Outs",
    room: "Pool day",
    meal: "Lunch and pool access",
    rate: 9000,
    discount: 30,
    ends: 30,
  },
  {
    ...ella,
    name: "Test Ella Lodge",
    kind: "Day Outs",
    room: "Group day out",
    meal: "Guided hike, lunch and tea",
    rate: 60000,
    discount: 20,
    ends: 30,
    sold: { by: "package", guests: 10 },
    terms: { min: 6 },
  },
];
/** The last minute of a day in Sri Lanka, so many days from now. */
const endOf = (now: number, days: number) => {
  const today = new Date(now + 19800000).toISOString().slice(0, 10);
  return Date.parse(today + "T23:59:00+05:30") + days * day;
};
export function testOffers(accountId: string, contact: Contact | undefined, now = Date.now()) {
  return drafts.map(({ ends, starts, ...draft }) => ({
    enabled: true,
    ...draft,
    id: crypto.randomUUID(),
    accountId,
    contact,
    test: true,
    starts: starts === undefined ? 0 : endOf(now, starts - 1) + 60000,
    expires: endOf(now, ends),
  }));
}
