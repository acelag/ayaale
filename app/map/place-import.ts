import { parse } from "csv-parse/sync";
import { createHash, randomUUID } from "node:crypto";
import { districts } from "../offer-locations";
import { categories, inBounds, type Place } from "./place";
import { readVisit } from "./visit";
import { duplicate } from "./place-review";

const required = ["name", "town", "district", "category", "lat", "lng"];
const fields = [
  ...required,
  "description",
  "source",
  "aliases",
  "si",
  "ta",
  "opens",
  "closes",
  "last",
  "duration",
  "local",
  "foreign",
  "child",
  "foreignChild",
  "foreignCurrency",
  "entryNotApplicable",
  "parkingFee",
  "parking",
  "tips",
  "best",
  "season",
];
export function parsePlaces(text: string) {
  let rows: string[][];
  try {
    rows = parse(text, {
      bom: true,
      trim: true,
      skip_empty_lines: true,
      max_record_size: 16000,
      to: 502,
    });
  } catch {
    throw Error("Invalid CSV. Check quoted fields and the number of columns on each row.");
  }
  const headers = rows.shift()?.map((h) => h.trim()) ?? [];
  if (!rows.length || rows.length > 500) throw Error("Include 1–500 places per CSV.");
  if (
    new Set(headers).size !== headers.length ||
    headers.some((h) => !fields.includes(h)) ||
    required.some((h) => !headers.includes(h))
  )
    throw Error("Use the CSV template headers. Required columns are " + required.join(", ") + ".");
  return rows.map((row) =>
    Object.fromEntries(headers.map((h, i) => [h, row[i].trim()])),
  ) as ImportRow[];
}

type ImportRow = Record<"name" | "town" | "district" | "category" | "lat" | "lng", string> &
  Record<string, string | undefined>;
export function prepareImport(input: ImportRow[], existing: Place[]) {
  const ready: Place[] = [];
  const report = input.map((record, i) => {
    const { name, town, description = "" } = record;
    const district = districts.find((d) => d.toLowerCase() === record.district.toLowerCase());
    const category = categories.find((c) => c.toLowerCase() === record.category.toLowerCase());
    const lat = Number(record.lat),
      lng = Number(record.lng);
    const row = { row: i + 1, name, town, district: record.district };
    if (!name || name.length > 100 || !town || town.length > 80 || description.length > 800)
      return { ...row, issue: "Check name, town and guide length" };
    if (!district || !category) return { ...row, issue: "Unknown district or category" };
    if (!inBounds(lat, lng)) return { ...row, issue: "Coordinates outside Sri Lanka" };
    const f = new FormData();
    for (const [k, v] of Object.entries(record))
      if (v !== undefined && fields.includes(k)) f.set(k, v);
    let visit;
    try {
      visit = readVisit(f);
    } catch (e) {
      return { ...row, issue: e instanceof Error ? e.message : "Invalid details" };
    }
    const place: Place = {
      name,
      town,
      district,
      category,
      lat,
      lng,
      description,
      visit,
      photo: false,
      published: false,
      id:
        "csv-" +
        createHash("sha256")
          .update(JSON.stringify([district, town, name, lat, lng]))
          .digest("hex")
          .slice(0, 32),
      revision: randomUUID(),
    };
    const all = [...existing, ...ready];
    const match = duplicate(place, all);
    const same = all.find((p) => p.id === place.id);
    if (same || match)
      return {
        ...row,
        issue: same ? "Already imported" : match!.reason + " · " + match!.place.name,
      };
    ready.push(place);
    return { ...row, issue: "" };
  });
  const token = createHash("sha256")
    .update(JSON.stringify([input, report]))
    .digest("hex");
  return { ready, report, token };
}
