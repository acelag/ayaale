import { GoogleAnalytics } from "../google";
import Link from "next/link";
import { allowed, settings, session } from "../gate";
import Login from "../login";
import { member } from "../account/session";
import Planner from "./planner";
export const dynamic = "force-dynamic";
export const metadata = { title: "My trips | Ayaale", robots: { index: false, follow: false } };
export default async function Trips({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await settings();
  if (!(await allowed(s)))
    return (
      <main className="launch">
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
      <Planner key={user?.value ?? "guest"} account={user?.value} preview={!!s?.locked} />
      {!owner && <GoogleAnalytics title="Trips" />}
    </>
  );
}
