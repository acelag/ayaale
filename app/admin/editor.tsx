"use client";
import OfferTerms from "./offer-terms";
import { stayPlan, stayPlans } from "../meal-badge";
import LocationPicker from "../map/location-picker";
import ProfilePanel from "./profile";
import { type Profile, matchesVenue } from "../hotel-profile";
import { offerStatus } from "../offer-status";
import "./hotel.css";
import { ContactFields } from "../contact-fields";
import Link from "next/link";
import { useEffect, useState } from "react";
import { kinds, unit, Card, price, money, type Hotel } from "../card";
import { useOffers } from "../use-offers";
import { districts, districtFor, citiesFor } from "../offer-locations";

const blank: Hotel = {
  kind: "Stays",
  id: "",
  name: "",
  city: "",
  category: "Beach",
  room: "",
  meal: "Breakfast included",
  rate: 0,
  discount: 20,
  expires: 0,
  image: "",
};
const zone = 330 * 60000;
function dateInput(ms: number) {
  return new Date(ms + zone).toISOString().slice(0, 16);
}
export default function Editor({
  initialProfile,
  waiting,
}: {
  initialProfile?: Profile | null;
  waiting: boolean;
}) {
  const [profile, setProfile] = useState(initialProfile);
  const [switchError, setSwitchError] = useState("");
  async function toggle(h: Hotel) {
    const enabled = h.enabled === false;
    setBusy(true);
    setSwitchError("");
    try {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle", id: h.id, enabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSwitchError(data.message);
        return;
      }
      setHotels(data);
      setDraft((d) => (d.id === h.id ? { ...d, enabled } : d));
    } catch {
      setSwitchError("Could not change visibility. Refresh and try again.");
    } finally {
      setBusy(false);
    }
  }

  const { hotels, setHotels, now, error } = useOffers(true);
  const [draft, setDraft] = useState(blank);
  const [customCity, setCustomCity] = useState(false);
  const cities = citiesFor(
    draft.district ?? "",
    customCity || !draft.city ? hotels : [...(hotels ?? []), draft],
  );
  const [photo, setPhoto] = useState<{ file: File; url: string }>();
  const [photoError, setPhotoError] = useState("");
  const savedPhoto = draft.image.startsWith("/api/offers?cover=");
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url);
    },
    [photo],
  );
  function resetPhoto() {
    setPhoto(undefined);
    setPhotoError("");
  }
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const update = (patch: Partial<Hotel>) => {
    setNotice("");
    setDraft({ ...draft, ...patch, ...("city" in patch ? { coordinates: "" } : {}) });
  };
  async function submit(h: Hotel, remove = false) {
    if (remove && !confirm("Delete the offer for " + h.name + "?")) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = JSON.stringify({ ...h, remove });
      const form = new FormData();
      if (photo && !remove) {
        form.set("offer", payload);
        form.set("cover", photo.file);
      }
      const res = await fetch("/api/offers", {
        method: "POST",
        ...(photo && !remove
          ? { body: form }
          : { headers: { "Content-Type": "application/json" }, body: payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.message);
        return;
      }
      setHotels(data);
      if (!remove || h.id === draft.id) {
        resetPhoto();
        setCustomCity(false);
        setDraft(blank);
      }
      const bytes = Number(res.headers.get("X-Cover-Bytes"));
      setNotice(
        h.name +
          (remove
            ? " deleted."
            : offerStatus(h, now) === "Scheduled"
              ? " scheduled."
              : h.enabled === false
                ? " saved as paused."
                : waiting
                  ? " saved. Visitors will see it once your hotel is approved."
                  : h.id
                    ? " updated."
                    : " published.") +
          (bytes ? " Cover saved as WebP · " + Math.ceil(bytes / 1000) + " KB" : ""),
      );
    } catch {
      setNotice("Unable to save. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header>
        <nav>
          <Link href="/" className="wordmark" aria-label="Ayaale home">
            ayaale<span aria-hidden="true">.</span>
          </Link>
          <Link className="adminlink" href="/">
            View offers →
          </Link>
          <form method="post" action="/access">
            <button name="action" value="logout">
              Sign out
            </button>
          </form>
        </nav>
      </header>
      <main className="admin">
        <div className="eyebrow">Hotel Admin</div>
        <h1>Welcome to Ayaale!</h1>
        <p className="wrap-anywhere">
          {profile?.name
            ? `Manage offers for ${profile.name}, update your hotel profile and track views for each offer.`
            : "Set up your hotel profile, publish offers and track views for each offer."}
        </p>
        {waiting && (
          <p role="status" className="approval-note">
            <strong>Waiting for Ayaale’s approval.</strong> You can set up your profile and offers
            now. Visitors will see your offers once your hotel is approved.
          </p>
        )}
        <ProfilePanel saved={profile} onSave={setProfile} />
        <section className="views-summary">
          <div>
            <h2>Product views</h2>
            <p>
              Each time a guest opens offer details counts as one view. Repeat views count. Admin
              previews are excluded.
            </p>
          </div>
          <strong>
            {hotels ? money(hotels.reduce((sum, h) => sum + (h.views ?? 0), 0)) : "—"}
          </strong>
        </section>

        {error && <p role="alert">{error}</p>}

        <div className="editor">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(draft);
            }}
          >
            <h2>{draft.id ? "Edit offer" : "New offer"}</h2>
            <fieldset disabled={busy}>
              <label className="wide">
                Offer type
                <select
                  value={draft.kind ?? "Stays"}
                  onChange={(e) =>
                    update({
                      kind: e.target.value as Hotel["kind"],
                      terms: undefined,
                      room: "",
                      meal: e.target.value === "Stays" ? "Breakfast included" : "",
                    })
                  }
                >
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              {profile && (
                <button
                  type="button"
                  className="wide profile-use"
                  onClick={() => {
                    setCustomCity(false);
                    update({ name: profile.name, city: profile.city, district: profile.district });
                  }}
                >
                  Use hotel profile · {profile.name}
                </button>
              )}
              <label className="wide">
                Venue name
                <input
                  required
                  maxLength={100}
                  placeholder="e.g. Palm Bay Resort"
                  value={draft.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              <label>
                District
                <select
                  required
                  value={draft.district ?? ""}
                  onChange={(e) => {
                    setCustomCity(false);
                    const district = e.target.value;
                    const legacyCity = !draft.district && draft.city;
                    const keep =
                      legacyCity &&
                      citiesFor(district, [
                        ...(hotels ?? []),
                        { city: legacyCity, district },
                      ]).includes(legacyCity);
                    update({ district, city: keep ? legacyCity : "" });
                  }}
                >
                  <option disabled value="">
                    Select a district
                  </option>
                  {districts.map((district) => (
                    <option key={district}>{district}</option>
                  ))}
                </select>
              </label>
              <label>
                City
                <select
                  required
                  disabled={!draft.district}
                  value={customCity ? "__other__" : draft.city}
                  onChange={(e) => {
                    const value = e.target.value;
                    setCustomCity(value === "__other__");
                    update({
                      city: value === "__other__" ? "" : value,
                    });
                  }}
                >
                  <option value="" disabled>
                    {draft.district ? "Select a city" : "Select a district first"}
                  </option>
                  {cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                  <option value="__other__">Other city…</option>
                </select>
              </label>
              <label>
                Category
                <select
                  value={draft.category}
                  onChange={(e) => update({ category: e.target.value })}
                >
                  {["Beach", "Hill country", "City"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              {customCity && (
                <label className="wide">
                  City name
                  <input
                    required
                    maxLength={100}
                    pattern=".*\S.*"
                    placeholder="Enter city name"
                    value={draft.city}
                    onChange={(e) => update({ city: e.target.value })}
                  />
                </label>
              )}
              <div className="wide offer-pin">
                {profile && matchesVenue(profile, draft) && !draft.coordinates && (
                  <small>Using hotel profile. Set a pin below only to override it.</small>
                )}
                <LocationPicker
                  city={draft.city}
                  district={draft.district ?? ""}
                  value={draft.coordinates ?? ""}
                  onChange={(coordinates) => update({ coordinates })}
                />
              </div>
              <label>
                {unit(draft) === "night" ? "Room type" : "Package"}
                <input
                  required
                  maxLength={100}
                  placeholder={unit(draft) === "night" ? "Ocean view" : "Package name"}
                  value={draft.room}
                  onChange={(e) => update({ room: e.target.value })}
                />
              </label>
              <label>
                {unit(draft) === "night" ? "Meal plan" : "Inclusions"}
                {unit(draft) !== "night" ? (
                  <input
                    required
                    maxLength={100}
                    value={draft.meal}
                    onChange={(e) => update({ meal: e.target.value })}
                  />
                ) : (
                  <select
                    value={stayPlan(draft)?.value ?? draft.meal}
                    onChange={(e) => update({ meal: e.target.value })}
                  >
                    {!stayPlan(draft) && <option value={draft.meal}>{draft.meal}</option>}
                    {stayPlans.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <label>
                Rate per {unit(draft)} (LKR)
                <input
                  required
                  type="number"
                  min="1"
                  max="99999999"
                  placeholder="32000"
                  value={draft.rate || ""}
                  onChange={(e) => update({ rate: Number(e.target.value) })}
                />
              </label>
              <label>
                Discount (%)
                <input
                  required
                  type="number"
                  min="1"
                  max="99"
                  value={draft.discount || ""}
                  onChange={(e) => update({ discount: Number(e.target.value) })}
                />
              </label>
              <div className="wide cover-picker">
                <strong>Cover photo</strong>
                <div className="picker-row">
                  <label className="pick-file">
                    {photo || savedPhoto ? "Replace photo" : "Upload from device"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        setNotice("");
                        if (
                          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
                          !file.size ||
                          file.size > 10 * 1024 * 1024
                        ) {
                          setPhotoError("Choose a JPG, PNG or WebP up to 10 MB.");
                          return;
                        }
                        setPhotoError("");
                        setPhoto({ file, url: URL.createObjectURL(file) });
                      }}
                    />
                  </label>
                  {(photo || savedPhoto) && (
                    <button
                      type="button"
                      className="remove"
                      onClick={() => {
                        if (!photo) update({ image: "" });
                        resetPhoto();
                      }}
                    >
                      {photo && draft.image ? "Undo upload" : "Remove"}
                    </button>
                  )}
                </div>
                <small>
                  {photo?.file.name ??
                    (savedPhoto ? "Saved cover photo" : "JPG, PNG or WebP · Up to 10 MB")}
                </small>
                <small>Uploaded photos are compressed to WebP, up to 200 KB.</small>
                {photoError && <p role="alert">{photoError}</p>}
                {!photo && !savedPhoto && (
                  <label>
                    Or paste an image URL
                    <input
                      required
                      type="url"
                      pattern="https://.+"
                      maxLength={2048}
                      placeholder="https://example.com/hotel.jpg"
                      value={draft.image}
                      onChange={(e) => update({ image: e.target.value })}
                    />
                  </label>
                )}
              </div>
              <OfferTerms
                value={draft.terms}
                stay={unit(draft) === "night"}
                change={(terms) => update({ terms })}
              />
              <label className="wide">
                Offer starts (Sri Lanka time, optional)
                <input
                  type="datetime-local"
                  value={draft.starts ? dateInput(draft.starts) : ""}
                  onChange={(e) => update({ starts: Date.parse(e.target.value + "+05:30") || 0 })}
                />
                <small>Leave blank to start immediately.</small>
              </label>
              <label className="wide">
                Offer ends (Sri Lanka time)
                <input
                  required
                  type="datetime-local"
                  min={
                    draft.enabled === false
                      ? undefined
                      : dateInput(Math.max(now, draft.starts ?? 0) + 60000)
                  }
                  value={draft.expires ? dateInput(draft.expires) : ""}
                  onChange={(e) => update({ expires: Date.parse(e.target.value + "+05:30") || 0 })}
                />
              </label>
              <button
                type="button"
                className="offer-switch wide"
                role="switch"
                aria-checked={draft.enabled !== false}
                onClick={() => update({ enabled: draft.enabled === false })}
              >
                Publish during selected dates
              </button>
              <ContactFields value={draft.contact} change={(contact) => update({ contact })} />
            </fieldset>
            <div className="actions">
              <button className="publish" disabled={busy || !hotels}>
                {busy
                  ? "Saving…"
                  : draft.enabled === false
                    ? "Save paused"
                    : waiting
                      ? "Save offer"
                      : draft.starts && draft.starts > now
                        ? "Schedule offer"
                        : draft.id
                          ? hotels?.some((h) => h.id === draft.id && h.expires <= now)
                            ? "Republish offer"
                            : "Save changes"
                          : "Publish offer"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  resetPhoto();
                  setCustomCity(false);
                  setDraft(blank);
                  setNotice("");
                }}
              >
                {draft.id ? "Cancel" : "Clear form"}
              </button>
            </div>
            <div role="status">{notice}</div>
          </form>
          <section>
            <h2>Live preview</h2>
            <Card
              h={{
                ...draft,
                name: draft.name || "Venue name",
                room: draft.room || (unit(draft) === "night" ? "Room type" : "Package"),
                city: draft.city || "City",
                image:
                  photo?.url ??
                  (savedPhoto || draft.image.startsWith("https://") ? draft.image : ""),
              }}
              now={now}
            />
            <p>
              Paused and expired offers stay in Your offers. Update their dates to publish them
              again.
            </p>
          </section>
        </div>

        <section className="inventory">
          <h2>Your offers ({hotels?.length ?? 0})</h2>
          {switchError && <p role="alert">{switchError}</p>}
          {hotels?.map((h) => (
            <div className="row" key={h.id}>
              <div>
                <strong>{h.name}</strong>
                <small>
                  {h.kind ?? "Stays"} · {h.city} · LKR {money(price(h))} / {unit(h)}
                </small>
                <small>
                  {h.starts ? dateInput(h.starts).replace("T", " ") + " – " : "Ends "}
                  {dateInput(h.expires).replace("T", " ")} · Sri Lanka
                </small>
              </div>
              <b className="view-count">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                {money(h.views ?? 0)} {h.views === 1 ? "view" : "views"}
              </b>
              <span>
                {waiting && offerStatus(h, now) === "Published"
                  ? "Awaiting approval"
                  : offerStatus(h, now)}
              </span>
              <button
                className="offer-switch"
                type="button"
                role="switch"
                aria-label={"Enable offer for " + h.name}
                aria-checked={h.enabled !== false && h.expires > now}
                disabled={busy || h.expires <= now}
                onClick={() => void toggle(h)}
              >
                {h.enabled !== false && h.expires > now ? "On" : "Off"}
              </button>

              <>
                <button
                  disabled={busy}
                  onClick={() => {
                    resetPhoto();
                    setCustomCity(false);
                    const district = h.district || districtFor(h.city);
                    setDraft({
                      ...h,
                      ...(h.expires <= now ? { enabled: true, starts: 0, expires: 0 } : {}),
                      district,
                      city: !district || citiesFor(district, hotels).includes(h.city) ? h.city : "",
                    });
                    setNotice("");
                    document.querySelector(".editor")?.scrollIntoView();
                  }}
                >
                  {h.expires <= now ? "Edit & republish" : "Edit"}
                </button>
                <button
                  disabled={busy}
                  onClick={async () => {
                    const res = await fetch("/api/offers", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "invite", id: h.id }),
                    });
                    const result = await res.json();
                    if (!res.ok) {
                      alert(result.message);
                      return;
                    }
                    window.prompt(
                      "Private contact settings for " +
                        h.name +
                        " · valid for 24 hours. Copy the link:",
                      location.origin + "/hotel-contact#" + result.token,
                    );
                  }}
                >
                  Contact link
                </button>
                <button disabled={busy} className="remove" onClick={() => void submit(h, true)}>
                  Delete
                </button>
              </>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
