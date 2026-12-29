import { days, feeLabels, visitorFee, isMapSource, type Visit } from "./visit";
export default function VisitorInfo({ visit: v }: { visit?: Visit }) {
  if (!v) return null;
  const hours = [
    v.week?.map((i) => days[i]).join(", "),
    v.opens && "Opens " + v.opens,
    v.last && "Last admission " + v.last,
    v.closes && "Closes " + v.closes,
    v.duration && v.duration + " min",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="visitor-info">
      <div lang="si">{v.si}</div>
      <div lang="ta">{v.ta}</div>
      {hours && (
        <p>
          <b>{hours}</b>
        </p>
      )}
      {v.closedFrom && (
        <p>
          Closed from {v.closedFrom} to {v.closedTo}
        </p>
      )}
      {v.season && <p>{v.season}</p>}
      {v.best && <p>Best months · {v.best}</p>}
      {v.parking && <p>Parking · {v.parking}</p>}
      {v.phone && <p>Contact · {v.phone}</p>}
      {v.tips && <p>{v.tips}</p>}
      {v.entryNotApplicable ? (
        <>
          <p>
            <b>Entry fee · Not applicable</b>
          </p>
          {v.parkingFee !== undefined && <p>Parking · {visitorFee(v, "parkingFee")}</p>}
        </>
      ) : (
        <details>
          <summary>Entry and parking fees</summary>
          {(Object.keys(feeLabels) as (keyof typeof feeLabels)[]).map((k) => (
            <div key={k}>
              {feeLabels[k]} · {visitorFee(v, k)}
            </div>
          ))}
        </details>
      )}
      {v.source && (
        <a href={v.source} target="_blank" rel="noopener noreferrer">
          {isMapSource(v.source) ? "Map data (JSON)" : "Visitor information"} ↗
        </a>
      )}
      {v.checked && <small> Checked {v.checked}</small>}
    </div>
  );
}
