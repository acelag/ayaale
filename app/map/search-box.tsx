"use client";
import HotelLogo from "../hotel-logo";
import { useMemo, useState } from "react";
import { Icon } from "../card";
import type { offerPins } from "./offer-pins";
import type { Place } from "./place";
import { searchMap, type Result } from "./search";
import "./search.css";
export default function SearchBox({
  places,
  pins,
  pick,
}: {
  places: Place[];
  pins: ReturnType<typeof offerPins>;
  pick: (result: Result) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const results = useMemo(() => searchMap(text, places, pins), [text, places, pins]);
  const ready = open && text.trim().length > 1;
  const at = Math.min(index, results.length - 1);
  function select(result: Result) {
    setText(result.name);
    setOpen(false);
    pick(result);
  }
  return (
    <search
      className="map-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <input
        type="text"
        role="combobox"
        aria-label="Search the map"
        aria-autocomplete="list"
        aria-expanded={ready && results.length > 0}
        aria-controls="map-results"
        aria-activedescendant={ready && results.length ? "map-result-" + at : undefined}
        autoComplete="off"
        maxLength={80}
        placeholder="Town, district, place or hotel"
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value);
          setIndex(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && ready) {
            // Close the list first. A second Escape closes the open pin.
            e.stopPropagation();
            setOpen(false);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            const step = e.key === "ArrowDown" ? 1 : -1;
            if (results.length) setIndex((at + step + results.length) % results.length);
          } else if (e.key === "Enter" && ready && results.length) {
            e.preventDefault();
            select(results[at]);
          }
        }}
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={(e) => {
            setText("");
            e.currentTarget.parentElement?.querySelector("input")?.focus();
          }}
        >
          <Icon kind="close" />
        </button>
      )}
      <ul
        id="map-results"
        role="listbox"
        aria-label="Search results"
        hidden={!ready || !results.length}
      >
        {ready &&
          results.map((result, i) => (
            <li
              key={result.id}
              id={"map-result-" + i}
              role="option"
              aria-selected={i === at}
              // Keep focus in the box, so the list stays open until the click lands.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => select(result)}
            >
              <strong>
                <HotelLogo logo={result.logo} />
                {result.name}
              </strong>
              <small>{result.detail}</small>
            </li>
          ))}
      </ul>
      <div aria-live="polite">
        {ready && !results.length && <p>No matches. Try a town, district, place or hotel name.</p>}
      </div>
    </search>
  );
}
