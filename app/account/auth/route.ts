import { rememberLocalLogin } from "../../api/users/directory";
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { accountCookie, flowCookie, options, sign, verified, type Role } from "../session";
import { cookieName } from "../../gate";
import { registerHotel } from "../../api/hotels/store";
const base = process.env.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1";
const redirect = (location: string) =>
  new NextResponse(null, {
    status: 303,
    headers: { location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
function fail(role: Role, error: string) {
  return redirect("/account?role=" + role + "&status=" + error);
}
async function auth(path: string, data: object) {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw Error();
  return fetch(base + path, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
}
const attempts = new Map<string, number>();
let reset = 0;
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    !(
      process.env.NODE_ENV === "production"
        ? /^https:\/\/(www\.)?ayaale\.com$/
        : /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
    ).test(origin) ||
    !req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")
  )
    return new Response(null, { status: 403 });
  const form = await req.formData();
  const role = form.get("role") === "hotel" ? "hotel" : "traveller";
  const provider = form.get("provider");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const params = new URLSearchParams({
    redirect_to: origin + "/account/auth",
    code_challenge: challenge,
    code_challenge_method: "s256",
  });
  let res;
  if (provider === "google") {
    params.set("provider", "google");
    try {
      const response = await fetch(base + "/settings", {
        headers: { apikey: process.env.SUPABASE_SECRET_KEY! },
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok || !(await response.json()).external?.google) return fail(role, "google");
    } catch {
      return fail(role, "offline");
    }
    res = redirect(base + "/authorize?" + params);
  } else if (provider === "email") {
    const email = String(form.get("email") || "")
      .trim()
      .toLowerCase();
    if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email)) return fail(role, "email");
    if (Date.now() > reset) {
      attempts.clear();
      reset = Date.now() + 600000;
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
    const n = attempts.get(ip) || 0;
    if (n >= 6) return fail(role, "limit");
    attempts.set(ip, n + 1);
    try {
      const result = await auth(
        "/otp?redirect_to=" + encodeURIComponent(origin + "/account/auth"),
        { email, create_user: true, code_challenge: challenge, code_challenge_method: "s256" },
      );
      if (!result.ok) return fail(role, result.status === 429 ? "limit" : "delivery");
    } catch {
      return fail(role, "offline");
    }
    res = fail(role, "sent");
  } else return new Response(null, { status: 400 });
  res.cookies.set(flowCookie, sign(flowCookie, role, verifier, 3600), { ...options, maxAge: 3600 });
  return res;
}
export async function GET(req: Request) {
  const flow = await verified(flowCookie);
  const code = new URL(req.url).searchParams.get("code");
  if (!flow || !code || code.length > 1024) return fail(flow?.role ?? "traveller", "expired");
  try {
    const response = await auth("/token?grant_type=pkce", {
      auth_code: code,
      code_verifier: flow.value,
    });
    if (!response.ok) return fail(flow.role, "expired");
    const { user } = await response.json();
    if (!user?.email_confirmed_at || !user.email || !/^[a-f0-9-]{36}$/i.test(user.id))
      return fail(flow.role, "expired");
    if (flow.role === "hotel") await registerHotel(user.id, user.email);
    if (process.env.NODE_ENV !== "production") {
      try {
        rememberLocalLogin(user);
      } catch {
        console.error("Local account list unavailable");
      }
    }
    const res = redirect(flow.role === "hotel" ? "/admin" : "/trips");
    const ttl = flow.role === "hotel" ? 28800 : 86400;
    res.cookies.delete(flowCookie);
    res.cookies.delete(cookieName("hotel"));
    res.cookies.set(accountCookie, sign(accountCookie, flow.role, user.id, ttl), {
      ...options,
      maxAge: ttl,
    });
    return res;
  } catch {
    return fail(flow.role, "offline");
  }
}
