import DatePicker from "../calendar/date-picker";
const local = (ms: number) => new Date(ms + 330 * 60000).toISOString().slice(0, 16);
export default function OfferDate({
  value,
  end = false,
  minimum,
  onChange,
}: {
  value?: number;
  end?: boolean;
  minimum?: number;
  onChange: (ms: number) => void;
}) {
  const label = end ? "Ends" : "Starts (optional)";
  return (
    <div className="offer-date">
      <span>{label}</span>
      <DatePicker
        label={label}
        timed
        required={end}
        min={minimum ? local(minimum) : undefined}
        value={value ? local(value) : ""}
        onChange={(iso) => onChange(iso ? Date.parse(iso + "+05:30") : 0)}
      />
      {!end && <small>Leave blank to start straight away.</small>}
    </div>
  );
}
