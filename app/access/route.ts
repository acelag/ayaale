import { routes } from "../seo";
import { saveSeo } from "../gate";
import { accountCookie, flowCookie } from "../account/session";
import { saveSnowfall } from "../gate";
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
    res.cookies.delete(accountCookie);
    res.cookies.delete(flowCookie);
    res.cookies.delete(cookieName("guest"));
    res.cookies.delete(cookieName("super"));
    return res;
  }
  if (action === "seo") {
    if (!(await session("super"))) return new Response(null, { status: 403 });
    const invalid = () => new Response(null, { status: 400 });
    let data;
    try {
      data = JSON.parse(String(form.get("settings")));
    } catch {
      return invalid();
    }
    const { enabled, offers, title, description, hidden } = data ?? {};
    if (
      typeof enabled !== "boolean" ||
      typeof offers !== "boolean" ||
      typeof title !== "string" ||
      typeof description !== "string" ||
      title.length > 90 ||
      description.length > 220 ||
      !Array.isArray(hidden) ||
      !hidden.every((path) => typeof path === "string" && path !== "/" && routes.includes(path))
    )
      return invalid();
    try {
      await saveSeo({
        enabled,
        offers,
        title: title.trim(),
        description: description.trim(),
        hidden: [...new Set<string>(hidden)],
      });
      return new Response(null, { status: 204 });
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  if (action === "snowfall") {
    if (!(await session("super"))) return new Response(null, { status: 403 });
    const value = form.get("enabled");
    if (value !== "true" && value !== "false") return new Response(null, { status: 400 });
    try {
      if (await saveSnowfall(value === "true")) return new Response(null, { status: 204 });
    } catch {}
    return new Response(null, { status: 503 });
  }
  if (action === "settings") {
    if (!(await session("super"))) return new Response(null, { status: 403 });
    const pin = String(form.get("pin") ?? "");
    if (pin && !/^[0-9]{6,12}$/.test(pin)) return go("/super-admin?message=invalid");
    try {
      await saveSettings(form.has("locked"), pin);
    } catch {
      return go("/super-admin?message=failed");
    }
    return go("/super-admin?message=saved");
  }
  if (action !== "super" && action !== "hotel" && action !== "guest")
    return new Response(null, { status: 400 });
  const owner = action !== "guest";
  const target = action === "super" ? "/super-admin" : owner ? "/admin" : "/";
  const destination = form.get("destination");
  const retry =
    !owner &&
    (destination === "trips" ||
      destination === "map" ||
      destination === "destinations" ||
      destination === "calendar" ||
      destination === "currency-converter" ||
      (typeof destination === "string" && /^offers\/[a-zA-Z0-9_-]{1,80}$/.test(destination)))
      ? `/${destination}`
      : target;
  const now = Date.now();
  if (now >= reset) {
    reset = now + 600000;
    attempts.clear();
  }
  const bucket =
    target + (req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local");
  const count = attempts.get(bucket) || 0;
  if (count >= 8 || (attempts.get(target + "total") || 0) >= 200)
    return go(retry + "?error=limited");
  attempts.set(bucket, count + 1);
  attempts.set(target + "total", (attempts.get(target + "total") || 0) + 1);
  const s = owner ? null : await settings();
  const secret = String(form.get("secret") ?? "");
  if (!process.env.AYAALE_KEY || (!owner && !s)) return go(retry + "?error=offline");
  if (
    !matches(
      hash((action === "super" ? "super:" : owner ? "owner:" : "pin:") + secret),
      action === "super"
        ? process.env.AYAALE_SUPER_ADMIN
        : owner
          ? process.env.AYAALE_OWNER
          : (s?.digest ?? process.env.AYAALE_INITIAL),
    )
  )
    return go(retry + "?error=invalid");
  attempts.delete(bucket);
  const res = go(retry);
  if (owner) {
    res.cookies.delete(accountCookie);
    res.cookies.delete(flowCookie);
  }
  const maxAge = owner ? 28800 : 86400;
  res.cookies.set(cookieName(action), token(action, s?.revision ?? "", now + maxAge * 1000), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
  return res;
}
