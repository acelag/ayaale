import AyaaleLogo from "./ayaale-logo";
import BackToTop from "./back-to-top";
import FooterBeach from "./footer-beach";
import { Signup } from "./newsletter";
import Link from "next/link";
import { showLegal } from "./legal/details";
import "./site-footer.css";

export default function SiteFooter({ compact = false }: { compact?: boolean }) {
  const year = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
  return (
    <footer className={compact ? "site-footer" : "site-footer foot-full"}>
      {!compact && <FooterBeach />}
      <div className="foot-wrap">
        {!compact && (
          <>
            <Signup />
            <div className="foot-content">
              <div className="foot-brand">
                <Link href="/" className="foot-mark" aria-label="Ayaale home">
                  <AyaaleLogo white />
                </Link>
                <p>Stays, dining and day outs across Sri Lanka.</p>
              </div>
              <div className="foot-group">
                <h2>Explore</h2>
                {/* Phones hide the links that are already in their bottom menu. */}
                <Link href="/#offers" className="foot-tabbed">
                  Hotel offers
                </Link>
                <Link href="/trips" className="foot-tabbed">
                  Trip planner
                </Link>
                <Link href="/map" className="foot-tabbed">
                  Map
                </Link>
                <Link href="/calendar" className="foot-tabbed">
                  Holiday calendar
                </Link>
                <Link href="/currency-converter">Currency converter</Link>
              </div>
              <div className="foot-group">
                <h2>Travellers</h2>
                <Link href="/account">Sign in or register</Link>
                <Link href="/trips" className="foot-tabbed">
                  My trips
                </Link>
              </div>
              <div className="foot-group">
                <h2>Hotel partners</h2>
                <Link href="/account?role=hotel&new=1">Register your hotel</Link>
                <Link href="/admin">Manage offers</Link>
              </div>
            </div>
          </>
        )}
        <div className="foot-base">
          <span>© {year} Ayaale</span>
          <span>Made in Sri Lanka</span>
          {showLegal && (
            <span className="foot-legal">
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
            </span>
          )}
          {!compact && <BackToTop />}
        </div>
      </div>
    </footer>
  );
}
