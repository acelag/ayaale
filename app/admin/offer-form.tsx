"use client";
import HotelLogo from "../hotel-logo";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Card, kinds, money, price, unit, type Hotel } from "../card";
import { ContactFields } from "../contact-fields";
import { matchesVenue, type Profile } from "../hotel-profile";
import LocationPicker from "../map/location-picker";
import { stayPlan, stayPlans } from "../meal-badge";
import { citiesFor, districts } from "../offer-locations";
import { dealFor, percentOff } from "../offer-price";
import { mostGuests, mostNights, soldLabel, type Sold } from "../offer-sold";
import { isStay } from "../offer-terms";
import { offerProblems, type Field, type Step } from "./offer-check";
import OfferDate from "./offer-date";
import OfferTerms from "./offer-terms";
import { Dialog, FieldProblem, Glyph, Group } from "./parts";
import { shrinkPhoto, tooBig } from "./photo";

export type Photo = { file: File; url: string };
type Kind = (typeof kinds)[number];
const steps: { step: Step; label: string }[] = [
  { step: 1, label: "Offer and photo" },
  { step: 2, label: "Price" },
  { step: 3, label: "Dates and contact" },
];
const discounts = [10, 20, 30, 40];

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
  onProfile,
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
  onProfile: () => void;
}) {
  const atHotel = (h: Hotel) =>
    !!profile && matchesVenue(profile, h) && h.district === profile.district;
  const [choosePlace, setChoosePlace] = useState(() => !atHotel(draft));
  const [customCity, setCustomCity] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const cities = citiesFor(
    draft.district ?? "",
    customCity || !draft.city ? hotels : [...(hotels ?? []), draft],
  );
  const kind: Kind = draft.kind ?? "Stays";
  const stay = isStay(draft);
  const by = draft.sold?.by;
  // Room, villa or package for stays. Person or group package for the rest.
  const ways = stay
    ? { "": "Room, per night", villa: "Whole villa, per night", package: "Package, one price" }
    : { "": "Per person", package: "Group, one price" };
  const savedPhoto = draft.image.startsWith("/api/offers?cover=");
  const cover = photo?.url ?? (savedPhoto || draft.image.startsWith("https://") ? draft.image : "");
  // A link is only a photo if the browser can show it. The preview below finds out.
  const before = draft.id ? hotels?.find((h) => h.id === draft.id) : undefined;
  const [linked] = useState(!!draft.image);
  const [seen, setSeen] = useState<{ link: string; ok: boolean }>();
  const link = photo || savedPhoto ? "" : draft.image;
  const checked = seen?.link === link ? seen : undefined;
  const linkProblem =
    // One that was saved before has been checked already, and may only be slow.
    !link || checked?.ok || (!checked && link === before?.image)
      ? ""
      : checked
        ? "This link doesn’t open a photo. Upload one instead, or copy the photo’s own address."
        : link.startsWith("https://")
          ? "Still checking this photo. Try again in a moment."
          : "A photo link starts with https://";
  const ended = !!before && before.expires <= now;

  // A new offer is written in three short steps. Any step of a saved one can be opened.
  const fresh = !draft.id;
  const [step, setStep] = useState<Step>(1);
  const [tried, setTried] = useState<Step[]>([]);
  const [seek, setSeek] = useState<{ field?: Field }>();
  const [previewing, setPreviewing] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const problems = offerProblems(draft, { uploaded: !!photo, linkProblem, now });
  const firstIn = (s: Step) => problems.find((p) => p.step === s);
  const problem = (field: Field) =>
    problems.find((p) => p.field === field && tried.includes(p.step))?.text;
  /** Names a field, and points it at its message when there is one. */
  const field = (name: Field) => {
    const bad = !!problem(name);
    return {
      "data-field": name,
      "aria-invalid": bad || undefined,
      "aria-describedby": bad ? "problem-" + name : undefined,
    };
  };
  const left = tried.includes(step) ? problems.filter((p) => p.step === step).length : 0;
  // Takes the person to the first thing to fix, or to the top of the next step.
  useEffect(() => {
    if (!seek || !form.current) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const box = seek.field && form.current.querySelector(`[data-field="${seek.field}"]`);
    const target = box
      ? box.matches("input, select, button")
        ? box
        : box.querySelector("button, input, select")
      : form.current.querySelector(".ha-stepper [aria-current]");
    if (!(target instanceof HTMLElement)) return;
    target.closest("details")?.setAttribute("open", "");
    target.focus({ preventScroll: true });
    target.scrollIntoView({
      block: box ? "center" : "start",
      behavior: box && !calm ? "smooth" : "instant",
    });
  }, [seek]);
  /** Opens a step, unless an earlier one still needs something. */
  function open(to: Step) {
    const before = fresh ? steps.map((s) => s.step).filter((s) => s < to) : [];
    const bad = before.find(firstIn);
    setTried((t) => [...new Set([...t, ...before.filter((s) => !bad || s <= bad)])]);
    setStep(bad ?? to);
    setSeek({ field: bad && firstIn(bad)?.field });
  }
  function submit() {
    if (fresh && step < 3) return open((step + 1) as Step);
    setTried([1, 2, 3]);
    const [first] = problems;
    if (!first) return onSave();
    setStep(first.step);
    setSeek({ field: first.field });
  }

  // Each type keeps what was written for it, so looking at another loses nothing.
  const [aside, setAside] = useState<Partial<Record<Kind, Partial<Hotel>>>>({});
  function change(to: Kind) {
    if (to === kind) return;
    const { room, meal, terms, sold } = draft;
    setAside({ ...aside, [kind]: { room, meal, terms, sold } });
    const plain = (k: Kind) => k !== "Stays";
    update({
      kind: to,
      ...(aside[to] ??
        (plain(to) && plain(kind)
          ? {}
          : {
              terms: undefined,
              sold: undefined,
              meal: to === "Stays" ? "Breakfast included" : "",
            })),
    });
  }
  function setPrice(rate: number, deal?: number) {
    update({ rate, deal, discount: percentOff(rate, deal ?? 0) });
  }
  // Offers saved before exact prices only have a percentage.
  const deal = draft.deal ?? (draft.rate > 0 && draft.discount > 0 ? price(draft) : undefined);
  const priced = draft.rate > 0 && draft.discount > 0;

  async function pick(file?: File) {
    if (!file) return;
    setPhotoError("");
    if (tooBig(file)) return setPhotoError("Choose a photo under 50 MB.");
    setPreparing(true);
    try {
      const small = await shrinkPhoto(file);
      setPhoto({ file: small, url: URL.createObjectURL(small) });
    } catch {
      setPhotoError("This photo can’t be opened. Try another one, or a JPG or PNG copy of it.");
    } finally {
      setPreparing(false);
    }
  }
  const preview = (
    <div className="ha-preview" data-unpriced={!priced || undefined}>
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
    </div>
  );
  const saveLabel = busy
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
              : "Publish offer";
  return (
    <>
      <form
        ref={form}
        className="ha-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {draft.sample && (
          <p className="ha-note" role="note">
            <strong>This is a sample.</strong> Guests can’t call about it, even after you change it.
            For a real offer, use New offer instead.
          </p>
        )}
        <ol className="ha-stepper">
          {steps.map(({ step: s, label }) => {
            const done = !firstIn(s) && (!fresh || s < step);
            return (
              <li key={s}>
                <button
                  type="button"
                  aria-current={s === step ? "step" : undefined}
                  data-done={done || undefined}
                  data-bad={(tried.includes(s) && !!firstIn(s)) || undefined}
                  onClick={() => open(s)}
                >
                  <span>{done && fresh ? <Glyph kind="tick" size={16} /> : s}</span>
                  {label}
                  {done && fresh && <span className="sr-only">, done</span>}
                </button>
              </li>
            );
          })}
        </ol>
        <div className="ha-editor">
          <fieldset disabled={busy}>
            <div className="ha-step" hidden={step !== 1}>
              <Group title="What are you offering?">
                <div className="ha-kinds wide" role="radiogroup" aria-label="Offer type">
                  {kinds.map((k) => (
                    <label key={k}>
                      <input
                        type="radio"
                        name="kind"
                        checked={kind === k}
                        onChange={() => change(k)}
                      />
                      {k}
                    </label>
                  ))}
                </div>
                <label>
                  {by === "villa" ? "Villa" : stay && !by ? "Room type" : "Package name"}
                  <input
                    required
                    {...field("room")}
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
                  <FieldProblem id="room" text={problem("room")} />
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
                      {...field("meal")}
                      maxLength={100}
                      placeholder="e.g. Lunch and pool access"
                      value={draft.meal}
                      onChange={(e) => update({ meal: e.target.value })}
                    />
                  )}
                  <FieldProblem id="meal" text={problem("meal")} />
                </label>
              </Group>

              <Group
                title="Photo"
                hint="A bright, wide photo works best. Big ones are made smaller for you."
              >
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
                        {preparing
                          ? "Preparing photo…"
                          : photo || savedPhoto
                            ? "Replace photo"
                            : "Add a photo"}
                        <input
                          type="file"
                          {...field("photo")}
                          accept="image/*"
                          disabled={preparing}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            void pick(file);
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
                        (savedPhoto ? "Your saved photo" : "From your phone or computer")}
                    </small>
                    {photoError && <p role="alert">{photoError}</p>}
                    <FieldProblem id="photo" text={problem("photo")} />
                  </div>
                </div>
                {!photo && !savedPhoto && (
                  <details className="wide ha-link-photo" open={linked}>
                    <summary>Use a photo link instead</summary>
                    <label>
                      Photo link
                      <input
                        {...field("link")}
                        type="url"
                        maxLength={2048}
                        placeholder="https://example.com/hotel.jpg"
                        value={draft.image}
                        onChange={(e) => update({ image: e.target.value.trim() })}
                      />
                      {problem("link") ? (
                        <FieldProblem id="link" text={problem("link")} />
                      ) : (
                        checked &&
                        !checked.ok && <small className="field-problem">{linkProblem}</small>
                      )}
                    </label>
                  </details>
                )}
              </Group>
            </div>
            <div className="ha-step" hidden={step !== 2}>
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
                        ...(next &&
                          draft.terms && { terms: { ...draft.terms, capacity: undefined } }),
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
                      {...field("guests")}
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
                    <FieldProblem id="guests" text={problem("guests")} />
                  </label>
                )}
                {draft.sold?.by === "package" && stay && (
                  <label>
                    Nights
                    <input
                      required
                      {...field("nights")}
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
                    <FieldProblem id="nights" text={problem("nights")} />
                  </label>
                )}
                <label>
                  Normal price per {unit(draft)} (LKR)
                  <input
                    required
                    {...field("rate")}
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="99999999"
                    placeholder="32000"
                    value={draft.rate || ""}
                    // The offer price stays as it is, and the percentage follows.
                    onChange={(e) =>
                      setPrice(Number(e.target.value), deal === undefined ? deal : Math.round(deal))
                    }
                  />
                  <FieldProblem id="rate" text={problem("rate")} />
                </label>
                <label>
                  Offer price per {unit(draft)} (LKR)
                  <input
                    required
                    {...field("deal")}
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="99999999"
                    placeholder="25000"
                    value={deal || ""}
                    onChange={(e) => setPrice(draft.rate, Number(e.target.value))}
                  />
                  <FieldProblem id="deal" text={problem("deal")} />
                </label>
                <div className="ha-picks wide" role="group" aria-label="Or choose a discount">
                  <span>Or choose</span>
                  {discounts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={!(draft.rate > 0)}
                      aria-pressed={draft.rate > 0 && deal === dealFor(draft.rate, p)}
                      onClick={() => setPrice(draft.rate, dealFor(draft.rate, p))}
                    >
                      {p}% off
                    </button>
                  ))}
                </div>
                <p className="ha-sum wide" aria-live="polite" hidden={!priced}>
                  {priced && (
                    <>
                      Guests pay <strong>LKR {money(price(draft))}</strong> per {unit(draft)}.
                      That’s {draft.discount}% off, and saves them LKR{" "}
                      {money(draft.rate - price(draft))}.
                      {!!draft.sold?.guests && " " + soldLabel(draft) + "."}
                    </>
                  )}
                </p>
              </Group>
            </div>
            <div className="ha-step" hidden={step !== 3}>
              {fresh && profile === null && (
                <div className="ha-place">
                  <Glyph kind="hotel" size={22} />
                  <div>
                    <strong>Save time on every offer</strong>
                    <small>
                      Fill in your business profile once, and your place and numbers are added here.
                    </small>
                  </div>
                  <button type="button" onClick={onProfile}>
                    Fill in profile
                  </button>
                </div>
              )}
              <Group title="Dates" hint="All times are Sri Lanka time.">
                <OfferDate value={draft.starts} onChange={(starts) => update({ starts })} />
                <OfferDate
                  end
                  from={Math.max(now, draft.starts ?? 0)}
                  problem={problem("ends")}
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
                          Your logo won’t show on this offer, because the venue name, town or
                          district differs from your business profile.
                        </small>
                      )}
                    <label className="wide">
                      Venue name
                      <input
                        required
                        {...field("name")}
                        maxLength={100}
                        placeholder="e.g. Palm Bay Resort"
                        value={draft.name}
                        onChange={(e) => update({ name: e.target.value })}
                      />
                      <FieldProblem id="name" text={problem("name")} />
                    </label>
                    <label>
                      District
                      <select
                        required
                        {...field("district")}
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
                      <FieldProblem id="district" text={problem("district")} />
                    </label>
                    <label>
                      City
                      <select
                        required
                        {...(!customCity && draft.district && field("city"))}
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
                      {!customCity && draft.district && (
                        <FieldProblem id="city" text={problem("city")} />
                      )}
                    </label>
                    {customCity && (
                      <label className="wide">
                        City name
                        <input
                          required
                          {...field("city")}
                          maxLength={100}
                          pattern=".*\S.*"
                          placeholder="Enter city name"
                          value={draft.city}
                          onChange={(e) => update({ city: e.target.value })}
                        />
                        <FieldProblem id="city" text={problem("city")} />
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
                    {...field("area")}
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
                  <FieldProblem id="area" text={problem("area")} />
                </label>
              </Group>

              <Group title="Guest contact">
                <ContactFields
                  checked={tried.includes(3)}
                  value={draft.contact}
                  change={(contact) => update({ contact })}
                />
              </Group>

              <OfferTerms
                value={draft.terms}
                stay={stay}
                sold={!!draft.sold}
                problem={problem("terms")}
                change={(terms) => update({ terms })}
              />
            </div>
            <button type="button" className="ha-soft ha-peek" onClick={() => setPreviewing(true)}>
              <Glyph kind="eye" />
              See it as a guest
            </button>
          </fieldset>
          <aside>
            <h2>Guests will see</h2>
            {preview}
          </aside>
        </div>
        <div className="ha-save">
          <div>
            {error ||
              (left ? (
                <p role="alert">{left === 1 ? "1 thing to fix" : left + " things to fix"}</p>
              ) : (
                unsaved && (
                  <p>{fresh ? "Kept on this device until you save" : "You have unsaved changes"}</p>
                )
              ))}
          </div>
          {fresh && step > 1 ? (
            <button type="button" disabled={busy} onClick={() => open((step - 1) as Step)}>
              Back
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={onCancel}>
              Cancel
            </button>
          )}
          <button className="ha-main" disabled={busy || preparing || !hotels}>
            {fresh && step < 3 ? "Next" : saveLabel}
          </button>
        </div>
      </form>
      {previewing && (
        <Dialog title="Guests will see" close={() => setPreviewing(false)}>
          {preview}
          <div className="ha-choices">
            <button onClick={() => setPreviewing(false)}>Close</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
