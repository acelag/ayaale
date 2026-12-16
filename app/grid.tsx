"use client";
import { PageView, track } from "./metrics";

import { useEffect, useRef, useState } from "react";

import Featured from "./featured";
import Link from "next/link";
import { kinds, Card, Icon, price } from "./card";
import { useOffers } from "./use-offers";
export default function Grid({
  owner,
  privateView,
}: {
  owner: "super" | "hotel" | null;
  privateView: boolean;
}) {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const [kind, setKind] = useState("All");
  const [category, setCategory] = useState("All offers");
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const ids = JSON.parse(sessionStorage.getItem("ayaale.saved") || "[]");
        if (Array.isArray(ids)) setSaved(ids);
      } catch {}
    });
  }, []);
  const [onlySaved, setOnlySaved] = useState(false);
  const [sort, setSort] = useState("Ending soon");

  const { hotels, now, error } = useOffers();
  const active = (hotels ?? []).filter((h) => h.expires > now);
  const featured = kinds.flatMap((k) =>
    active.filter((h) => (h.kind ?? "Stays") === k).slice(0, 2),
  );
  const visible = active.filter(
    (h) =>
      (kind === "All" || kind === (h.kind ?? "Stays")) &&
      (category === "All offers" || category === h.category) &&
      (!onlySaved || saved.includes(h.id)) &&
      terms.every((term) =>
        [h.kind ?? "Stays", h.name, h.city, h.category, h.room, h.meal].some((field) =>
          field.toLowerCase().includes(term),
        ),
      ),
  );
  if (sort === "Ending soon") visible.sort((a, b) => a.expires - b.expires);
  if (sort === "Lowest price") visible.sort((a, b) => price(a) - price(b));
  if (sort === "Biggest discount") visible.sort((a, b) => b.discount - a.discount);
  return (
    <>
      {privateView && (
        <div className="previewbar">
          Private preview
          <form action="/access" method="post">
            <button name="action" value="logout">
              Sign out
            </button>
          </form>
        </div>
      )}
      <header id="top">
        <nav className="flex-wrap gap-2 max-sm:h-auto max-sm:py-3">
          <Link href="/" className="wordmark" aria-label="Ayaale home">
            ayaale<span aria-hidden="true">.</span>
          </Link>
          <Link href="/trips" className="text-sm font-semibold text-[#14624f] hover:underline">
            Trips
          </Link>
          <Link
            href="/currency-converter"
            className="text-sm font-semibold text-[#14624f] hover:underline"
          >
            Currency
          </Link>
          {!owner && (
            <Link className="text-sm font-semibold text-[#14624f]" href="/admin">
              Hotel owners
            </Link>
          )}
          {owner && (
            <Link className="adminlink" href={owner === "super" ? "/super-admin" : "/admin"}>
              {owner === "super" ? "Super Admin" : "Hotel Admin"}
            </Link>
          )}
          <button
            className="saved"
            aria-pressed={onlySaved}
            onClick={() => {
              setOnlySaved(!onlySaved);
              setKind("All");
              setCategory("All offers");
            }}
          >
            <Icon kind="heart" />
            Saved ({saved.length})
          </button>
        </nav>
      </header>
      <main>
        <PageView page="Home" />
        {!onlySaved && hotels && (
          <Featured
            browse={() => {
              setQuery("");
              setKind("All");
              setCategory("All offers");
            }}
            offers={featured}
            now={now}
          />
        )}
        <div id="offers" className="offer-heading">
          {onlySaved ? (
            <h1>Saved offers</h1>
          ) : (
            <h2>{sort === "Ending soon" ? "Offers ending soon" : "All offers"}</h2>
          )}
        </div>
        <div className="offer-types" role="group" aria-label="Offer type">
          {["All", ...kinds].map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setCategory("All offers");
              }}
            >
              {k}
              <span>
                {
                  active.filter(
                    (h) =>
                      (k === "All" || k === (h.kind ?? "Stays")) &&
                      (!onlySaved || saved.includes(h.id)),
                  ).length
                }
              </span>
            </button>
          ))}
        </div>
        <search className="offer-search">
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input
            ref={search}
            type="search"
            aria-label="Search offers"
            placeholder="Search stays, dining, or day outs"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                search.current?.focus();
              }}
            >
              <Icon kind="close" />
            </button>
          )}
        </search>
        <div className="sr-only" role="status">
          {hotels && terms.length > 0 ? visible.length + " matching offers" : ""}
        </div>
        <section className="controls" aria-label="Offer filters">
          <div className="filters">
            {["All offers", "Beach", "Hill country", "City"].map((c) => (
              <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
                {c === "All offers" ? "All areas" : c}
              </button>
            ))}
          </div>
          <label>
            <Icon kind="sort" />
            <select aria-label="Sort offers" value={sort} onChange={(e) => setSort(e.target.value)}>
              {["Recommended", "Ending soon", "Lowest price", "Biggest discount"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </section>
        <div className="cards">
          {visible.map((h) => {
            const liked = saved.includes(h.id);
            return (
              <Card
                key={h.id}
                h={h}
                now={now}
                liked={liked}
                toggle={() => {
                  if (!liked) track("Save", h.id);
                  const next = liked ? saved.filter((n) => n !== h.id) : [...saved, h.id];
                  setSaved(next);
                  try {
                    sessionStorage.setItem("ayaale.saved", JSON.stringify(next));
                  } catch {}
                }}
                details
              />
            );
          })}
        </div>
        {error && <p role="alert">{error}</p>}
        {!hotels && !error && <p>Loading offers…</p>}
        {hotels && !visible.length && (
          <p>
            {terms.length
              ? "No offers match your search."
              : onlySaved
                ? "No saved offers here yet."
                : "No active offers here yet."}{" "}
            <button
              onClick={() => {
                setQuery("");
                setOnlySaved(false);
                setKind("All");
                setCategory("All offers");
              }}
            >
              Browse all offers
            </button>
          </p>
        )}
        <aside>Sample offers · Confirm availability and rates with the venue.</aside>
      </main>
    </>
  );
}
