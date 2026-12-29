import type { ReactNode } from "react";
import Link from "next/link";
import SoonFrame from "./soon-frame";

/** A private page's PIN screen. The page passes its own PIN form as children. */
export default function LockedPage({
  title,
  text,
  snowfall,
  children,
}: {
  title: string;
  text: string;
  snowfall?: boolean;
  children: ReactNode;
}) {
  return (
    <SoonFrame
      snowfall={snowfall}
      top={
        <Link className="wordmark" href="/" aria-label="Ayaale home">
          ayaale<span>.</span>
        </Link>
      }
    >
      <div>
        <div className="eyebrow">Private preview</div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      <div className="soon-card">
        {children}
        <p>
          No PIN yet? <Link href="/">Get our news by email</Link>
        </p>
      </div>
    </SoonFrame>
  );
}
