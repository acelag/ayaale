import AyaaleLogo from "../ayaale-logo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { allowed, settings } from "../gate";
import { base, pageMeta } from "../seo";
import SiteFooter from "../site-footer";
import SiteHeader from "../site-header";
import { complete, details, showLegal, updated } from "./details";
import "./legal.css";

export type Section = { id: string; title: string; body: ReactNode };

const names = { owner: "your name or business", email: "contact email" };
/** One of the owner's details, or a marked gap in a draft. */
export function Detail({ of }: { of: keyof typeof names }) {
  const value = details[of];
  if (!value) return <mark>[{names[of]}]</mark>;
  return of === "email" ? <a href={"mailto:" + value}>{value}</a> : <>{value}</>;
}

/** Who is behind the site. Only names someone when it isn't just the site's own name. */
export function RunBy() {
  const from = [details.address, "Sri Lanka"].filter(Boolean).join(", ");
  if (details.owner === "Ayaale") return <>Ayaale is run from {from}.</>;
  return (
    <>
      Ayaale is run by <Detail of="owner" />, {from}.
    </>
  );
}

export async function legalMeta(path: string, title: string): Promise<Metadata> {
  const site = await settings();
  if (site && !site.locked) return pageMeta(site, path);
  return { title, robots: { index: false, follow: false }, alternates: { canonical: base + path } };
}

/** These pages open while the rest of the site is private, since its newsletter form works then. */
export default async function LegalPage({
  title,
  intro,
  short,
  sections,
}: {
  title: string;
  intro: ReactNode;
  short: ReactNode[];
  sections: Section[];
}) {
  if (!showLegal) notFound();
  const site = await settings();
  const open = await allowed(site);
  return (
    <>
      {open ? (
        <SiteHeader preview={site?.locked ?? true} />
      ) : (
        <header className="legal-top">
          <Link className="wordmark" href="/">
            <AyaaleLogo />
          </Link>
        </header>
      )}
      <main className="legal">
        {!complete && (
          <p className="legal-draft" role="note">
            <strong>Draft.</strong> Only on this computer until the marked details are filled in.
          </p>
        )}
        <h1>{title}</h1>
        <p className="legal-date">Last updated {updated}</p>
        <div className="legal-intro">{intro}</div>
        <section className="legal-short" aria-labelledby="short">
          <h2 id="short">In short</h2>
          <ul>
            {short.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
        <div role="navigation" aria-label="On this page" className="legal-list">
          <ol>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={"#" + s.id}>{s.title}</a>
              </li>
            ))}
          </ol>
        </div>
        {sections.map((s, i) => (
          <Fragment key={s.id}>
            <h2 id={s.id}>
              {i + 1}. {s.title}
            </h2>
            {s.body}
          </Fragment>
        ))}
      </main>
      <SiteFooter compact={!open} />
    </>
  );
}
