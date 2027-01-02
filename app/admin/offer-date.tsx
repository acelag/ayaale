import DatePicker from "../calendar/date-picker";
import { FieldProblem } from "./parts";
const offset = 330 * 60000;
const local = (ms: number) => new Date(ms + offset).toISOString().slice(0, 16);

export const lengths = [
  { label: "2 weeks", days: 14 },
  { label: "1 month", months: 1 },
  { label: "3 months", months: 3 },
  { label: "6 months", months: 6 },
];
/** The last minute of the day, in Sri Lanka, this long after a moment. */
export function endAfter(
  from: number,
  { days = 0, months = 0 }: { days?: number; months?: number },
) {
  const start = new Date(from + offset);
  const year = start.getUTCFullYear(),
    month = start.getUTCMonth() + months;
  // A month after 31 January is the last day of February.
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(start.getUTCDate(), last) + days;
  return Date.UTC(year, month, day, 23, 59) - offset;
}

export default function OfferDate({
  value,
  end = false,
  from = 0,
  minimum,
  problem,
  onChange,
}: {
  value?: number;
  end?: boolean;
  /** When the offer starts, which one-tap end dates count from. */
  from?: number;
  minimum?: number;
  problem?: string;
  onChange: (ms: number) => void;
}) {
  const label = end ? "Ends" : "Starts (optional)";
  return (
    <div
      className="offer-date"
      data-field={end ? "ends" : undefined}
      data-bad={!!problem || undefined}
    >
      <span>{label}</span>
      {end && (
        <div className="ha-picks" role="group" aria-label="How long the offer runs">
          {lengths.map(({ label, ...length }) => {
            const ms = endAfter(from, length);
            return (
              <button
                type="button"
                key={label}
                aria-pressed={value === ms}
                onClick={() => onChange(ms)}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}
      <DatePicker
        label={label}
        placeholder={end ? "Or pick a date" : undefined}
        timed
        required={end}
        min={minimum ? local(minimum) : undefined}
        value={value ? local(value) : ""}
        onChange={(iso) => onChange(iso ? Date.parse(iso + "+05:30") : 0)}
      />
      {end ? (
        <FieldProblem id="ends" text={problem} />
      ) : (
        <small>Leave blank to start straight away.</small>
      )}
    </div>
  );
}
