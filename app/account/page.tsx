import AyaaleLogo from "../ayaale-logo";
import TestLogin from "../test-login";
import Link from "next/link";
import { member, startedFlow } from "./session";
import Forget from "./forget";
import Yours from "./yours";
import { testingOpen } from "../api/testers/store";
import "./account.css";
const messages: Record<string, string> = {
  sent: "",
  wrong: "That code didn’t work. Check it, or ask for a new email below.",
  tries: "Too many tries. Wait ten minutes, then ask for a new email.",
  elsewhere:
    "That link only works in the browser that asked for it, and only once. Ask for a new email here and finish in this browser.",
  google: "Google sign-in is not enabled yet. Continue with email instead.",
  delivery: "We couldn’t send a link. Check the address or try again later.",
  limit: "Too many requests. Wait a few minutes before requesting a new link.",
  expired: "This sign-in has expired. Ask for a new email below.",
  email: "Enter a valid email address.",
  login: "That username or password isn’t right. Check it with the person who sent it.",
  closed: "Test logins have finished. You can make your own account below.",
  offline: "Sign-in is temporarily unavailable. Please try again.",
  deleted: "Your account has been deleted, with everything in it.",
  unconfirmed: "Nothing was deleted. Type the word “delete” to confirm.",
  undeleted:
    "We couldn’t delete everything just now. Your account is still here, so please try again.",
};
export const metadata = { title: "Account | Ayaale", robots: { index: false, follow: false } };
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; status?: string; test?: string }>;
}) {
  const { role, status, test } = await searchParams;
  if (test === "1" && status !== "closed" && (await testingOpen()))
    return <TestSignIn message={status && messages[status]} />;
  // Signed-in people see their account, unless they came to sign in another way.
  const user = role ? null : await member();
  if (user) return <Yours user={user} message={status && messages[status]} />;
  const hotel = role === "hotel";
  const flow = ["sent", "wrong"].includes(status ?? "") ? await startedFlow() : null;
  const email = flow?.email;
  const roleField = <input type="hidden" name="role" value={hotel ? "hotel" : "traveller"} />;
  return (
    <main className="member">
      <Link className="wordmark" href="/">
        <AyaaleLogo />
      </Link>
      <section>
        {status === "deleted" && <Forget />}
        <div className="eyebrow">{hotel ? "Hotel owner" : "Traveller"}</div>
        <h1>{hotel ? "Manage your offers" : "Take your trips with you"}</h1>
        <TestLogin role={hotel ? "hotel" : "traveller"} />
        <p>
          Sign in or create a free account.{" "}
          {hotel
            ? "Each account manages its own hotel offers."
            : "Access your private plans across devices. Guest trips stay in this browser until you import them."}
        </p>
        {status && Object.hasOwn(messages, status) && messages[status] && (
          <div className="message" role="status">
            {messages[status]}
            {status === "elsewhere" && !hotel && (
              <>
                {" "}
                <Link href="/account?role=hotel&status=elsewhere">I’m a hotel owner</Link>
              </>
            )}
          </div>
        )}
        {status === "sent" && !email && (
          <div className="message" role="status">
            Check your inbox for the email, or ask for a new one below.
          </div>
        )}
        {email && (
          <form method="post" action="/account/auth" className="code">
            {roleField}
            <label htmlFor="code">Code from the email</label>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 \-]{6,14}"
              title="The numbers from the email"
              maxLength={14}
              autoFocus
              required
            />
            <button className="email" name="provider" value="code">
              Sign in
            </button>
            <p>
              Sent to <strong>{email}</strong>. It works for one hour. No code in the email? Open
              its link in this browser instead.
            </p>
          </form>
        )}
        {email && <div className="divider">or start again</div>}
        <form method="post" action="/account/auth">
          {roleField}
          <button name="provider" value="google" formNoValidate>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.6 12.2c0-.8-.1-1.6-.2-2.2H12v4.2h6a5 5 0 0 1-2.2 3.4v2.8h3.6c2.1-2 3.2-4.8 3.2-8.2Z"
              />
              <path
                fill="#34A853"
                d="M12 23c3 0 5.6-1 7.4-2.6l-3.6-2.8A6.6 6.6 0 0 1 5.7 14H2v2.9A11 11 0 0 0 12 23Z"
              />
              <path fill="#FBBC05" d="M5.7 14a7 7 0 0 1 0-4H2a11 11 0 0 0 0 7Z" />
              <path
                fill="#EA4335"
                d="M12 5.4c1.7 0 3.2.6 4.4 1.7l3.2-3.2A11 11 0 0 0 2 7l3.7 3A6.6 6.6 0 0 1 12 5.4Z"
              />
            </svg>
            Continue with Google
          </button>
        </form>
        <div className="divider">or</div>
        <form method="post" action="/account/auth">
          {roleField}
          <label htmlFor="address">Email address</label>
          <input
            id="address"
            name="email"
            autoComplete="email"
            type="email"
            placeholder="you@example.com"
            maxLength={254}
            required
          />
          <button className="email" name="provider" value="email">
            {email ? "Send a new email" : "Email me a sign-in code"}
          </button>
        </form>
        <p>No password needed. New accounts are created when you verify your email.</p>
        {(await testingOpen()) && (
          <p>
            <Link href="/account?test=1">I have a test login</Link>
          </p>
        )}
        <Link href={hotel ? "/account" : "/account?role=hotel"}>
          {hotel ? "Sign in as a traveller" : "Sign in as a hotel owner"}
        </Link>
      </section>
      <Link href={hotel ? "/admin" : "/trips"}>
        {hotel ? "← Back to Hotel Admin" : "Continue as guest →"}
      </Link>
    </main>
  );
}

/** For people trying the site before it opens. */
function TestSignIn({ message }: { message?: string }) {
  return (
    <main className="member">
      <Link className="wordmark" href="/">
        <AyaaleLogo />
      </Link>
      <section>
        <div className="eyebrow">Testing Ayaale</div>
        <h1>Sign in to test</h1>
        <p>Use the username and password you were sent. Nothing you do here reaches real guests.</p>
        {message && (
          <div className="message" role="status">
            {message}
          </div>
        )}
        <form method="post" action="/account/auth">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={100}
            required
          />
          <button className="email" name="provider" value="test">
            Sign in
          </button>
        </form>
      </section>
      <Link href="/account">Sign in another way</Link>
    </main>
  );
}
