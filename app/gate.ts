import { localTesting, unlocked } from "./local-testing";
import type { Progress } from "./roadmap";
import type { Banners } from "./banners";
import { screenFor, type Screen } from "./screens";
import type { SeoConfig } from "./seo";
import { member } from "./account/session";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
export type Settings = {
  progress?: Progress | null;
  banners?: Banners | null;
  seo?: SeoConfig | null;
  snowfall?: boolean;
  /** The page visitors see while the site is locked. */
  screen?: string | null;
  locked: boolean;
  digest: string | null;
  revision: string;
};
const file = ".stayday/settings.json";
export const initial: Settings = { locked: false, digest: null, revision: "initial" };
export function hash(value: string) {
  const key = process.env.AYAALE_KEY;
  if (!key) throw Error("Access key not configured");
  return createHmac("sha256", key).update(value).digest("hex");
}
export function matches(a: string, b?: string | null) {
  return !!b && /^[a-f0-9]{64}$/.test(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
async function store(data?: Partial<Settings>): Promise<Settings> {
  if (process.env.NODE_ENV !== "production") {
    const current = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : initial;
    if (data) {
      mkdirSync(".stayday", { recursive: true });
      writeFileSync(file + ".tmp", JSON.stringify({ ...current, ...data }));
      renameSync(file + ".tmp", file);
    }
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : initial;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw Error("Missing storage configuration");
  const res = await fetch(url + "/rest/v1/ayaale_access_settings?id=eq.1", {
    method: data ? "PATCH" : "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
    headers: {
      apikey: key,
      ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) throw Error("Settings response " + res.status);
  const [row] = await res.json();
  if (typeof row?.locked !== "boolean" || !row.revision) throw Error("Missing settings");
  return row;
}
export async function settings() {
  try {
    return await store();
  } catch (e) {
    console.error("Access settings unavailable", e instanceof Error ? e.message : "");
    return null;
  }
}
export async function saveProgress(progress: Progress) {
  await store({ progress });
}
export async function saveBanners(banners: Banners) {
  await store({ banners });
}
export async function saveSeo(seo: SeoConfig) {
  return store({ seo });
}
export async function saveSnowfall(snowfall: boolean) {
  return (await store({ snowfall })).snowfall === snowfall;
}
export async function saveSettings(locked: boolean, pin: string, screen?: Screen) {
  const current = await store();
  return store({
    locked,
    digest: pin ? hash("pin:" + pin) : current.digest,
    revision: randomUUID(),
    // Only sent when it changes, so the rest still saves before the database has a place for it.
    ...(screen && screen !== screenFor(current.screen) && { screen }),
  });
}
export type Role = "hotel" | "super" | "guest";
export const cookieName = (role: Role) => (role === "guest" ? "ayaale-access" : "ayaale-admin");
export function token(role: Role, revision: string, expires: number) {
  const version =
    role === "super"
      ? process.env.AYAALE_SUPER_ADMIN
      : role === "hotel"
        ? process.env.AYAALE_OWNER
        : revision;
  return (
    expires +
    "." +
    hash((localTesting ? "local-test:" : "") + JSON.stringify([role, version, expires]))
  );
}
export async function hotelAccount() {
  const user = await member();
  if (user) return user.role === "hotel" ? user.value : null;
  return (await legacySession("hotel")) ? "original-hotel" : null;
}
export async function session(role: Role, revision = "") {
  return role === "hotel" ? !!(await hotelAccount()) : legacySession(role, revision);
}
async function legacySession(role: Role, revision = "") {
  const raw = (await cookies()).get(cookieName(role))?.value;
  if (localTesting && role === "guest") return unlocked(raw);
  if (!raw || !process.env.AYAALE_KEY) return false;
  const [expiry, signature] = raw.split(".");
  return (
    Number(expiry) > Date.now() &&
    matches(token(role, revision, Number(expiry)).split(".")[1], signature)
  );
}
export async function allowed(s: Settings | null) {
  return (
    (await session("super")) ||
    // Testers skip the PIN.
    (!!s && (!s.locked || (await session("guest", s.revision)) || (await testing())))
  );
}
export const testing = async () => !!(await member())?.tester;
