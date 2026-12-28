import type { Hotel } from "./card";

export const stayPlans = [
  {
    value: "Room only",
    label: "Room Only",
    description: "Accommodation only. Meals are not included.",
    icon: "M3 19V5m18 14v-7a3 3 0 0 0-3-3h-7v6M3 15h18M8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  },
  {
    value: "Breakfast included",
    label: "Bed & Breakfast",
    description: "Accommodation and breakfast each morning.",
    icon: "M3 9h14v4a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 10h2a3 3 0 0 1 0 6h-3M7 3v3m5-3v3M3 22h16",
  },
  {
    value: "Half board",
    label: "Half Board",
    description:
      "Breakfast and one other main meal each day. Confirm lunch or dinner with the hotel.",
    icon: "M3 3v6a3 3 0 0 0 6 0V3M6 3v18M19 21V3q-5 3-5 11h5",
  },
  {
    value: "Full board",
    label: "Full Board",
    description: "Breakfast, lunch and dinner each day.",
    icon: "M2 18h20M4 18a8 8 0 1 1 16 0M12 10V6M10 6h4M4 21h16",
  },
  {
    value: "All inclusive",
    label: "All Inclusive",
    description:
      "Meals, selected drinks and extras. Confirm included items and serving times with the hotel.",
    icon: "M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z",
  },
].map((plan) => ({ ...plan, color: "white" }));

export function stayPlan(offer: Hotel) {
  if (offer.kind && offer.kind !== "Stays") return;
  const value = offer.meal.trim().toLowerCase();
  return stayPlans.find(
    (plan) => plan.value.toLowerCase() === value || plan.label.toLowerCase() === value,
  );
}

const meals = [
  {
    label: "Breakfast",
    pattern: /\bbreakfast\b/i,
    color: "#ffe398",
    icon: "M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 3v4M3 8l3 3M21 8l-3 3",
  },
  {
    label: "Brunch",
    pattern: /\bbrunch\b/i,
    color: "#ffd0b2",
    icon: "M3 10h14v5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM17 11h2a3 3 0 0 1 0 6h-2M7 3v3m5-3v3",
  },
  {
    label: "Lunch",
    pattern: /\blunch\b/i,
    color: "#bdf3d6",
    icon: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  },
  {
    label: "Dinner",
    pattern: /\bdinner\b/i,
    color: "#c9dcff",
    icon: "M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14ZM17 3v6m-3-3h6",
  },
  {
    label: "High tea",
    pattern: /\b(?:high|afternoon)[ -]+tea\b/i,
    color: "#ecd5ff",
    icon: "M3 9h14a9 9 0 0 1-7 9 9 9 0 0 1-7-9ZM17 10h2a3 3 0 0 1 0 6h-5M3 21h16M10 3v9m-2 0h4v3H8z",
  },
];

export function mealType(offer: Hotel) {
  if (offer.kind !== "Dining") return stayPlan(offer) ?? null;
  const matches = meals.filter(({ pattern }) => pattern.test(offer.room + " " + offer.meal));
  return matches.length === 1 ? matches[0] : null;
}

export default function MealBadge({ offer, white = false }: { offer: Hotel; white?: boolean }) {
  const type = mealType(offer);
  if (!type) return null;
  const { label, color, icon } = type;
  return (
    <span className="meal-badge" style={{ backgroundColor: white ? "white" : color }}>
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={icon} />
      </svg>
      {label}
    </span>
  );
}
