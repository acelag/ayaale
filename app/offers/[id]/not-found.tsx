import AyaaleLogo from "../../ayaale-logo";
import Link from "next/link";
export default function Unavailable() {
  return (
    <main className="launch">
      <Link href="/" className="wordmark">
        <AyaaleLogo />
      </Link>
      <h1>Offer unavailable</h1>
      <p>This offer may have expired or been removed.</p>
      <Link href="/#offers" className="font-semibold underline">
        Browse current offers
      </Link>
    </main>
  );
}
