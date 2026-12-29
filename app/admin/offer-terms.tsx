import { weekdayNames, type Terms } from "../offer-terms";
export default function OfferTerms({
  value: t = {},
  stay,
  change,
}: {
  value?: Terms;
  stay: boolean;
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
    <details className="wide offer-terms">
      <summary>Trip planner · dates, group size and charges</summary>
      <p>Optional. Leave unknown details blank. Times are in Sri Lanka.</p>
      <div>
        {number("min", "Minimum guests")}
        {number("max", "Maximum guests")}
        {stay ? (
          number("capacity", "Guests per room (estimate defaults to 2)")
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
