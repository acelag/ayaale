import AyaaleLogo from "./ayaale-logo";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "./card";
import SiteFooter from "./site-footer";

export const metadata: Metadata = {
  title: "Page not found | Ayaale",
  robots: { index: false, follow: false },
};

/** Also works while the site is private, so it only leads to the home page. */
export default function NotFound() {
  return (
    <>
      <main className="lost">
        <Link href="/" className="wordmark" aria-label="Ayaale home">
          <AyaaleLogo />
        </Link>
        <div>
          <p className="eyebrow">Page not found</p>
          <h1>This road leads nowhere.</h1>
          <p>The page may have moved, or the link may be mistyped.</p>
          <Link href="/" className="lost-home">
            Go to the home page <Icon kind="arrow" />
          </Link>
        </div>
      </main>
      <SiteFooter compact />
    </>
  );
}
