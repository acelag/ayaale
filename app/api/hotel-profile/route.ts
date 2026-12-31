import { compressLogo } from "./logo";
import { hotelAccount } from "../../gate";
import { cleanProfile } from "../../hotel-profile";
import { hotelExists } from "../hotels/store";
import { hotelProfile } from "./store";
import { moveOffers } from "../offers/store";
async function handle(req: Request) {
  const owner = await hotelAccount();
  if (!owner) return new Response(null, { status: 401 });
  let profile;
  let moving = false;
  if (req.method === "PUT") {
    const multipart = req.headers.get("content-type")?.startsWith("multipart/form-data;");
    const origin = req.headers.get("origin");
    if (
      !origin ||
      !URL.canParse(origin) ||
      new URL(origin).host !== req.headers.get("host") ||
      (!multipart && req.headers.get("content-type") !== "application/json")
    )
      return new Response(null, { status: 403 });
    if (Number(req.headers.get("content-length")) > 5100000)
      return new Response(null, { status: 413 });
    if (!(await hotelExists(owner).catch(() => true))) return new Response(null, { status: 401 });
    try {
      const form = multipart ? await req.formData() : null;
      // Another hotel may have signed in since the page opened.
      const account = form?.get("account");
      if (account && account !== owner) return new Response(null, { status: 401 });
      const data = form ? JSON.parse(String(form.get("profile"))) : await req.json();
      profile = cleanProfile(data);
      if (!profile) return new Response(null, { status: 400 });
      // Only server-encoded image bytes can become a profile logo.
      delete profile.logo;
      moving = data.updateOffers === true;
      const file = form?.get("logo");
      if (file instanceof File) profile.logo = await compressLogo(file);
      else if (data.removeLogo !== true) {
        const previous = await hotelProfile(owner);
        if (previous?.logo) profile.logo = previous.logo;
      }
    } catch {
      return new Response(null, { status: 400 });
    }
  }
  try {
    // Offers go first. If one fails, trying again still finds the rest under the old name.
    const before = profile && moving ? await hotelProfile(owner) : null;
    if (profile && before && !(await moveOffers(owner, before, profile)))
      return new Response(null, { status: 409 });
    return Response.json(await hotelProfile(owner, profile), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
export { handle as GET, handle as PUT };
