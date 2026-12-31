import DatePicker from "../calendar/date-picker";
import { weekdayNames, type Terms } from "../offer-terms";
export default function OfferTerms({
  value: t = {},
  stay,
  sold,
  change,
}: {
  value?: Terms;
  stay: boolean;
  /** Sold as a villa or package, which already says how many guests. */
  sold: boolean;
  change: (v: Terms) => void;
}) {
  const set = (patch: Terms) => change({ ...t, ...patch });
  const number = (key: "min" | "max" | "capacity" | "extra" | "duration", label: string) => (
    <label>
      {label}
      <input
        type="number"
        min={key === "extra" ? 0 : 1}
        step={key === "extra" ? 0.01 : 1}
        value={t[key] ?? ""}
        onChange={(e) => set({ [key]: e.target.value === "" ? undefined : Number(e.target.value) })}
      />
    </label>
  );
  return (
    <details
      className="ha-card ha-terms"
      // A closed section would hide the field the browser is asking about.
      onInvalidCapture={(e) => (e.currentTarget.open = true)}
    >
      <summary>
        <strong>Extra details</strong>
        <span>Optional: group size, extra charges and days you’re closed</span>
      </summary>
      <p className="ha-hint">
        These help the trip planner match your offer. Leave anything you’re unsure about blank.
      </p>
      <div className="ha-fields">
        {number("min", "Minimum guests")}
        {number("max", "Maximum guests")}
        {stay ? (
          !sold && number("capacity", "Guests per room (estimate defaults to 2)")
        ) : (
          <>
            {number("duration", "Visit length in minutes")}
            <label>
              Service starts
              <input
                type="time"
                value={t.opens ?? ""}
                onChange={(e) => set({ opens: e.target.value || undefined })}
              />
            </label>
            <label>
              Service ends
              <input
                type="time"
                value={t.closes ?? ""}
                onChange={(e) => set({ closes: e.target.value || undefined })}
              />
              <small>Can be after midnight.</small>
            </label>
          </>
        )}
        {number("extra", "Extra LKR per booking (0 if none)")}
      </div>
      <fieldset>
        <legend>Excluded weekdays</legend>
        {weekdayNames.map((name, i) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={!!t.weekdays?.includes(i)}
              onChange={(e) =>
                set({
                  weekdays: e.target.checked
                    ? [...(t.weekdays ?? []), i]
                    : t.weekdays?.filter((n) => n !== i),
                })
              }
            />
            {name}
          </label>
        ))}
      </fieldset>
      <label>
        Excluded dates
        <input
          placeholder="2027-01-01, 2027-01-15"
          maxLength={1200}
          value={t.excluded ?? ""}
          onChange={(e) => set({ excluded: e.target.value })}
        />
      </label>
      <DatePicker
        label="Add excluded date"
        placeholder="Add excluded date"
        value=""
        disabled={(t.excluded?.length ?? 0) > 1188}
        onChange={(iso) => {
          const dates = (t.excluded ?? "")
            .split(",")
            .map((d) => d.trim())
            .filter(Boolean);
          if (iso && !dates.includes(iso)) set({ excluded: [...dates, iso].join(", ") });
        }}
      />
      <label>
        Additional conditions
        <input
          maxLength={400}
          placeholder="Advance reservation required"
          value={t.conditions ?? ""}
          onChange={(e) => set({ conditions: e.target.value })}
        />
      </label>
    </details>
  );
}
