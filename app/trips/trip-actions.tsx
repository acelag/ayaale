import { useEffect, useRef, useState } from "react";
import { display, shift, type Trip } from "./model";
import { useRoadTimes } from "./road-check";
import { offlineCopy } from "./schedule";

/** The open trip's buttons: the common ones in a row, the rest under More. */
export function TripActions({
  trip,
  shared,
  save,
  viewMap,
  edit,
  duplicate,
  print,
}: {
  trip: Trip;
  shared: boolean;
  save: (t: Trip) => void;
  viewMap: () => void;
  edit?: () => void;
  duplicate: () => void;
  print: () => void;
}) {
  const roads = useRoadTimes();
  const menu = useRef<HTMLDetailsElement>(null);
  const [message, set] = useState("");
  useEffect(() => {
    const close = () => menu.current?.removeAttribute("open");
    function outside(e: Event) {
      if (!menu.current?.contains(e.target as Node)) close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || !menu.current?.open) return;
      close();
      menu.current.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  function pick(action: () => void) {
    menu.current?.removeAttribute("open");
    set("");
    action();
  }
  function setDraft(draft: boolean) {
    save({ ...trip, draft });
    set(draft ? "Trip saved as a draft" : "Trip finalized");
  }
  function download() {
    try {
      const text = offlineCopy(trip, new Date(), roads);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
      a.download = "ayaale-itinerary.txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch {
      set("Could not save a copy. Try Print / PDF.");
    }
  }
  async function share() {
    const text = [
      trip.name,
      ...Array.from({ length: trip.days }, (_, d) =>
        [
          "Day " + (d + 1) + " · " + display(shift(trip.start, d)),
          ...trip.items
            .filter((i) => i.day === d)
            .sort((a, b) => a.time.localeCompare(b.time))
            .map((i) => i.time + " " + i.title),
        ].join("\n"),
      ),
    ].join("\n\n");
    if (
      !confirm(
        "Share trip title, dates, times and plan titles, including hotel names? Review titles for private details.",
      )
    )
      return;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        set("Itinerary copied");
      }
    } catch {
      set("Sharing cancelled or unavailable. You can download a copy.");
    }
  }
  return (
    <>
      <div className="trip-actions">
        <button className="trip-main" onClick={() => pick(viewMap)}>
          View map
        </button>
        {edit && <button onClick={() => pick(edit)}>Edit trip</button>}
        {!shared && trip.draft && (
          <button onClick={() => pick(() => setDraft(false))}>Finalize trip</button>
        )}
        <details className="trip-more" ref={menu}>
          <summary>
            More
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div>
            <button onClick={() => pick(share)}>Share copy</button>
            <button onClick={() => pick(download)}>Save offline</button>
            <button onClick={() => pick(print)}>Print / PDF</button>
            <button onClick={() => pick(duplicate)}>Duplicate</button>
            {!shared && !trip.draft && (
              <button onClick={() => pick(() => setDraft(true))}>Save as draft</button>
            )}
            {!!trip.revisions?.length && (
              <select
                aria-label="Restore an earlier version"
                value=""
                onChange={(e) => {
                  const r = trip.revisions![Number(e.target.value)];
                  pick(() => {
                    if (
                      confirm(
                        "Restore the itinerary and budget from " +
                          new Date(r.at).toLocaleString() +
                          "? This replaces current activities and spending.",
                      )
                    )
                      save({ ...trip, items: r.items, budget: r.budget });
                  });
                }}
              >
                <option value="" disabled>
                  Earlier versions
                </option>
                {trip.revisions.map((r, k) => (
                  <option key={k} value={k}>
                    {new Date(r.at).toLocaleString()}
                  </option>
                ))}
              </select>
            )}
          </div>
        </details>
      </div>
      <p className="trip-said" role="status">
        {message}
      </p>
    </>
  );
}
