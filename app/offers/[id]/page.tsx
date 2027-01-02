import HotelLogo from "../../hotel-logo";
import { serviceHours, weekdayNames } from "../../offer-terms";
import { soldLabel } from "../../offer-sold";
import LocationMap from "../../map/location-map";
import { hotelProfile } from "../../api/hotel-profile/store";
import { logoAddress } from "../../api/hotel-logo/logos";
import { matchesVenue } from "../../hotel-profile";
import { venuePoint } from "../../venue-point";
import { districtFor } from "../../offer-locations";
import { townPoints } from "../../map/town-points";
import "./location.css";
import MealBadge, { stayPlan } from "../../meal-badge";
import SiteHeader from "../../site-header";
import SiteFooter from "../../site-footer";
import { pageMeta } from "../../seo";
import { GoogleAnalytics } from "../../google";
import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { allowed, hotelAccount, session, settings } from "../../gate";
import ComingSoon from "../../coming-soon";
import { ownOffer, publicOffers } from "../../api/offers/store";
import { money, price, unit, offerPath } from "../../card";
import { AboutPriceLink } from "../../about-price";
import Actions from "./actions";
import BackLink from "./back-link";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };
/** What a hotel is told about its own offer when guests can't see it. */
const reasons = {
  Published: "Guests will see it once your business is approved.",
  Scheduled: "Guests will see it from its start date.",
  Paused: "This offer is paused, so guests can’t see it.",
  Expired: "This offer has ended, so guests can’t see it.",
};
const lookup = cache(async (id: string) => {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) return null;
  const s = await settings();
  const now = Date.now();
  const open = await allowed(s);
  // A hotel can look at its own offer before anyone else can.
  const own = await ownOffer(id, await hotelAccount(), now);
  if (own && (own.hidden || !open)) {
    const preview = !own.hidden
      ? "Guests will see it when Ayaale opens."
      : own.hidden === "Scheduled" && !own.approved
        ? "Guests will see it from its start date, once your business is approved."
        : reasons[own.hidden];
    return { locked: false as const, h: own.h, site: s, privateView: true, now, preview };
  }
  if (!open)
    return { locked: true as const, offline: !s, screen: s?.screen, snowfall: s?.snowfall };
  const h = own?.h ?? (await publicOffers(now)).find((row) => row.id === id);
  if (!h) return null;
  return { locked: false as const, h, site: s, privateView: !s || s.locked, now, preview: "" };
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await lookup((await params).id);
  if (!data || data.locked || data.privateView)
    return { title: "Ayaale | Private preview", robots: { index: false, follow: false } };
  const { h } = data;
  const title = h.name + " · " + h.discount + "% off | Ayaale";
  const description =
    h.city + " · " + h.room + " · " + h.meal + " · LKR " + money(price(h)) + " per " + unit(h);
  return pageMeta(data.site, offerPath(h), { title, description, image: h.image });
}
export default async function Offer({ params, searchParams }: Props) {
  const { id } = await params;
  const data = await lookup(id);
  if (!data) notFound();
  if (data.locked)
    return (
      <ComingSoon
        destination={`offers/${id}`}
        screen={data.screen}
        snowfall={data.snowfall}
        error={data.offline ? "offline" : (await searchParams).error}
      />
    );
  const { h, now, preview } = data;
  const plan = stayPlan(h);
  const saved = await hotelProfile(h.accountId ?? "original-hotel").catch(() => null);
  const profile = saved && matchesVenue(saved, h) ? saved : null;
  const venue = venuePoint(h.coordinates) ?? venuePoint(profile?.coordinates);
  const district = h.district || profile?.district || districtFor(h.city);
  const point = venue ?? townPoints[district + "/" + h.city.trim()];
  const destination =
    venue?.join(",") ||
    [profile?.address || (!h.sample && h.name), h.city, district, "Sri Lanka"]
      .filter(Boolean)
      .join(", ");
  const mapsUrl =
    "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination);
  const owner = (await session("hotel")) || (await session("super"));
  return (
    <>
      <SiteHeader preview={data.privateView} />
      <main className="py-6 md:py-10">
        {preview ? (
          <p className="venue-preview" role="status">
            <span>
              <strong>Preview.</strong> {preview}
            </span>
            <Link href="/admin">Back to Partner Admin</Link>
          </p>
        ) : (
          <BackLink key={h.id} id={h.id} />
        )}
        <article className="venue-offer">
          <div
            className="venue-cover bg-cover bg-center"
            role="img"
            aria-label={h.name}
            style={{
              backgroundImage:
                (h.image ? "url(" + JSON.stringify(h.image) + "), " : "") +
                "linear-gradient(155deg,#80c6bc,#18495b)",
            }}
          />
          <section className="venue-details min-w-0 p-6 md:p-10 wrap-anywhere">
            <MealBadge offer={h} />
            <div className="text-sm font-semibold text-[#14624f]">
              {h.kind ?? "Stays"}
              {h.sample ? " · Sample offer" : h.test && " · Test offer"} · {h.city}, Sri Lanka
            </div>
            <h1 className="my-3 text-3xl font-bold tracking-tight md:text-4xl">
              <HotelLogo logo={logoAddress(profile?.logo)} size={48} />
              {h.name}
            </h1>
            <div>
              {h.room}
              {!plan && " · " + h.meal}
            </div>
            {h.sold && <div className="mt-1 font-semibold">{soldLabel(h)}</div>}
            {plan && (
              <p className="mt-3 rounded-xl bg-[#eef7f2] p-3 text-sm text-[#104c3e]">
                <strong>{plan.label}</strong> · {plan.description}
              </p>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <strong className="rounded-lg bg-[#14624f] px-3 py-1 text-white">
                {h.discount}% OFF
              </strong>
              <del>LKR {money(h.rate)}</del>
            </div>
            <div className="mt-2">
              <strong className="text-3xl font-bold">LKR {money(price(h))}</strong> / {unit(h)}
            </div>
            <AboutPriceLink lkr={price(h)} />
            <div className="text-[#14624f]">
              Save LKR {money(Math.round((h.rate - price(h)) * 100) / 100)} per {unit(h)}
            </div>
            {h.terms && (
              <section className="mt-5">
                <h2 className="text-base">Offer conditions</h2>
                {h.terms.opens && <p>Service {serviceHours(h.terms)} · Sri Lanka time</p>}
                {h.terms.duration && <p>{h.terms.duration} minutes</p>}
                {h.terms.min && <p>Minimum guests · {h.terms.min}</p>}
                {h.terms.max && <p>Maximum guests · {h.terms.max}</p>}
                {h.terms.capacity && <p>Guests per room · {h.terms.capacity}</p>}
                {h.terms.extra !== undefined && (
                  <p>Extra per booking · LKR {money(h.terms.extra)}</p>
                )}
                {!!h.terms.weekdays?.length && (
                  <p>Excludes {h.terms.weekdays.map((d) => weekdayNames[d]).join(", ")}</p>
                )}
                {h.terms.excluded && <p>Excluded dates · {h.terms.excluded}</p>}
                {h.terms.conditions && <p>{h.terms.conditions}</p>}
              </section>
            )}
            {!!profile?.facilities.length && (
              <section className="mt-5">
                <h2 className="text-base">Facilities</h2>
                <ul className="venue-facilities">
                  {profile.facilities.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </section>
            )}
            <Actions
              h={{
                id: h.id,
                terms: h.terms,
                starts: h.starts,
                coordinates: h.coordinates,
                district: h.district,
                sample: h.sample,
                test: h.test,
                sold: h.sold,
                name: h.name,
                city: h.city,
                kind: h.kind,
                category: h.category,
                meal: h.meal,
                room: h.room,
                rate: h.rate,
                deal: h.deal,
                discount: h.discount,
                expires: h.expires,
                contact: h.contact,
                image: h.image,
              }}
              now={now}
              owner={!!owner}
              preview={!!preview}
            />
          </section>
          <section className="venue-location" aria-label="Location">
            {point && <LocationMap lat={point[0]} lng={point[1]} city={h.city} exact={!!venue} />}
            <div className="venue-caption">
              <div>
                <h2>{h.city}, Sri Lanka</h2>
                {profile?.address && <p>{profile.address}</p>}
                <p>
                  {venue
                    ? "Location provided by the venue"
                    : point
                      ? "Approximate area · Confirm the destination before travelling."
                      : "Confirm the address with the venue."}
                </p>
              </div>
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                Get Directions ↗
              </a>
            </div>
          </section>
        </article>
        <aside>Confirm availability and rates with the venue before booking.</aside>
      </main>
      {!owner && <GoogleAnalytics title="Offer" />}
      <SiteFooter />
    </>
  );
}
