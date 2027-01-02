import Link from "next/link";
import SignInIcon from "./sign-in-icon";
import SignInForm from "./sign-in-form";
import { member, startedFlow, setupCookie, verified } from "./session";
import Forget from "./forget";
import { messages } from "./messages";
import SignInFrame from "./sign-in-frame";
import Yours from "./yours";
import { redirect } from "next/navigation";
import { allowed, settings } from "../gate";
import { testingOpen } from "../api/testers/store";
export const metadata = { title: "Account | Ayaale", robots: { index: false, follow: false } };
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{
    role?: string;
    status?: string;
    test?: string;
    new?: string;
    mode?: string;
  }>;
}) {
  const { role, status, test, new: fresh, mode } = await searchParams;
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
  const accountRole = hotel ? "hotel" : "traveller";
  const base = "/account?role=" + accountRole;
  const flow = ["sent", "wrong"].includes(status ?? "") ? await startedFlow() : null;
  const email = flow?.role === accountRole ? flow.email : "";
  const setup =
    ["choose", "weak", "mismatch"].includes(status ?? "") &&
    (await verified(setupCookie))?.role === accountRole;
  const register = fresh === "1";
  const recover = mode === "recover";
  const codeOnly = mode === "code";

  const roleField = <input type="hidden" name="role" value={accountRole} />;
  const intent = register ? "register" : recover ? "recover" : codeOnly ? "email" : "password";
  const heading = email
    ? "Check your email"
    : setup
      ? "Choose a password"
      : register
        ? hotel
          ? "Register your business"
          : "Create an account"
        : recover
          ? "Set or reset your password"
          : codeOnly
            ? "Sign in with a code"
            : hotel
              ? "Partner portal"
              : "Welcome back";
  return (
    <SignInFrame
      title={
        !hotel
          ? "Your island is waiting."
          : fresh
            ? "Put your business on the map."
            : "Your business on Ayaale."
      }
      about={
        !hotel
          ? "Plan a trip, save the offers you love and pick up where you left off, on any device."
          : fresh
            ? "For hotels, villas, resorts, restaurants and day-out venues. Start with a free account, then add your details. We check each business before guests can see its offers."
            : "Manage your offers, track guest interest and update your business profile."
      }
      back={
        hotel
          ? { href: "/admin", label: "← Back" }
          : { href: "/trips", label: "Continue as guest →" }
      }
      posted={status === "sent"}
    >
      {status === "deleted" && <Forget />}
      <nav className="si-who" aria-label="Who is signing in">
        <Link href="/account?role=traveller" aria-current={hotel ? undefined : "page"}>
          <SignInIcon name="traveller" /> Traveller
        </Link>
        <Link href="/account?role=hotel" aria-current={hotel ? "page" : undefined}>
          <SignInIcon name="partner" /> Partner
        </Link>
      </nav>
      <h2>{heading}</h2>
      {status && Object.hasOwn(messages, status) && messages[status] && (
        <div
          className="message"
          role={status === "deleted" || status === "kept" ? "status" : "alert"}
        >
          {messages[status]}
          {status === "elsewhere" && !hotel && (
            <>
              {" "}
              <Link href="/account?role=hotel&status=elsewhere">I’m a partner</Link>
            </>
          )}
        </div>
      )}
      {status === "choose" && !setup && (
        <div className="message" role="status">
          Your password setup has expired. Choose “Set or reset password” to try again.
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
          <p className="si-help">
            {flow?.intent === "recover"
              ? "If you have an account, we sent a code to "
              : "We sent a code to "}
            <strong>{email}</strong>. Enter it here or open the email link in this browser.
          </p>
          <label htmlFor="code">Verification code</label>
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
            {flow?.intent === "email" ? "Sign in" : "Verify email"}
          </button>
        </form>
      )}
      {email ? (
        <Link
          className="si-return"
          href={
            base +
            (flow?.intent === "register"
              ? "&new=1"
              : flow?.intent === "recover"
                ? "&mode=recover"
                : "&mode=code")
          }
        >
          Change email or request a new code
        </Link>
      ) : (
        <SignInForm key={accountRole} role={accountRole} intent={setup ? "set" : intent} />
      )}
    </SignInFrame>
  );
}

/** For people trying the site before it opens. */
function TestSignIn({ message }: { message?: string }) {
  return (
    <SignInFrame
      title="Thanks for testing."
      about="Have a good look around and tell us what you find. Nothing you do here reaches real guests."
      back={{ href: "/account", label: "Sign in another way" }}
    >
      <h2>Test sign-in</h2>
      <p>Use the username and password you were sent.</p>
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
    </SignInFrame>
  );
}
