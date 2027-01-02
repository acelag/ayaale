import { hotelAccount } from "../../gate";
import { hotelProfile } from "../hotel-profile/store";
import { emailSubmitted } from "../hotels/email";
import { hotelAccounts, hotelReviews, originalHotel, submitHotel } from "../hotels/store";
import { assigned, read } from "../offers/store";

const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (message: string, status: number) => reply({ message }, status);

/** A partner asks Ayaale to check its business, once there is something to check. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail("Invalid request.", 403);
  const owner = await hotelAccount();
  const { account } = (await req.json().catch(() => null)) ?? {};
  // Another partner may have signed in since the page opened.
  if (!owner || owner === originalHotel || account !== owner) return fail("Please sign in.", 401);
  try {
    const [accounts, profile, offers, reviews] = await Promise.all([
      hotelAccounts(),
      hotelProfile(owner),
      read(),
      hotelReviews(),
    ]);
    const partner = accounts.find((a) => a.id === owner);
    if (!partner) return fail("This account has been deleted.", 403);
    if (!reviews) return fail("This isn’t ready yet. Please try again later.", 503);
    const mine = offers.filter((h) => assigned(h, owner) && !h.sample);
    if (!profile) return fail("Fill in your business profile first.", 400);
    if (!mine.length) return fail("Add your first offer first.", 400);
    // Only the first of two quick presses tells Ayaale.
    if ((await submitHotel(owner)) && partner.email)
      await emailSubmitted(partner.email, profile.name, mine.length);
    return reply({ submitted: true });
  } catch {
    return fail("Could not send it. Check your connection and try again.", 503);
  }
}
