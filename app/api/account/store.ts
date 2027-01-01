import { forgetLocalLogin, localEmail } from "../users/directory";
import { hotelAccounts, removeHotel } from "../hotels/store";
import { hotelProfile } from "../hotel-profile/store";
import { read, removeOffersOf } from "../offers/store";
import { forgetSaved } from "../saved/store";
import { forgetDetails } from "./details";
import { deleteLogin, findTester, supabase } from "../testers/store";
import { commit, rows, rowsRemembering, uuid, type Row } from "../trips/store";

const production = process.env.NODE_ENV === "production";
export type Summary = {
  /** The address or test username, or empty if it can't be read just now. */
  email: string;
  trips: number;
  /** Own trips that other people can see. */
  shared: number;
  /** Other people's trips this account has joined. */
  joined: number;
  hotel: boolean;
  offers: number;
};
async function emailOf(id: string) {
  const tester = await findTester(id);
  if (tester) return tester.username;
  if (!production) return localEmail(id);
  const { email } = await (await supabase("/auth/v1/admin/users/" + id)).json();
  return typeof email === "string" ? email : "";
}
/** What an account holds, to show before it is deleted. */
export async function summary(id: string): Promise<Summary> {
  const [email, plans, offers, hotels, profile] = await Promise.all([
    emailOf(id).catch(() => ""),
    rows(id, true),
    read(),
    hotelAccounts(),
    hotelProfile(id),
  ]);
  const own = plans.find((r) => r.user_id === id);
  const mine = offers.filter((h) => h.accountId === id).length;
  return {
    email,
    trips: own?.plans.length ?? 0,
    shared: own?.teams.filter((t) => t.members.length).length ?? 0,
    joined: plans.filter((r) => r.user_id !== id).length,
    hotel: !!mine || !!profile || hotels.some((h) => h.id === id),
    offers: mine,
  };
}
/**
 * Takes someone out of another person's trip. Shared expenses stay, as the others still need
 * them to settle up, but no longer show who it was.
 */
export function leave(row: Row, id: string) {
  for (const t of row.teams) {
    t.members = t.members.filter((m) => m.id !== id);
    if (t.seen) delete t.seen[id];
    const b = t.board;
    if (!b) continue;
    b.votes = b.votes.filter((v) => v.user !== id);
    b.comments = b.comments.filter((c) => c.user !== id);
    for (const g of b.gear) if (g.assigned === id) g.assigned = "";
    const named =
      b.former.some((m) => m.id === id) ||
      b.events.some((e) => e.user === id) ||
      b.payments.some((p) => p.payer === id || p.people.includes(id));
    b.former = b.former.filter((m) => m.id !== id);
    if (named) b.former.push({ id, name: "Deleted account" });
  }
}
async function leaveTrips(id: string) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const others = (await rowsRemembering(id)).filter((r) => r.user_id !== id);
    let missed = false;
    for (const row of others) {
      const before = JSON.stringify(row.teams);
      leave(row, id);
      // Someone may save the same trip at this moment, so read it again and retry.
      if (JSON.stringify(row.teams) !== before && !(await commit(row))) missed = true;
    }
    if (!missed) return;
  }
  throw Error("Shared trips are busy");
}
/**
 * Deletes an account and everything in it. The login goes last, so if a step fails the person
 * can still sign in and try again. Each step can safely run twice.
 */
export async function deleteAccount(id: string) {
  if (!uuid(id)) throw Error("Invalid account");
  await removeOffersOf(id);
  const [hotels, profile] = await Promise.all([hotelAccounts(), hotelProfile(id)]);
  if (profile || hotels.some((h) => h.id === id)) await removeHotel(id);
  await leaveTrips(id);
  await deleteLogin(id);
  if (!production) forgetLocalLogin(id);
  forgetSaved(id);
  forgetDetails(id);
}
