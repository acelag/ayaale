"use client";
import AyaaleLogo from "./ayaale-logo";
import { useState, useEffect, useRef } from "react";
import { Dialog, useUnsaved } from "./admin/parts";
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
  const [info, setInfo] = useState<{
    name?: string;
    count?: number;
    signup?: boolean;
    broadcast?: boolean;
    testInbox?: string;
    message?: string;
  }>({
    message: "Loading subscribers…",
  });
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState(false);
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  useUnsaved(!!(subject.trim() || message.trim()));
  useEffect(() => {
    fetch("/api/newsletter")
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => setInfo({ message: "Could not load subscribers. Refresh to try again." }));
  }, []);
  const people =
    (info.count ?? 0).toLocaleString() + (info.count === 1 ? " subscriber" : " subscribers");
  async function send(test = false) {
    setAsking(false);
    if (busy.current || (test ? !info.testInbox : !info.broadcast || !info.count)) return;
    busy.current = true;
    setSending(true);
    setStatus("Sending…");
    const result = await submit({ action: test ? "test" : "send", subject, message });
    setStatus(result.message);
    busy.current = false;
    setSending(false);
    if (result.ok && !test) {
      setSubject("");
      setMessage("");
    }
  }
  return (
    <section className="mailEditor">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setStatus("");
          if (info.broadcast && info.count) setAsking(true);
        }}
      >
        {info.signup !== undefined && (
          <p>
            Newsletter signup is {info.signup ? "on" : "off"}. Subscriber delivery is{" "}
            {info.broadcast ? "on" : "off"}.
          </p>
        )}
        <p>
          {info.message ??
            (info.count
              ? "Goes to " + people + " in " + info.name + "."
              : info.count === 0
                ? "Nobody has subscribed yet."
                : "Preview your draft below.")}
        </p>
        <fieldset disabled={sending}>
          <label>
            Subject
            <input
              required
              pattern="[^\{\}]+"
              title="Leave out curly brackets"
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
              rows={10}
              maxLength={5000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe the promotion, prices and validity dates…"
            />
          </label>
          {info.testInbox && (
            <button
              type="button"
              disabled={!subject.trim() || !message.trim()}
              onClick={(event) => {
                if (event.currentTarget.form?.reportValidity()) void send(true);
              }}
            >
              Send test to {info.testInbox}
            </button>
          )}
          <button
            className="publish"
            disabled={!subject.trim() || !message.trim() || !info.broadcast || !info.count}
          >
            {info.count ? "Send to " + people : "Send"}
          </button>
        </fieldset>
        <p role="status">{status}</p>
      </form>
      <div>
        <h2>Preview</h2>
        <div className="mailPreview">
          <strong>
            <AyaaleLogo />
          </strong>
          <h3>{subject || "Your subject"}</h3>
          <p>{message || "Your message will appear here as you write it."}</p>
          <a href="/#offers" target="_blank">
            Explore offers
          </a>
          <p>You subscribed to Ayaale promotions. Unsubscribe</p>
        </div>
      </div>
      {asking && (
        <Dialog title={"Send to " + people + "?"} close={() => setAsking(false)}>
          <p>
            “{subject}” will go out straight away. An email can’t be called back once it’s sent.
          </p>
          <div className="ha-choices">
            <button type="button" onClick={() => setAsking(false)}>
              Keep editing
            </button>
            <button type="button" className="publish" onClick={() => void send()}>
              Send now
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
