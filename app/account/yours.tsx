import AyaaleLogo from "../ayaale-logo";
import Link from "next/link";
import { travellerDetails } from "../api/account/details";
import { summary } from "../api/account/store";
import "./account.css";
import DeleteAccount from "./delete-account";
import DetailsForm from "./details-form";
import type { Member } from "./session";

/** For people who are signed in: who they are, and a way to leave. */
export default async function Yours({
  user,
  message,
  deleting,
}: {
  user: Member;
  message?: string;
  /** Whether the message is about deleting the account. */
  deleting: boolean;
}) {
  const hotel = user.role === "hotel";
  const [s, details] = await Promise.all([
    summary(user.value).catch(() => null),
    hotel ? null : travellerDetails(user.value).catch(() => null),
  ]);
  return (
    <main className="member">
      <Link className="wordmark" href="/">
        <AyaaleLogo />
      </Link>
      <section>
        <div className="eyebrow">{hotel ? "Hotel owner" : "Traveller"}</div>
        <h1>Your account</h1>
        {message && (
          <div className="message" role="status">
            {message}
          </div>
        )}
        <p className="yours-email">
          {s?.email ? (
            <>
              Signed in as <strong>{s.email}</strong>
            </>
          ) : (
            "You’re signed in."
          )}
        </p>
        <Link className="yours-main" href={hotel ? "/admin" : "/trips"}>
          {hotel ? "Open Hotel Admin" : "Open My trips"}
        </Link>
        {details && <DetailsForm account={user.value} details={details} />}
        {!hotel && !details && (
          <p role="alert">We can’t load your details right now. Refresh to try again.</p>
        )}
        <form method="post" action="/access">
          <button name="action" value="logout">
            Sign out
          </button>
        </form>
        <DeleteAccount summary={s} details={!hotel} open={deleting} />
      </section>
      <Link href="/">← Back to Ayaale</Link>
    </main>
  );
}
