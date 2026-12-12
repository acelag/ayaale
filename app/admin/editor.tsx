"use client";
import { ContactFields } from "../contact-fields";
import Link from "next/link";
import { useState } from "react";
import { kinds, unit, Card, price, money, type Hotel } from "../card";
import { useOffers } from "../use-offers";
const blank: Hotel = {
  kind: "Stays",
  id: "",
  name: "",
  city: "",
  category: "Beach",
  room: "",
  meal: "Breakfast included",
  rate: 0,
  discount: 20,
  expires: 0,
  image: "",
};
const zone = 330 * 60000;
function dateInput(ms: number) {
  return new Date(ms + zone).toISOString().slice(0, 16);
}
export default function Editor({ children }: { children: React.ReactNode }) {
  const { hotels, setHotels, now, error } = useOffers();
  const [draft, setDraft] = useState(blank);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const update = (patch: Partial<Hotel>) => {
    setNotice("");
    setDraft({ ...draft, ...patch });
  };
  async function submit(h: Hotel, remove = false) {
    if (remove && !confirm("Delete the offer for " + h.name + "?")) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...h, remove }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.message);
        return;
      }
      setHotels(data);
      if (!remove || h.id === draft.id) setDraft(blank);
      setNotice(h.name + (remove ? " deleted." : h.id ? " updated." : " published."));
    } catch {
      setNotice("Unable to save. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header>
        <nav>
          <Link href="/" className="wordmark" aria-label="Ayaale home">
            ayaale<span aria-hidden="true">.</span>
          </Link>
          <Link className="adminlink" href="/">
            View offers →
          </Link>
        </nav>
      </header>
      <main className="admin">
        <div className="eyebrow">Ayaale admin</div>
        <h1>Manage offers</h1>
        <p>Publish hotel deals and manage their availability.</p>
        {children}
        {error && <p role="alert">{error}</p>}
        <div className="editor">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(draft);
            }}
          >
            <h2>{draft.id ? "Edit offer" : "New offer"}</h2>
            <fieldset disabled={busy}>
              <label className="wide">
                Offer type
                <select
                  value={draft.kind ?? "Stays"}
                  onChange={(e) =>
                    update({
                      kind: e.target.value as Hotel["kind"],
                      room: "",
                      meal: e.target.value === "Stays" ? "Breakfast included" : "",
                    })
                  }
                >
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label className="wide">
                Venue name
                <input
                  required
                  maxLength={100}
                  placeholder="e.g. Palm Bay Resort"
                  value={draft.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              <label>
                City
                <input
                  required
                  maxLength={100}
                  placeholder="Bentota"
                  value={draft.city}
                  onChange={(e) => update({ city: e.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  value={draft.category}
                  onChange={(e) => update({ category: e.target.value })}
                >
                  {["Beach", "Hill country", "City"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                {unit(draft) === "night" ? "Room type" : "Package"}
                <input
                  required
                  maxLength={100}
                  placeholder={unit(draft) === "night" ? "Ocean view" : "Package name"}
                  value={draft.room}
                  onChange={(e) => update({ room: e.target.value })}
                />
              </label>
              <label>
                {unit(draft) === "night" ? "Meal plan" : "Inclusions"}
                {unit(draft) !== "night" ? (
                  <input
                    required
                    maxLength={100}
                    value={draft.meal}
                    onChange={(e) => update({ meal: e.target.value })}
                  />
                ) : (
                  <select value={draft.meal} onChange={(e) => update({ meal: e.target.value })}>
                    {[
                      "Room only",
                      "Breakfast included",
                      "Half board",
                      "Full board",
                      "All inclusive",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                )}
              </label>
              <label>
                Rate per {unit(draft)} (LKR)
                <input
                  required
                  type="number"
                  min="1"
                  max="99999999"
                  placeholder="32000"
                  value={draft.rate || ""}
                  onChange={(e) => update({ rate: Number(e.target.value) })}
                />
              </label>
              <label>
                Discount (%)
                <input
                  required
                  type="number"
                  min="1"
                  max="99"
                  value={draft.discount || ""}
                  onChange={(e) => update({ discount: Number(e.target.value) })}
                />
              </label>
              <label className="wide">
                Cover photo URL
                <input
                  required
                  type="url"
                  pattern="https://.+"
                  maxLength={2048}
                  placeholder="https://example.com/hotel.jpg"
                  value={draft.image}
                  onChange={(e) => update({ image: e.target.value })}
                />
              </label>
              <label className="wide">
                Offer ends (Sri Lanka time)
                <input
                  required
                  type="datetime-local"
                  min={now ? dateInput(now + 60000) : undefined}
                  value={draft.expires ? dateInput(draft.expires) : ""}
                  onChange={(e) => update({ expires: Date.parse(e.target.value + "+05:30") || 0 })}
                />
              </label>
              <ContactFields value={draft.contact} change={(contact) => update({ contact })} />
            </fieldset>
            <div className="actions">
              <button className="publish" disabled={busy || !hotels}>
                {busy ? "Saving…" : draft.id ? "Save changes" : "Publish offer"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraft(blank);
                  setNotice("");
                }}
              >
                {draft.id ? "Cancel" : "Clear form"}
              </button>
            </div>
            <div role="status">{notice}</div>
          </form>
          <section>
            <h2>Live preview</h2>
            <Card
              h={{
                ...draft,
                name: draft.name || "Venue name",
                room: draft.room || (unit(draft) === "night" ? "Room type" : "Package"),
                city: draft.city || "City",
                image: draft.image.startsWith("https://") ? draft.image : "",
              }}
              now={now}
            />
            <p>Expired offers disappear from the public grid automatically.</p>
          </section>
        </div>
        <section className="inventory">
          <h2>All offers ({hotels?.length ?? 0})</h2>
          {hotels?.map((h) => (
            <div className="row" key={h.id}>
              <div>
                <strong>{h.name}</strong>
                <small>
                  {h.kind ?? "Stays"} · {h.city} · LKR {money(price(h))} / {unit(h)}
                </small>
              </div>
              <span>{h.expires > now ? "Published" : "Expired"}</span>
              <button
                disabled={busy}
                onClick={() => {
                  setDraft(h);
                  setNotice("");
                  window.scrollTo(0, 0);
                }}
              >
                Edit
              </button>
              <button
                disabled={busy}
                onClick={async () => {
                  const res = await fetch("/api/offers", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "invite", id: h.id }),
                  });
                  const result = await res.json();
                  if (!res.ok) {
                    alert(result.message);
                    return;
                  }
                  window.prompt(
                    "Private contact settings for " +
                      h.name +
                      " · valid for 24 hours on this local server. Copy the link:",
                    location.origin + "/hotel-contact#" + result.token,
                  );
                }}
              >
                Contact link
              </button>
              <button disabled={busy} className="remove" onClick={() => void submit(h, true)}>
                Delete
              </button>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
