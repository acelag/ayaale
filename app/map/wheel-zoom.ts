import type { Map } from "leaflet";

/**
 * Lets the mouse wheel zoom a map that sits in a page people scroll.
 *
 * It only does so once the mouse has been moved over the map. A map that slides under a still
 * mouse while the page scrolls leaves the wheel to the page.
 */
export function wheelZoom(map: Map) {
  const el = map.getContainer();
  map.scrollWheelZoom.disable();
  let scrolled = 0;
  let last = "";
  const onScroll = () => {
    scrolled = performance.now();
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    // Browsers also report a move when the page moved and the mouse didn't.
    const at = e.clientX + "," + e.clientY;
    const moved = !!last && last !== at;
    last = at;
    if (moved && performance.now() - scrolled > 200) map.scrollWheelZoom.enable();
  };
  const onLeave = () => {
    last = "";
    map.scrollWheelZoom.disable();
  };
  window.addEventListener("scroll", onScroll, { passive: true, capture: true });
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerleave", onLeave);
  return () => {
    window.removeEventListener("scroll", onScroll, { capture: true });
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
  };
}
