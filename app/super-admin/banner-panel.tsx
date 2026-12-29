"use client";
import { useState } from "react";
import {
  automatic,
  bannerStyle,
  featuredOffers,
  maxSlides,
  slideStatus,
  validBanners,
  type Banners,
  type BannerStyle,
  type Slide,
} from "../banners";
import Featured from "../featured";
import { useOffers } from "../use-offers";
import "./banners.css";

const looks: { value: BannerStyle; name: string; about: string }[] = [
  {
    value: "scene",
    name: "Beach scene with offers",
    about: "The moving beach, with your slides on a card in front of it.",
  },
  {
    value: "carousel",
    name: "Offer carousel",
    about: "Your slides as large photos on a plain background.",
  },
];
export default function BannerPanel({ initial = automatic }: { initial?: Banners }) {
  const { hotels, now, error } = useOffers();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [selected, select] = useState(initial.slides[0]?.id);
  const [message, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const [single, setSingle] = useState(false);
  const { slides, seconds } = draft;
  const current = slides.find((s) => s.id === selected) ?? slides[0];
  const offers = (hotels ?? []).filter((h) => h.expires > now);
  const available = offers.filter((h) => !slides.some((s) => s.id === h.id));
  const lookup = (id: string) => offers.find((h) => h.id === id);
  const featured = featuredOffers(offers, draft, now);
  const hotel = current && lookup(current.id);
  const preview = single && current ? (hotel ? [hotel] : []) : featured;
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  function update(changes: Partial<Banners>) {
    setDraft({ ...draft, ...changes });
    notify("");
  }
  function change(patch: Partial<Slide>) {
    update({ slides: slides.map((s) => (s === current ? { ...s, ...patch } : s)) });
  }
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || to >= slides.length || from === to) return;
    const next = [...slides];
    next.splice(to, 0, ...next.splice(from, 1));
    update({ slides: next });
  }
  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/access", {
        method: "POST",
        body: new URLSearchParams({ action: "banners", settings: JSON.stringify(draft) }),
      });
      if (res.status !== 204) throw Error();
      setSaved(draft);
      notify("Banners saved. Refresh the homepage to see your changes.");
    } catch {
      notify("Could not save banners. Check your Super Admin session and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset className="banner-manager" disabled={busy}>
      <div className="bm-bar">
        <div>
          <h2>Homepage banner</h2>
          <p>
            Choose up to {maxSlides} offers. If none are live, Ayaale shows other active offers
            automatically.
          </p>
        </div>
        <div className="bm-actions">
          <button
            disabled={!dirty}
            onClick={() => {
              setDraft(saved);
              select(saved.slides[0]?.id);
              notify("");
              setSingle(false);
            }}
          >
            Discard
          </button>
          <button className="publish" disabled={!dirty || !validBanners(draft)} onClick={save}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
      <div role="status">
        {message ||
          error ||
          (!validBanners(draft)
            ? "Check the date ranges and slide duration before saving."
            : dirty
              ? "Unsaved changes"
              : "")}
      </div>
      <div className="bm-card bm-looks" role="radiogroup" aria-labelledby="bm-looks">
        <h2 id="bm-looks">Banner style</h2>
        {looks.map(({ value, name, about }) => (
          <label key={value}>
            <input
              type="radio"
              name="banner-style"
              checked={bannerStyle(draft) === value}
              onChange={() => update({ style: value })}
            />
            <span>
              {name}
              <small>{about}</small>
            </span>
          </label>
        ))}
      </div>
      <div className="bm-editor">
        <section className="bm-card">
          <h2>
            Slides · {slides.length}/{maxSlides}
          </h2>
          <label>
            Add a published offer
            <select
              value=""
              disabled={!available.length || slides.length >= maxSlides}
              onChange={(e) => {
                const id = e.target.value;
                if (!id) return;
                update({
                  slides: [
                    ...slides,
                    {
                      id,
                      enabled: true,
                      headline: "",
                      accent: "",
                      description: "",
                      start: "",
                      end: "",
                    },
                  ],
                });
                select(id);
                setSingle(true);
              }}
            >
              <option value="">
                {!hotels
                  ? "Loading offers…"
                  : available.length
                    ? "Choose an offer"
                    : "No more offers available"}
              </option>
              {available.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} · {h.kind ?? "Stays"} · {h.room} · {h.discount}% off
                </option>
              ))}
            </select>
          </label>
          {!slides.length ? (
            <p>Automatic selection is on. Add an offer to customise the banner.</p>
          ) : (
            <p>Drag slides or use the arrows to reorder.</p>
          )}
          {slides.map((s, i) => {
            const h = lookup(s.id);
            return (
              <div
                key={s.id}
                className="bm-row"
                data-selected={current === s}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("application/x-ayaale-slide", s.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  move(
                    slides.findIndex(
                      (x) => x.id === e.dataTransfer.getData("application/x-ayaale-slide"),
                    ),
                    i,
                  );
                }}
              >
                <button
                  aria-pressed={current === s}
                  onClick={() => {
                    select(s.id);
                    setSingle(true);
                  }}
                >
                  <span aria-hidden="true">⠿</span>
                  <span>
                    {i + 1}. {h?.name ?? (hotels ? "Unavailable offer" : "Loading…")}
                    <small>{h ? slideStatus(s, now) + " · " + (h.kind ?? "Stays") : s.id}</small>
                  </span>
                </button>
                <button
                  aria-label={`Move slide ${i + 1} up`}
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  ↑
                </button>
                <button
                  aria-label={`Move slide ${i + 1} down`}
                  disabled={i === slides.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  ↓
                </button>
              </div>
            );
          })}
          <label>
            Seconds per slide
            <input
              type="number"
              min="3"
              max="30"
              step="0.5"
              value={seconds || ""}
              onChange={(e) => update({ seconds: Number(e.target.value) })}
            />
          </label>
          <p>Choose 3–30 seconds. Autoplay pauses on hover or focus.</p>
        </section>
        <section className="bm-card">
          {current ? (
            <>
              <div className="bm-bar">
                <h2>{hotel?.name ?? "Edit slide"}</h2>
                <label className="bm-switch">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={current.enabled}
                    onChange={(e) => change({ enabled: e.target.checked })}
                  />
                  Enabled
                </label>
              </div>
              {hotels && !hotel && (
                <p role="alert">
                  This offer is unavailable. It will be skipped until published again.
                </p>
              )}
              <p>Leave copy blank to use the default text.</p>
              <label>
                Headline
                <input
                  maxLength={48}
                  value={current.headline}
                  placeholder="A little longer"
                  onChange={(e) => change({ headline: e.target.value })}
                />
              </label>
              <label>
                Highlighted line
                <input
                  maxLength={36}
                  value={current.accent}
                  placeholder="by the sea."
                  onChange={(e) => change({ accent: e.target.value })}
                />
              </label>
              <label>
                Description
                <textarea
                  maxLength={200}
                  rows={3}
                  value={current.description}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </label>
              <div className="bm-dates">
                <label>
                  Start date
                  <input
                    type="date"
                    value={current.start}
                    max={current.end || undefined}
                    onChange={(e) => change({ start: e.target.value })}
                  />
                </label>
                <label>
                  End date
                  <input
                    type="date"
                    value={current.end}
                    min={current.start || undefined}
                    onChange={(e) => change({ end: e.target.value })}
                  />
                </label>
              </div>
              <p>
                Optional, in Sri Lanka time. Slides run through the end date or until the offer
                expires, whichever comes first.
              </p>
              <button
                className="bm-remove"
                onClick={() => {
                  update({ slides: slides.filter((s) => s !== current) });
                  setSingle(false);
                }}
              >
                Remove slide
              </button>
            </>
          ) : (
            <>
              <h2>Automatic selection</h2>
              <p>
                Ayaale picks up to two offers each from Stays, Dining and Day Outs. Select an offer
                to set its copy and schedule.
              </p>
            </>
          )}
        </section>
      </div>
      <section className="bm-card bm-preview">
        <div className="bm-bar">
          <h2>Live preview</h2>
          {current && (
            <div className="bm-actions">
              <button aria-pressed={single} onClick={() => setSingle(true)}>
                Selected slide
              </button>
              <button aria-pressed={!single} onClick={() => setSingle(false)}>
                Full carousel
              </button>
            </div>
          )}
        </div>
        <p>
          {single && current
            ? "Previewing this slide even if it’s off or scheduled."
            : "Showing what visitors would see now with these settings."}
        </p>
        {preview.length ? (
          <div
            onClickCapture={(e) => {
              if ((e.target as Element).closest("a")) e.preventDefault();
            }}
          >
            <Featured
              key={preview.map((h) => h.id).join(",")}
              banners={{
                ...draft,
                seconds: seconds >= 3 && seconds <= 30 ? seconds : automatic.seconds,
              }}
              offers={preview}
              now={now}
              browse={() => {}}
            />
          </div>
        ) : (
          <p>{hotels ? "No eligible offer to preview." : "Loading offers…"}</p>
        )}
      </section>
    </fieldset>
  );
}
