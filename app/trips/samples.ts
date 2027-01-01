import { foundation, generateDay } from "./discovery";
import { shift } from "./model";
export const samples = [
  {
    name: "Galle & Unawatuna",
    image: "galle-unawatuna-beach",
    stops: ["galle"],
    days: 2,
    party: "Couple",
    people: 2,
    budget: 45000,
    mode: "Car",
    preferences: ["Beaches", "Food"],
    offset: 7,
  },
  {
    name: "Kandy, Nuwara Eliya & Ella",
    image: "ella-nine-arch-bridge",
    stops: ["kandy", "nuwara-eliya", "ella"],
    days: 6,
    party: "Family",
    people: 4,
    budget: 230000,
    mode: "Van",
    preferences: ["Nature", "Family", "Waterfalls"],
    offset: 21,
  },
  {
    name: "Dambulla & Sigiriya",
    image: "dambulla-dambulla-cave-temple",
    stops: ["dambulla", "sigiriya"],
    days: 4,
    party: "Solo",
    people: 1,
    budget: 65000,
    mode: "Bus",
    preferences: ["Culture", "Temples", "Nature"],
    offset: 42,
  },
];
export function makeSample(
  s: (typeof samples)[number],
  catalogue?: import("../map/catalogue").Catalogue,
  start?: string,
) {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });
  const trip = foundation(
    { origin: "colombo", stops: s.stops, party: s.party, mode: s.mode, pace: 2, request: "" },
    start ?? shift(today, s.offset),
    s.days,
    s.people,
    s.budget,
    s.preferences,
  );
  trip.name = s.name;
  trip.sample = true;
  trip.draft = true;
  for (let day = 0; day < trip.days; day++)
    trip.items = generateDay(trip, day, "", undefined, [], true, catalogue);
  return trip;
}
