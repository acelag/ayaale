import { GoogleAnalytics } from "../../google";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allowed, session, settings } from "../../gate";
import Login from "../../login";
import { read } from "../../api/offers/store";
import { money, price, unit, offerPath } from "../../card";
import Actions from "./actions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };
const lookup = cache(async (id: string) => {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) return null;
  const s = await settings();
  if (!(await allowed(s))) return { locked: true as const, offline: !s };
  const h = (await read()).find((row) => row.id === id);
  if (!h || h.expires <= Date.now()) return null;
  return { locked: false as const, h, privateView: !s || s.locked, now: Date.now() };
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await lookup((await params).id);
  if (!data || data.locked || data.privateView)
    return { title: "Ayaale | Private preview", robots: { index: false, follow: false } };
  const { h } = data;
  const base = "https://ayaale.com";
  const url = base + offerPath(h);
  const title = h.name + " · " + h.discount + "% off | Ayaale";
  const description =
    h.city + " · " + h.room + " · " + h.meal + " · LKR " + money(price(h)) + " per " + unit(h);
  const images = h.image ? [new URL(h.image, base).href] : [];
  return {
    title,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: url },
    openGraph: { title, description, images, url, type: "website", siteName: "Ayaale" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
export default async function Offer({ params, searchParams }: Props) {
  const { id } = await params;
  const data = await lookup(id);
  if (!data) notFound();
  if (data.locked)
    return (
      <main className="launch">
        <Link className="wordmark" href="/">
          ayaale.
        </Link>
        <div className="eyebrow">Private preview</div>
        <h1>View this offer</h1>
        <p>Enter your preview PIN to continue.</p>
        <Login offerId={id} error={data.offline ? "offline" : (await searchParams).error} />
      </main>
    );
  const { h, now } = data;
  const owner = (await session("hotel")) || (await session("super"));
  return (
    <>
      <header>
        <nav>
          <Link href="/" className="wordmark">
            ayaale.
          </Link>
          <Link className="font-semibold text-[#14624f]" href="/#offers">
            ← All offers
          </Link>
          {data.privateView && (
            <form action="/access" method="post">
              <button name="action" value="logout">
                Sign out
              </button>
            </form>
          )}
        </nav>
      </header>
      <main className="py-8 md:py-14">
        <article className="grid md:grid-cols-2">
          <div
            className="min-h-64 bg-cover bg-center md:min-h-[480px]"
            role="img"
            aria-label={h.name}
            style={{
              backgroundImage:
                (h.image ? "url(" + JSON.stringify(h.image) + "), " : "") +
                "linear-gradient(155deg,#80c6bc,#18495b)",
            }}
          />
          <section className="min-w-0 p-6 md:p-10 wrap-anywhere">
            <div className="text-sm font-semibold text-[#14624f]">
              {h.kind ?? "Stays"} · {h.city}, Sri Lanka
            </div>
            <h1 className="my-3 text-3xl font-bold tracking-tight md:text-4xl">{h.name}</h1>
            <div>
              {h.room} {unit(h) === "night" ? "· 2 adults" : ""} · {h.meal}
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <strong className="rounded-lg bg-[#14624f] px-3 py-1 text-white">
                {h.discount}% OFF
              </strong>
              <del>LKR {money(h.rate)}</del>
            </div>
            <div className="mt-2">
              <strong className="text-3xl font-bold">LKR {money(price(h))}</strong> / {unit(h)}
            </div>
            <div className="text-[#14624f]">
              Save LKR {money(Math.round((h.rate - price(h)) * 100) / 100)} per {unit(h)}
            </div>
            <Actions
              h={{
                id: h.id,
                name: h.name,
                city: h.city,
                kind: h.kind,
                category: h.category,
                meal: h.meal,
                room: h.room,
                rate: h.rate,
                discount: h.discount,
                expires: h.expires,
                contact: h.contact,
                image: h.image,
              }}
              now={now}
              owner={!!owner}
            />
          </section>
        </article>
        <aside>Confirm availability and rates with the venue before booking.</aside>
      </main>
      {!owner && <GoogleAnalytics title="Offer" />}
    </>
  );
}
