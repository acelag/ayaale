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
import { hotelReviews, registerHotel } from "../../api/hotels/store";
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
  // Ayaale hears about a new partner when it asks to be checked. Until the database can record
  // that, it hears straight away.
  if (role === "hotel" && (await registerHotel(id, email)))
    after(async () => {
      if (!(await hotelReviews())) await emailOwner(email);
    });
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
/**
 * With these, people go straight from Ayaale to Google and back, so Google names ayaale.com.
 * Without them, sign-in goes through Supabase, whose address Google then shows instead.
 */
function googleClient() {
  const id = process.env.GOOGLE_CLIENT_ID?.trim(),
    secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return id && secret ? { id, secret } : null;
}
/** Where Google sends people back. It must be listed, letter for letter, in Google's settings. */
const googleReturn = (req: Request) =>
  (process.env.NODE_ENV === "production"
    ? "https://ayaale.com"
    : "http://" + req.headers.get("host")) + "/account/auth";
/** Values only the browser that started can match, made from the secret in its cookie. */
const proof = (kind: "state" | "nonce", verifier: string) =>
  createHash("sha256")
    .update(kind + ":" + verifier)
    .digest("base64url");
function askGoogle(client: { id: string }, req: Request, verifier: string, challenge: string) {
  const params = new URLSearchParams({
    client_id: client.id,
    redirect_uri: googleReturn(req),
    response_type: "code",
    scope: "openid email profile",
    state: proof("state", verifier),
    // Google gets a coded form. Supabase checks it against the original.
    nonce: createHash("sha256").update(proof("nonce", verifier)).digest("hex"),
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return redirect("https://accounts.google.com/o/oauth2/v2/auth?" + params);
}
/** Google's answer: swaps its code for proof of who this is, which Supabase then checks. */
async function finishGoogle(req: Request, answer: URLSearchParams) {
  const flow = await startedFlow();
  if (!flow) return redirect("/account?status=elsewhere");
  const client = googleClient();
  if (!client) return fail(flow.role, "google");
  if (answer.get("state") !== proof("state", flow.verifier)) return fail(flow.role, "expired");
  // They pressed Cancel, so there is nothing to explain.
  if (answer.get("error") === "access_denied") return redirect("/account?role=" + flow.role);
  const code = answer.get("code");
  if (!code || code.length > 2048) return fail(flow.role, "expired");
  try {
    const swap = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: client.id,
        client_secret: client.secret,
        code,
        code_verifier: flow.verifier,
        grant_type: "authorization_code",
        redirect_uri: googleReturn(req),
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const tokens = await swap.json();
    if (!swap.ok || typeof tokens.id_token !== "string") {
      console.error("Google sign-in refused", swap.status, String(tokens.error ?? "").slice(0, 60));
      return fail(flow.role, tokens.error === "invalid_grant" ? "expired" : "offline");
    }
    const response = await auth("/token?grant_type=id_token", {
      provider: "google",
      id_token: tokens.id_token,
      access_token: tokens.access_token,
      nonce: proof("nonce", flow.verifier),
    });
    if (!response.ok) {
      console.error("Google sign-in not accepted by Supabase", response.status);
      return fail(flow.role, "offline");
    }
    return await finish(flow.role, (await response.json()).user);
  } catch {
    return fail(flow.role, "offline");
  }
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
  const client = provider === "google" ? googleClient() : null;
  if (client) res = askGoogle(client, req, verifier, challenge);
  else if (provider === "google") {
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
  const answer = new URL(req.url).searchParams;
  // Only Google's own answer has a state. The rest come from Supabase or an emailed link.
  if (answer.has("state")) return finishGoogle(req, answer);
  const flow = await startedFlow();
  const code = answer.get("code");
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
