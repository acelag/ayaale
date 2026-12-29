"use client";
import { useState } from "react";
import { feeLabels } from "../map/visit";

const labels = {
  ...feeLabels,
  opens: "Opens",
  closes: "Closes",
  last: "Last admission",
  phone: "Contact",
  tips: "Visitor tips",
  source: "Visitor information URL",
};
type Key = keyof typeof labels;
type Suggestion = { key: Key; before: string; value: string; selected: boolean };
const field = (form: HTMLFormElement, name: string) =>
  form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const identity = (form: HTMLFormElement) =>
  ["name", "town", "district"].map((k) => field(form, k).value.trim());
const foreign = (key: Key) => key === "foreign" || key === "foreignChild";
export default function FetchPlace() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [manual, setManual] = useState("");
  const [preview, setPreview] = useState<{
    rows: Suggestion[];
    source: string;
    method: string;
    currency: string;
    oldCurrency: string;
    identity: string[];
  } | null>(null);
  async function lookup(form: HTMLFormElement) {
    const [name, town, district] = identity(form);
    setPreview(null);
    setManual("");
    setMessage("");
    if (!name || !town || !district) {
      setMessage("Enter a place name, town and district first.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/places/details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, town, district }),
      });
      const { details, error, method } = await res.json();
      if (!res.ok) throw Error(error);
      const currency = details.foreignCurrency ?? "LKR",
        oldCurrency = field(form, "foreignCurrency").value;
      const rows: Suggestion[] = [];
      for (const key of Object.keys(labels) as Key[]) {
        if (details[key] === undefined || field(form, key).disabled) continue;
        const before = field(form, key).value,
          value = String(details[key]);
        rows.push({ key, before, value, selected: !before });
      }
      setPreview({
        rows,
        currency,
        oldCurrency,
        source: details.source,
        method,
        identity: [name, town, district],
      });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not fetch details.");
      setManual(
        "https://www.google.com/search?q=" +
          encodeURIComponent([name, town, district, "site:gov.lk tickets opening hours"].join(" ")),
      );
    } finally {
      setBusy(false);
    }
  }
  function apply(form: HTMLFormElement) {
    if (!preview) return;
    const { rows, currency, oldCurrency } = preview;
    const selected = rows.filter((r) => r.selected);
    const hasForeign = selected.some((r) => foreign(r.key));
    if (
      identity(form).some((s, i) => s !== preview.identity[i]) ||
      selected.some((r) => field(form, r.key).disabled || field(form, r.key).value !== r.before) ||
      (hasForeign && field(form, "foreignCurrency").value !== oldCurrency)
    ) {
      setMessage("The form changed. Fetch again to compare the latest values.");
      return;
    }
    if (
      hasForeign &&
      currency !== oldCurrency &&
      ["foreign", "foreignChild"].some(
        (k) => field(form, k).value && !selected.some((r) => r.key === k),
      )
    ) {
      setMessage(
        "Changing currency affects both foreign prices. Select both or clear the other price first.",
      );
      return;
    }
    if (hasForeign) field(form, "foreignCurrency").value = currency;
    for (const r of selected) field(form, r.key).value = r.value;
    setPreview(null);
    setMessage("Applied to this form. Review the details and select Save place to keep them.");
  }
  return (
    <section className="place-tool lookup">
      <button
        type="button"
        className="place-save"
        disabled={busy}
        onClick={(e) => lookup(e.currentTarget.form!)}
      >
        {busy ? "Looking up official sources…" : "Fetch place details"}
      </button>
      <p>
        Check official websites for fees, hours and visitor information. AI search may use API
        credits.
      </p>
      {message && <p role="status">{message}</p>}
      {manual && (
        <a href={manual} target="_blank" rel="noreferrer">
          Search official sites ↗
        </a>
      )}
      {preview && (
        <>
          <strong>
            {preview.method} · {preview.identity[0]}
          </strong>
          <p>
            <a href={preview.source} target="_blank" rel="noreferrer">
              Check {new URL(preview.source).hostname} ↗
            </a>
          </p>
          <p>Only empty fields are selected by default. Missing prices stay unknown.</p>
          {preview.rows.map((r) => {
            const money = r.key in feeLabels;
            const unit = money ? (foreign(r.key) ? preview.currency : "LKR") + " " : "";
            const oldUnit = foreign(r.key) ? preview.oldCurrency + " " : unit;
            return (
              <label key={r.key} className="lookup-row">
                <input
                  type="checkbox"
                  checked={r.selected}
                  onChange={() =>
                    setPreview({
                      ...preview,
                      rows: preview.rows.map((item) =>
                        item === r ? { ...r, selected: !r.selected } : item,
                      ),
                    })
                  }
                />
                <span>
                  <b>{labels[r.key]}</b>
                  <small>Current · {r.before ? oldUnit + r.before : "Empty"}</small>
                </span>
                <span>
                  {unit}
                  {r.value}
                </span>
              </label>
            );
          })}
          <div className="place-actions">
            <button
              type="button"
              className="place-save"
              disabled={!preview.rows.some((r) => r.selected)}
              onClick={(e) => apply(e.currentTarget.form!)}
            >
              Apply selected
            </button>
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setMessage("");
              }}
            >
              Dismiss
            </button>
          </div>
        </>
      )}
    </section>
  );
}
