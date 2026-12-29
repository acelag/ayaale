// Shared with server code, so no React hooks here. See offers/[id]/back-link.tsx.
const key = "ayaale.list";
// Set while an offer opened from the list is on screen, when Back leads to that list.
let opened = "";

/** Remembers the address of the list or map, with its filters, for this browser tab. */
export function rememberList(address: string) {
  try {
    sessionStorage.setItem(key, address);
  } catch {}
}
export function openedFromList(id: string) {
  opened = id;
}
export const wasOpenedFromList = (id: string) => opened === id;
/** Only the home page's and the map's own addresses are accepted. */
export const listAddress = (saved: string | null) => {
  if (!saved) return "";
  if (/^\/map(\?|$)/.test(saved)) return saved;
  return /^\/(\?|$)/.test(saved) ? saved + "#offers" : "";
};
export function lastList() {
  try {
    return listAddress(sessionStorage.getItem(key));
  } catch {
    return "";
  }
}
