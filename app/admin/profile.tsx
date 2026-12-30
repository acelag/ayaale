"use client";
import { useState } from "react";
import { cleanProfile, facilities, type Profile } from "../hotel-profile";
import { districts, citiesFor } from "../offer-locations";
import LocationPicker from "../map/location-picker";
import { Glyph, Group, useUnsaved } from "./parts";

const blank: Profile = {
  name: "",
  city: "",
  district: "",
  address: "",
  coordinates: "",
  facilities: [],
};
export default function ProfilePanel({
  saved,
  onSave,
}: {
  saved: Profile | null | undefined;
  onSave: (p: Profile) => void;
}) {
  const [draft, set] = useState<Profile>(saved ?? blank);
  const [notice, notify] = useState("");
  const [busy, saving] = useState(false);
  function change(patch: Partial<Profile>) {
    set({ ...draft, ...patch });
    notify("");
  }
  async function save() {
    const profile = cleanProfile(draft);
    if (!profile) return notify("Check the hotel name, district, town and map pin.");
    saving(true);
    try {
      const response = await fetch("/api/hotel-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      if (!response.ok) throw Error();
      const result = cleanProfile(await response.json());
      if (!result) throw Error();
      set(result);
      onSave(result);
      notify("Hotel profile saved.");
    } catch {
      notify("Could not save the profile. Check your connection and try again.");
    } finally {
      saving(false);
    }
  }
  const unsaved =
    saved !== undefined &&
    JSON.stringify(draft) !== JSON.stringify(saved ? (cleanProfile(saved) ?? saved) : blank);
  useUnsaved(unsaved);
  if (saved === undefined)
    return (
      <p role="alert" className="ha-note" data-bad>
        Your profile couldn’t load. Refresh to try again.
      </p>
    );
  return (
    <form
      className="ha-form ha-profile"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <fieldset disabled={busy}>
        <Group title="Your hotel">
          <label className="wide">
            Hotel name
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
        <Group
          title="Facilities"
          hint="Shown on offers with the same hotel name, town and district."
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
        <div role="status">{notice || (unsaved && "You have unsaved changes")}</div>
        <button className="ha-main" disabled={busy}>
          {busy ? "Saving…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
