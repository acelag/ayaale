import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";

type Row = { digest: string; member_id: string; expires_at: string };
const file = ".stayday/member-sessions.json";
const hash = (key: string) => createHash("sha256").update(key).digest("hex");

async function query(method: string, filter: string, row?: Row): Promise<Row[]> {
  const key = process.env.SUPABASE_SECRET_KEY!;
  const res = await fetch(
    process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/ayaale_member_sessions?" + filter,
    {
      method,
      headers: {
        apikey: key,
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: row ? JSON.stringify(row) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!res.ok) throw Error("Session storage unavailable");
  return res.json();
}
function local(): Row[] {
  const rows: Row[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  return rows.filter((r) => Date.parse(r.expires_at) > Date.now());
}
function save(rows: Row[]) {
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(rows), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
export async function issue(id: string, seconds: number) {
  const key = randomBytes(32).toString("base64url");
  const row = {
    digest: hash(key),
    member_id: id,
    expires_at: new Date(Date.now() + seconds * 1000).toISOString(),
  };
  if (process.env.NODE_ENV === "production") {
    await query("POST", "", row);
    if (Math.random() < 0.05) await query("DELETE", "expires_at=lt.now").catch(() => {});
  } else save([...local(), row]);
  return key;
}
// DELETE RETURNING makes a password setup ticket single-use, even on simultaneous submissions.
export async function device(id: string, key: string, consume = false) {
  const digest = hash(key);
  if (process.env.NODE_ENV === "production") {
    const rows = await query(
      consume ? "DELETE" : "GET",
      "digest=eq." + digest + "&member_id=eq." + id + "&expires_at=gt.now",
    );
    return rows.length === 1;
  }
  const rows = local();
  const match = rows.find((r) => r.digest === digest && r.member_id === id);
  if (consume && match) save(rows.filter((r) => r !== match));
  return !!match;
}
export async function revokeAll(id: string) {
  if (process.env.NODE_ENV === "production") await query("DELETE", "member_id=eq." + id);
  else save(local().filter((r) => r.member_id !== id));
}
