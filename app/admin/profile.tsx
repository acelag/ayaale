"use client";
import { useState } from "react";
import { cleanProfile, facilities, type Profile } from "../hotel-profile";
import { districts, citiesFor } from "../offer-locations";
import LocationPicker from "../map/location-picker";
export default function ProfilePanel({
  saved,
  onSave,
}: {
  saved: Profile | null | undefined;
  onSave: (p: Profile) => void;
}) {
  const [draft, set] = useState<Profile>(
    saved ?? { name: "", city: "", district: "", address: "", coordinates: "", facilities: [] },
  );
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
  return (
    <details className="hotel-profile">
      <summary>
        Hotel Profile <span>{saved?.name || "Location and facilities"}</span>
      </summary>
      {saved === undefined ? (
        <p role="alert">Profile unavailable. Refresh to try again.</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <p>
            These details appear on offers with the same venue name, town and district. An offer’s
            own pin takes priority.
          </p>
          <fieldset disabled={busy}>
            <div>
              <label>
                Hotel name
                <input
                  required
                  maxLength={100}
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
              <label>
                Street address
                <input
                  maxLength={250}
                  value={draft.address}
                  onChange={(e) => change({ address: e.target.value })}
                />
              </label>
            </div>
            <LocationPicker
              city={draft.city}
              district={draft.district}
              value={draft.coordinates}
              onChange={(coordinates) => change({ coordinates })}
            />
            <div className="wide">
              <h2>Facilities</h2>
              <div className="amenities">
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
                    {draft.facilities.includes(f) ? "✓ " : ""}
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <button className="publish">{busy ? "Saving…" : "Save profile"}</button>
          </fieldset>
          <div role="status">{notice}</div>
        </form>
      )}
    </details>
  );
}
