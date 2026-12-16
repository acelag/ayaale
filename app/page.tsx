import SiteFooter from "./site-footer";
import { GoogleAnalytics } from "./google";
import Snowfall from "./snowfall";
import Grid from "./grid";
import { allowed, settings, session } from "./gate";
import Login from "./login";
export const dynamic = "force-dynamic";
export const metadata = { title: "Ayaale | Sri Lanka", robots: { index: false, follow: false } };
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await settings();
  const owner = (await session("super")) ? "super" : (await session("hotel")) ? "hotel" : null;
  if (await allowed(s))
    return (
      <>
        {s?.snowfall && <Snowfall />}
        <Grid owner={owner} privateView={s?.locked ?? true} />
        {!owner && <GoogleAnalytics title="Home" />}
        <SiteFooter />
      </>
    );
  return (
    <>
      <main className="launch">
        {s?.snowfall && <Snowfall />}
        <div className="wordmark">ayaale.</div>
        <div className="eyebrow">Something good is on its way</div>
        <h1>
          A little more to
          <br />
          look forward to.
        </h1>
        <p>
          Good stays, memorable meals and days well spent. We’re getting Ayaale ready to help you
          discover a little more of Sri Lanka.
        </p>
        <strong>Coming soon</strong>
        <small>Stays · Dining · Day Outs</small>
        <Login error={s ? (await searchParams).error : "offline"} />
      </main>
      <SiteFooter compact />
    </>
  );
}
