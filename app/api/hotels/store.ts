import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { hotelProfile } from "../hotel-profile/store";
export type HotelAccount = {
  id: string;
  email: string | null;
  approved: boolean;
  created_at: string;
};
// The password login belongs to the site owner, so it never waits for approval.
export const originalHotel = "original-hotel";
const file = ".stayday/hotels.json";
const production = process.env.NODE_ENV === "production";
export const hotelIdOK = (id: unknown): id is string =>
  typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);

async function db(path: string, body?: object, prefer = "") {
  const key = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error("Missing hotel storage");
  const res = await fetch(url + "/rest/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: key,
      ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      "Content-Type": "application/json",
      Prefer: prefer + "return=representation",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error("Hotel storage response " + res.status);
  return res.json();
}
export async function hotelAccounts(): Promise<HotelAccount[]> {
  if (production)
    return db("ayaale_hotel_accounts?select=id,email,approved,created_at&order=created_at.desc,id");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
}
function saveLocal(rows: HotelAccount[]) {
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(rows), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
const blank = (id: string) => ({
  id,
  email: null,
  approved: false,
  created_at: new Date().toISOString(),
});
/** Records a hotel at sign-in. A known hotel keeps its approval. */
export async function registerHotel(id: string, email: string) {
  if (production) {
    await db(
      "ayaale_hotel_accounts?on_conflict=id",
      { id, email },
      "resolution=ignore-duplicates,",
    );
    return;
  }
  const rows = await hotelAccounts();
  if (!rows.some((r) => r.id === id)) saveLocal([{ ...blank(id), email }, ...rows]);
}
export async function setApproval(id: string, approved: boolean) {
  if (production) {
    await db(
      "ayaale_hotel_accounts?on_conflict=id",
      { id, approved },
      "resolution=merge-duplicates,",
    );
    return;
  }
  const rows = await hotelAccounts();
  const row = rows.find((r) => r.id === id);
  if (row) row.approved = approved;
  else rows.unshift({ ...blank(id), approved });
  saveLocal(rows);
}
export async function approvedHotels() {
  const rows = await hotelAccounts();
  return new Set([originalHotel, ...rows.filter((r) => r.approved).map((r) => r.id)]);
}
export async function hotelNames(ids: string[]): Promise<Map<string, string>> {
  if (production) {
    const rows: { owner: string; name: string | null }[] = await db(
      "ayaale_hotel_profiles?select=owner,name:profile->>name",
    );
    return new Map(rows.flatMap((r) => (r.name ? [[r.owner, r.name]] : [])));
  }
  const names = new Map<string, string>();
  for (const id of ids) {
    const profile = await hotelProfile(id);
    if (profile?.name) names.set(id, profile.name);
  }
  return names;
}
