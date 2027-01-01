import type { Summary } from "../api/account/store";

const count = (n: number, one: string) => n + " " + one + (n === 1 ? "" : "s");
/** Everything that goes with the account, in plain words. */
function contents(s: Summary & { details: boolean }) {
  return [
    s.trips && count(s.trips, "trip") + ", with their notes and packing lists",
    s.shared &&
      (s.shared === 1 ? "One of them is" : s.shared + " of them are") +
        " shared, so the other members lose it too",
    s.joined && "Your place in " + count(s.joined, "trip") + " shared by other people",
    s.hotel && "Your business profile, logo and photos",
    s.offers && count(s.offers, "offer") + ", which guests will no longer see",
    s.details ? "Your details and saved offers" : "Your saved offers",
    "Your sign-in" + (s.email && ", " + s.email),
  ].filter(Boolean);
}
/** A way to leave, folded away until it is wanted. */
export default function DeleteAccount({
  summary: s,
  details,
  open,
}: {
  /** What the account holds, or null if it can't be read just now. */
  summary: Summary | null;
  /** Whether it may hold a traveller's details. */
  details: boolean;
  open: boolean;
}) {
  return (
    <details className="yours-delete" open={open || undefined}>
      <summary>Delete my account</summary>
      {s ? (
        <form method="post" action="/account/delete">
          <p>This deletes, for good:</p>
          <ul>
            {contents({ ...s, details }).map((line) => (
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
  );
}
