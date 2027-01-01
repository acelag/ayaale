import {
  existsSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { localDetails } from "../account/details";
import { declinedHotels, hotelAccounts, originalHotel, type HotelAccount } from "../hotels/store";
import { logoAddress } from "../hotel-logo/logos";
import { cleanTraveller } from "../../traveller";
import { read } from "../offers/store";
import { isTesterEmail } from "../testers/store";
import { uuid } from "../trips/store";
import { localTesting } from "../../local-testing";

type Login = {
  id: string;
  email?: string;
  created_at?: string;
  email_confirmed_at?: string;
  last_sign_in_at?: string;
  app_metadata?: { traveller?: unknown };
  user_metadata?: { full_name?: unknown; name?: unknown };
};
type Profile = { owner: string; name?: string; city?: string; district?: string; logo?: string };
type PlanOwner = { user_id: string; collaborators?: string[] };
type Listing = { accountId?: string; sample?: boolean };
export type Account = {
  id: string;
  name: string;
  email: string;
  /** A traveller's own number, if they gave one. */
  phone: string;
  location: string;
  logo?: string;
  hotel: boolean;
  traveller: boolean;
  admin: boolean;
  approved?: boolean;
  declined?: boolean;
  joined?: string;
  lastSeen?: string;
  confirmed?: boolean;
  offers: number;
  /** Whether it can be deleted here. Test logins are removed under Testers. */
  deletable: boolean;
  tester: boolean;
};
const localFile = ".stayday/local-logins.json";
function localLogins(): Login[] {
  return existsSync(localFile) ? JSON.parse(readFileSync(localFile, "utf8")) : [];
}
// Local testing must never grant access to the production Auth directory.
export function rememberLocalLogin(user: Login) {
  if (process.env.NODE_ENV === "production") return;
  const all = localLogins().filter((row) => row.id !== user.id);
  const { id, email, created_at, last_sign_in_at, email_confirmed_at } = user;
  all.push({ id, email, created_at, last_sign_in_at, email_confirmed_at });
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(localFile + ".tmp", JSON.stringify(all), { mode: 0o600 });
  renameSync(localFile + ".tmp", localFile);
}

export const localEmail = (id: string) => localLogins().find((row) => row.id === id)?.email ?? "";
export function forgetLocalLogin(id: string) {
  const all = localLogins();
  if (process.env.NODE_ENV === "production" || !all.some((row) => row.id === id)) return;
  writeFileSync(localFile, JSON.stringify(all.filter((row) => row.id !== id)), { mode: 0o600 });
}

async function request(path: string) {
  const key = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error("Missing account storage");
  const r = await fetch(url + path, {
    headers: { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}) },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw Error("Could not load accounts");
  return r;
}
async function logins() {
  const users: Login[] = [];
  for (let page = 1; ; page++) {
    const response = await request("/auth/v1/admin/users?page=" + page + "&per_page=200");
    const data = await response.json();
    if (!Array.isArray(data.users)) throw Error("Invalid user list");
    users.push(...data.users);
    const total = Number(response.headers.get("x-total-count"));
    if (!data.users.length || (total ? users.length >= total : data.users.length < 200))
      return users;
  }
}
async function rows<T>(query: string) {
  const all: T[] = [];
  for (;;) {
    const response = await request("/rest/v1/" + query + "&limit=500&offset=" + all.length);
    const items = await response.json();
    if (!Array.isArray(items)) throw Error("Invalid account records");
    all.push(...items);
    if (items.length < 500) return all;
  }
}
/** Each part is read on its own, so one failure doesn't hide the others. */
async function sources() {
  if (process.env.NODE_ENV === "production")
    return Promise.allSettled([
      logins(),
      rows<HotelAccount>("ayaale_hotel_accounts?select=id,email,approved,created_at&order=id"),
      rows<Profile>(
        "ayaale_hotel_profiles?select=owner,name:profile->>name,city:profile->>city,district:profile->>district,logo:profile->>logo&order=owner",
      ),
      rows<Listing>(
        "ayaale_offer_store?select=accountId:payload->>accountId,sample:payload->sample&order=id",
      ),
      rows<PlanOwner>("ayaale_trips?select=user_id,collaborators&order=user_id"),
    ]);
  const files = existsSync(".stayday") ? readdirSync(".stayday") : [];
  const profiles = files.flatMap((file) => {
    const owner = /^profile-([a-zA-Z0-9_-]+)\.json$/.exec(file)?.[1];
    if (!owner) return [];
    const { name, city, district, logo } = JSON.parse(readFileSync(".stayday/" + file, "utf8"));
    return [{ owner, name, city, district, logo }];
  });
  const trips: PlanOwner[] = [];
  if (existsSync(".stayday/trips"))
    for (const file of readdirSync(".stayday/trips")) {
      const id = file.slice(0, -5);
      if (!file.endsWith(".json") || !uuid(id)) continue;
      const { collaborators } = JSON.parse(readFileSync(".stayday/trips/" + file, "utf8"));
      trips.push({ user_id: id, collaborators });
    }
  const users = localLogins();
  const test = "058ea343-293c-492a-9426-43c4532333f5";
  if (localTesting && !users.some((u) => u.id === test))
    users.push({ id: test, user_metadata: { name: "Test traveller" } });
  return Promise.allSettled([
    Promise.resolve(users.map((u) => ({ ...u, app_metadata: { traveller: localDetails(u.id) } }))),
    hotelAccounts(),
    Promise.resolve(profiles),
    read() as Promise<Listing[]>,
    Promise.resolve(trips),
  ]);
}
const parts = ["sign-ins", "partner approvals", "business profiles", "offers", "trips"] as const;
export type Part = (typeof parts)[number];

export async function directory() {
  const [results, declined] = await Promise.all([sources(), declinedHotels()]);
  const missing = parts.filter((_, i) => results[i].status === "rejected");
  if (missing.length === parts.length) throw Error("Could not load accounts");
  const rowsOf = <T>(r: PromiseSettledResult<T[]>) => (r.status === "fulfilled" ? r.value : []);
  const users = rowsOf(results[0]),
    hotels = rowsOf(results[1]),
    profiles = rowsOf(results[2]),
    listings = rowsOf(results[3]),
    trips = rowsOf(results[4]);
  // Without the full list of hotels, an account that isn't one can't be called a traveller.
  const allHotels =
    !missing.includes("partner approvals") && !missing.includes("business profiles");
  const byId = new Map<string, Account>();
  function account(id: string) {
    let user = byId.get(id);
    if (!user) {
      user = {
        id,
        name: "",
        email: "",
        phone: "",
        location: "",
        offers: 0,
        hotel: false,
        traveller: false,
        admin: false,
        deletable: uuid(id),
        tester: false,
      };
      byId.set(id, user);
    }
    return user;
  }
  for (const u of users) {
    const details = cleanTraveller(u.app_metadata?.traveller);
    const name = details.name || u.user_metadata?.full_name || u.user_metadata?.name;
    Object.assign(account(u.id), {
      name: typeof name === "string" ? name.slice(0, 120) : "",
      email: u.email || "",
      phone: details.phone,
      joined: u.created_at,
      lastSeen: u.last_sign_in_at,
      confirmed: u.email ? !!u.email_confirmed_at : undefined,
    });
  }
  for (const h of hotels) {
    const row = account(h.id);
    row.hotel = true;
    row.approved = h.approved;
    row.declined = !h.approved && !!declined?.has(h.id);
    row.email ||= h.email || "";
    row.joined ||= h.created_at;
  }
  for (const p of profiles) {
    const row = account(p.owner);
    row.hotel = true;
    row.name = p.name || row.name;
    row.location = [p.city, p.district].filter(Boolean).join(" · ");
    row.logo = logoAddress(p.logo);
  }
  for (const offer of listings) {
    const row = account(offer.accountId || originalHotel);
    row.hotel = true;
    if (!offer.sample) row.offers++;
  }
  if (process.env.AYAALE_OWNER || localTesting || byId.has(originalHotel)) {
    const original = account(originalHotel);
    original.hotel = true;
    original.approved = true;
    original.name ||= "Original partner login";
  }
  for (const trip of trips) {
    account(trip.user_id).traveller = true;
    for (const id of trip.collaborators ?? []) if (byId.has(id)) account(id).traveller = true;
  }
  for (const row of byId.values()) {
    if (!row.hotel && allHotels) row.traveller = true;
    row.tester = isTesterEmail(row.email);
    if (row.tester) row.deletable = false;
    row.name ||= row.hotel ? "Unnamed partner" : row.traveller ? "Traveller" : "Unnamed account";
  }
  const admin = account("site-super-admin");
  admin.admin = true;
  admin.name = "Super Admin";
  const accounts = Array.from(byId.values()).sort(
    (a, b) => (b.joined || "").localeCompare(a.joined || "") || a.name.localeCompare(b.name),
  );
  return { users: accounts, missing };
}
