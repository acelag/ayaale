import { member } from "../../account/session";
import { hotelProfile } from "../hotel-profile/store";
import { cleanIds, savedOffers, saveOffers } from "./store";

const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
export async function GET() {
  const user = await member();
  if (!user) return reply(null, 401);
  try {
    const [saved, profile] = await Promise.all([
      savedOffers(user.value),
      // Only for the header, so saved offers still load without it.
      user.role === "hotel" ? hotelProfile(user.value).catch(() => null) : null,
    ]);
    return reply({ account: user.value, ...saved, hotel: profile?.name ?? "" });
  } catch {
    return reply(null, 503);
  }
}
export async function PUT(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json"
  )
    return reply(null, 403);
  const user = await member();
  if (!user) return reply(null, 401);
  const body = await req.json().catch(() => null);
  // Someone else may have signed in since the page was opened.
  if (body?.account !== user.value) return reply(null, 409);
  const ids = cleanIds(body.ids);
  if (!ids) return reply(null, 400);
  try {
    await saveOffers(user.value, ids);
    return reply({ ids });
  } catch {
    return reply(null, 503);
  }
}
