import { randomInt, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import type { Role } from "../../account/session";
import { settings } from "../../gate";

/**
 * Logins for people trying the site before it opens. The live site keeps them with its other
 * accounts, marked where only the server can write, so nobody can turn a real account into one.
 */
export type Tester = {
  id: string;
  name: string;
  role: Role;
  username: string;
  off: boolean;
  created: string;
  lastSeen?: string;
};
const production = process.env.NODE_ENV === "production";
/** Nothing is ever sent to these addresses. They only stand in for a username. */
const domain = "@testers.ayaale.com";
export const isTesterEmail = (email: string) => email.endsWith(domain);
const file = ".stayday/testers.json";
type Local = Tester & { secret: string };
const scramble = (password: string, id: string) => scryptSync(password, id, 32).toString("hex");
const local = (): Local[] => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : []);
function saveLocal(rows: Local[]) {
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(rows), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
export async function supabase(path: string, method = "GET", body?: object) {
  const key = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error("Missing account storage");
  const response = await fetch(url + path, {
    method,
    headers: {
      apikey: key,
      ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error("Account storage response " + response.status);
  return response;
}
type Login = {
  id: string;
  email?: string;
  created_at?: string;
  last_sign_in_at?: string;
  banned_until?: string;
  app_metadata?: { tester?: { name?: unknown; role?: unknown } };
};
/** The tester behind a login, or null for everyone else's. */
function fromLogin(u: Login | undefined): Tester | null {
  const mark = u?.app_metadata?.tester;
  if (!u?.email || !mark || !isTesterEmail(u.email)) return null;
  if (mark.role !== "hotel" && mark.role !== "traveller") return null;
  return {
    id: u.id,
    name: String(mark.name ?? "").slice(0, 60),
    role: mark.role,
    username: u.email.slice(0, -domain.length),
    off: Date.parse(u.banned_until ?? "") > Date.now(),
    created: u.created_at ?? "",
    lastSeen: u.last_sign_in_at,
  };
}
const strip = ({ secret, ...tester }: Local): Tester => (void secret, tester);

export async function testers(): Promise<Tester[]> {
  if (!production) return local().map(strip);
  const found: Tester[] = [];
  for (let page = 1; ; page++) {
    const { users } = await (
      await supabase(`/auth/v1/admin/users?page=${page}&per_page=200`)
    ).json();
    if (!Array.isArray(users)) throw Error("Invalid user list");
    for (const u of users) {
      const tester = fromLogin(u);
      if (tester) found.push(tester);
    }
    if (users.length < 200) return found;
  }
}
export async function findTester(id: string) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;
  if (!production)
    return (
      local()
        .map(strip)
        .find((t) => t.id === id) ?? null
    );
  return fromLogin(await (await supabase("/auth/v1/admin/users/" + id)).json());
}
// No letters or numbers that are easily mistaken for each other.
const letters = "abcdefghjkmnpqrstuvwxyz23456789";
const newPassword = () =>
  Array.from({ length: 3 }, () =>
    Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join(""),
  ).join("-");

/** Makes a login. The password is only ever shown now. */
export async function createTester(name: string, role: Role) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 16)
    .replace(/-$/, "");
  const username = (slug || role) + "-" + randomInt(1000, 10000);
  const password = newPassword();
  if (!production) {
    const id = randomUUID();
    const tester = { id, name, role, username, off: false, created: new Date().toISOString() };
    saveLocal([{ ...tester, secret: scramble(password, id) }, ...local()]);
    return { tester, password };
  }
  const response = await supabase("/auth/v1/admin/users", "POST", {
    email: username + domain,
    password,
    email_confirm: true,
    user_metadata: { name: name + " (tester)" },
    app_metadata: { tester: { name, role } },
  });
  const tester = fromLogin(await response.json());
  if (!tester) throw Error("Login not created");
  return { tester, password };
}
export async function resetPassword(id: string) {
  const password = newPassword();
  if (production) await supabase("/auth/v1/admin/users/" + id, "PUT", { password });
  else saveLocal(local().map((t) => (t.id === id ? { ...t, secret: scramble(password, id) } : t)));
  return password;
}
export async function setTesterOff(id: string, off: boolean) {
  recent.delete(id);
  if (production)
    await supabase("/auth/v1/admin/users/" + id, "PUT", { ban_duration: off ? "87600h" : "none" });
  else saveLocal(local().map((t) => (t.id === id ? { ...t, off } : t)));
}
/** Removes the login. The database removes its trips with it. */
export async function deleteLogin(id: string) {
  recent.delete(id);
  if (production)
    await supabase("/auth/v1/admin/users/" + id, "DELETE").catch((e: Error) => {
      // Already gone, such as when a removal is tried again.
      if (!e.message.endsWith(" 404")) throw e;
    });
  else {
    saveLocal(local().filter((t) => t.id !== id));
    rmSync(".stayday/trips/" + id + ".json", { force: true });
  }
}
/** Checks a username and password. */
export async function checkTester(username: string, password: string): Promise<Tester | null> {
  if (!/^[a-z0-9-]{3,40}$/.test(username) || !password || password.length > 100) return null;
  if (!production) {
    const row = local().find((t) => t.username === username);
    if (!row || row.off) return null;
    const given = Buffer.from(scramble(password, row.id));
    return timingSafeEqual(given, Buffer.from(row.secret)) ? strip(row) : null;
  }
  const key = process.env.SUPABASE_SECRET_KEY,
    url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error("Missing account storage");
  const response = await fetch(url + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email: username + domain, password }),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (response.status >= 500) throw Error("Sign-in unavailable");
  if (!response.ok) return null;
  const tester = fromLogin((await response.json()).user);
  return tester && !tester.off ? tester : null;
}
/** Test logins stop working the moment the site opens. This computer is always for testing. */
export async function testingOpen() {
  return !production || !!(await settings())?.locked;
}
// A page asks several times, so the answer is kept for a few seconds.
const recent = new Map<string, { until: number; answer: Promise<boolean> }>();
export function testerActive(id: string) {
  const known = recent.get(id);
  if (known && known.until > Date.now()) return known.answer;
  if (recent.size > 200) recent.clear();
  const answer = (async () => {
    const [open, tester] = await Promise.all([testingOpen(), findTester(id)]);
    return open && !!tester && !tester.off;
  })().catch(() => false);
  recent.set(id, { until: Date.now() + 5000, answer });
  return answer;
}
