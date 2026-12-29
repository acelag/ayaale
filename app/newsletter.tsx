"use client";
import { useState, useEffect, useRef } from "react";
import "./newsletter.css";
async function submit(data: object) {
  try {
    const r = await fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return { ok: r.ok, message: (await r.json()).message };
  } catch {
    return { ok: false, message: "Request unconfirmed. Check your connection." };
  }
}
export function Signup({
  title = "Get offers in your inbox",
  about = "Subscribe to Ayaale promotions for stays, dining and day outs across Sri Lanka.",
}: {
  title?: string;
  about?: string;
}) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="mailJoin" aria-label="Email newsletter">
      <div>
        <h2>{title}</h2>
        <p>
          <span className="mailAbout">{about} </span>
          Unsubscribe anytime.
        </p>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          setBusy(true);
          const result = await submit({
            action: "subscribe",
            email: new FormData(form).get("email"),
          });
          setStatus(result.message);
          if (result.ok) form.reset();
          setBusy(false);
        }}
      >
        <div>
          <input
            required
            type="email"
            name="email"
            maxLength={254}
            autoComplete="email"
            placeholder="Your email address"
            aria-label="Newsletter email address"
          />
          <button disabled={busy}>{busy ? "Joining…" : "Subscribe"}</button>
        </div>
        <p role="status">{status}</p>
      </form>
    </section>
  );
}
export function Newsletter() {
  const [info, setInfo] = useState<{ name?: string; count?: number; message?: string }>({
    message: "Loading audience…",
  });
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState("");
  const busy = useRef(false);
  useEffect(() => {
    fetch("/api/newsletter")
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => setInfo({ message: "Could not load audience." }));
  }, []);
  return (
    <section className="mailEditor">
      <h2>Promotional email</h2>
      <p>{info.message ?? info.name + " · " + info.count + " list members"}</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!preview) {
            setStatus("");
            setPreview(true);
            return;
          }
          if (!info.count || busy.current) return;
          busy.current = true;
          setStatus("Submitting…");
          const result = await submit({ action: "send", subject, message });
          setStatus(result.message);
          setPreview(false);
          busy.current = false;
          if (result.ok) {
            setSubject("");
            setMessage("");
          }
        }}
      >
        {preview ? (
          <div className="mailPreview">
            <strong>ayaale.</strong>
            <h2>{subject}</h2>
            <p>{message}</p>
            <a href="/#offers" target="_blank">
              Explore offers
            </a>
            <p>You subscribed to Ayaale promotions. Unsubscribe</p>
          </div>
        ) : (
          <>
            <label>
              Subject
              <input
                required
                pattern="[^{}]+"
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Weekend escapes in Sri Lanka"
              />
            </label>
            <label>
              Message
              <textarea
                required
                rows={7}
                maxLength={5000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe the promotion, prices and validity dates…"
              />
            </label>
          </>
        )}
        <div className="mailActions">
          {preview && (
            <button
              type="button"
              disabled={status === "Submitting…"}
              onClick={() => setPreview(false)}
            >
              Edit
            </button>
          )}
          <button
            key={String(preview)}
            className="publish"
            disabled={
              !subject.trim() ||
              !message.trim() ||
              (preview && (!info.count || status === "Submitting…"))
            }
          >
            {preview ? "Send to all subscribers" : "Preview email"}
          </button>
        </div>
        <p role="status">{status}</p>
      </form>
    </section>
  );
}
