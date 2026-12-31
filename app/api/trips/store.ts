import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import type { Trip } from "../../trips/model";
import type { Team } from "../../trips/members-model";
export type Row = {
  user_id: string;
  revision: string | null;
  plans: Trip[];
  teams: Team[];
  collaborators: string[];
};
const dir = ".stayday/trips";
export const uuid = (v: unknown): v is string =>
  typeof v === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
function local(id: string): Row {
  const path = dir + "/" + id + ".json";
  return {
    plans: [],
    revision: null,
    teams: [],
    collaborators: [],
    ...(existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {}),
    user_id: id,
  };
}
async function db(query: string, row?: Row): Promise<Row[]> {
  const key = process.env.SUPABASE_SECRET_KEY!;
  const r = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/ayaale_trips" + query, {
    method: !row ? "GET" : query ? "PATCH" : "POST",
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
  });
  if (r.status === 409) return [];
  if (!r.ok) throw Error();
  return r.json();
}
export async function rows(id: string, includeShared = false) {
  if (!uuid(id)) throw Error();
  if (process.env.NODE_ENV !== "production") {
    const found = [local(id)];
    if (includeShared && existsSync(dir))
      for (const file of readdirSync(dir)) {
        const owner = file.slice(0, -5);
        if (file.endsWith(".json") && uuid(owner) && owner !== id) {
          const row = local(owner);
          if (row.collaborators.includes(id)) found.push(row);
        }
      }
    return found;
  }
  return db(
    includeShared
      ? "?or=(user_id.eq." + id + ",collaborators.cs.{" + id + "})"
      : "?user_id=eq." + id,
  );
}
/** Every trip that names someone: their own, those they joined, and those they have left. */
export async function rowsRemembering(id: string) {
  if (!uuid(id)) throw Error();
  if (process.env.NODE_ENV !== "production")
    return (existsSync(dir) ? readdirSync(dir) : [])
      .filter((file) => file.endsWith(".json") && uuid(file.slice(0, -5)))
      .map((file) => local(file.slice(0, -5)))
      .filter((row) => row.user_id === id || JSON.stringify(row.teams).includes(id));
  const left = JSON.stringify([{ board: { former: [{ id }] } }]);
  const [now, before] = await Promise.all([
    rows(id, true),
    db("?teams=cs." + encodeURIComponent(left)),
  ]);
  return [...now, ...before.filter((row) => !now.some((r) => r.user_id === row.user_id))];
}
export async function commit(row: Row) {
  const id = row.user_id;
  const next = {
    ...row,
    revision: crypto.randomUUID(),
    collaborators: Array.from(new Set(row.teams.flatMap((t) => t.members.map((m) => m.id)))),
  };
  if (process.env.NODE_ENV !== "production") {
    if (local(id).revision !== row.revision) return false;
    mkdirSync(dir, { recursive: true });
    const path = dir + "/" + id + ".json";
    writeFileSync(path + ".tmp", JSON.stringify(next), { mode: 0o600 });
    renameSync(path + ".tmp", path);
  } else if (
    !(await db(row.revision ? "?user_id=eq." + id + "&revision=eq." + row.revision : "", next))
      .length
  )
    return false;
  return next.revision;
}
