import { kinds } from "./card";
import { stayPlans } from "./meal-badge";
import { datesOK } from "./offer-dates";

export const areas = ["All offers", "Beach", "Hill country", "City"];
export const sorts = ["Recommended", "Ending soon", "Lowest price", "Biggest discount"];
const choices = {
  type: ["All", ...kinds],
  meal: ["", ...stayPlans.map((plan) => plan.value)],
  area: areas,
  sort: sorts,
};
/** How many offers phones show at first, and how many each "Show more" adds. */
export const pageSize = 12;
const defaults = {
  type: "All",
  meal: "",
  area: "All offers",
  sort: "Ending soon",
  q: "",
  /** "weekend", or the first and last day, such as 2027-01-15_2027-01-17. */
  dates: "",
  /** How many people are going. */
  guests: "",
  show: String(pageSize),
};
export type Filters = typeof defaults;

/** Reads the offer filters from the page address. Anything unknown falls back to the default. */
export function readFilters(params: Pick<URLSearchParams, "get">): Filters {
  const pick = (key: keyof typeof choices) => {
    const value = params.get(key);
    return value !== null && choices[key].includes(value) ? value : defaults[key];
  };
  const type = pick("type");
  const show = params.get("show") ?? "";
  const dates = params.get("dates") ?? "";
  const guests = params.get("guests") ?? "";
  return {
    type,
    meal: type === "Stays" ? pick("meal") : "",
    area: pick("area"),
    sort: pick("sort"),
    q: (params.get("q") ?? "").slice(0, 100),
    dates: datesOK(dates) ? dates : defaults.dates,
    guests: /^[1-9]\d{0,2}$/.test(guests) ? guests : defaults.guests,
    show: /^[1-9]\d{0,3}$/.test(show) ? show : defaults.show,
  };
}

/**
 * Adds the changed filters to an address, leaving out defaults and keeping everything else.
 * A changed list starts again from its first offers.
 */
export function withFilters(href: string, changes: Partial<Filters> & { district?: string[] }) {
  const url = new URL(href);
  const { district, ...rest } = { show: defaults.show, ...changes };
  for (const [key, value] of Object.entries(rest)) {
    if (value === defaults[key as keyof Filters]) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  if (district) {
    url.searchParams.delete("district");
    for (const name of district) url.searchParams.append("district", name);
  }
  return url.href;
}
