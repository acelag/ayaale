import { logoAddress } from "../hotel-logo/logos";
import { price } from "../../card";
import { hotelProfiles } from "../hotel-profile/store";
import { matchesVenue, type Profile } from "../../hotel-profile";
import { session } from "../../gate";
import { offerStatus, published } from "../../offer-status";
import { read, removeOffer, removeOffersOf } from "../offers/store";
import { isTesterEmail } from "../testers/store";
import { emailApproved, emailDeclined } from "./email";
import {
  declinedHotels,
  hotelAccounts,
  hotelIdOK,
  hotelReviews,
  originalHotel,
  removeHotel,
  setApproval,
  setDeclined,
} from "./store";
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (message: string, status: number) => reply({ message }, status);
async function overview() {
  const [accounts, offers, declined, reviews] = await Promise.all([
    hotelAccounts(),
    read(),
    declinedHotels(),
    hotelReviews(),
  ]);
  const known = new Set(accounts.map((a) => a.id));
  // Never hide a hotel that has offers but no account record.
  for (const { accountId } of offers)
    if (accountId && accountId !== originalHotel && !known.has(accountId)) {
      known.add(accountId);
      accounts.push({ id: accountId, email: null, approved: false, created_at: "" });
    }
  const profiles = await hotelProfiles([...known, originalHotel]);
  const approved = new Set([originalHotel, ...accounts.filter((a) => a.approved).map((a) => a.id)]);
  const now = Date.now();
  function review(profile: Profile | undefined, id: string) {
    const { city, district, address, coordinates, facilities, contact } = profile ?? {};
    return {
      profile: profile && { city, district, address, coordinates, facilities, contact },
      offers: offers
        .filter((h) => h.accountId === id)
        .map((h) => ({
          ...h,
          logo: profile && matchesVenue(profile, h) ? logoAddress(profile.logo) : undefined,
        })),
    };
  }
  return {
    canDecline: !!declined,
    hotels: accounts.map((a) => ({
      id: a.id,
      email: a.email,
      tester: isTesterEmail(a.email ?? ""),
      approved: a.approved,
      declined: !a.approved && !!declined?.has(a.id),
      // Whether it has asked to be checked. Unknown until the database can record it.
      submitted: reviews ? !!reviews.get(a.id)?.submitted : undefined,
      reason: a.approved ? "" : (reviews?.get(a.id)?.reason ?? ""),
      // What there is to look at before approving.
      review: a.approved ? undefined : review(profiles.get(a.id), a.id),
      joined: a.created_at,
      name: profiles.get(a.id)?.name ?? "",
      logo: logoAddress(profiles.get(a.id)?.logo),
      offers: offers.filter((h) => h.accountId === a.id).length,
    })),
    offers: offers.map((h) => {
      const owner = h.accountId ?? originalHotel;
      const profile = profiles.get(owner);
      const status = offerStatus(h, now);
      return {
        id: h.id,
        name: h.name,
        logo: profile && matchesVenue(profile, h) ? logoAddress(profile.logo) : undefined,
        city: h.city,
        kind: h.kind ?? "Stays",
        room: h.room,
        meal: h.meal,
        rate: h.rate,
        price: price(h),
        discount: h.discount,
        phone: h.contact?.phone || h.contact?.whatsapp || "",
        sample: !!h.sample,
        hotel:
          profile?.name ??
          (owner === originalHotel
            ? "Original partner login"
            : (accounts.find((a) => a.id === owner)?.email ?? "Unnamed partner")),
        status: status === "Published" && !approved.has(owner) ? "Awaiting approval" : status,
      };
    }),
  };
}
export async function GET() {
  if (!(await session("super"))) return fail("Please sign in.", 403);
  try {
    return reply(await overview());
  } catch {
    return fail("Could not load partners. Check the hotel approval migration.", 503);
  }
}
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json" ||
    !(await session("super"))
  )
    return fail("Please sign in.", 403);
  const {
    action,
    id,
    approved,
    declined,
    reason = "",
  } = (await req.json().catch(() => null)) ?? {};
  if (!hotelIdOK(id) || typeof reason !== "string" || reason.length > 500)
    return fail("Invalid request.", 400);
  try {
    if (action === "approval" && typeof approved === "boolean" && id !== originalHotel) {
      const before = (await hotelAccounts()).find((a) => a.id === id);
      await setApproval(id, approved);
      const data = await overview();
      // Only the first of two quick presses, or of two admins, tells the hotel.
      if (!approved || before?.approved || !before?.email) return reply(data);
      const live = (await read()).filter((h) => h.accountId === id && published(h, Date.now()));
      const name = data.hotels.find((h) => h.id === id)?.name ?? "";
      return reply({ ...data, emailed: await emailApproved(before.email, name, live.length) });
    } else if (action === "decline" && typeof declined === "boolean" && id !== originalHotel) {
      const account = (await hotelAccounts()).find((a) => a.id === id);
      if (account?.approved)
        return fail("This partner is already approved. Refresh and try again.", 409);
      const already = !!(await declinedHotels())?.has(id);
      await setDeclined(id, declined, reason.trim());
      const data = await overview();
      if (!declined || already || !account?.email) return reply(data);
      const name = data.hotels.find((h) => h.id === id)?.name ?? "";
      return reply({ ...data, emailed: await emailDeclined(account.email, name, reason.trim()) });
    } else if (action === "remove-hotel" && id !== originalHotel) {
      const email = (await hotelAccounts()).find((a) => a.id === id)?.email;
      if (isTesterEmail(email ?? "")) return fail("Remove this test partner under Testers.", 409);
      // Offers go first, so nothing is left on the site if a later step fails.
      await removeOffersOf(id);
      await removeHotel(id);
    } else if (action === "remove-offer") {
      if (!(await removeOffer(id)))
        return fail("This offer changed or no longer exists. Refresh and try again.", 409);
    } else return fail("Invalid request.", 400);
    return reply(await overview());
  } catch {
    if (action === "remove-hotel")
      return fail("Not everything could be removed. Refresh the page and try again.", 503);
    return fail("Could not save the change. Refresh and try again.", 503);
  }
}
