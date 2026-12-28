import { Signup } from "./newsletter";
import Link from "next/link";
import "./site-footer.css";

export default function SiteFooter({ compact = false }: { compact?: boolean }) {
  const year = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
  return (
    <footer className={compact ? "site-footer" : "site-footer foot-full"}>
      <div className="foot-wrap">
        {!compact && (
          <>
            <Signup />
            <div className="foot-content">
              <div className="foot-brand">
                <Link href="/" className="foot-mark" aria-label="Ayaale home">
                  ayaale<span>.</span>
                </Link>
                <p>Stays, dining and day outs across Sri Lanka.</p>
              </div>
              <div className="foot-group">
                <h2>Explore</h2>
                <Link href="/#offers">Hotel offers</Link>
                <Link href="/trips">Trip planner</Link>
                <Link href="/map">Map</Link>
                <Link href="/calendar">Holiday calendar</Link>
                <Link href="/currency-converter">Currency converter</Link>
              </div>
              <div className="foot-group">
                <h2>Travellers</h2>
                <Link href="/account">Sign in or register</Link>
                <Link href="/trips">My trips</Link>
              </div>
              <div className="foot-group">
                <h2>Hotel partners</h2>
                <Link href="/account?role=hotel">Register your hotel</Link>
                <Link href="/admin">Manage offers</Link>
              </div>
            </div>
          </>
        )}
        <div className="foot-base">
          <span>© {year} Ayaale</span>
          <span>Made in Sri Lanka</span>
          {!compact && (
            <a href="#top" className="foot-top">
              Back to top
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20V4M5 11l7-7 7 7" />
              </svg>
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
