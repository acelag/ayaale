"use client";
import { useState } from "react";
import type { Place } from "../map/place";
import { districts } from "../offer-locations";
import { reviewState } from "../map/place-review";
import "./place-tools.css";

type Preview = {
  report: { row: number; name: string; district: string; town: string; issue: string }[];
  token: string;
  count: number;
};
const template =
  "name,town,district,category,lat,lng,description,source,aliases,si,ta,opens,closes,last,duration,local,foreign,child,foreignChild,foreignCurrency,entryNotApplicable,parkingFee,parking,tips,best,season\r\n";
export function PlaceImport({ added }: { added: (rows: Place[]) => void }) {
  const [file, setFile] = useState<File>(),
    [preview, setPreview] = useState<Preview>(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [source, setSource] = useState("csv");
  async function request(batch: string, confirm?: string) {
    setMessage("");
    setBusy(true);
    setSource(batch);
    try {
      const body = new FormData();
      body.set("batch", batch);
      if (batch === "csv") {
        if (!file || file.size > 1000000) throw Error("Choose a CSV file up to 1 MB.");
        body.set("csv", new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
      }
      if (confirm) body.set("confirm", confirm);
      const res = await fetch("/api/places", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Could not process this file.");
      if (confirm) {
        added(data.added);
        setPreview(undefined);
        setMessage(data.added.length + " private drafts added.");
      } else setPreview(data);
    } catch (e) {
      setPreview(undefined);
      setMessage(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="place-tool">
      <summary>Import places</summary>
      <p>
        Export a UTF-8 CSV from Excel. Include name, town, district, category, lat and lng. All
        other columns are optional. Up to 500 places per file.
      </p>
      <a
        download="ayaale-places.csv"
        href={"data:text/csv;charset=utf-8," + encodeURIComponent("\ufeff" + template)}
      >
        Download CSV template
      </a>
      <div className="place-actions">
        <input
          aria-label="Places CSV"
          type="file"
          disabled={busy}
          accept=".csv,text/csv"
          onChange={(e) => {
            setFile(e.target.files?.[0]);
            setPreview(undefined);
            setMessage("");
          }}
        />
        <button type="button" disabled={!file || busy} onClick={() => request("csv")}>
          Preview CSV
        </button>
      </div>
      <p>
        Or start with 100 candidates from{" "}
        <a
          href="https://gisapps.nsdi.gov.lk/server/rest/services/SLNSDI/Economy/MapServer/8"
          target="_blank"
          rel="noreferrer"
        >
          Sri Lanka’s NSDI tourist spots
        </a>
        . Check each town, category and visitor entrance before publishing.
      </p>
      <button type="button" disabled={busy} onClick={() => request("nsdi")}>
        Preview NSDI places
      </button>
      <p role="status">{busy ? "Processing…" : message}</p>
      {preview && (
        <>
          <strong>
            {preview.count} ready · {preview.report.length - preview.count} skipped
          </strong>
          <div className="place-scroll">
            <table>
              <thead>
                <tr>
                  <th>Record</th>
                  <th>Place</th>
                  <th>District</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {preview.report.map((r) => (
                  <tr key={r.row}>
                    <td>{r.row}</td>
                    <td>
                      {r.name || "Missing name"} · {r.town}
                    </td>
                    <td>{r.district}</td>
                    <td>{r.issue || "Ready"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>Only ready rows will be added as private drafts. Existing places stay unchanged.</p>
          <div className="place-actions">
            {preview.count > 0 && (
              <button
                type="button"
                className="place-save"
                disabled={busy}
                onClick={() => request(source, preview.token)}
              >
                Import {preview.count} drafts
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => setPreview(undefined)}>
              Cancel
            </button>
          </div>
        </>
      )}
    </details>
  );
}

export function Coverage({
  items,
  today,
  select,
}: {
  items: Place[];
  today: string;
  select: (district: string, status: string) => void;
}) {
  const stats = (rows: Place[]) => ({
    total: rows.length,
    published: rows.filter((p) => p.published).length,
    drafts: rows.filter((p) => !p.published).length,
    verified: rows.filter((p) => reviewState(p, today) === "Verified").length,
    due: rows.filter((p) => reviewState(p, today) === "Review due").length,
  });
  const totals = stats(items);
  const groups = districts.map((d) => ({
    district: d,
    ...stats(items.filter((p) => p.district === d)),
  }));
  return (
    <section aria-label="Place coverage">
      <div className="place-counts">
        {[
          ["Published", totals.published],
          ["Draft", totals.drafts],
          ["Verified", totals.verified],
          [
            "Check district",
            items.filter((p) => reviewState(p, today) === "Check district").length,
          ],
          ["Review due", totals.due],
        ].map(([label, count]) => (
          <button key={label} type="button" onClick={() => select("", String(label))}>
            <strong>{count}</strong>
            {label}
          </button>
        ))}
      </div>
      <details className="place-tool">
        <summary>
          District coverage · {groups.filter((g) => g.published).length} of {groups.length}{" "}
          districts published
        </summary>
        <p>
          Verified places are published with an entrance check, source and current review dates.
          Reviews due include drafts. Select a district to filter the map and list.
        </p>
        <div className="place-scroll">
          <table>
            <thead>
              <tr>
                <th>District</th>
                <th>Published</th>
                <th>Drafts</th>
                <th>Verified</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.district}>
                  <td>
                    <button type="button" onClick={() => select(g.district, "")}>
                      {g.district}
                    </button>
                  </td>
                  <td>{g.published}</td>
                  <td>{g.drafts}</td>
                  <td>{g.verified}</td>
                  <td>{g.due}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
