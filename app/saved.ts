import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Traveller } from "./traveller";

const guestKey = "ayaale.saved";
// Signed-in people have their own list here, so two people can share a phone.
let account = "";
/** What they have told us about themselves. Only kept until the page closes. */
let who: Traveller | null = null;
/** The hotel's name, when it is a hotel that is signed in. */
let hotelName = "";
const key = () => guestKey + (account && "." + account);
const endedKey = () => key() + ".ended";
/** Set while the account hasn't got the latest list, such as without a connection. */
const waitingKey = () => key() + ".waiting";
const changed = "ayaale:saved";
// Used when the browser blocks storage, so saving still works until the page closes.
const memory = new Map<string, string>();

function read(name: string) {
  const kept = memory.get(name);
  if (kept !== undefined) return kept;
  try {
    // Offers saved by the earlier version are still in this tab's storage.
    return localStorage.getItem(name) ?? sessionStorage.getItem(name) ?? "[]";
  } catch {
    return "[]";
  }
}
function write(name: string, ids: string[]) {
  const value = JSON.stringify(ids);
  if (value === read(name)) return;
  try {
    localStorage.setItem(name, value);
    memory.delete(name);
  } catch {
    memory.set(name, value);
  }
  window.dispatchEvent(new Event(changed));
}
export function parse(raw: string): string[] {
  try {
    const ids: unknown = JSON.parse(raw);
    if (Array.isArray(ids)) return [...new Set(ids.filter((id) => typeof id === "string"))];
  } catch {}
  return [];
}
export const savedIds = () => parse(read(key()));
export function toggleSaved(id: string) {
  const ids = savedIds();
  write(key(), ids.includes(id) ? ids.filter((n) => n !== id) : [...ids, id]);
  if (account) send();
}
let timer: ReturnType<typeof setTimeout> | undefined;
/** Sends the list to the account, once a run of presses is over. */
function send() {
  const owner = account;
  write(waitingKey(), ["yes"]);
  clearTimeout(timer);
  timer = setTimeout(async () => {
    if (owner !== account) return;
    // The newest are kept if there are ever too many.
    const ids = savedIds().slice(-200);
    try {
      const r = await fetch("/api/saved", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: owner, ids }),
        keepalive: true,
      });
      if (r.ok && owner === account && JSON.stringify(ids) === JSON.stringify(savedIds()))
        write(waitingKey(), []);
    } catch {}
  }, 400);
}
/** Shows the list of whoever is signed in, and adds what was saved before signing in. */
export async function openSaved(id: string) {
  if (id === account) return;
  account = id;
  who = null;
  hotelName = "";
  window.dispatchEvent(new Event(changed));
  if (!id) return;
  try {
    const r = await fetch("/api/saved", { cache: "no-store" });
    if (!r.ok) return;
    const data: { account: string; ids: string[]; details?: Traveller; hotel?: string } =
      await r.json();
    if (data.account !== id || id !== account) return;
    who = data.details ?? null;
    hotelName = data.hotel ?? "";
    window.dispatchEvent(new Event(changed));
    const waiting = parse(read(waitingKey())).length > 0;
    const guest = parse(read(guestKey));
    const ids = [...new Set([...(waiting ? savedIds() : data.ids), ...guest])];
    write(key(), ids);
    if (guest.length) write(guestKey, []);
    if (waiting || guest.some((n) => !data.ids.includes(n))) send();
  } catch {}
}
/** Notes which saved offers are over, so the menu count matches the Saved page. */
export function noteEnded(live: string[]) {
  const current = new Set(live);
  write(
    endedKey(),
    savedIds().filter((id) => !current.has(id)),
  );
}

function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("storage", update);
  };
}
function useIds(name: () => string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(name()),
    () => "[]",
  );
  return useMemo(() => parse(raw), [raw]);
}
export const useSaved = () => useIds(key);
/** Passes on details that were just saved, so the trip forms use them straight away. */
export function noteTraveller(details: Traveller) {
  who = { ...details, phone: "" };
  window.dispatchEvent(new Event(changed));
}
/** The signed-in traveller's details, or null until they are known. */
export const useTraveller = () =>
  useSyncExternalStore(
    subscribe,
    () => who,
    () => null,
  );
export const useHotelName = () =>
  useSyncExternalStore(
    subscribe,
    () => hotelName,
    () => "",
  );
export function useSavedCount() {
  const saved = useIds(key);
  const ended = useIds(endedKey);
  return saved.filter((id) => !ended.includes(id)).length;
}
export function useSavedAccount(id = "") {
  useEffect(() => void openSaved(id), [id]);
}
