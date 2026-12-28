import { useMemo, useSyncExternalStore } from "react";

const key = "ayaale.saved";
const endedKey = key + ".ended";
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
export const savedIds = () => parse(read(key));
export function toggleSaved(id: string) {
  const ids = savedIds();
  write(key, ids.includes(id) ? ids.filter((n) => n !== id) : [...ids, id]);
}
/** Notes which saved offers are over, so the menu count matches the Saved page. */
export function noteEnded(live: string[]) {
  const current = new Set(live);
  write(
    endedKey,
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
function useIds(name: string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(name),
    () => "[]",
  );
  return useMemo(() => parse(raw), [raw]);
}
export const useSaved = () => useIds(key);
export function useSavedCount() {
  const saved = useIds(key);
  const ended = useIds(endedKey);
  return saved.filter((id) => !ended.includes(id)).length;
}
