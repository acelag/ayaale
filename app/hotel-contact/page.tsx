"use client";
import AyaaleLogo from "../ayaale-logo";
import { useEffect, useState } from "react";
import { ContactFields } from "../contact-fields";
import { initialContact, type Contact } from "../contact";
async function request(contact?: Contact) {
  const [id, ...rest] = location.hash.slice(1).split(".");
  const res = await fetch("/api/offers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: contact ? "contact" : "loadContact",
      id,
      token: rest.join("."),
      contact,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.message);
  return data;
}
export default function HotelContact() {
  const [title, setTitle] = useState("");
  const [notice, setNotice] = useState("Loading contact settings…");
  const [contact, setContact] = useState(initialContact);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    request()
      .then((data) => {
        setTitle(data.name + " · " + data.city);
        setContact(data.contact ?? initialContact);
        setNotice("");
      })
      .catch(() => setNotice("This link is invalid or expired. Request a new link from Ayaale."));
  }, []);
  return (
    <main className="launch">
      <div className="wordmark">
        <AyaaleLogo />
      </div>
      <h1>Contact settings</h1>
      <p>{title}</p>
      {title && (
        <form
          className="hotel-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              const data = await request(contact);
              setContact(data.contact);
              setNotice("Contact details saved.");
            } catch (err) {
              setNotice(err instanceof Error ? err.message : "Could not save.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy}>
            <ContactFields
              value={contact}
              change={(c) => {
                setContact(c);
                setNotice("");
              }}
            />
            <button className="publish">Save contact details</button>
          </fieldset>
        </form>
      )}
      <p role="status">{notice}</p>
    </main>
  );
}
