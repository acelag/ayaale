import { Signup } from "./newsletter";
import Link from "next/link";
import "./site-footer.css";

export default function SiteFooter({ compact = false }: { compact?: boolean }) {
  const year = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
  return (
    <footer className="site-footer">
      <div className="foot-wrap">
        {!compact && <Signup />}
        {!compact && (
          <div className="foot-content">
            <div className="foot-brand">
              <Link href="/" aria-label="Ayaale home">
                ayaale<span>.</span>
              </Link>
              <p>Discover stays, dining and day outs across Sri Lanka.</p>
              <svg aria-hidden="true" viewBox="0 0 300 70" fill="none">
                <circle cx="182" cy="33" r="19" fill="#ffd88d" />
                <path fill="#37766a" d="M0 55Q25 23 64 43T146 40Q183 29 213 42T300 30V70H0Z" />
                <path fill="#23584d" d="M0 46Q40 34 95 54T205 50Q252 20 300 50V70H0Z" />
                <path fill="#0c4037" d="M0 64Q72 43 136 62T300 49V70H0Z" />
                <g stroke="#a7dccc" strokeWidth="1.6" strokeLinecap="round">
                  <path d="M106 16q6-1 10 4 3-6 10-7M131 26q4 0 7 3 2-4 7-5M89 28q3 0 5 2 2-3 5-3" />
                </g>
              </svg>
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
        )}
        <div className="foot-base">
          <span>© {year} Ayaale</span>
          <span className="foot-origin">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.7" />
            </svg>
            Made in Sri Lanka
          </span>
          {!compact && (
            <a href="#top">
              Back to top <span aria-hidden="true">↑</span>
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
