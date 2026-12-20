"use client";
import JourneyLoader from "./journey-loader";
import { PageView, track } from "./metrics";

import { useEffect, useRef, useState } from "react";

import Featured from "./featured";
import { districts, districtFor } from "./offer-locations";
import { useRouter, useSearchParams } from "next/navigation";
import { kinds, Card, Icon, price } from "./card";
import { useOffers } from "./use-offers";
export default function Grid({ onlySaved }: { onlySaved: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const selected = districts.filter((name) => params.getAll("district").includes(name));
  const picker = useRef<HTMLDetailsElement>(null);
  function closePicker() {
    if (!picker.current) return;
    picker.current.open = false;
    picker.current.querySelector("summary")?.focus();
  }
  useEffect(() => {
    function outside(e: PointerEvent) {
      const el = picker.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  function changeDistrict(values: string[]) {
    const url = new URL(window.location.href);
    url.searchParams.delete("district");
    for (const value of values) url.searchParams.append("district", value);
    window.history.replaceState(null, "", url);
  }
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

  const [sort, setSort] = useState("Ending soon");

  const { hotels, now, error } = useOffers();
  const active = (hotels ?? []).filter((h) => h.expires > now);
  const available = active
    .filter((h) => !onlySaved || saved.includes(h.id))
    .map((h) => ({ ...h, district: h.district || districtFor(h.city.trim()) }));
  const local = available.filter((h) => !selected.length || selected.includes(h.district));
  const featured = kinds.flatMap((k) => local.filter((h) => (h.kind ?? "Stays") === k).slice(0, 2));
  const visible = local.filter(
    (h) =>
      (kind === "All" || kind === (h.kind ?? "Stays")) &&
      (category === "All offers" || category === h.category) &&
      terms.every((term) =>
        [h.kind ?? "Stays", h.name, h.city, h.district, h.category, h.room, h.meal].some((field) =>
          field.toLowerCase().includes(term),
        ),
      ),
  );
  if (sort === "Ending soon") visible.sort((a, b) => a.expires - b.expires);
  if (sort === "Lowest price") visible.sort((a, b) => price(a) - price(b));
  if (sort === "Biggest discount") visible.sort((a, b) => b.discount - a.discount);
  if (!hotels && !error) return <JourneyLoader label="Loading offers" />;
  return (
    <>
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
              <span>{local.filter((h) => k === "All" || k === (h.kind ?? "Stays")).length}</span>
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
          {hotels && (selected.length || terms.length > 0)
            ? visible.length + " matching offers"
            : ""}
        </div>
        <section className="controls" aria-label="Offer filters">
          <div className="filters">
            {["All offers", "Beach", "Hill country", "City"].map((c) => (
              <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
                {c === "All offers" ? "All areas" : c}
              </button>
            ))}
          </div>
          <div className="offer-selects">
            <details
              className="district-picker"
              ref={picker}
              onKeyDown={(e) => {
                if (e.key === "Escape") closePicker();
              }}
              onBlur={(e) => {
                if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
                  e.currentTarget.open = false;
              }}
            >
              <summary
                aria-label={selected.length ? "Districts: " + selected.join(", ") : "All districts"}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                  <circle cx="12" cy="10" r="2.8" />
                </svg>
                {selected.length > 1
                  ? selected.length + " districts"
                  : selected[0] || "All districts"}
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </summary>
              <div className="district-panel">
                <div className="district-actions">
                  <button type="button" onClick={() => changeDistrict([])}>
                    Clear all
                  </button>
                  <button type="button" onClick={closePicker}>
                    Done
                  </button>
                </div>
                <div className="district-options" role="group" aria-label="Filter by district">
                  {districts.map((name) => (
                    <label key={name}>
                      <input
                        type="checkbox"
                        checked={selected.includes(name)}
                        onChange={(e) =>
                          changeDistrict(
                            e.target.checked
                              ? [...selected, name]
                              : selected.filter((d) => d !== name),
                          )
                        }
                      />
                      {name}
                      <span>{available.filter((h) => h.district === name).length}</span>
                    </label>
                  ))}
                </div>
              </div>
            </details>
            <label>
              <Icon kind="sort" />
              <select
                aria-label="Sort offers"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                {["Recommended", "Ending soon", "Lowest price", "Biggest discount"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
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
                    window.dispatchEvent(new Event("ayaale:saved"));
                  } catch {}
                }}
                details
              />
            );
          })}
        </div>
        {error && <p role="alert">{error}</p>}
        {hotels && !visible.length && (
          <p>
            {selected.length
              ? `No matching offers in ${selected.join(", ")}.`
              : terms.length
                ? "No offers match your search."
                : onlySaved
                  ? "No saved offers here yet."
                  : "No active offers here yet."}{" "}
            <button
              onClick={() => {
                setQuery("");
                changeDistrict([]);
                if (onlySaved) router.push("/");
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
