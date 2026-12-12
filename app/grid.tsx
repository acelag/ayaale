"use client";

import { useRef, useState } from "react";

import Link from "next/link";
import { Card, Icon, remaining, price, money, type Hotel } from "./card";
import { useOffers } from "./use-offers";
export default function Grid({ owner, privateView }: { owner: boolean; privateView: boolean }) {
  const [category, setCategory] = useState("All offers");
  const [saved, setSaved] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const [sort, setSort] = useState("Recommended");

  const [selected, setSelected] = useState<Hotel>();
  const dialog = useRef<HTMLDialogElement>(null);
  const { hotels, now, error } = useOffers();
  const visible = (hotels ?? []).filter(
    (h) =>
      h.expires > now &&
      (category === "All offers" || category === h.category) &&
      (!onlySaved || saved.includes(h.id)),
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
      <header>
        <nav>
          <Link href="/" className="wordmark" aria-label="Ayaale home">
            ayaale<span aria-hidden="true">.</span>
          </Link>
          {owner && (
            <Link className="adminlink" href="/admin">
              Admin
            </Link>
          )}
          <button
            className="saved"
            aria-pressed={onlySaved}
            onClick={() => {
              setOnlySaved(!onlySaved);
              setCategory("All offers");
            }}
          >
            <Icon kind="heart" />
            Saved ({saved.length})
          </button>
        </nav>
      </header>
      <main>
        <div className="eyebrow">Stays in Sri Lanka</div>
        <h1>{onlySaved ? "Saved offers" : "Hotel offers"}</h1>
        <p>Discover limited-time stays across Sri Lanka.</p>
        <section className="controls" aria-label="Offer filters">
          <div className="filters">
            {["All offers", "Beach", "Hill country", "City"].map((c) => (
              <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
                {c}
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
                toggle={() => setSaved(liked ? saved.filter((n) => n !== h.id) : [...saved, h.id])}
                details={() => {
                  setSelected(h);
                  dialog.current?.showModal();
                }}
              />
            );
          })}
        </div>
        {error && <p role="alert">{error}</p>}
        {!hotels && !error && <p>Loading offers…</p>}
        {hotels && !visible.length && (
          <p>
            {onlySaved ? "No saved offers here yet." : "No active offers here yet."}{" "}
            <button
              onClick={() => {
                setOnlySaved(false);
                setCategory("All offers");
              }}
            >
              Browse all offers
            </button>
          </p>
        )}
        <aside>Sample offers · Illustrative photos and rates</aside>
      </main>
      <dialog ref={dialog} aria-labelledby="hotel">
        <button className="close" aria-label="Close" onClick={() => dialog.current?.close()}>
          <Icon kind="close" />
        </button>
        {selected && (
          <>
            <small>{selected.city}, Sri Lanka</small>
            <h2 id="hotel">{selected.name}</h2>
            <p>
              {selected.room} · 2 adults · {selected.meal}
            </p>
            <strong>LKR {money(price(selected))} per night</strong>
            <p>Save LKR {money(selected.rate - price(selected))} per night</p>
            <p>{remaining(Math.ceil((selected.expires - now) / 1000))}</p>
            <aside>Sample offer only. Booking is unavailable.</aside>
          </>
        )}
      </dialog>
    </>
  );
}
