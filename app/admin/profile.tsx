"use client";
import HotelLogo from "../hotel-logo";
import { useState, useEffect, useRef } from "react";
import { cleanProfile, facilities, matchesVenue, type Profile } from "../hotel-profile";
import type { Hotel } from "../card";
import { districts, citiesFor } from "../offer-locations";
import { ContactFields } from "../contact-fields";
import { blankContact } from "../contact";
import LocationPicker from "../map/location-picker";
import { Dialog, Glyph, Group, SignInAgain, useUnsaved } from "./parts";

const blank: Profile = {
  name: "",
  city: "",
  district: "",
  address: "",
  coordinates: "",
  facilities: [],
};
export default function ProfilePanel({
  account,
  saved,
  offers,
  signedOut,
  onSignedOut,
  onSave,
  next,
}: {
  account: string;
  signedOut: boolean;
  onSignedOut: () => void;
  offers?: Hotel[];
  saved: Profile | null | undefined;
  onSave: (p: Profile) => void;
  /** Where to go once the profile is saved. */
  next?: { label: string; act: () => void };
}) {
  const [draft, set] = useState<Profile>(saved ?? blank);
  const input = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<{ file: File; url: string } | null>();
  useEffect(
    () => () => {
      if (upload) URL.revokeObjectURL(upload.url);
    },
    [upload],
  );
  const logo = upload === undefined ? saved?.logo : upload?.url;
  // Offers for another venue don't carry this hotel's logo.
  const others = logo ? (offers ?? []).filter((h) => !matchesVenue(draft, h)).length : 0;
  const [notice, notify] = useState("");
  const [busy, saving] = useState(false);
  const [done, finish] = useState(false);
  function change(patch: Partial<Profile>) {
    set({ ...draft, ...patch });
    notify("");
    finish(false);
  }
  const [asking, ask] = useState(false);
  // Offers that carry the name and place this profile has now.
  const mine = saved ? (offers ?? []).filter((h) => matchesVenue(saved, h)).length : 0;
  const place = (p: Profile) => [p.name, p.city, p.district].map((v) => v.trim()).join(", ");
  async function save(updateOffers?: boolean) {
    ask(false);
    const profile = cleanProfile(draft);
    if (!profile)
      return notify("Check the business name, district, town, map pin and phone numbers.");
    if (updateOffers === undefined && mine && saved && place(saved) !== place(profile))
      return ask(true);
    saving(true);
    try {
      const form = new FormData();
      form.set(
        "profile",
        JSON.stringify({ ...profile, logo: undefined, removeLogo: upload === null, updateOffers }),
      );
      form.set("account", account);
      if (upload) form.set("logo", upload.file);
      const response = await fetch("/api/hotel-profile", {
        method: "PUT",
        body: form,
      });
      if (response.status === 401) {
        notify("");
        return onSignedOut();
      }
      if (response.status === 409)
        return notify("An offer was being changed at the same time. Please save again.");
      if (upload && response.status === 400)
        return notify("Cannot read this logo. Choose a smaller JPG, PNG or WebP image.");
      if (!response.ok) throw Error();
      const result = cleanProfile(await response.json());
      if (!result) throw Error();
      setUpload(undefined);
      set(result);
      onSave(result);
      finish(true);
      notify(
        updateOffers
          ? `Business profile and ${mine === 1 ? "1 offer" : mine + " offers"} saved.`
          : "Business profile saved.",
      );
    } catch {
      notify("Could not save the profile. Check your connection and try again.");
    } finally {
      saving(false);
    }
  }
  const unsaved =
    upload !== undefined ||
    (saved !== undefined &&
      JSON.stringify(draft) !== JSON.stringify(saved ? (cleanProfile(saved) ?? saved) : blank));
  useUnsaved(unsaved);
  if (saved === undefined)
    return (
      <p role="alert" className="ha-note" data-bad>
        Your profile couldn’t load. Refresh to try again.
      </p>
    );
  return (
    <>
      <form
        className="ha-form ha-profile"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={busy}>
          <Group title="Your business">
            <div className="wide hotel-logo-field">
              <div className="hotel-logo-preview">
                {logo ? <HotelLogo logo={logo} size={76} /> : <Glyph kind="hotel" size={32} />}
              </div>
              <div>
                <strong>Business logo</strong>
                <small className="block">
                  Shown on offers with the same business name, town and district as this profile.
                  JPG, PNG or WebP up to 5 MB.
                </small>
                {others > 0 && (
                  <small className="block ha-logo-gap" role="status">
                    {others === 1 ? "1 offer won’t" : others + " offers won’t"} show this logo,
                    because the business name, town or district is different.
                  </small>
                )}
                <input
                  hidden
                  ref={input}
                  type="file"
                  aria-label="Business logo"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (
                      !file.size ||
                      file.size > 5000000 ||
                      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
                    )
                      return notify("Choose a JPG, PNG or WebP logo up to 5 MB.");
                    notify("");
                    setUpload({ file, url: URL.createObjectURL(file) });
                  }}
                />
                <div className="flex flex-wrap gap-3 mt-2">
                  <button type="button" className="ha-soft" onClick={() => input.current?.click()}>
                    {logo ? "Replace logo" : "Upload logo"}
                  </button>
                  {logo && (
                    <button
                      type="button"
                      className="text-red-800"
                      onClick={() => {
                        setUpload(saved?.logo ? null : undefined);
                        notify("");
                      }}
                    >
                      Remove logo
                    </button>
                  )}
                  {upload !== undefined && saved?.logo && (
                    <button
                      type="button"
                      onClick={() => {
                        setUpload(undefined);
                        notify("");
                      }}
                    >
                      Undo
                    </button>
                  )}
                </div>
              </div>
            </div>
            <label className="wide">
              Business name
              <input
                required
                maxLength={100}
                placeholder="e.g. Palm Bay Resort"
                value={draft.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              District
              <select
                required
                value={draft.district}
                onChange={(e) => change({ district: e.target.value, city: "", coordinates: "" })}
              >
                <option value="">Choose district</option>
                {districts.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Town or city
              <input
                required
                list="profile-towns"
                maxLength={100}
                value={draft.city}
                onChange={(e) => change({ city: e.target.value, coordinates: "" })}
              />
            </label>
            <datalist id="profile-towns">
              {citiesFor(draft.district).map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <label className="wide">
              Street address
              <input
                maxLength={250}
                value={draft.address}
                onChange={(e) => change({ address: e.target.value })}
              />
            </label>
          </Group>
          <Group title="Map" hint="A pin helps guests find you. An offer’s own pin is used first.">
            <LocationPicker
              city={draft.city}
              district={draft.district}
              value={draft.coordinates}
              onChange={(coordinates) => change({ coordinates })}
            />
          </Group>
          <Group title="Guest contact (optional)">
            <ContactFields
              optional
              value={draft.contact}
              change={(contact) =>
                change({
                  contact: contact.method === "both" && blankContact(contact) ? undefined : contact,
                })
              }
            />
          </Group>
          <Group
            title="Facilities"
            hint="Shown on offers with the same business name, town and district."
          >
            <div className="ha-chips wide">
              {facilities.map((f) => (
                <button
                  type="button"
                  key={f}
                  aria-pressed={draft.facilities.includes(f)}
                  onClick={() =>
                    change({
                      facilities: draft.facilities.includes(f)
                        ? draft.facilities.filter((v) => v !== f)
                        : [...draft.facilities, f],
                    })
                  }
                >
                  {draft.facilities.includes(f) && <Glyph kind="tick" size={16} />}
                  {f}
                </button>
              ))}
            </div>
          </Group>
        </fieldset>
        <div className="ha-save">
          {signedOut ? (
            <div>
              <SignInAgain />
            </div>
          ) : (
            <div role="status">{notice || (unsaved && "You have unsaved changes")}</div>
          )}
          {done && next && !unsaved ? (
            <button type="button" className="ha-main" onClick={next.act}>
              {next.label}
            </button>
          ) : (
            <button className="ha-main" disabled={busy}>
              {busy ? "Saving…" : "Save profile"}
            </button>
          )}
        </div>
      </form>
      {asking && saved && (
        <Dialog
          title={mine === 1 ? "Update your offer too?" : `Update your ${mine} offers too?`}
          close={() => ask(false)}
        >
          <p>
            {mine === 1 ? "It says" : "They say"} {place(saved)}. Change{" "}
            {mine === 1 ? "it" : "them"} to {place(draft)}, so your logo and facilities still show?
            {draft.city.trim() !== saved.city && " Any map pins set on the offers are removed."}
          </p>
          <div className="ha-choices">
            <button onClick={() => void save(false)}>Only the profile</button>
            <button className="ha-main" onClick={() => void save(true)}>
              Update offers
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
