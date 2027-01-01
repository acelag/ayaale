import AyaaleLogo from "../ayaale-logo";
import TestLogin from "../test-login";
import Link from "next/link";
import { member, startedFlow } from "./session";
import Forget from "./forget";
import { messages } from "./messages";
import Yours from "./yours";
import { redirect } from "next/navigation";
import { allowed, settings } from "../gate";
import { testingOpen } from "../api/testers/store";
import "./account.css";
export const metadata = { title: "Account | Ayaale", robots: { index: false, follow: false } };
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; status?: string; test?: string; new?: string }>;
}) {
  const { role, status, test, new: fresh } = await searchParams;
  if (test === "1" && status !== "closed" && (await testingOpen()))
    return <TestSignIn message={status && messages[status]} />;
  // Signed-in people see their account, unless they came to sign in another way.
  const user = role ? null : await member();
  // Travellers have theirs beside their trips, once they can see that page.
  if (user?.role === "traveller" && (await allowed(await settings())))
    redirect(
      "/trips" +
        (status && Object.hasOwn(messages, status) ? "?status=" + status : "") +
        "#account",
    );
  if (user)
    return (
      <Yours
        user={user}
        message={status && messages[status]}
        deleting={status === "unconfirmed" || status === "undeleted"}
      />
    );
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
        <h1>
          {!hotel
            ? "Take your trips with you"
            : fresh
              ? "Register your hotel"
              : "Manage your offers"}
        </h1>
        <TestLogin role={hotel ? "hotel" : "traveller"} />
        <p>
          {hotel && fresh ? "Start with a free account." : "Sign in or create a free account."}{" "}
          {hotel
            ? fresh
              ? "Then add your hotel’s details. We check each hotel before guests can see its offers."
              : "Each account manages its own hotel offers."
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
