import { kandy } from "./kandy";
import { cities, spots } from "../trips/sri-lanka";
import { districtFor } from "../offer-locations";
import type { Place } from "./place";
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
const highlights: [string, string, string][] = [
  [
    "Sigiriya Rock Fortress",
    "Heritage",
    "Follow the garden paths to the foot of the rock and climb for views across the plains.",
  ],
  [
    "Nine Arch Bridge",
    "Heritage",
    "Look for the nine stone arches from a hillside viewpoint above the railway.",
  ],
  [
    "Galle Fort lighthouse",
    "Heritage",
    "Walk the ocean-facing ramparts and explore the lanes behind the lighthouse.",
  ],
  [
    "Temple of the Sacred Tooth Relic",
    "Temples",
    "Visit the temple complex beside Kandy Lake. Bring clothing that covers shoulders and knees.",
  ],
  [
    "Unawatuna Beach",
    "Beaches",
    "Spend an afternoon on the curved bay and explore the cafés along the shore.",
  ],
  [
    "Ravana Falls roadside view",
    "Waterfalls",
    "See the cascades from the roadside viewpoint on the route south from Ella.",
  ],
  ["Gregory Lake", "Nature", "Take a lakeside walk with views of the hills around Nuwara Eliya."],
  [
    "Galle Face Green",
    "Nature",
    "Join the evening promenade along Colombo’s seafront and watch the sunset.",
  ],
  [
    "Pettah Market",
    "Food",
    "Explore busy market streets and look for fresh fruit, spices and street snacks.",
  ],
  [
    "Dambulla Cave Temple",
    "Temples",
    "Climb to the cave shrines to see painted ceilings and Buddha statues.",
  ],
  [
    "Ruwanwelisaya",
    "Heritage",
    "Explore the grounds around the great white stupa in Anuradhapura’s sacred city.",
  ],
  [
    "Peradeniya Botanical Gardens",
    "Nature",
    "Walk the palm avenues and explore the gardens beside the Mahaweli River.",
  ],
  [
    "Pinnawala Open Zoo",
    "Wildlife",
    "Explore the animal enclosures and walking paths near Pinnawala.",
  ],
  [
    "Little Adam’s Peak",
    "Nature",
    "Follow the trail through tea country to a ridge overlooking Ella Gap.",
  ],
];
const seed: Place[] = highlights.map(([name, category, description]) => {
  const s = spots.find((p) => p.title === name)!;
  const town = cities.find((c) => c.id === s.area)!.name;
  return {
    id: s.id,
    name,
    town,
    district: districtFor(town),
    category,
    description,
    lat: s.pin[0],
    lng: s.pin[1],
    published: true,
    photo: false,
    revision: "seed",
  };
});
const local = process.env.NODE_ENV !== "production",
  file = ".stayday/places.json";
type Row = { id: string; payload: Place; cover?: string | null };
function read(): Row[] {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
}
async function db(query: string, body?: Row | Row[]): Promise<Row[]> {
  const key = process.env.SUPABASE_SECRET_KEY!;
  const r = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/ayaale_places?" + query, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: key,
      ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      "Content-Type": "application/json",
      Prefer: Array.isArray(body) ? "return=minimal" : "resolution=merge-duplicates,return=minimal",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error("Destination storage unavailable");
  return body ? [] : r.json();
}
export async function places() {
  const entries = new Map(seed.map((p) => [p.id, p]));
  const rows = local ? read() : await db("select=id,payload&order=id");
  for (const p of kandy) entries.set(p.id, p);
  for (const row of rows) entries.set(row.id, row.payload);
  return [...entries.values()];
}
export async function getPhoto(id: string) {
  const row = local
    ? read().find((r) => r.id === id)
    : (await db("select=cover&id=eq." + encodeURIComponent(id)))[0];
  return row?.cover;
}
export async function savePlace(payload: Place, cover?: string) {
  const id = payload.id;
  const row = { id, payload, cover: cover ?? (payload.photo ? await getPhoto(id) : null) };
  if (!local) {
    await db("on_conflict=id", row);
    return;
  }
  const rows = read().filter((r) => r.id !== id);
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify([...rows, row]));
  renameSync(file + ".tmp", file);
}

// Insert the whole batch together. Never overwrite an existing edit or photo.
export async function insertDrafts(drafts: Place[]) {
  const additions = drafts.map((payload) => ({ id: payload.id, payload, cover: null }));
  if (!local) {
    await db("", additions);
    return;
  }
  const rows = read();
  if (additions.some((a) => rows.some((r) => r.id === a.id))) throw Error("Duplicate import");
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify([...rows, ...additions]));
  renameSync(file + ".tmp", file);
}
