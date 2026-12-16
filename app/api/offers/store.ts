import { inventory } from "./database";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import type { Hotel } from "../../card";
import { seed } from "./seed";
const production = process.env.NODE_ENV === "production";
const file = ".stayday/offers.json";
// Existing local inventory belongs to the original hotel account.
type StoredOffer = Hotel & { accountId?: string };
const hotelId = "original-hotel";
export const assigned = (h: StoredOffer, owner: string | null) =>
  (h.accountId ?? hotelId) === owner;
export function save(rows: StoredOffer[]) {
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(rows));
  renameSync(file + ".tmp", file);
}
export async function read(): Promise<StoredOffer[]> {
  if (production) return (await inventory()).map((r) => r.payload);
  if (!existsSync(file)) save(seed(Date.now()));
  return JSON.parse(readFileSync(file, "utf8"));
}
