import AyaaleLogo from "../ayaale-logo";
import Link from "next/link";
import { summary, type Summary } from "../api/account/store";
import type { Member } from "./session";

const count = (n: number, one: string) => n + " " + one + (n === 1 ? "" : "s");
/** Everything that goes with the account, in plain words. */
function contents(s: Summary) {
  return [
    s.trips && count(s.trips, "trip") + ", with their notes and packing lists",
    s.shared &&
      (s.shared === 1 ? "One of them is" : s.shared + " of them are") +
        " shared, so the other members lose it too",
    s.joined && "Your place in " + count(s.joined, "trip") + " shared by other people",
    s.hotel && "Your hotel’s profile, logo and photos",
    s.offers && count(s.offers, "offer") + ", which guests will no longer see",
    "Your saved offers",
    "Your sign-in" + (s.email && ", " + s.email),
  ].filter(Boolean);
}
/** For people who are signed in: who they are, and a way to leave. */
export default async function Yours({ user, message }: { user: Member; message?: string }) {
  const s = await summary(user.value).catch(() => null);
  const hotel = user.role === "hotel";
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
        <form method="post" action="/access">
          <button name="action" value="logout">
            Sign out
          </button>
        </form>
        <details className="yours-delete" open={!!message || undefined}>
          <summary>Delete my account</summary>
          {s ? (
            <form method="post" action="/account/delete">
              <p>This deletes, for good:</p>
              <ul>
                {contents(s).map((line) => (
                  <li key={String(line)}>{line}</li>
                ))}
              </ul>
              <p>
                It can’t be undone.
                {s.joined > 0 &&
                  " Expenses you shared stay in those trips, without your name, so the others can settle up."}{" "}
                The newsletter is separate: every issue has an unsubscribe link.
              </p>
              <label htmlFor="confirm">Type “delete” to confirm</label>
              <input
                id="confirm"
                name="confirm"
                autoComplete="off"
                autoCapitalize="none"
                pattern="\s*[Dd][Ee][Ll][Ee][Tt][Ee]\s*"
                title="Type the word delete"
                required
              />
              <button className="yours-danger">Delete my account</button>
            </form>
          ) : (
            <p role="alert">We can’t load your account right now. Refresh to try again.</p>
          )}
        </details>
      </section>
      <Link href="/">← Back to Ayaale</Link>
    </main>
  );
}
