import type { ReactNode } from "react";
import type { IslandTime } from "./island-time";
import SiteFooter from "./site-footer";
import Snowfall from "./snowfall";
import TravelScene from "./travel-scene";
import "./coming-soon.css";

/** The bay with something above it, for the Coming Soon and sign-in screens. */
export default function SoonFrame({
  snowfall,
  sky,
  top,
  children,
}: {
  snowfall?: boolean;
  /** Sets the time of day, and lets the words and the card stand in the picture. */
  sky?: IslandTime;
  top: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <main className={sky ? "soon sign-in" : "soon"} data-sky={sky}>
        {snowfall && <Snowfall />}
        <div className="soon-top">{top}</div>
        <div className="soon-body">{children}</div>
        {sky && <div className="si-sky" aria-hidden="true" />}
        <TravelScene />
        {sky && <div className="si-light" aria-hidden="true" />}
      </main>
      {/* Only on sign-in. The maintenance page stands on its own. */}
      {sky && <SiteFooter compact />}
    </>
  );
}
