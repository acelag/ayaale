import type { ReactNode } from "react";
import SiteFooter from "./site-footer";
import Snowfall from "./snowfall";
import TravelScene from "./travel-scene";
import "./coming-soon.css";

/** The logo row, train scene and footer shared by the coming soon page and the locked pages. */
export default function SoonFrame({
  snowfall,
  top,
  children,
}: {
  snowfall?: boolean;
  top: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <main className="soon">
        {snowfall && <Snowfall />}
        <div className="soon-top">{top}</div>
        <div className="soon-body">{children}</div>
        <TravelScene />
      </main>
      <SiteFooter compact />
    </>
  );
}
