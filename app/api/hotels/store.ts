import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { supabase } from "../testers/store";
export type HotelAccount = {
  id: string;
  email: string | null;
  approved: boolean;
  created_at: string;
  /** Only on this computer. The live site asks declinedHotels. */
  declined?: boolean;
  /** Only on this computer too. The live site asks hotelReviews. */
  submitted_at?: string | null;
  decline_reason?: string | null;
};
/** How far a partner has got with being checked. */
export type Review = { submitted: boolean; reason: string };
// The password login belongs to the site owner, so it never waits for approval.
export const originalHotel = "original-hotel";
const file = ".stayday/hotels.json";
const production = process.env.NODE_ENV === "production";
export const hotelIdOK = (id: unknown): id is string =>
  typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);

async function db(path: string, body?: object, prefer = "", method = body ? "POST" : "GET") {
  const key = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error("Missing hotel storage");
  const res = await fetch(url + "/rest/v1/" + path, {
    method,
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
/** Records a hotel at sign-in, and says if it is new. A known hotel keeps its approval. */
export async function registerHotel(id: string, email: string) {
  if (production) {
    const added = await db(
      "ayaale_hotel_accounts?on_conflict=id",
      { id, email },
      "resolution=ignore-duplicates,",
    );
    return Array.isArray(added) && added.length > 0;
  }
  const rows = await hotelAccounts();
  if (rows.some((r) => r.id === id)) return false;
  saveLocal([{ ...blank(id), email }, ...rows]);
  return true;
}
/** Whether a hotel still has an account. Sessions on other devices outlive a deleted one. */
export async function hotelExists(id: string) {
  return id === originalHotel || (await hotelAccounts()).some((r) => r.id === id);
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
/**
 * Registrations that were turned down, or null until the database has the column for it.
 * It is asked for separately, so approvals keep working without it.
 */
export async function declinedHotels(): Promise<Set<string> | null> {
  try {
    const rows: { id: string }[] = production
      ? await db("ayaale_hotel_accounts?select=id&declined=is.true")
      : (await hotelAccounts()).filter((r) => r.declined);
    return new Set(rows.map((r) => r.id));
  } catch {
    return null;
  }
}
/**
 * Who has asked to be checked, and why anyone was turned down, or null until the database has
 * the columns for it.
 */
export async function hotelReviews(): Promise<Map<string, Review> | null> {
  try {
    const rows: Pick<HotelAccount, "id" | "submitted_at" | "decline_reason">[] = production
      ? await db(
          "ayaale_hotel_accounts?select=id,submitted_at,decline_reason" +
            "&or=(submitted_at.not.is.null,decline_reason.not.is.null)",
        )
      : await hotelAccounts();
    return new Map(
      rows.map((r) => [r.id, { submitted: !!r.submitted_at, reason: r.decline_reason ?? "" }]),
    );
  } catch {
    return null;
  }
}
/** Asks for a partner to be checked. False if it was already asked, or is approved. */
export async function submitHotel(id: string) {
  const asked = { submitted_at: new Date().toISOString(), declined: false, decline_reason: null };
  if (production) {
    const changed = await db(
      `ayaale_hotel_accounts?id=eq.${encodeURIComponent(id)}&approved=is.false&submitted_at=is.null`,
      asked,
      "",
      "PATCH",
    );
    return Array.isArray(changed) && changed.length > 0;
  }
  const rows = await hotelAccounts();
  const row = rows.find((r) => r.id === id);
  if (!row || row.approved || row.submitted_at) return false;
  Object.assign(row, asked);
  saveLocal(rows);
  return true;
}
/** Turns a registration down, so it can be sent again, or moves it back to waiting. */
export async function setDeclined(id: string, declined: boolean, reason = "") {
  const review = {
    submitted_at: declined ? null : new Date().toISOString(),
    decline_reason: (declined && reason) || null,
  };
  if (production) {
    await db(
      "ayaale_hotel_accounts?on_conflict=id",
      { id, declined, ...((await hotelReviews()) && review) },
      "resolution=merge-duplicates,",
    );
    return;
  }
  const rows = await hotelAccounts();
  const row = rows.find((r) => r.id === id);
  if (row) Object.assign(row, { declined, ...review });
  else rows.unshift({ ...blank(id), declined, ...review });
  saveLocal(rows);
}
export async function approvedHotels() {
  const rows = await hotelAccounts();
  return new Set([originalHotel, ...rows.filter((r) => r.approved).map((r) => r.id)]);
}
/** Forgets a hotel's account and profile. Its offers are removed first, on their own. */
export async function removeHotel(id: string) {
  if (!hotelIdOK(id) || id === originalHotel) throw Error("Invalid hotel");
  if (production) {
    await supabase("/rest/v1/ayaale_hotel_profiles?owner=eq." + id, "DELETE");
    await supabase("/rest/v1/ayaale_hotel_accounts?id=eq." + id, "DELETE");
    return;
  }
  rmSync(".stayday/profile-" + id + ".json", { force: true });
  saveLocal((await hotelAccounts()).filter((r) => r.id !== id));
}
