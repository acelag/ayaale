"use client";
import { stayPlans } from "./meal-badge";
import JourneyLoader from "./journey-loader";
import { PageView, track } from "./metrics";

import { useEffect, useRef, useState } from "react";

import { featuredOffers } from "./banners";
import Featured, { ComingOffers } from "./featured";
import { districts, districtFor } from "./offer-locations";
import { useRouter, useSearchParams } from "next/navigation";
import { kinds, Card, Icon, price } from "./card";
import { areas, pageSize, readFilters, sorts, withFilters } from "./filters";
import { rememberList } from "./last-list";
import { noteEnded, toggleSaved, useSaved } from "./saved";
import { searchOffers } from "./offer-search";
import { matching, noMatches, rescue, type Part, type Wanted } from "./offer-list";
import { useOffers, type First } from "./use-offers";
import DateFilter from "./date-filter";
import { datesLabel, readDates } from "./offer-dates";
import { localDate } from "./offer-terms";
/** Says hello in each language once when it comes into view, then rests on Sinhala. */
function Welcome() {
  const words = useRef<HTMLDivElement>(null);
  const [greet, setGreet] = useState(false);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setGreet(true);
      watcher.disconnect();
    });
    watcher.observe(words.current!);
    return () => watcher.disconnect();
  }, []);
  return (
    <div ref={words} className={greet ? "welcome-words greet" : "welcome-words"}>
      <span lang="si">ආයුබෝවන්</span>
      <span lang="en">Aayubowan</span>
      <span lang="ta">வணக்கம்</span>
    </div>
  );
}

export default function Grid({ onlySaved, first }: { onlySaved: boolean; first?: First }) {
  const router = useRouter();
  const params = useSearchParams();
  const selected = districts.filter((name) => params.getAll("district").includes(name));
  const picker = useRef<HTMLDetailsElement>(null);
  const sortPicker = useRef<HTMLDetailsElement>(null);
  function closeSort() {
    if (!sortPicker.current) return;
    sortPicker.current.open = false;
    sortPicker.current.querySelector("summary")?.focus();
  }
  const datePicker = useRef<HTMLDetailsElement>(null);
  function closeDates() {
    if (!datePicker.current) return;
    datePicker.current.open = false;
    datePicker.current.querySelector("summary")?.focus();
  }
  function closePicker() {
    if (!picker.current) return;
    picker.current.open = false;
    picker.current.querySelector("summary")?.focus();
  }
  useEffect(() => {
    function outside(e: PointerEvent) {
      // The calendar for choosing dates opens on top of the page.
      if ((e.target as Element).closest("dialog")) return;
      for (const el of [picker.current, datePicker.current, sortPicker.current]) {
        if (el?.open && !el.contains(e.target as Node)) el.open = false;
      }
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  function changeDistrict(values: string[]) {
    change({ district: values });
  }
  const {
    type: kind,
    meal: plan,
    area: category,
    sort,
    q,
    show,
    dates: when,
    guests: party,
  } = readFilters(params);
  const guests = Number(party);
  const shown = Number(show);
  function change(changes: Parameters<typeof withFilters>[1]) {
    window.history.replaceState(null, "", withFilters(window.location.href, changes));
  }
  // The box updates as you type. The address follows shortly after.
  const [query, setQuery] = useState(q);
  const [sent, setSent] = useState(q);
  const [seen, setSeen] = useState(q);
  if (q !== seen) {
    setSeen(q);
    // The address changed some other way, such as the Explore Offers link.
    if (q !== sent) {
      setSent(q);
      setQuery(q);
    }
  }
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);
  function sendQuery(value: string) {
    clearTimeout(pending.current);
    const next = value.trim().slice(0, 100);
    if (next === sent) return;
    setSent(next);
    change({ q: next });
  }
  function type(value: string) {
    setQuery(value);
    clearTimeout(pending.current);
    pending.current = setTimeout(() => sendQuery(value), 400);
  }
  function clearQuery() {
    setQuery("");
    sendQuery("");
  }
  const search = useRef<HTMLInputElement>(null);
  const saved = useSaved();
  useEffect(() => {
    const search = params.toString();
    rememberList(search ? "/?" + search : "/");
  }, [params]);
  const list = useRef<HTMLDivElement>(null);
  const firstNew = useRef(-1);
  useEffect(() => {
    // After "Show more", carry on from the first new offer. The button may be gone.
    if (firstNew.current < 0) return;
    list.current?.children[firstNew.current]
      ?.querySelector<HTMLElement>("h2 a")
      ?.focus({ preventScroll: true });
    firstNew.current = -1;
  }, [shown]);

  const { hotels, now, error, banners } = useOffers(false, !onlySaved, true, first);
  const loaded = !!hotels;
  useEffect(() => {
    // A link to #offers from another page arrives before the offers do.
    if (!loaded || window.location.hash !== "#offers") return;
    document.getElementById("offers")?.scrollIntoView();
    // With #offers left in the address, Back would return here and not to the visitor's place.
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, "", pathname + search);
  }, [loaded]);
  useEffect(() => {
    if (hotels) noteEnded(hotels.map((h) => h.id));
  }, [hotels, saved]);
  const today = localDate(now);
  const dates = readDates(when, today);
  const active = (hotels ?? []).filter((h) => h.expires > now);
  const everything = active.map((h) => ({
    ...h,
    district: h.district || districtFor(h.city.trim()),
  }));
  const available = everything.filter((h) => !onlySaved || saved.includes(h.id));
  const wanted: Wanted = {
    type: kind,
    meal: plan,
    area: category,
    district: selected,
    dates,
    guests,
    found: searchOffers(query, everything),
  };
  const local = matching(
    everything,
    { ...wanted, found: null, dates: null, guests: 0 },
    "type",
    "meal",
    "area",
  );
  // A district without offers keeps the banner, so the page doesn't jump.
  const nearby = featuredOffers(local, banners, now);
  const featured = nearby.length ? nearby : featuredOffers(everything, banners, now);
  const visible = matching(available, wanted);
  // Each count is what choosing that filter would show.
  const byType = matching(available, wanted, "type", "meal");
  const byDistrict = matching(available, wanted, "district");
  const wider = visible.length ? undefined : rescue(available, wanted);
  function widen(part: Part) {
    if (part === "found") clearQuery();
    else
      change(
        {
          type: { type: "All" },
          meal: { meal: "" },
          area: { area: "All offers" },
          district: { district: [] },
          dates: { dates: "" },
          guests: { guests: "" },
        }[part],
      );
  }
  if (sort === "Ending soon") visible.sort((a, b) => a.expires - b.expires);
  if (sort === "Lowest price") visible.sort((a, b) => price(a) - price(b));
  if (sort === "Biggest discount") visible.sort((a, b) => b.discount - a.discount);
  if (!hotels && !error) return <JourneyLoader label="Loading offers" />;
  if (!onlySaved && !everything.length)
    return (
      <main>
        <PageView page="Home" />
        {error ? (
          <div id="offers" className="offer-heading">
            <div>
              <h1>Offers</h1>
              <p role="alert">{error}</p>
            </div>
          </div>
        ) : (
          <ComingOffers />
        )}
      </main>
    );
  return (
    <>
      <main>
        <PageView page="Home" />
        {!onlySaved && hotels && (
          <Featured
            browse={() => {
              clearQuery();
              change({ type: "All", meal: "", area: "All offers", dates: "", guests: "" });
            }}
            banners={banners}
            offers={featured}
            now={now}
          />
        )}
        <div id="offers" className="offer-heading">
          {onlySaved ? (
            <h1>Saved offers</h1>
          ) : (
            <div>
              <Welcome />
              <h2>{sort === "Ending soon" ? "Offers ending soon" : "All offers"}</h2>
            </div>
          )}
          <p className="offer-count" role="status">
            {hotels &&
              `${visible.length} ${visible.length === 1 ? "offer" : "offers"}${
                selected.length > 1
                  ? ` in ${selected.length} districts`
                  : selected.length
                    ? ` in ${selected[0]}`
                    : ""
              }${dates ? ` for ${datesLabel(dates)}` : ""}`}
          </p>
        </div>
        {/* In the order seen on computers. Smaller screens reorder it in globals.css. */}
        <section className="offer-tools" aria-label="Offer filters">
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
              placeholder="Hotel, town or type of food"
              value={query}
              onChange={(e) => type(e.target.value)}
              onBlur={() => sendQuery(query)}
              onKeyDown={(e) => {
                if (e.key === "Escape") clearQuery();
                if (e.key === "Enter") sendQuery(query);
              }}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  clearQuery();
                  search.current?.focus();
                }}
              >
                <Icon kind="close" />
              </button>
            )}
          </search>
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
                      <span>{byDistrict.filter((h) => h.district === name).length}</span>
                    </label>
                  ))}
                </div>
              </div>
            </details>
            <DateFilter
              box={datePicker}
              value={when}
              dates={dates}
              today={today}
              guests={guests}
              change={(value) => change({ dates: value })}
              changeGuests={(n) => change({ guests: n ? String(n) : "" })}
              close={closeDates}
            />
            <details
              className="sort-picker"
              ref={sortPicker}
              onBlur={(e) => {
                if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
                  e.currentTarget.open = false;
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") return closeSort();
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                e.preventDefault();
                const menu = e.currentTarget;
                menu.open = true;
                const buttons = Array.from(menu.querySelectorAll("button"));
                const index = buttons.findIndex((b) => b === e.target);
                const step = e.key === "ArrowDown" ? 1 : -1;
                const target =
                  index < 0
                    ? buttons.find((b) => b.getAttribute("aria-pressed") === "true")
                    : buttons[(index + step + buttons.length) % buttons.length];
                target?.focus();
              }}
            >
              <summary aria-label={"Sort offers by " + sort}>
                <Icon kind="sort" />
                {sort}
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
              <div className="sort-options" role="group" aria-label="Sort offers">
                {sorts.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={sort === option}
                    onClick={() => {
                      change({ sort: option });
                      closeSort();
                    }}
                  >
                    {option}
                    {sort === option && <span aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
            </details>
          </div>
          <div className="offer-types" role="group" aria-label="Offer type">
            {["All", ...kinds].map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => change({ type: k, meal: "" })}
              >
                {k}
                <span>{byType.filter((h) => k === "All" || k === (h.kind ?? "Stays")).length}</span>
              </button>
            ))}
          </div>
          <div className="filters">
            {areas.map((c) => (
              <button key={c} aria-pressed={category === c} onClick={() => change({ area: c })}>
                {c === "All offers" ? "All areas" : c}
              </button>
            ))}
          </div>
          {kind === "Stays" && (
            <div className="stay-plans" role="group" aria-label="Meal plan">
              {[{ value: "", label: "All meal plans" }, ...stayPlans].map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={plan === value}
                  onClick={() => change({ meal: value })}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </section>
        <div className="cards" ref={list}>
          {visible.map((h, i) => {
            const liked = saved.includes(h.id);
            return (
              <Card
                key={h.id}
                h={h}
                now={now}
                liked={liked}
                toggle={() => {
                  if (!liked) track("Save", h.id);
                  toggleSaved(h.id);
                }}
                details
                later={i >= shown}
              />
            );
          })}
        </div>
        {visible.length > shown && (
          <div className="show-more">
            <span>
              Showing {shown} of {visible.length} offers
            </span>
            <button
              type="button"
              onClick={() => {
                firstNew.current = shown;
                change({ show: String(shown + pageSize) });
              }}
            >
              Show {Math.min(pageSize, visible.length - shown)} more
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {hotels && !visible.length && (
          <p>
            {available.length
              ? noMatches(wanted, query, onlySaved)
              : saved.length
                ? "Your saved offers have ended."
                : "No saved offers here yet."}{" "}
            {wider && (
              <button
                type="button"
                className="text-green-800 underline"
                onClick={() => widen(wider.part)}
              >
                {wider.label} ({wider.count})
              </button>
            )}
            <button
              onClick={() => {
                if (onlySaved) return router.push("/");
                clearQuery();
                change({
                  type: "All",
                  meal: "",
                  area: "All offers",
                  dates: "",
                  guests: "",
                  district: [],
                });
              }}
            >
              Browse all offers
            </button>
          </p>
        )}
        <aside>
          {visible.some((h) => h.sample) && "Sample offers · "}Confirm availability and rates with
          the venue.
        </aside>
      </main>
    </>
  );
}
