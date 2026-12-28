// Shared with server code, so no React hooks here. See offers/[id]/back-link.tsx.
const key = "ayaale.list";
// Set while an offer opened from the list is on screen, when Back leads to that list.
let opened = "";

/** Remembers the list's address, with its filters, for this browser tab. */
export function rememberList(address: string) {
  try {
    sessionStorage.setItem(key, address);
  } catch {}
}
export function openedFromList(id: string) {
  opened = id;
}
export const wasOpenedFromList = (id: string) => opened === id;
/** Only the home page's own address is accepted. */
export const listAddress = (saved: string | null) =>
  saved && /^\/(\?|$)/.test(saved) ? saved + "#offers" : "";
export function lastList() {
  try {
    return listAddress(sessionStorage.getItem(key));
  } catch {
    return "";
  }
}
