import { KeepInvitation } from "./members";
import SiteHeader from "../site-header";
import { cache } from "react";
import { pageMeta } from "../seo";
import { GoogleAnalytics } from "../google";
import Link from "next/link";
import { allowed, settings, session } from "../gate";
import Login from "../login";
import { member } from "../account/session";
import Planner from "./planner";
export const dynamic = "force-dynamic";
const getSite = cache(settings);
export async function generateMetadata() {
  if (await member())
    return { title: "My trips | Ayaale", robots: { index: false, follow: false } };
  return pageMeta(await getSite(), "/trips");
}
export default async function Trips({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await getSite();
  if (!(await allowed(s)))
    return (
      <main className="launch">
        <KeepInvitation />
        <Link className="wordmark" href="/">
          ayaale.
        </Link>
        <div className="eyebrow">Private preview</div>
        <h1>Plan your next trip.</h1>
        <p>Enter your preview PIN to open the trip planner.</p>
        <Login trips error={s ? (await searchParams).error : "offline"} />
      </main>
    );
  const user = await member();
  const owner = (await session("hotel")) || (await session("super"));
  return (
    <>
      <SiteHeader preview={!!s?.locked} />
      <Planner
        isTraveller={user?.role === "traveller"}
        aiEnabled={Boolean(user && process.env.OPENAI_API_KEY)}
        key={user?.value ?? "guest"}
        account={user?.value}
      />
      {!owner && <GoogleAnalytics title="Trips" />}
    </>
  );
}
