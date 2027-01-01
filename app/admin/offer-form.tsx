"use client";
import HotelLogo from "../hotel-logo";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Card, kinds, money, price, unit, type Hotel } from "../card";
import { ContactFields } from "../contact-fields";
import { matchesVenue, type Profile } from "../hotel-profile";
import LocationPicker from "../map/location-picker";
import { stayPlan, stayPlans } from "../meal-badge";
import { citiesFor, districts } from "../offer-locations";
import { mostGuests, mostNights, soldLabel, type Sold } from "../offer-sold";
import { isStay } from "../offer-terms";
import OfferDate from "./offer-date";
import OfferTerms from "./offer-terms";
import { Glyph, Group } from "./parts";

export type Photo = { file: File; url: string };
export default function OfferForm({
  draft,
  update,
  photo,
  setPhoto,
  profile,
  hotels,
  now,
  waiting,
  busy,
  unsaved,
  error,
  onSave,
  onCancel,
}: {
  draft: Hotel;
  update: (patch: Partial<Hotel>) => void;
  photo?: Photo;
  setPhoto: (p?: Photo) => void;
  profile?: Profile | null;
  hotels?: Hotel[];
  now: number;
  waiting: boolean;
  busy: boolean;
  unsaved: boolean;
  /** What went wrong, if anything did. */
  error: ReactNode;
  onSave: () => void;
  onCancel: () => void;
}) {
  const atHotel = (h: Hotel) =>
    !!profile && matchesVenue(profile, h) && h.district === profile.district;
  const [choosePlace, setChoosePlace] = useState(() => !atHotel(draft));
  const [customCity, setCustomCity] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const cities = citiesFor(
    draft.district ?? "",
    customCity || !draft.city ? hotels : [...(hotels ?? []), draft],
  );
  const stay = isStay(draft);
  const by = draft.sold?.by;
  // Room, villa or package for stays. Person or group package for the rest.
  const ways = stay
    ? { "": "Room, per night", villa: "Whole villa, per night", package: "Package, one price" }
    : { "": "Per person", package: "Group, one price" };
  const savedPhoto = draft.image.startsWith("/api/offers?cover=");
  const cover = photo?.url ?? (savedPhoto || draft.image.startsWith("https://") ? draft.image : "");
  // A link is only a photo if the browser can show it. The preview below finds out.
  const [seen, setSeen] = useState<{ link: string; ok: boolean }>();
  const link = photo || savedPhoto ? "" : cover;
  const checked = seen?.link === link ? seen : undefined;
  const linkBox = useRef<HTMLInputElement>(null);
  const linkProblem =
    !link || checked?.ok
      ? ""
      : checked
        ? "This link doesn’t open a photo. Upload one instead, or copy the photo’s own address."
        : "Still checking this photo. Try again in a moment.";
  useEffect(() => linkBox.current?.setCustomValidity(linkProblem), [linkProblem]);
  const ended = hotels?.some((h) => h.id === draft.id && h.expires <= now);
  function pick(file?: File) {
    if (!file) return;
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
  }
  return (
    <form
      className="ha-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      {draft.sample && (
        <p className="ha-note" role="note">
          <strong>This is a sample.</strong> Guests can’t call about it, even after you change it.
          For a real offer, use New offer instead.
        </p>
      )}
      <div className="ha-editor">
        <fieldset disabled={busy}>
          <Group title="What are you offering?">
            <div className="ha-kinds wide" role="radiogroup" aria-label="Offer type">
              {kinds.map((k) => (
                <label key={k}>
                  <input
                    type="radio"
                    name="kind"
                    checked={(draft.kind ?? "Stays") === k}
                    onChange={() =>
                      update({
                        kind: k,
                        terms: undefined,
                        sold: undefined,
                        room: "",
                        meal: k === "Stays" ? "Breakfast included" : "",
                      })
                    }
                  />
                  {k}
                </label>
              ))}
            </div>
            <label>
              {by === "villa" ? "Villa" : stay && !by ? "Room type" : "Package name"}
              <input
                required
                maxLength={100}
                placeholder={
                  by === "villa"
                    ? "e.g. Four-bedroom pool villa"
                    : by && stay
                      ? "e.g. Beach and safari escape"
                      : stay
                        ? "e.g. Ocean view room"
                        : "e.g. Sunday lunch buffet"
                }
                value={draft.room}
                onChange={(e) => update({ room: e.target.value })}
              />
            </label>
            <label>
              {stay ? "Meal plan" : "What’s included"}
              {stay ? (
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
              ) : (
                <input
                  required
                  maxLength={100}
                  placeholder="e.g. Lunch and pool access"
                  value={draft.meal}
                  onChange={(e) => update({ meal: e.target.value })}
                />
              )}
            </label>
          </Group>

          <Group title="Price">
            <label className="wide">
              Sold as
              <select
                value={by ?? ""}
                onChange={(e) => {
                  const next = e.target.value as "" | Sold["by"];
                  const guests = draft.sold?.guests ?? (0 as number);
                  update({
                    sold: !next
                      ? undefined
                      : next === "villa"
                        ? { by: next, guests }
                        : { by: next, guests, ...(stay && { nights: 1 }) },
                    // The guests included take the place of guests per room.
                    ...(next && draft.terms && { terms: { ...draft.terms, capacity: undefined } }),
                  });
                }}
              >
                {Object.entries(ways).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {draft.kind === "Day Outs" && by && (
                <small>For a package with a night’s stay, choose Stays at the top.</small>
              )}
            </label>
            {draft.sold && (
              <label>
                {by === "villa" ? "Sleeps up to (guests)" : "Guests included"}
                <input
                  required
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={mostGuests}
                  placeholder="10"
                  value={draft.sold.guests || ""}
                  onChange={(e) =>
                    update({ sold: { ...draft.sold!, guests: Number(e.target.value) } })
                  }
                />
              </label>
            )}
            {draft.sold?.by === "package" && stay && (
              <label>
                Nights
                <input
                  required
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={mostNights}
                  value={draft.sold.nights || ""}
                  onChange={(e) =>
                    update({
                      sold: {
                        by: "package",
                        guests: draft.sold!.guests,
                        nights: Number(e.target.value),
                      },
                    })
                  }
                />
              </label>
            )}
            <label>
              Normal price per {unit(draft)} (LKR)
              <input
                required
                type="number"
                inputMode="numeric"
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
                inputMode="numeric"
                min="1"
                max="99"
                placeholder="20"
                value={draft.discount || ""}
                onChange={(e) => update({ discount: Number(e.target.value) })}
              />
            </label>
            {draft.rate > 0 && draft.discount > 0 && draft.discount < 100 && (
              <p className="ha-sum wide">
                Guests pay <strong>LKR {money(price(draft))}</strong> per {unit(draft)} and save LKR{" "}
                {money(draft.rate - price(draft))}.
                {!!draft.sold?.guests && " " + soldLabel(draft) + "."}
              </p>
            )}
          </Group>

          <Group title="Cover photo" hint="A bright, wide photo works best.">
            <div className="ha-photo wide">
              <div className="ha-cover">
                {cover && checked?.ok !== false ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={cover}
                    src={cover}
                    alt="Your cover photo"
                    onLoad={() => setSeen({ link: cover, ok: true })}
                    onError={() => setSeen({ link: cover, ok: false })}
                  />
                ) : (
                  <Glyph kind="photo" size={32} />
                )}
              </div>
              <div>
                <div className="ha-row">
                  <label className="ha-file">
                    {photo || savedPhoto ? "Replace photo" : "Upload a photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        pick(file);
                      }}
                    />
                  </label>
                  {(photo || savedPhoto) && (
                    <button
                      type="button"
                      className="ha-delete"
                      onClick={() => {
                        if (!photo) update({ image: "" });
                        setPhoto();
                        setPhotoError("");
                      }}
                    >
                      {photo && draft.image ? "Undo" : "Remove"}
                    </button>
                  )}
                </div>
                <small>
                  {photo?.file.name ??
                    (savedPhoto ? "Your saved photo" : "JPG, PNG or WebP, up to 10 MB")}
                </small>
                {photoError && <p role="alert">{photoError}</p>}
              </div>
            </div>
            {!photo && !savedPhoto && (
              <label className="wide">
                Or paste a photo link
                <input
                  ref={linkBox}
                  required
                  type="url"
                  pattern="https://.+"
                  maxLength={2048}
                  placeholder="https://example.com/hotel.jpg"
                  value={draft.image}
                  onChange={(e) => update({ image: e.target.value })}
                />
                {checked && !checked.ok && (
                  <small className="ha-logo-gap" role="alert">
                    {linkProblem}
                  </small>
                )}
              </label>
            )}
          </Group>

          <Group title="Dates" hint="All times are Sri Lanka time.">
            <OfferDate value={draft.starts} onChange={(starts) => update({ starts })} />
            <OfferDate
              end
              value={draft.expires}
              minimum={
                draft.enabled === false ? undefined : Math.max(now, draft.starts ?? 0) + 60000
              }
              onChange={(expires) => update({ expires })}
            />
            <button
              type="button"
              className="ha-switch wide"
              role="switch"
              aria-checked={draft.enabled !== false}
              onClick={() => update({ enabled: draft.enabled === false })}
            >
              Show to guests during these dates
            </button>
          </Group>

          <Group title="Place">
            {profile && !choosePlace && atHotel(draft) ? (
              <div className="ha-place wide">
                <Glyph kind="hotel" size={22} />
                <div>
                  <strong>
                    <HotelLogo logo={profile.logo} />
                    {profile.name}
                  </strong>
                  <small>
                    {profile.city}, {profile.district} ·{" "}
                    {draft.coordinates ? "own map pin" : "from your business profile"}
                  </small>
                </div>
                <button type="button" onClick={() => setChoosePlace(true)}>
                  Change
                </button>
              </div>
            ) : (
              <>
                {profile && (
                  <button
                    type="button"
                    className="ha-soft wide"
                    onClick={() => {
                      setCustomCity(false);
                      setChoosePlace(false);
                      update({
                        name: profile.name,
                        city: profile.city,
                        district: profile.district,
                      });
                    }}
                  >
                    <Glyph kind="hotel" />
                    Use <HotelLogo logo={profile.logo} />
                    {profile.name}
                  </button>
                )}
                {profile?.logo &&
                  draft.name.trim() &&
                  draft.city &&
                  !matchesVenue(profile, draft) && (
                    <small className="wide ha-logo-gap" role="status">
                      Your logo won’t show on this offer, because the venue name, town or district
                      differs from your business profile.
                    </small>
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
                      const other = e.target.value === "__other__";
                      setCustomCity(other);
                      update({ city: other ? "" : e.target.value });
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
                <LocationPicker
                  city={draft.city}
                  district={draft.district ?? ""}
                  value={draft.coordinates ?? ""}
                  onChange={(coordinates) => update({ coordinates })}
                />
                {atHotel(draft) && !draft.coordinates && (
                  <small className="wide">
                    Your business profile’s pin is used unless you set one here.
                  </small>
                )}
              </>
            )}
            <label>
              Area
              <select
                required
                value={draft.category}
                onChange={(e) => update({ category: e.target.value })}
              >
                <option value="" disabled>
                  Choose an area
                </option>
                {["Beach", "Hill country", "City"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </Group>

          <Group title="Guest contact">
            <ContactFields value={draft.contact} change={(contact) => update({ contact })} />
          </Group>

          <OfferTerms
            value={draft.terms}
            stay={stay}
            sold={!!draft.sold}
            change={(terms) => update({ terms })}
          />
        </fieldset>
        <aside>
          <h2>Guests will see</h2>
          <Card
            h={{
              ...draft,
              logo: profile && matchesVenue(profile, draft) ? profile.logo : undefined,
              name: draft.name || "Venue name",
              room: draft.room || (stay ? "Room type" : "Package"),
              city: draft.city || "City",
              image: cover,
            }}
            now={now}
          />
        </aside>
      </div>
      <div className="ha-save">
        <div>{error || (unsaved && <p>You have unsaved changes</p>)}</div>
        <button type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button className="ha-main" disabled={busy || !hotels}>
          {busy
            ? "Saving…"
            : draft.enabled === false
              ? "Save as paused"
              : waiting
                ? "Save offer"
                : draft.starts && draft.starts > now
                  ? "Schedule offer"
                  : ended
                    ? "Publish again"
                    : draft.id
                      ? "Save changes"
                      : "Publish offer"}
        </button>
      </div>
    </form>
  );
}
