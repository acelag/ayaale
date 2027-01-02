import { routes } from "../seo";
import { isScreen } from "../screens";
import { validBanners } from "../banners";
import { validProgress } from "../roadmap";
import { saveSeo, saveBanners, saveProgress } from "../gate";
import { localHost, localTesting, previewToken } from "../local-testing";
import {
  endDevice,
  setupCookie,
  accountCookie,
  flowCookie,
  sign,
  options,
} from "../account/session";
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
  if (localTesting) {
    if (!localHost(req.headers.get("host")) || (action !== "guest" && !(await session("guest"))))
      return new Response(null, { status: 403 });
    if (action === "test-traveller" || action === "test-hotel" || action === "test-super") {
      const res = go(
        action === "test-super" ? "/super-admin" : action === "test-hotel" ? "/admin" : "/trips",
      );
      const maxAge = 28800;
      res.cookies.delete(flowCookie);
      if (action === "test-traveller") {
        res.cookies.delete(cookieName("super"));
        res.cookies.set(
          accountCookie,
          sign(accountCookie, "traveller", "058ea343-293c-492a-9426-43c4532333f5", maxAge),
          { ...options, maxAge },
        );
      } else {
        res.cookies.delete(accountCookie);
        const role = action === "test-super" ? "super" : "hotel";
        res.cookies.set(cookieName(role), token(role, "", Date.now() + maxAge * 1000), {
          ...options,
          maxAge,
        });
      }
      return res;
    }
  }
  if (action === "logout" || (localTesting && action === "lock-site")) {
    let res = go("/");
    try {
      await endDevice();
    } catch {
      res = new NextResponse(
        "Signed out in this browser. We could not revoke the server session. Reset your password to sign out on all devices.",
        { status: 503 },
      );
    }
    res.cookies.set("ayaale-password-proof", "", { ...options, path: "/account/auth", maxAge: 0 });
    res.cookies.delete(setupCookie);
    res.cookies.delete(accountCookie);
    res.cookies.delete(flowCookie);
    if (!localTesting || action === "lock-site") res.cookies.delete(cookieName("guest"));
    res.cookies.delete(cookieName("super"));
    return res;
  }
  if (action === "progress") {
    if (!(await session("super"))) return new Response(null, { status: 403 });
    let progress;
    try {
      progress = JSON.parse(String(form.get("progress")));
    } catch {
      return new Response(null, { status: 400 });
    }
    if (!validProgress(progress)) return new Response(null, { status: 400 });
    try {
      await saveProgress(progress);
      return new Response(null, { status: 204 });
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  if (action === "banners") {
    if (!(await session("super"))) return new Response(null, { status: 403 });
    const raw = String(form.get("settings"));
    if (raw.length > 16000) return new Response(null, { status: 400 });
    let config;
    try {
      config = JSON.parse(raw);
    } catch {
      return new Response(null, { status: 400 });
    }
    if (!validBanners(config)) return new Response(null, { status: 400 });
    try {
      await saveBanners(config);
      return new Response(null, { status: 204 });
    } catch {
      return new Response(null, { status: 503 });
    }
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
    const screen = form.get("screen");
    if (pin && !/^[0-9]{6,12}$/.test(pin)) return go("/super-admin?message=invalid");
    try {
      await saveSettings(form.has("locked"), pin, isScreen(screen) ? screen : undefined);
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
  const preview = localTesting && !owner;
  const next = String(form.get("next") ?? "");
  const destinationPath =
    /^\/(?!\/)/.test(next) &&
    !/[\\\s]/.test(next) &&
    URL.canParse(next, origin) &&
    new URL(next, origin).origin === origin
      ? next
      : "/";
  const failure = preview
    ? "/test-access?next=" + encodeURIComponent(destinationPath) + "&error="
    : retry + "?error=";
  const now = Date.now();
  if (now >= reset) {
    reset = now + 600000;
    attempts.clear();
  }
  const bucket =
    target + (req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local");
  const count = attempts.get(bucket) || 0;
  if (count >= 8 || (attempts.get(target + "total") || 0) >= 200) return go(failure + "limited");
  attempts.set(bucket, count + 1);
  attempts.set(target + "total", (attempts.get(target + "total") || 0) + 1);
  const s = owner ? null : await settings();
  const secret = String(form.get("secret") ?? "");
  if (!process.env.AYAALE_KEY || (!owner && !s)) return go(failure + "offline");
  if (
    !matches(
      hash((action === "super" ? "super:" : owner ? "owner:" : "pin:") + secret),
      action === "super"
        ? process.env.AYAALE_SUPER_ADMIN
        : owner
          ? process.env.AYAALE_OWNER
          : preview
            ? hash("pin:" + process.env.AYAALE_TEST_PIN)
            : (s?.digest ?? process.env.AYAALE_INITIAL),
    )
  )
    return go(failure + "invalid");
  attempts.delete(bucket);
  const res = go(preview ? destinationPath : retry);
  if (owner) {
    res.cookies.delete(accountCookie);
    res.cookies.delete(flowCookie);
  }
  const maxAge = owner ? 28800 : 86400;
  res.cookies.set(
    cookieName(action),
    preview
      ? previewToken(now + maxAge * 1000)
      : token(action, s?.revision ?? "", now + maxAge * 1000),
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
