import type { Hotel } from "./card";
import { stayPlan } from "./meal-badge";
import { knownPlaces } from "./offer-locations";
import { plain } from "./plain";
import { soldLabel, suits } from "./offer-sold";

// Words that say nothing about which offer is wanted.
const filler = new Set(
  "a an and any at best do for from good in me my near nearby of offer offers on or place places sri lanka deal deals the to where with".split(
    " ",
  ),
);
// Everyday words, and what they mean here. "#" marks an offer type.
const meanings = new Map(
  Object.entries({
    hotel: "#stays",
    hostel: "#stays",
    motel: "#stays",
    guesthouse: "#stays",
    homestay: "#stays",
    accommodation: "#stays",
    accomodation: "#stays",
    lodging: "#stays",
    restaurant: "#dining",
    food: "#dining",
    meal: "#dining",
    eat: "#dining",
    eating: "#dining",
    activity: "#dayouts",
    activities: "#dayouts",
    thing: "#dayouts",
    excursion: "#dayouts",
    trip: "#dayouts",
    sightseeing: "#dayouts",
    sea: "ocean",
    ocean: "sea",
    seaside: "beach",
    seafront: "beach",
    beachfront: "beach",
    coast: "beach",
    coastal: "beach",
    mountain: "hill",
    swim: "pool",
    swimming: "pool",
    surfing: "surf",
    hike: "walk",
    hiking: "walk",
    trek: "walk",
    trekking: "walk",
    pax: "guest",
    people: "guest",
    person: "guest",
    barbecue: "bbq",
    barbeque: "bbq",
    mt: "mount",
  }),
);
// Words worth correcting besides place and venue names. "Dining" and "dinner" are left out:
// they are one letter from "diving" and "diver".
const common = "hotel restaurant accommodation breakfast brunch buffet seafood massage".split(" ");
const places = new Set(knownPlaces().flatMap((name) => [...plain(name).split(" "), joined(name)]));

function joined(text: string) {
  return plain(text).replaceAll(" ", "");
}
/** Evens out spellings that sound alike, such as Kandy and Candy, or Bentota and Benthota. */
const sound = (word: string) =>
  word
    .replaceAll("ph", "f")
    .replace(/([tdkgbp])h/g, "$1")
    .replaceAll("c", "k")
    .replaceAll("v", "w")
    .replaceAll("y", "i")
    .replaceAll("ee", "i")
    .replaceAll("oo", "u")
    .replace(/(.)\1+/g, "$1");

/** Counts letters added, missing, changed or swapped with their neighbour. */
export function distance(a: string, b: string) {
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

/** The closest names to a misspelt word. Empty when nothing is close enough. */
export function closest(word: string, names: Set<string>) {
  if (word.length < 4) return [];
  const heard = sound(word);
  const limit = heard.length < 8 ? 1 : 2;
  let best = limit + 1;
  let found: string[] = [];
  for (const name of names) {
    if (name.length < 4 || Math.abs(name.length - word.length) > 3) continue;
    const other = sound(name);
    if (other[0] !== heard[0]) continue;
    // Prefer the exact spelling when two names sound equally close.
    const score = distance(heard, other) + distance(word, name) / 100;
    if (Math.floor(score) > limit || score > best) continue;
    if (score < best) found = [];
    best = score;
    found.push(name);
  }
  return found;
}

function details(h: Hotel) {
  const kind = h.kind ?? "Stays";
  const fields = [
    kind,
    h.name,
    h.city,
    h.district ?? "",
    h.category,
    h.room,
    h.meal,
    stayPlan(h)?.label ?? "",
    h.sold ? soldLabel(h) + " " + h.sold.by + " group" : "",
  ];
  return [
    "",
    ...fields.map(plain),
    joined(h.city),
    joined(h.district ?? ""),
    "#" + joined(kind),
  ].join("|");
}

/** Takes the size of a group out of a search, as in "villa for 8" or "10 pax". */
export function party(text: string) {
  const size =
    /\b(\d{1,3})\s*(?:pax|guests?|people|persons?|adults?|travell?ers?|friends)\b|\b(?:for|group of)\s+(\d{1,3})\b(?!\s*(?:days?|nights?))/i;
  const found = size.exec(text);
  return {
    guests: Number(found?.[1] ?? found?.[2] ?? 0),
    // "People" may still follow, as in "for 8 friends", and says nothing more.
    rest: found ? text.replace(found[0], " ") : text,
  };
}

/**
 * Finds the offers that fit every word typed, or null when there is nothing to search for.
 * Spelling is only corrected for words that match no offer and are not a real place, so
 * Matara never turns into Matale.
 */
export function searchOffers(text: string, offers: Hotel[]): Set<string> | null {
  const { guests, rest } = party(text);
  const words = plain(rest.replace(/\b(b\s*&\s*b|bnb)\b/gi, "bed breakfast"))
    .split(" ")
    .filter((word) => word && !filler.has(word));
  if (!words.length && !guests) return null;
  const rows = offers.filter((h) => suits(h, guests)).map((h) => ({ id: h.id, text: details(h) }));
  if (!words.length) return new Set(rows.map((row) => row.id));
  // Short words and names must start a word, so Galle skips Kegalle and "eat" skips "retreat".
  const starts = (row: string, word: string) =>
    row.includes("|" + word) || row.includes(" " + word);
  const matching = (options: string[]) =>
    rows.filter((row) =>
      options.some((option) =>
        option.length < 4 || places.has(option) || meanings.has(option)
          ? starts(row.text, option)
          : row.text.includes(option),
      ),
    );
  let names: Set<string> | undefined;
  const results = words.map((word) => {
    const single = word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
    const options = (item: string) => [item, meanings.get(item) ?? item];
    const direct = matching([word, ...options(single), ...options(word)]);
    if (direct.length || places.has(word) || meanings.has(single)) return direct;
    names ??= new Set([
      ...common,
      ...offers.flatMap((h) => [
        ...plain(h.city + " " + (h.district ?? "")).split(" "),
        joined(h.city),
        ...plain(h.name)
          .split(" ")
          .filter((part) => part.length > 5),
      ]),
    ]);
    return matching(closest(single, names).flatMap(options));
  });
  return new Set(
    results.reduce((kept, next) => kept.filter((row) => next.includes(row))).map((row) => row.id),
  );
}
