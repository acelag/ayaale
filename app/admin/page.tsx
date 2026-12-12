import { session, settings } from "../gate";
import Login from "../login";
import Editor from "./editor";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;
  if (!(await session("owner")))
    return (
      <main className="launch">
        <Link className="wordmark" href="/">
          ayaale.
        </Link>
        <h1>Admin sign in</h1>
        <Login owner error={error} />
      </main>
    );
  const s = await settings();
  const panel = (
    <section className="access-panel">
      <div className="access-heading">
        <h2>Site access</h2>
        <form method="post" action="/access">
          <button name="action" value="logout">
            Sign out
          </button>
        </form>
      </div>
      {!s ? (
        <p role="alert">Settings unavailable. Public access is blocked. Refresh to retry.</p>
      ) : (
        <form action="/access" method="post">
          <input type="hidden" name="action" value="settings" />
          <label className="switch">
            <input type="checkbox" role="switch" name="locked" defaultChecked={s.locked} />
            Maintenance mode
          </label>
          <p>
            When enabled, visitors see the coming soon page and need a PIN. Turn it off to make
            offers public.
          </p>
          <label htmlFor="pin">New visitor PIN</label>
          <div className="pinrow">
            <input
              id="pin"
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              pattern="[0-9]{6,12}"
              maxLength={12}
              placeholder="6–12 digits"
            />
            <button className="publish">Save settings</button>
          </div>
          <small>Leave blank to keep the current PIN. Saving signs out preview visitors.</small>
          {message && (
            <p role="status">
              {message === "saved"
                ? "Settings saved."
                : message === "invalid"
                  ? "Enter 6–12 digits."
                  : "Could not save settings."}
            </p>
          )}
        </form>
      )}
    </section>
  );
  if (process.env.NODE_ENV === "development") return <Editor>{panel}</Editor>;
  return (
    <main className="admin">
      <nav>
        <Link href="/" className="wordmark">
          ayaale.
        </Link>
        <Link href="/">View site →</Link>
      </nav>
      <h1>Site settings</h1>
      {panel}
    </main>
  );
}
