import { NextResponse } from "next/server";
import { hash, matches, token, settings, session, saveSettings, cookieName } from "../gate";
const attempts = new Map<string, number>();
let reset = 0;
function go(path: string) {
  return new NextResponse(null, {
    status: 303,
    headers: { location: path, "Cache-Control": "no-store" },
  });
}
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    !req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")
  )
    return new Response(null, { status: 403 });
  const form = await req.formData();
  const action = form.get("action");
  if (action === "logout") {
    const res = go("/");
    res.cookies.delete(cookieName);
    return res;
  }
  if (action === "settings") {
    if (!(await session("owner"))) return new Response(null, { status: 403 });
    const pin = String(form.get("pin") ?? "");
    if (pin && !/^[0-9]{6,12}$/.test(pin)) return go("/admin?message=invalid");
    try {
      await saveSettings(form.has("locked"), pin);
    } catch {
      return go("/admin?message=failed");
    }
    return go("/admin?message=saved");
  }
  const owner = action === "owner";
  const target = owner ? "/admin" : "/";
  const now = Date.now();
  if (now >= reset) {
    reset = now + 600000;
    attempts.clear();
  }
  const bucket =
    target + (req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local");
  const count = attempts.get(bucket) || 0;
  if (count >= 8 || (attempts.get(target + "total") || 0) >= 200)
    return go(target + "?error=limited");
  attempts.set(bucket, count + 1);
  attempts.set(target + "total", (attempts.get(target + "total") || 0) + 1);
  const s = owner ? null : await settings();
  const secret = String(form.get("secret") ?? "");
  if (!process.env.AYAALE_KEY || (!owner && !s)) return go(target + "?error=offline");
  if (
    !matches(
      hash((owner ? "owner:" : "pin:") + secret),
      owner ? process.env.AYAALE_OWNER : (s?.digest ?? process.env.AYAALE_INITIAL),
    )
  )
    return go(target + "?error=invalid");
  attempts.delete(bucket);
  const res = go(target);
  const maxAge = owner ? 28800 : 86400;
  res.cookies.set(
    cookieName,
    token(owner ? "owner" : "guest", s?.revision ?? "", now + maxAge * 1000),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge,
    },
  );
  return res;
}
