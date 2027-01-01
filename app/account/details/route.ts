import { saveDetails, travellerDetails } from "../../api/account/details";
import { cleanTraveller, type Traveller } from "../../traveller";
import { member } from "../session";

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    !req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")
  )
    return new Response(null, { status: 403 });
  // The page asks for a plain answer. Without its script, the browser follows the address.
  const json = req.headers.get("accept") === "application/json";
  const go = (status: string, details?: Traveller) =>
    json
      ? Response.json({ status, details }, { headers: { "Cache-Control": "private, no-store" } })
      : new Response(null, {
          status: 303,
          headers: { location: "/account?status=" + status, "Cache-Control": "no-store" },
        });
  const user = await member();
  if (!user) return go("expired");
  const form = await req.formData();
  // Someone else may have signed in since the page was opened.
  if (user.role !== "traveller" || form.get("account") !== user.value) return go("unkept");
  const details = cleanTraveller({
    ...Object.fromEntries(form),
    interests: form.getAll("interests"),
  });
  const wrongNumber = !details.phone && !!String(form.get("phone") ?? "").trim();
  try {
    // A mistyped number shouldn't lose the one they had, or the rest of what they filled in.
    if (wrongNumber) details.phone = (await travellerDetails(user.value)).phone;
    await saveDetails(user.value, details);
  } catch (e) {
    console.error("Details not saved", e instanceof Error ? e.message : "");
    return go("unkept");
  }
  return go(wrongNumber ? "number" : "kept", details);
}
