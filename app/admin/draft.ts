import type { Hotel } from "../card";

/** An offer someone was still writing, kept in their browser until it is saved or discarded. */
export type Kept = {
  draft: Hotel;
  /** What the offer looked like before, to notice if it has changed since. */
  before: string;
  photo: boolean;
  at: number;
};
const week = 7 * 86400000;
const key = (account: string) => "ayaale.offer." + account;
/** Guest views change by themselves, so they don't count as a change. */
export const face = (h: Hotel) => JSON.stringify({ ...h, views: undefined });

/** Says whether the browser could keep it. */
export function keepDraft(account: string, kept: Omit<Kept, "at">) {
  try {
    localStorage.setItem(key(account), JSON.stringify({ ...kept, at: Date.now() }));
    return true;
  } catch {
    return false;
  }
}
export function forgetDraft(account: string) {
  try {
    localStorage.removeItem(key(account));
  } catch {}
}
export function keptDraft(account: string): Kept | null {
  try {
    const kept: Kept | null = JSON.parse(localStorage.getItem(key(account)) ?? "null");
    if (typeof kept?.draft?.id !== "string" || !(kept.at > Date.now() - week)) return null;
    return kept;
  } catch {
    return null;
  }
}
/** A new offer like this one. Dates that have passed are left to be chosen again. */
export function copyOf(h: Hotel, contact: Hotel["contact"], now: number): Hotel {
  const { views, sample, test, ...rest } = h;
  void views;
  void test;
  return {
    ...rest,
    id: "",
    enabled: true,
    starts: h.starts && h.starts > now ? h.starts : 0,
    expires: h.expires > now ? h.expires : 0,
    // A sample's number was never this hotel's.
    contact: sample ? contact : (h.contact ?? contact),
  };
}
