import { valid, type Trip } from "./model";
import type { Snapshot } from "./members-model";

const key = "ayaale.trips.v1";
type Loaded = { trips: Trip[]; viewOnly: Set<string>; data?: Snapshot };

/** Trips saved in this browser, or in the account when signed in. Never repairs or replaces unreadable data. */
export async function loadTrips(account?: string): Promise<Loaded> {
  if (!account) {
    try {
      const saved = localStorage.getItem(key);
      const trips: Trip[] = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(trips) || !trips.every(valid)) throw Error();
      return { trips, viewOnly: new Set() };
    } catch {
      throw Error("Could not read the trips saved in this browser.");
    }
  }
  const res = await fetch("/api/trips", {
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  }).catch(() => null);
  if (res?.status === 401) throw Error("Sign in again to use your trips.");
  const data: Snapshot | null = res?.ok ? await res.json().catch(() => null) : null;
  const trips = data && [...data.plans, ...data.shared];
  if (!trips?.every(valid)) throw Error("Could not load your trips. Please try again.");
  return {
    trips,
    data: data!,
    viewOnly: new Set(data!.access.filter((a) => a.role === "Viewer").map((a) => a.trip)),
  };
}

/**
 * Changes one trip, or creates one when id is empty. It starts from the latest saved copy, so
 * edits made in another tab or by another member are kept.
 */
export async function storeTrip(
  account: string | undefined,
  id: string,
  change: (trip?: Trip) => Trip,
): Promise<Trip> {
  const { trips, viewOnly, data } = await loadTrips(account);
  const before = id ? trips.find((t) => t.id === id) : undefined;
  if (id && (!before || viewOnly.has(id))) throw Error("You can no longer edit this trip.");
  let trip = change(before);
  const access = data?.access.find((a) => a.trip === id && a.role !== "Owner");
  // The server records earlier versions of shared trips itself.
  if (before && !access)
    trip = {
      ...trip,
      revisions: [
        { at: new Date().toISOString(), items: before.items, budget: before.budget },
        ...(before.revisions ?? []),
      ].slice(0, 5),
    };
  if (!valid(trip)) throw Error("Check the trip details and try again.");
  if (!account) {
    const list = before ? trips.map((t) => (t === before ? trip : t)) : [trip, ...trips];
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      throw Error("This browser could not save the trip. Its storage may be full or turned off.");
    }
    return trip;
  }
  const own = data!.plans;
  const res = await fetch("/api/trips", {
    method: access ? "POST" : "PUT",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify(
      access
        ? {
            account,
            action: "edit",
            owner: access.owner,
            team: access.id,
            plan: trip,
            revision: access.revision,
          }
        : {
            account,
            plans: before ? own.map((t) => (t === before ? trip : t)) : [trip, ...own],
            revision: data!.revision,
          },
    ),
  }).catch(() => null);
  if (!res) throw Error("Could not confirm the save. Check your trip before trying again.");
  if (res.status === 409) throw Error("This trip was changed just now. Please try again.");
  if (res.status === 401 || res.status === 403)
    throw Error("You can't save to this trip. Refresh the page and try again.");
  if (!res.ok) throw Error("Could not save your trip. Please try again.");
  return trip;
}
