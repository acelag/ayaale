import { logoAddress } from "../hotel-logo/logos";
import { hotelProfiles } from "../hotel-profile/store";
import { matchesVenue } from "../../hotel-profile";
import { session } from "../../gate";
import { offerStatus } from "../../offer-status";
import { read, removeOffer } from "../offers/store";
import { hotelAccounts, hotelIdOK, originalHotel, setApproval } from "./store";
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (message: string, status: number) => reply({ message }, status);
async function overview() {
  const [accounts, offers] = await Promise.all([hotelAccounts(), read()]);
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
  return {
    hotels: accounts.map((a) => ({
      id: a.id,
      email: a.email,
      approved: a.approved,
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
        discount: h.discount,
        phone: h.contact?.phone || h.contact?.whatsapp || "",
        sample: !!h.sample,
        hotel:
          profile?.name ??
          (owner === originalHotel
            ? "Original hotel login"
            : (accounts.find((a) => a.id === owner)?.email ?? "Unnamed hotel")),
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
    return fail("Could not load hotels. Check the hotel approval migration.", 503);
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
  const { action, id, approved } = (await req.json().catch(() => null)) ?? {};
  if (!hotelIdOK(id)) return fail("Invalid request.", 400);
  try {
    if (action === "approval" && typeof approved === "boolean" && id !== originalHotel)
      await setApproval(id, approved);
    else if (action === "remove-offer") {
      if (!(await removeOffer(id)))
        return fail("This offer changed or no longer exists. Refresh and try again.", 409);
    } else return fail("Invalid request.", 400);
    return reply(await overview());
  } catch {
    return fail("Could not save the change. Refresh and try again.", 503);
  }
}
