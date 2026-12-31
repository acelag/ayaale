import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { cleanProfile, type Profile } from "../../hotel-profile";
export async function hotelProfile(owner: string, profile?: Profile): Promise<Profile | null> {
  if (!/^[a-zA-Z0-9_-]+$/.test(owner)) throw Error("Invalid owner");
  if (process.env.NODE_ENV !== "production") {
    const file = ".stayday/profile-" + owner + ".json";
    if (profile) {
      mkdirSync(".stayday", { recursive: true });
      writeFileSync(file + ".tmp", JSON.stringify(profile));
      renameSync(file + ".tmp", file);
    }
    return existsSync(file) ? cleanProfile(JSON.parse(readFileSync(file, "utf8"))) : null;
  }
  const key = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error("Missing profile storage");
  const response = await fetch(
    url +
      "/rest/v1/ayaale_hotel_profiles?" +
      (profile ? "on_conflict=owner" : "select=profile&owner=eq." + owner),
    {
      method: profile ? "POST" : "GET",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      headers: {
        apikey: key,
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: profile ? JSON.stringify({ owner, profile }) : undefined,
    },
  );
  if (!response.ok) throw Error("Profile storage unavailable");
  return cleanProfile((await response.json())[0]?.profile);
}
/** Profiles for several hotels at once, keyed by owner. Hotels without one are left out. */
export async function hotelProfiles(owners: string[]): Promise<Map<string, Profile>> {
  const found = new Map<string, Profile>();
  if (process.env.NODE_ENV !== "production") {
    for (const owner of owners) {
      const profile = await hotelProfile(owner);
      if (profile) found.set(owner, profile);
    }
    return found;
  }
  const key = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error("Missing profile storage");
  const response = await fetch(url + "/rest/v1/ayaale_hotel_profiles?select=owner,profile", {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    headers: { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}) },
  });
  if (!response.ok) throw Error("Profile storage unavailable");
  const wanted = new Set(owners);
  for (const row of (await response.json()) as { owner: string; profile: Partial<Profile> }[]) {
    const profile = wanted.has(row.owner) && cleanProfile(row.profile);
    if (profile) found.set(row.owner, profile);
  }
  return found;
}
/** Every hotel's logo, as saved. */
export async function hotelLogos(): Promise<string[]> {
  if (process.env.NODE_ENV !== "production")
    return (existsSync(".stayday") ? readdirSync(".stayday") : [])
      .filter((name) => /^profile-[a-zA-Z0-9_-]+\.json$/.test(name))
      .map((name) => JSON.parse(readFileSync(".stayday/" + name, "utf8")).logo)
      .filter(Boolean);
  const key = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error("Missing profile storage");
  const response = await fetch(
    url + "/rest/v1/ayaale_hotel_profiles?select=logo:profile->>logo&profile->>logo=not.is.null",
    {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      headers: {
        apikey: key,
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      },
    },
  );
  if (!response.ok) throw Error("Profile storage unavailable");
  return ((await response.json()) as { logo: string }[]).map((row) => row.logo);
}
