import { inventory, persist } from "./database";
import { offerStatus, published } from "../../offer-status";
import { approvedHotels, originalHotel } from "../hotels/store";
import { testingOpen } from "../testers/store";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync } from "node:fs";
import type { Hotel } from "../../card";
import { seed } from "./seed";
const production = process.env.NODE_ENV === "production";
const file = ".stayday/offers.json";
// Existing local inventory belongs to the original hotel account.
type StoredOffer = Hotel & { accountId?: string };
export const assigned = (h: StoredOffer, owner: string | null) =>
  (h.accountId ?? originalHotel) === owner;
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
/** The only list visitors may see: live offers from approved hotels. */
export async function publicOffers(now = Date.now()) {
  const [all, approved] = await Promise.all([read(), approvedHotels()]);
  // Testers' offers leave with the coming soon page.
  const rows = all.some((h) => h.test) && !(await testingOpen()) ? all.filter((h) => !h.test) : all;
  return (
    rows
      .filter((h) => published(h, now) && approved.has(h.accountId ?? originalHotel))
      // Whatever number a sample was saved with, visitors never get it.
      .map((h) => (h.sample ? { ...h, contact: undefined } : h))
  );
}
/** One of a hotel's own offers, whether or not visitors may see it, and why they can't. */
export async function ownOffer(id: string, owner: string | null, now = Date.now()) {
  const h = owner && (await read()).find((row) => row.id === id && assigned(row, owner));
  if (!h) return null;
  const status = offerStatus(h, now);
  const approved = (await approvedHotels()).has(owner);
  return { h, approved, hidden: approved && status === "Published" ? null : status };
}
export const coverPrefix = "/api/offers?cover=";
export const localCover = /^\/api\/offers\?cover=[a-f0-9-]{36}$/;
export const pathFor = (image: string) =>
  ".stayday/covers/" + image.slice(coverPrefix.length) + ".webp";
export function dropCover(image: string | undefined, rows: StoredOffer[]) {
  if (image && localCover.test(image) && !rows.some((h) => h.image === image))
    rmSync(pathFor(image), { force: true });
}
/** Permanently deletes any hotel's offer. Callers must check for a super admin. */
export async function removeOffer(id: string) {
  if (production) {
    const row = (await inventory()).find((r) => r.payload.id === id);
    return !!row && persist(id, row);
  }
  const rows = await read();
  const left = rows.filter((h) => h.id !== id);
  if (left.length === rows.length) return false;
  save(left);
  dropCover(rows.find((h) => h.id === id)?.image, left);
  return true;
}
/** Adds or removes several offers at once. Callers must check for a super admin. */
export async function addOffers(offers: StoredOffer[]) {
  if (production) {
    for (const h of offers) if (!(await persist(h.id, undefined, h))) throw Error("Not saved");
  } else save([...offers, ...(await read())]);
}
export async function removeOffersOf(accountId: string) {
  const mine = (await read()).filter((h) => h.accountId === accountId);
  for (const h of mine) await removeOffer(h.id);
  return mine.length;
}
