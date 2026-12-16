import { GoogleAnalytics } from "../google";
import Link from "next/link";
import { allowed, settings, session } from "../gate";
import Login from "../login";
import Converter from "./converter";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Currency converter | Ayaale",
  robots: { index: false, follow: false },
};
export default async function Currency({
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
        <h1>Currency converter</h1>
        <p>Enter your preview PIN to open the currency converter.</p>
        <Login converter error={s ? (await searchParams).error : "offline"} />
      </main>
    );
  const owner = (await session("hotel")) || (await session("super"));
  return (
    <>
      <Converter preview={!!s?.locked} />
      {!owner && <GoogleAnalytics title="Currency converter" />}
    </>
  );
}
