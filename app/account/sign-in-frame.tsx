import type { ReactNode } from "react";
import Link from "next/link";
import AyaaleLogo from "../ayaale-logo";
import { islandTime } from "../island-time";
import SoonFrame from "../soon-frame";
import "./account.css";
import "./sign-in.css";

/** Carries the code away, once, when an email has been asked for. */
function PaperPlane() {
  return (
    <div className="si-post" aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <path d="M3 18 37 4 25 35 18 23Z" fill="#fff" />
        <path d="M37 4 18 23 17 33 21.5 28.5Z" fill="#cfe0dc" />
        <path d="M3 18 37 4 18 23Z" fill="#f1f7f5" />
      </svg>
    </div>
  );
}
/** The bay from the coming-soon page, under the sky Sri Lanka has right now. */
export default function SignInFrame({
  title,
  about,
  back,
  posted,
  children,
}: {
  title: string;
  about: string;
  back: { href: string; label: string };
  /** Whether an email has just been sent. */
  posted?: boolean;
  children: ReactNode;
}) {
  const { sky, greeting } = islandTime(new Date());
  return (
    <SoonFrame
      sky={sky}
      top={
        <>
          <Link className="wordmark" href="/" aria-label="Ayaale home">
            <AyaaleLogo white={sky === "night" || sky === "sunset"} />
          </Link>
          <Link className="si-back" href={back.href}>
            {back.label}
          </Link>
        </>
      }
    >
      <div className="si-words">
        <div className="eyebrow">{greeting}</div>
        <h1>{title}</h1>
        <p>{about}</p>
      </div>
      <div className="member si-card">
        {posted && <PaperPlane />}
        <section>{children}</section>
      </div>
    </SoonFrame>
  );
}
