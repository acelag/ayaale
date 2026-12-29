"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import L from "leaflet";
import type { View } from "./address";
import { inBounds, type Place } from "./place";
type Pin = Pick<Place, "name" | "id" | "lat" | "lng"> &
  Partial<Pick<Place, "photo" | "revision">> & { label?: string; deals?: unknown[] };

function markerChip(pin: Pin, count: number) {
  const chip = document.createElement("span");
  if (pin.label) {
    chip.className = "price-chip";
    if (count > 1) {
      const badge = document.createElement("b");
      badge.textContent = count + " offers";
      chip.append(badge);
    }
    chip.append(count > 1 ? "From " + pin.label.replace("Rs. ", "Rs.") : pin.label);
  } else {
    chip.className = "map-chip";
    chip.textContent = count > 1 ? String(count) : "●";
  }
  return chip;
}
const phone = "(max-width: 600px)";
function watchPhone(changed: () => void) {
  const query = window.matchMedia(phone);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}
export default function PlaceMap({
  items,
  active,
  choose,
  drop,
  fitKey,
  focus,
  start,
  moved,
  sheet,
  children,
}: {
  /** On phones, show the open pin's card along the bottom instead of over the map. */
  sheet?: boolean;
  focus?: View;
  /** Where the map opens. Leave out to show every pin. */
  start?: View;
  /** Told where the map is once the visitor moves it, or nothing when it shows every pin. */
  moved?: (view?: View) => void;
  fitKey?: string;
  children?: React.ReactNode;
  items: Pin[];
  active?: string;
  choose?: (id: string) => void;
  drop?: (lat: number, lng: number) => void;
}) {
  const [content] = useState(() => document.createElement("div"));
  const overview = useRef<string | undefined>(undefined);
  const focused = useRef<typeof focus>(undefined);
  const [opening] = useState(start);
  // Set while the map moves by itself, such as to fit a new window size.
  const automatic = useRef(false);
  // Set once the map is on a chosen view, which loading offers must not change.
  const held = useRef(false);
  const byKey = useRef(false);
  const lastPin = useRef<string | undefined>(undefined);
  const inCard = useRef<HTMLElement | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const shown = useRef("");
  const scrolled = useRef(0);
  const isPhone = useSyncExternalStore(watchPhone, () => window.matchMedia(phone).matches);
  const asSheet = !!sheet && isPhone;
  const map = useRef<L.Map | null>(null);
  const editing = Boolean(drop);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const m = L.map(box.current!, { scrollWheelZoom: !editing, minZoom: 6, maxZoom: 18 }).setView(
      opening ? [opening.lat, opening.lng] : [7.75, 80.7],
      // Most screens have room to start closer in than the whole of the sea around it.
      opening?.zoom ?? (box.current!.clientHeight >= 660 && box.current!.clientWidth > 600 ? 8 : 7),
    );
    map.current = m;
    overview.current = undefined;
    held.current = !!opening;
    // A rebuilt map has to move to the search result again.
    focused.current = undefined;
    if (!editing)
      m.attributionControl.addAttribution(
        '<a href="/licenses/map-photos.html" target="_blank" rel="noopener noreferrer">Photo credits</a>',
      );
    let loaded = false;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
      .on("tileload", () => {
        loaded = true;
        setOffline(false);
      })
      .on("tileerror", () => {
        if (!loaded) setOffline(true);
      })
      .addTo(m);
    const observer = new ResizeObserver(() => {
      automatic.current = true;
      m.invalidateSize();
      automatic.current = false;
    });
    observer.observe(box.current!);
    return () => {
      observer.disconnect();
      map.current = null;
      m.remove();
    };
  }, [editing, opening]);
  useEffect(() => {
    const m = map.current!;
    function report() {
      if (automatic.current) return;
      const { lat, lng } = m.getCenter();
      moved?.({ lat, lng, zoom: m.getZoom() });
    }
    m.on("moveend", report);
    return () => {
      m.off("moveend", report);
    };
  }, [moved, editing]);
  useEffect(() => {
    if (!focus || focused.current === focus) return;
    focused.current = focus;
    held.current = true;
    // Stay on the search result instead of fitting every pin again.
    overview.current = fitKey;
    map.current!.setView([focus.lat, focus.lng], focus.zoom, { animate: false });
  }, [focus, fitKey]);
  useEffect(() => {
    const m = map.current!;
    const layer = L.layerGroup().addTo(m);
    const picked = items.find((p) => p.id === active);
    const drawn = new Map<Element, string[]>();
    /** Notes what has keyboard focus, as redrawing replaces the pins and reopens the card. */
    function keepFocus() {
      const { activeElement } = document;
      inCard.current = content.contains(activeElement) ? (activeElement as HTMLElement) : null;
      const pins = document.activeElement && drawn.get(document.activeElement);
      if (pins) lastPin.current = pins[0];
    }
    function openGroup(members: Pin[]) {
      const bounds = L.latLngBounds(members.map((p) => [p.lat, p.lng] as L.LatLngTuple));
      // Room for the buttons above, and for each price, which hangs below its point.
      const narrow = m.getSize().x < 700;
      const topLeft = L.point(narrow ? 44 : 64, narrow ? 130 : 76);
      const bottomRight = L.point(narrow ? 44 : 64, 76);
      const fits = m.getBoundsZoom(bounds, false, topLeft.add(bottomRight));
      const zoom = Math.min(18, Math.max(m.getZoom() + 1, Math.min(fits, 15)));
      const shift = bottomRight.subtract(topLeft).divideBy(2);
      const middle = m
        .project(bounds.getSouthWest(), zoom)
        .add(m.project(bounds.getNorthEast(), zoom))
        .divideBy(2);
      m.setView(m.unproject(middle.add(shift), zoom), zoom);
      // The panel would cover part of the group.
      if (picked && asSheet) choose?.("");
    }
    function draw() {
      keepFocus();
      layer.clearLayers();
      drawn.clear();
      const groups: { p: Pin; members: Pin[]; count: number; point: L.Point }[] = [];
      items.forEach((p) => {
        const count = p.deals?.length ?? 1;
        const point = m.latLngToLayerPoint([p.lat, p.lng]);

        const near = groups.find(
          (g) =>
            Boolean(g.p.label) === Boolean(p.label) &&
            Math.abs(g.point.x - point.x) < (p.label ? 102 : 42) &&
            Math.abs(g.point.y - point.y) < (p.label ? 58 : 46),
        );
        if (near && m.getZoom() < 18 && near.p !== picked && p !== picked) {
          near.members.push(p);
          near.count += count;
        } else groups.push({ p, members: [p], count, point });
      });
      groups.forEach(({ p, members, count }) => {
        const size = members.length;
        const title =
          size > 1
            ? (p.label ? count + " offers from " + p.label : count + " places") + " · Zoom in"
            : p.name;
        const marker = L.marker([p.lat, p.lng], {
          title,
          alt: title,
          zIndexOffset: p === picked ? 1000 : 0,
          icon: L.divIcon({
            className:
              (editing ? "place-pin" : p.label ? "photo-marker offer-marker" : "photo-marker") +
              (p === picked ? " picked" : ""),
            html: editing ? false : markerChip(p, count),
            iconSize: editing ? [32, 40] : p.label ? [100, 56] : [36, 38],
            iconAnchor: editing ? [16, 40] : p.label ? [50, 0] : [18, 38],
          }),
        }).addTo(layer);
        const element = marker.getElement()!;
        element.setAttribute("aria-label", title);
        drawn.set(
          element,
          members.map((pin) => pin.id),
        );
        const label = document.createElement("span");
        label.textContent = title;
        if (p !== picked)
          marker.bindTooltip(label, {
            direction: "top",
            offset: [0, p.label ? 0 : editing ? -40 : -38],
          });
        const open = size > 1 ? () => openGroup(members) : choose && (() => choose(p.id));
        if (!open) return;
        marker.on("click", open);
        // The map library makes pins focusable, but leaves the keys to us.
        marker.on("keydown", ({ originalEvent: e }: L.LeafletKeyboardEvent) => {
          if ((e.key !== "Enter" && e.key !== " ") || e.repeat) return;
          e.preventDefault();
          byKey.current = size === 1;
          open();
        });
      });
      if (lastPin.current === undefined || document.activeElement !== document.body) return;
      for (const [element, pins] of drawn)
        if (pins.includes(lastPin.current)) (element as HTMLElement).focus({ preventScroll: true });
      // While a card is open, closing it still has to lead back to its pin.
      if (!picked) lastPin.current = undefined;
    }
    // Offers that finish loading after a search must not move the map away.
    if (held.current && (overview.current === undefined || overview.current + "-ready" === fitKey))
      overview.current = fitKey;
    if (
      overview.current !== fitKey &&
      items.length &&
      !drop &&
      (!picked || overview.current === undefined)
    ) {
      overview.current = fitKey;
      held.current = false;
      automatic.current = true;
      m.fitBounds(
        items.map((p) => [p.lat, p.lng] as L.LatLngTuple),
        {
          paddingTopLeft: [70, 110],
          paddingBottomRight: [70, 82],
          // A few offers in one town still open with the country around them.
          maxZoom: fitKey?.startsWith("Offers") ? 9 : 13,
          animate: false,
        },
      );
      automatic.current = false;
      moved?.(undefined);
    } else if (drop && items.length) m.panTo([items[0].lat, items[0].lng], { animate: false });
    let popup: L.Popup | undefined;
    let resize: ResizeObserver | undefined;
    // Taking the whole map away also removes the card, which isn't the visitor closing it.
    const dismiss = () => {
      if (map.current === m) choose?.("");
    };
    if (picked && choose && asSheet) {
      const holder = bottom.current!;
      holder.append(content);
      if (
        shown.current !== picked.id &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        holder.animate([{ transform: "translateY(40px)", opacity: 0 }, {}], {
          duration: 200,
          easing: "ease-out",
        });
      const reveal = () =>
        m.panInside([picked.lat, picked.lng], {
          paddingTopLeft: [60, picked.label ? 76 : 114],
          paddingBottomRight: [60, holder.offsetHeight + (picked.label ? 62 : 14)],
        });
      // The card grows as its photo loads.
      let height = shown.current === picked.id ? holder.offsetHeight : 0;
      if (height) content.querySelector(".location-body")?.scrollTo(0, scrolled.current);
      resize = new ResizeObserver(() => {
        if (holder.offsetHeight > height) reveal();
        height = holder.offsetHeight;
      });
      resize.observe(content);
      m.on("click", dismiss);
    } else if (picked && choose) {
      popup = L.popup({
        className: "pin-detail",
        closeButton: false,
        offset: [0, picked.label ? 0 : -38],
        maxWidth: 340,
        autoPanPaddingTopLeft: [14, 80],
        autoPanPaddingBottomRight: [14, 22],
      })
        .setLatLng([picked.lat, picked.lng])
        .setContent(content)
        .openOn(m);
      popup.on("remove", dismiss);
      resize = new ResizeObserver(() => {
        // Updating puts the card back in the page, which would drop keyboard focus.
        const focus = content.contains(document.activeElement) && document.activeElement;
        popup?.update();
        if (focus) (focus as HTMLElement).focus({ preventScroll: true });
      });
      resize.observe(content);
      // A viewport change can move a fixed-width card beyond the map edge.
      resize.observe(m.getContainer());
    }
    function place(ev: L.LeafletMouseEvent) {
      const { lat, lng } = ev.latlng;
      if (inBounds(lat, lng)) drop?.(+lat.toFixed(6), +lng.toFixed(6));
    }
    shown.current = picked?.id ?? "";
    const card = byKey.current ? content.querySelector<HTMLElement>("aside") : inCard.current;
    draw();
    if (picked && card && content.contains(card)) card.focus({ preventScroll: true });
    byKey.current = false;
    m.on("zoomend", draw);
    if (drop) m.on("click", place);
    return () => {
      keepFocus();
      resize?.disconnect();
      popup?.off("remove", dismiss);
      popup?.remove();
      scrolled.current = content.querySelector(".location-body")?.scrollTop ?? 0;
      content.remove();
      m.off("click", dismiss);
      m.off("zoomend", draw);
      m.off("click", place);
      layer.remove();
    };
  }, [items, active, choose, drop, content, editing, fitKey, moved, asSheet]);
  return (
    <div className="place-map-wrap">
      <div ref={box} className="place-map" aria-label="Map of Sri Lanka" />
      <div ref={bottom} className="map-sheet" />
      {children && createPortal(children, content)}
      {offline && <p role="status">Map tiles unavailable. Check your connection and reload.</p>}
    </div>
  );
}
