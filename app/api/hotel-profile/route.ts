import { hotelAccount } from "../../gate";
import { cleanProfile } from "../../hotel-profile";
import { hotelProfile } from "./store";
async function handle(req: Request) {
  const owner = await hotelAccount();
  if (!owner) return new Response(null, { status: 401 });
  let profile;
  if (req.method === "PUT") {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      !URL.canParse(origin) ||
      new URL(origin).host !== req.headers.get("host") ||
      req.headers.get("content-type") !== "application/json"
    )
      return new Response(null, { status: 403 });
    profile = cleanProfile(await req.json().catch(() => null));
    if (!profile) return new Response(null, { status: 400 });
  }
  try {
    return Response.json(await hotelProfile(owner, profile), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
export { handle as GET, handle as PUT };
