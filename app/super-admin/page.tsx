import TestLogin from "../test-login";
import BannerPanel from "./banner-panel";
import PlanningNote from "./planning-note";
import { Newsletter } from "../newsletter";
import Places from "./places";
import Hotels from "./hotels";
import Dashboard from "./dashboard";
import "./dashboard.css";
import SeoPanel from "./seo-panel";
import { defaults } from "../seo";
import Analytics from "./analytics";
import SnowWidget from "./snow-widget";
import Status from "./status";
import { session, settings } from "../gate";
import Login from "../login";
export const metadata = { title: "Ayaale | Super Admin" };
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;
  if (!(await session("super")))
    return (
      <main className="launch admin-login">
        <Link className="wordmark" href="/">
          ayaale.
        </Link>
        <h1>Super Admin sign in</h1>
        <TestLogin role={"super"} />
        <p>Manage maintenance mode and private preview access.</p>
        <Login role="super" error={error} />
        <Link className="back-home" href="/">
          ← Back to Ayaale
        </Link>
      </main>
    );
  const s = await settings();
  const panel = (
    <section className="access-panel">
      <div className="access-heading">
        <h2>Site access</h2>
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

  return (
    <Dashboard
      locked={s?.locked}
      showAccess={!!message}
      analytics={<Analytics />}
      banners={s && <BannerPanel initial={s.banners ?? undefined} />}
      newsletter={<Newsletter />}
      hotels={<Hotels />}
      places={<Places />}
      services={<Status />}
      access={panel}
      seo={s && <SeoPanel initial={s.seo ?? defaults} locked={s.locked} />}
      effects={s && <SnowWidget initial={s.snowfall === true} />}
      notes={s && <PlanningNote initial={s.progress ?? undefined} />}
    />
  );
}
