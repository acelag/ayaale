import { days, feeLabels, type Visit } from "./visit";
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
      {v.tips && <p>{v.tips}</p>}
      <details>
        <summary>Entry and parking fees</summary>
        {(Object.keys(feeLabels) as (keyof typeof feeLabels)[]).map((k) => {
          const n = v[k];
          return (
            <div key={k}>
              {feeLabels[k]} ·{" "}
              {n === undefined ? "Unknown" : n === 0 ? "Free" : "LKR " + n.toLocaleString("en-US")}
            </div>
          );
        })}
      </details>
      {v.source && (
        <a href={v.source} target="_blank" rel="noopener noreferrer">
          Source ↗
        </a>
      )}
      {v.checked && <small> Checked {v.checked}</small>}
    </div>
  );
}
