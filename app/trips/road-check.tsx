"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { drivingRoute, roadTimes, routeKey } from "./roads";
import type { Point } from "./route-points";

export function useRoadTimes() {
  return useSyncExternalStore(roadTimes.subscribe, roadTimes.get, roadTimes.server);
}

export function RoadCheck({
  missing,
  onBusy,
}: {
  missing: [Point, Point][];
  onBusy?: (value: boolean) => void;
}) {
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  useEffect(
    () => () => {
      request.current?.abort();
      onBusy?.(false);
    },
    [onBusy],
  );
  const key = missing.map(routeKey).join("|");
  if (!missing.length && !busy) return null;
  async function check() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    onBusy?.(true);
    setFailed("");
    const pending = new Map(missing.map((pair) => [routeKey(pair), pair]));
    try {
      for (const [key, points] of pending) {
        controller.signal.throwIfAborted();
        if (!roadTimes.get().has(key)) await drivingRoute(points, controller.signal);
        if (!roadTimes.get().has(key)) throw Error("No usable road time");
        pending.delete(key);
      }
    } catch {
      if (!controller.signal.aborted) setFailed([...pending.keys()].join("|"));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setBusy(false);
        onBusy?.(false);
      }
    }
  }
  return (
    <div className="my-3 text-sm">
      <button type="button" className="font-semibold underline" disabled={busy} onClick={check}>
        {busy ? "Checking road times…" : "Check road times"}
      </button>
      <small role="status">
        {!busy && failed === key ? "Road times unavailable. Using rough estimates. " : ""}This sends
        your stops to OSRM, a free route service, to work out driving times.
      </small>
    </div>
  );
}
