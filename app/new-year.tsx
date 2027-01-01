import type { ReactNode } from "react";
import AyaaleLogo from "./ayaale-logo";
import Fireworks from "./fireworks";
import { Signup } from "./newsletter";
import SiteFooter from "./site-footer";
import "./new-year.css";

/** The maintenance page for the new year: all white, with the dot of the logo as the 0 in 2027. */
export default function NewYear({ pin, signup }: { pin: ReactNode; signup: boolean }) {
  return (
    <>
      <main className="new-year">
        <Fireworks />
        <div className="ny-top">
          <div className="wordmark">
            <AyaaleLogo />
          </div>
          {pin}
        </div>
        <div className="ny-body">
          <p className="ny-wish">Happy New Year</p>
          <svg className="ny-2027" viewBox="0 0 800 250" role="img" aria-label="2027">
            <g className="ny-digits">
              <path pathLength="1" d="M34 84C34 4 160 4 160 84 160 138 86 164 36 227H166" />
              <path pathLength="1" d="M456 84C456 4 582 4 582 84 582 138 508 164 458 227H588" />
              <path pathLength="1" d="M640 25H772L690 227" />
            </g>
            <circle className="ny-ring" cx="311" cy="126" r="112" />
            <circle className="ny-ring late" cx="311" cy="126" r="112" />
            <g className="ny-fall">
              <circle className="ny-dot" cx="311" cy="126" r="112" />
            </g>
          </svg>
          <h1>Here’s to wandering more.</h1>
          <p className="ny-about">
            We’re getting Ayaale ready for a year of stays, dining and day outs across
            Sri&nbsp;Lanka. See you very soon.
          </p>
          {signup && (
            <Signup title="Be the first to hear" about="We’ll email you when it’s here." />
          )}
          <p className="ny-wishes">
            <span lang="si">සුබ නව වසරක් වේවා</span>
            <span lang="ta">இனிய புத்தாண்டு நல்வாழ்த்துகள்</span>
          </p>
        </div>
      </main>
      <SiteFooter compact />
    </>
  );
}
