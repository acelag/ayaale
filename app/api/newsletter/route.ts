import { session } from "../../gate";
import {
  signupEnabled,
  sendEnabled,
  testEnabled,
  testInbox,
  sendTest,
  subscribe,
  audience,
  campaign,
} from "./provider";
import { createHash } from "node:crypto";
const recent = new Map<string, number>();
function limited(value: string, ms: number) {
  const now = Date.now();
  for (const [key, until] of recent) if (until <= now) recent.delete(key);
  const key = createHash("sha256").update(value).digest("hex");
  if (recent.has(key) || recent.size >= 5000) return true;
  recent.set(key, now + ms);
  return false;
}
function reply(message: string, status = 200) {
  return Response.json({ message }, { status });
}
export async function GET() {
  if (!(await session("super"))) return reply("Unauthorized", 403);
  const settings = {
    signup: signupEnabled(),
    broadcast: sendEnabled(),
    testInbox: testEnabled() ? testInbox : undefined,
  };
  const headers = { "Cache-Control": "private, no-store" };
  if (!settings.broadcast && !settings.signup) return Response.json(settings, { headers });
  try {
    return Response.json({ ...settings, ...(await audience()) }, { headers });
  } catch {
    return Response.json(
      { ...settings, message: "Could not load the newsletter list." },
      { headers },
    );
  }
}
export async function POST(req: Request) {
  if (
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply("Invalid request.", 400);
  const data = await req.json().catch(() => null);
  if (data?.action === "subscribe") {
    const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    if (
      email.length > 254 ||
      !/^\S+@[^@\s]+\.[^@\s]+$/.test(email) ||
      email.split("@").length !== 2
    )
      return reply("Enter a valid email address.", 400);
    if (!signupEnabled())
      return process.env.NODE_ENV === "production"
        ? reply("Subscriptions are temporarily unavailable.", 503)
        : reply("Preview only. No address was saved or email sent.");
    const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0];
    if ((ip && limited("ip:" + ip, 5000)) || limited("email:" + email, 60000))
      return reply("Please wait a minute before trying again.", 429);
    try {
      await subscribe(email);
      return reply("Check your inbox to confirm your subscription.");
    } catch {
      return reply("Unable to subscribe. Please try again later.", 503);
    }
  }
  if (!(await session("super"))) return reply("Unauthorized", 403);
  const { subject, message, action } = data ?? {};
  if (
    (action !== "send" && action !== "test") ||
    typeof subject !== "string" ||
    !subject.trim() ||
    subject.length > 120 ||
    /[{}\r\n]/.test(subject) ||
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 5000
  )
    return reply("Check your subject and message.", 400);
  if (action === "test") {
    if (!testEnabled()) return reply("Test delivery disabled.", 503);
    if (limited("newsletter-test", 60000)) return reply("Wait a minute before testing again.", 429);
    try {
      await sendTest(subject, message);
      return reply("Brevo accepted the test. Check " + testInbox + " for delivery.");
    } catch {
      return reply("Test delivery unconfirmed. Check Brevo before retrying.", 502);
    }
  }
  if (!sendEnabled()) return reply("Delivery disabled.", 503);
  if (limited("campaign:" + JSON.stringify([subject, message]), 3600000))
    return reply("Already requested. Check Brevo before retrying.", 409);
  try {
    const id = await campaign(subject, message);
    return reply("Campaign #" + id + " queued. Track delivery in Brevo.");
  } catch {
    return reply("Delivery unconfirmed. Check Brevo before trying again.", 502);
  }
}
