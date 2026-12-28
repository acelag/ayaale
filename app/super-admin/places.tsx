"use client";
import Explore from "../map/explore";
import dynamic from "next/dynamic";
import { useEffect, useState, useCallback, useMemo } from "react";
import { categories, inBounds, type Place } from "../map/place";
import { districts } from "../offer-locations";
import "../map/places.css";
const PlaceMap = dynamic(() => import("../map/map"), { ssr: false });
export default function Places() {
  const [items, set] = useState<Place[]>(),
    [draft, edit] = useState<Partial<Place>>(),
    [notice, tell] = useState(""),
    [busy, saving] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/places", { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        set(await r.json());
      })
      .catch(() => {
        if (!c.signal.aborted) tell("Could not load places. Refresh to retry.");
      });
    return () => c.abort();
  }, []);
  function open(p: Partial<Place>) {
    edit(p);
    tell("");
    window.scrollTo(0, 0);
  }
  async function submit(form: HTMLFormElement) {
    saving(true);
    tell("");
    try {
      const r = await fetch("/api/places", { method: "POST", body: new FormData(form) });
      const value = await r.json();
      if (!r.ok) {
        tell(value.error);
        return;
      }
      set((old) => [value, ...(old ?? []).filter((p) => p.id !== value.id)]);
      edit(undefined);
      tell(value.published ? "Place published." : "Saved privately.");
      window.scrollTo(0, 0);
    } catch {
      tell("Could not save. Try again.");
    } finally {
      saving(false);
    }
  }
  return (
    <div className="places-admin">
      {draft ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <fieldset disabled={busy}>
            <h2>{draft.id ? "Edit place" : "Add a place"}</h2>
            <input type="hidden" name="id" value={draft.id ?? ""} />
            <input type="hidden" name="revision" value={draft.revision ?? ""} />
            <div className="place-fields">
              <label>
                Place name
                <input required maxLength={100} name="name" defaultValue={draft.name} />
              </label>
              <label>
                Category
                <select name="category" required defaultValue={draft.category ?? ""}>
                  <option value="">Choose category</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                District
                <select name="district" required defaultValue={draft.district ?? ""}>
                  <option value="">Choose district</option>
                  {districts.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label>
                Town or village
                <input required maxLength={80} name="town" defaultValue={draft.town} />
              </label>
            </div>
            <label>
              Visitor guide
              <textarea
                required
                name="description"
                rows={3}
                maxLength={800}
                defaultValue={draft.description}
                placeholder="What to see, how to get there and tips for visitors"
              />
            </label>
            <label>
              Photo · JPEG, PNG or WebP up to 10 MB
              <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
            </label>
            {draft.photo && (
              <label className="place-check">
                <input type="checkbox" name="removePhoto" />
                Remove current photo
              </label>
            )}
            <Pin initial={draft} />
            <label className="place-check">
              <input type="checkbox" name="published" defaultChecked={draft.published} />
              Show on the public map
            </label>
            <div className="place-actions">
              <button className="place-save">{busy ? "Saving…" : "Save place"}</button>
              <button
                type="button"
                onClick={() => {
                  edit(undefined);
                  tell("");
                }}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          <div className="place-actions">
            <a href="/map" target="_blank" rel="noreferrer">
              Public map ↗
            </a>
            <button className="place-save" disabled={!items} onClick={() => open({})}>
              + Add place
            </button>
          </div>
          <p role="status">{notice}</p>
          {items && (
            <>
              <p>Choose a pin to edit a place. Hidden places are visible only to super admins.</p>
              <Explore items={items} onEdit={open} />
              <h2>All places ({items.length})</h2>
            </>
          )}
          {items?.map((p) => (
            <button key={p.id} className="place-item" onClick={() => open(p)}>
              <span>
                {p.name}
                <small>
                  {p.town} · {p.district} District
                </small>
              </span>
              <small>{p.published ? "Published" : "Hidden"}</small>Edit
            </button>
          ))}
        </>
      )}
      {draft && notice && <p role="alert">{notice}</p>}
    </div>
  );
}
function Pin({ initial }: { initial: Partial<Place> }) {
  const [lat, a] = useState(String(initial.lat ?? "")),
    [lng, b] = useState(String(initial.lng ?? ""));
  const drop = useCallback((x: number, y: number) => {
    a(String(x));
    b(String(y));
  }, []);
  const pins = useMemo(
    () =>
      inBounds(+lat, +lng) ? [{ lat: +lat, lng: +lng, id: "pin", name: "Selected location" }] : [],
    [lat, lng],
  );
  return (
    <>
      <p>Tap the map to place the pin, or enter coordinates.</p>
      <PlaceMap items={pins} drop={drop} />
      <div className="place-fields">
        <label>
          Latitude
          <input
            required
            name="lat"
            type="number"
            min="5.8"
            max="10"
            step="any"
            value={lat}
            onChange={(e) => a(e.target.value)}
          />
        </label>
        <label>
          Longitude
          <input
            required
            name="lng"
            type="number"
            min="79.45"
            max="82"
            step="any"
            value={lng}
            onChange={(e) => b(e.target.value)}
          />
        </label>
      </div>
    </>
  );
}
