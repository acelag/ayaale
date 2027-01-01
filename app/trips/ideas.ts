import type { Hotel } from "../card";
import type { Catalogue, Destination } from "../map/catalogue";
import { nearbyOffers } from "../map/nearby";
import type { Place } from "../map/place";
import { visitFits } from "../map/visit";
import { quote, restriction } from "../offer-terms";
import { packageNights } from "../offer-sold";
import { buildItem, clashes, kindOf, nightsFrom, suggestTime, type Addition } from "./additions";
import { transit } from "./discovery";
import { empty, shift, type Item, type Trip } from "./model";
import { locate } from "./route-points";
import { city, km } from "./sri-lanka";
import type { Near } from "./where";

/** What someone wants to add. "Travel" is filled in, the others are searched for. */
export const wants = ["See", "Eat", "Stay", "Travel"] as const;
export type Want = (typeof wants)[number];
const types = { See: "Activity", Eat: "Food", Stay: "Stay" } as const;

export type Idea = {
  key: string;
  title: string;
  about: string;
  /** In a straight line. Left out when it isn't known where the day is spent. */
  km?: number;
  photo?: string;
  offer?: Hotel;
  addition: Addition;
};
export const away = (km: number) => (km < 1.5 ? "Nearby" : "About " + Math.round(km) + " km away");

const isFood = (s: Destination) => s.tags.split(" ")[0] === "Food";
/** A sight from the catalogue, in the form the map adds to trips. */
const asPlace = (s: Destination): Place => ({
  id: s.id,
  name: s.title,
  town: city(s.area).name,
  area: s.area,
  district: "",
  category: isFood(s) ? "Food" : s.tags.split(" ")[0],
  description: "",
  lat: s.pin[0],
  lng: s.pin[1],
  visit: s.visit,
  published: true,
  photo: false,
  revision: "",
});
function sight(s: Destination, near?: Near): Idea {
  const fee = s.visit?.entryNotApplicable
    ? ""
    : s.unknownFee
      ? "Entry fee not known"
      : s.fee
        ? "LKR " + s.fee.toLocaleString("en-US") + " each"
        : "Free entry";
  return {
    key: s.id,
    title: s.title,
    about: [isFood(s) ? "Food" : s.tags.split(" ")[0], isFood(s) ? "" : fee]
      .filter(Boolean)
      .join(" · "),
    km: near && km(near.pin, s.pin),
    photo: s.photo,
    addition: { place: asPlace(s) },
  };
}
const planned = (t: Trip, s: Destination) =>
  t.items.some((i) => i.spot === s.id || i.title === s.title);

/** As far as people go for a day out, and where to look first. */
const reach = 60;
export const close = 30;
/** A few sights for the day, each with a time it fits. Those close by come first. */
export function ideasFor(
  trip: Trip,
  day: number,
  near: Near,
  catalogue: Catalogue,
  count = 3,
): (Idea & { item: Item })[] {
  const liked = (trip.preferences ?? []).join(" ").toLowerCase();
  const found: (Idea & { item: Item })[] = [];
  const sights = catalogue
    .filter((s) => !isFood(s) && !planned(trip, s) && visitFits(s.visit, shift(trip.start, day)))
    .map((s) => ({ s, far: km(near.pin, s.pin) }))
    .filter(({ far }) => far <= reach)
    .map(({ s, far }) => ({
      s,
      far,
      score:
        far +
        (far > close ? 100 : 0) -
        (s.photo ? 2 : 0) -
        6 * s.tags.split(" ").filter((tag) => liked.includes(tag.toLowerCase())).length,
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 12);
  // Days spent in the same town start from different ideas.
  const local = sights.filter(({ far }) => far <= close);
  const pool = local.length >= count ? local : sights;
  const turn = pool.length > count ? (day * count) % pool.length : 0;
  for (const { s } of [...pool.slice(turn), ...pool.slice(0, turn)]) {
    if (found.length === count) break;
    const idea = sight(s, near);
    const item = itemFor(trip, idea.addition, day);
    if (!clashes(trip, item).length) found.push({ ...idea, item });
  }
  return found;
}

/** The plan that adding something makes, at the first time it fits. */
export function itemFor(trip: Trip, addition: Addition, day: number, nights = 1): Item {
  const stay = kindOf(addition) === "Stay";
  return buildItem(trip, addition, {
    day,
    nights: stay ? (addition.offer && packageNights(addition.offer)) || nights : 0,
    time: stay ? "14:00" : suggestTime(trip, addition, day),
  });
}

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f’']/g, "");
/** Offers and places to choose from. Without a search, only those close by. */
export function search(
  trip: Trip,
  day: number,
  want: Exclude<Want, "Travel">,
  query: string,
  {
    near,
    offers,
    catalogue,
    now,
    nights = 1,
  }: { near?: Near; offers: Hotel[]; catalogue: Catalogue; now: number; nights?: number },
): Idea[] {
  const asked = words(query).split(/\s+/).filter(Boolean);
  const named = (text: string) => asked.every((w) => words(text).includes(w));
  const date = shift(trip.start, day);
  const room = nightsFrom(trip, day);
  const fits = offers.filter((h) => {
    if (kindOf({ offer: h }) !== types[want] || h.expires <= now) return false;
    if (trip.items.some((i) => i.offerId === h.id && i.day === day)) return false;
    const stay = want === "Stay" ? packageNights(h) || nights : 1;
    return (
      (want !== "Stay" || stay <= room) &&
      !restriction(h, trip.people, date, stay) &&
      named([h.name, h.room, h.meal, h.city, h.district, h.category].join(" "))
    );
  });
  const distances = new Map(
    near
      ? nearbyOffers({ lat: near.pin[0], lng: near.pin[1] }, fits, 500).map((n) => [
          n.offer.id,
          n.km,
        ])
      : [],
  );
  const deals = fits.map((h): Idea => {
    const stay = packageNights(h) || nights;
    return {
      key: h.id,
      title: h.name.trim(),
      about: [
        h.discount + "% off",
        "LKR " +
          quote(h, trip.people, want === "Stay" ? stay : 1).total.toLocaleString("en-US") +
          (want === "Stay" ? " for " + stay + (stay === 1 ? " night" : " nights") : ""),
        h.city.trim(),
      ].join(" · "),
      km: distances.get(h.id),
      photo: h.image || undefined,
      offer: h,
      addition: { offer: h },
    };
  });
  const sights =
    want === "Stay"
      ? []
      : catalogue
          .filter(
            (s) =>
              isFood(s) === (want === "Eat") &&
              !planned(trip, s) &&
              visitFits(s.visit, date) &&
              named([s.title, s.tags, city(s.area).name].join(" ")),
          )
          .map((s) => sight(s, near));
  return [...deals, ...sights]
    .filter((i) => asked.length || !near || (i.km !== undefined && i.km <= reach))
    .sort((a, b) => (a.km ?? 999) - (b.km ?? 999) || a.title.localeCompare(b.title))
    .slice(0, 8);
}

/** Something of the traveller's own. The name is enough, and the rest can wait. */
export function ownItem(
  trip: Trip,
  day: number,
  want: Exclude<Want, "Travel">,
  title: string,
  near?: Near,
  nights = 1,
): Item {
  const stay = want === "Stay";
  const item = near
    ? itemFor(
        trip,
        {
          place: {
            ...asPlaceNear(near),
            name: title,
            category: want === "Eat" ? "Food" : "Other",
          },
        },
        day,
      )
    : undefined;
  return {
    ...empty,
    id: crypto.randomUUID(),
    type: types[want],
    title: title.trim(),
    day,
    until: stay ? day + nights : day,
    time: stay ? "14:00" : (item?.time ?? (want === "Eat" ? "12:30" : "09:00")),
    end: stay ? "11:00" : "",
    from: near?.name ?? "",
  };
}
const asPlaceNear = (near: Near): Place => ({
  id: "",
  name: "",
  town: near.name,
  district: "",
  category: "Other",
  description: "",
  lat: near.pin[0],
  lng: near.pin[1],
  published: true,
  photo: false,
  revision: "",
});

/** A journey, with a rough time and cost when both ends are known. */
export function journey(
  trip: Trip,
  day: number,
  { from, to, time, mode }: { from: string; to: string; time: string; mode: string },
): Item {
  const a = locate(from),
    b = locate(to);
  const leg = a && b ? transit(a, b, mode, trip.people) : undefined;
  const end = leg && Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + leg.duration;
  return {
    ...empty,
    id: crypto.randomUUID(),
    type: "Transport",
    title: mode + " to " + to.trim(),
    day,
    until: day,
    time,
    end:
      end && end < 1440
        ? String(Math.floor(end / 60)).padStart(2, "0") + ":" + String(end % 60).padStart(2, "0")
        : "",
    from: from.trim(),
    to: to.trim(),
    cost: leg?.cost ?? 0,
    notes: leg ? "Approximate journey. Check route and connections." : "",
  };
}
