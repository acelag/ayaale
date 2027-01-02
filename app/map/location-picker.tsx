"use client";
import { useState } from "react";
import LocationMap from "./location-map";
import { townPoints } from "./town-points";
import { venuePoint } from "../venue-point";
export default function LocationPicker({
  city,
  district,
  value,
  onChange,
}: {
  city: string;
  district: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [visible, show] = useState(false);
  const point = venuePoint(value);
  const town = townPoints[district + "/" + city.trim()] ?? townPoints[district + "/" + district];
  const [lat, lng] = point ?? town ?? [7.75, 80.7];
  return (
    <div className="location-picker wide">
      <label>
        Map pin (optional)
        <input
          maxLength={64}
          placeholder="Latitude, longitude"
          value={value}
          data-field="pin"
          aria-invalid={!!value.trim() && !point}
          ref={(el) =>
            el?.setCustomValidity(value.trim() && !point ? "Pick the place on the map." : "")
          }
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <small>
        {value.trim() && !point
          ? "Enter valid Sri Lankan coordinates."
          : "Tap the map to place a pin or paste coordinates."}
      </small>
      <button
        type="button"
        className="picker-toggle"
        aria-expanded={visible}
        onClick={() => show(!visible)}
      >
        {visible ? "Hide map" : "Pick location on map"}
      </button>
      {visible && (
        <LocationMap
          city={town ? city || district : ""}
          lat={lat}
          lng={lng}
          exact={!!point}
          onPick={onChange}
        />
      )}
      {value && (
        <button type="button" onClick={() => onChange("")}>
          Clear pin
        </button>
      )}
    </div>
  );
}
