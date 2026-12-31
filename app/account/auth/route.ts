import { rememberLocalLogin } from "../../api/users/directory";
import { after, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import {
  accountCookie,
  flowCookie,
  flowValue,
  options,
  sign,
  startedFlow,
  testerMark,
  type Role,
} from "../session";
import { cookieName } from "../../gate";
import { emailOwner } from "../../api/hotels/email";
import { registerHotel } from "../../api/hotels/store";
import { checkTester, testingOpen } from "../../api/testers/store";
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
/** Counts a try, and says if there have been too many in ten minutes. */
function tooMany(key: string, most: number) {
  if (Date.now() > reset) {
    attempts.clear();
    reset = Date.now() + 600000;
  }
  const n = (attempts.get(key) || 0) + 1;
  attempts.set(key, n);
  return n > most;
}
type User = { id: string; email?: string; email_confirmed_at?: string };
async function finish(role: Role, user?: User) {
  if (!user?.email_confirmed_at || !user.email || !/^[a-f0-9-]{36}$/i.test(user.id))
    return fail(role, "expired");
  const { id, email } = user;
  if (role === "hotel" && (await registerHotel(id, email))) after(() => emailOwner(email));
  if (process.env.NODE_ENV !== "production") {
    try {
      rememberLocalLogin(user);
    } catch {
      console.error("Local account list unavailable");
    }
  }
  const res = redirect(role === "hotel" ? "/admin" : "/trips");
  const ttl = role === "hotel" ? 28800 : 86400;
  res.cookies.delete(flowCookie);
  res.cookies.delete(cookieName("hotel"));
  res.cookies.set(accountCookie, sign(accountCookie, role, id, ttl), { ...options, maxAge: ttl });
  return res;
}
/** Signs in someone testing the site, with the username and password from Super Admin. */
async function signInTester(username: string, password: string, ip: string) {
  const back = (status: string) => redirect("/account?test=1&status=" + status);
  if (tooMany("tester " + username, 8) || tooMany("testers " + ip, 40)) return back("tries");
  try {
    if (!(await testingOpen())) return back("closed");
    const tester = await checkTester(username, password);
    if (!tester) return back("login");
    const res = redirect(tester.role === "hotel" ? "/admin" : "/");
    const ttl = 28800;
    res.cookies.delete(flowCookie);
    res.cookies.delete(cookieName("hotel"));
    res.cookies.set(accountCookie, sign(accountCookie, tester.role, tester.id + testerMark, ttl), {
      ...options,
      maxAge: ttl,
    });
    return res;
  } catch {
    return back("offline");
  }
}
/** Finishes a sign-in with the code from the email, in the browser that asked for it. */
async function checkCode(role: Role, code: string) {
  const flow = await startedFlow();
  if (!flow?.email) return fail(role, "expired");
  if (!/^\d{6,10}$/.test(code)) return fail(flow.role, "wrong");
  if (tooMany("code " + flow.email, 8)) return fail(flow.role, "tries");
  try {
    const response = await auth("/verify", { type: "email", email: flow.email, token: code });
    if (response.ok) return await finish(flow.role, (await response.json()).user);
    return fail(flow.role, response.status >= 500 ? "offline" : "wrong");
  } catch {
    return fail(flow.role, "offline");
  }
}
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
  if (provider === "test")
    return signInTester(
      String(form.get("username") || "")
        .trim()
        .toLowerCase(),
      String(form.get("password") || "").trim(),
      req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local",
    );
  if (provider === "code")
    return checkCode(role, String(form.get("code") || "").replace(/[\s-]/g, ""));
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const params = new URLSearchParams({
    redirect_to: origin + "/account/auth",
    code_challenge: challenge,
    code_challenge_method: "s256",
  });
  let res;
  let sentTo = "";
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
    const ip = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
    if (tooMany("send " + ip, 6)) return fail(role, "limit");
    try {
      const result = await auth(
        "/otp?redirect_to=" + encodeURIComponent(origin + "/account/auth"),
        { email, create_user: true, code_challenge: challenge, code_challenge_method: "s256" },
      );
      if (!result.ok) return fail(role, result.status === 429 ? "limit" : "delivery");
    } catch {
      return fail(role, "offline");
    }
    sentTo = email;
    res = fail(role, "sent");
  } else return new Response(null, { status: 400 });
  res.cookies.set(flowCookie, sign(flowCookie, role, flowValue(verifier, sentTo), 3600), {
    ...options,
    maxAge: 3600,
  });
  return res;
}
export async function GET(req: Request) {
  const flow = await startedFlow();
  const code = new URL(req.url).searchParams.get("code");
  // Often the mail app's own browser, which knows nothing of the sign-in or who asked.
  if (!flow) return redirect("/account?status=elsewhere");
  if (!code || code.length > 1024) return fail(flow.role, "expired");
  try {
    const response = await auth("/token?grant_type=pkce", {
      auth_code: code,
      code_verifier: flow.verifier,
    });
    if (!response.ok) return fail(flow.role, "expired");
    return await finish(flow.role, (await response.json()).user);
  } catch {
    return fail(flow.role, "offline");
  }
}
