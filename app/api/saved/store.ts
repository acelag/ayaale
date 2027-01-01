import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { firstName } from "../../first-name";
import { supabase } from "../testers/store";

const production = process.env.NODE_ENV === "production";
const file = ".stayday/saved.json";
export const mostSaved = 200;
/** Offer ids, tidied, or null if they can't be right. */
export function cleanIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > mostSaved) return null;
  if (!value.every((id) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id))) return null;
  return [...new Set<string>(value)];
}
const local = (): Record<string, string[]> =>
  existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
function keep(all: Record<string, string[]>) {
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(all));
  renameSync(file + ".tmp", file);
}
/**
 * The offers an account has saved, and what to call its owner. The offers live with the login itself, where only the server can
 * write, so they go when the account does.
 */
export async function savedOffers(id: string): Promise<{ ids: string[]; name: string }> {
  if (!production) return { ids: local()[id] ?? [], name: "" };
  const user = await (await supabase("/auth/v1/admin/users/" + id)).json();
  const { full_name, name } = user.user_metadata ?? {};
  return { ids: cleanIds(user.app_metadata?.saved) ?? [], name: firstName(full_name || name) };
}
export async function saveOffers(id: string, ids: string[]) {
  if (!production) return keep({ ...local(), [id]: ids });
  // Adds to what is there, such as how the person signs in, and changes nothing else.
  await supabase("/auth/v1/admin/users/" + id, "PUT", { app_metadata: { saved: ids } });
}
export function forgetSaved(id: string) {
  if (production || !existsSync(file)) return;
  const all = local();
  delete all[id];
  keep(all);
}
