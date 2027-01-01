import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { firstName } from "../../first-name";
import { cleanTraveller, type Traveller } from "../../traveller";
import { supabase } from "../testers/store";

const production = process.env.NODE_ENV === "production";
const file = ".stayday/travellers.json";
const local = (): Record<string, Traveller> =>
  existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
function keep(all: Record<string, Traveller>) {
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(all), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
type Login = {
  app_metadata?: { traveller?: unknown };
  user_metadata?: { full_name?: unknown; name?: unknown };
};
/**
 * The details on a login. Until they save their own, the name is the one from Google. After that
 * it is whatever they chose, even if they left it empty.
 */
export function detailsOn(user: Login): Traveller {
  const kept = user.app_metadata?.traveller;
  const details = cleanTraveller(kept);
  const { full_name, name } = user.user_metadata ?? {};
  return kept ? details : { ...details, name: firstName(full_name || name) };
}
export const localDetails = (id: string) => cleanTraveller(local()[id]);
export async function travellerDetails(id: string): Promise<Traveller> {
  if (!production) return localDetails(id);
  return detailsOn(await (await supabase("/auth/v1/admin/users/" + id)).json());
}
/**
 * Kept with the login itself, where only the server can write, so they go when the account does
 * and signing in with Google again doesn't replace them.
 */
export async function saveDetails(id: string, details: Traveller) {
  if (!production) return keep({ ...local(), [id]: details });
  await supabase("/auth/v1/admin/users/" + id, "PUT", { app_metadata: { traveller: details } });
}
export function forgetDetails(id: string) {
  if (production || !existsSync(file)) return;
  const all = local();
  delete all[id];
  keep(all);
}
