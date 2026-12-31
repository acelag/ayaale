"use client";
import HotelLogo from "./hotel-logo";
import dynamic from "next/dynamic";
import { automatic, bannerStyle, type Banners } from "./banners";
import { openedFromList } from "./last-list";
import MealBadge from "./meal-badge";
import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import "./beach-banner.css";
import { offerPath, unit, Icon, money, price, validity, type Hotel } from "./card";

// Only downloaded when the banner shows it, and left alone when the slides change.
const BeachScene = memo(dynamic(() => import("./beach-scene"), { ssr: false }));

const headlines: Record<string, string> = {
  Beach: "by the sea.",
  City: "in the city.",
  "Hill country": "in the hills.",
};
/** Shown in place of the banner and list while no hotel has a live offer. */
export function ComingOffers() {
  return (
    <section id="offers" className="beach-banner coming-offers" aria-label="Offers">
      <BeachScene />
      <div className="spotlight">
        <div className="pitch">
          <div className="eyebrow">Explore Sri Lanka</div>
          <h1>
            New offers <br />
            <span>are on the way.</span>
          </h1>
          <p>Meanwhile, find places to visit or plan your trip.</p>
          <div className="hero-actions">
            <Link href="/map">
              Explore the map <Icon kind="arrow" />
            </Link>
            <Link href="/trips">Plan a trip</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
export default function Featured({
  offers,
  now,
  banners = automatic,
  browse,
}: {
  offers: Hotel[];
  now: number;
  banners?: Banners;
  browse: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const start = useRef<number | null>(null);
  const count = offers.length;
  const current = index % count;
  const hotel = offers[current];
  const slide = banners.slides.find((s) => s.id === hotel?.id);
  useEffect(() => {
    if (
      paused ||
      hover ||
      count < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), banners.seconds * 1000);
    return () => clearInterval(id);
  }, [paused, hover, count, banners.seconds]);
  function select(i: number) {
    setPaused(true);
    setIndex((i + count) % count);
  }
  if (!hotel) return null;
  const scene = bannerStyle(banners) === "scene";
  // Phones leave out the usual introduction. If any slide has its own words, all of them keep a
  // description, so the page below doesn't jump between slides.
  const described = banners.slides.some((s) => s.description.trim());
  const content = (
    <>
      <div className={described ? "pitch" : "pitch pitch-short"}>
        <div className="eyebrow">Explore Sri Lanka</div>
        <h1>
          {slide?.headline.trim() ||
            (hotel.kind === "Dining"
              ? "A table"
              : hotel.kind === "Day Outs"
                ? "A day out"
                : "A little longer")}
          <br />
          <span>{slide?.accent.trim() || headlines[hotel.category] || "away."}</span>
        </h1>
        <p>
          {slide?.description.trim() || (
            <>
              Discover stays, dining and day outs across Sri Lanka.
              <span className="pitch-more"> Compare prices and see how long each offer lasts.</span>
            </>
          )}
        </p>
        <div className="hero-actions">
          <a href="#offers" onClick={browse}>
            Browse all offers <Icon kind="arrow" />
          </a>
          <Link
            prefetch={false}
            href={offerPath(hotel)}
            onNavigate={() => openedFromList(hotel.id)}
          >
            View offer
          </Link>
        </div>
        <ul>
          <li>Offer expiry dates</li>
          <li>Prices in LKR</li>
          <li>Save favourites</li>
        </ul>
      </div>
      <div
        className="showcase"
        onTouchStart={(e) => {
          start.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (start.current !== null) {
            const diff = start.current - e.changedTouches[0].clientX;
            if (Math.abs(diff) > 50) select(current + Math.sign(diff));
          }
          start.current = null;
        }}
      >
        <div className="deck">
          {offers.slice(0, 3).map((_, i) => {
            const h = offers[(current + i) % count];
            return (
              <div
                key={h.id}
                aria-hidden={i !== 0}
                className={"poster layer" + i}
                style={{
                  backgroundImage:
                    "linear-gradient(180deg, #09201c33,transparent 35%,#041d1bf5),url(" +
                    JSON.stringify(h.image) +
                    ")",
                }}
              >
                {i === 0 && (
                  <>
                    <div className="hero-badges">
                      <b>{h.discount}% OFF</b>
                      <span suppressHydrationWarning>
                        <Icon kind="calendar" />
                        {validity(h.expires, now, h.kind)}
                      </span>
                    </div>
                    <div className="hero-info">
                      <MealBadge offer={h} />
                      <small>
                        <Icon kind="pin" />
                        {h.kind ?? "Stays"}
                        {h.sample && " · Sample offer"} · {h.city}, Sri Lanka
                      </small>
                      <h2>
                        <Link
                          prefetch={false}
                          href={offerPath(h)}
                          onNavigate={() => openedFromList(h.id)}
                        >
                          <HotelLogo logo={h.logo} size={36} />
                          {h.name}
                        </Link>
                      </h2>
                      <div className="hero-rate">
                        <span>
                          <del>LKR {money(h.rate)}</del>
                        </span>
                        <strong>
                          LKR {money(price(h))}
                          <em> / {unit(h)}</em>
                        </strong>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        {count > 1 && (
          <div className="slide-controls">
            <button aria-label="Previous offer" onClick={() => select(current - 1)}>
              <Icon kind="arrow" />
            </button>
            <div className="indicators">
              {offers.map((h, i) => (
                <button
                  key={h.id}
                  aria-label={"Show " + h.name}
                  aria-current={current === i}
                  onClick={() => select(i)}
                />
              ))}
            </div>
            <button aria-label="Next offer" onClick={() => select(current + 1)}>
              <Icon kind="arrow" />
            </button>
            <button
              aria-label={paused ? "Play slideshow" : "Pause slideshow"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setPaused(!paused)}
            >
              {paused ? "▶" : "Ⅱ"}
            </button>
          </div>
        )}
      </div>
    </>
  );
  return (
    <section
      className={"featured-offers " + (scene ? "beach-banner" : "spotlight")}
      aria-label="Featured offers"
      aria-roledescription="carousel"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setPaused(true)}
    >
      {scene ? (
        <>
          <BeachScene />
          <div className="spotlight">{content}</div>
        </>
      ) : (
        content
      )}
    </section>
  );
}
