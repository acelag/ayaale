"use client";
import { useEffect, useState } from "react";
import { Dialog } from "../admin/parts";
import "./testers.css";

type Tester = {
  id: string;
  name: string;
  role: "hotel" | "traveller";
  username: string;
  off: boolean;
  created: string;
  lastSeen?: string;
  offers: number;
};
type Login = Tester & { password: string };
type Data = { open: boolean; testers: Tester[]; login?: Login };
type Asking =
  { kind: "login"; login: Login } | { kind: "offers" | "remove"; tester: Tester } | { kind: "all" };
const kinds = { hotel: "Hotel admin", traveller: "Traveller" };
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Colombo" });
/** Everything a tester needs, ready to paste into a chat. */
const message = (t: Login) =>
  [
    `Hi ${t.name}, please help test Ayaale.`,
    `Open: ${location.origin}/account?test=1`,
    `Username: ${t.username}`,
    `Password: ${t.password}`,
    t.role === "hotel"
      ? "You’re a hotel: add and change offers, then press View to see them as a guest."
      : "You’re a traveller: look for offers, save some and plan a trip.",
  ].join("\n");

export default function Testers() {
  const [data, setData] = useState<Data>();
  const [notice, setNotice] = useState<{ text: string; bad?: boolean }>();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<Asking>();
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<Tester["role"]>("hotel");
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/testers", { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        const value = await r.json();
        if (!r.ok) throw Error(value.message);
        setData(value);
      })
      .catch((e) => {
        if (!c.signal.aborted) setNotice({ text: e.message, bad: true });
      });
    return () => c.abort();
  }, []);
  async function send(body: object, done: string) {
    setBusy(true);
    setNotice(undefined);
    try {
      const r = await fetch("/api/testers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const value = await r.json();
      if (!r.ok) return setNotice({ text: value.message, bad: true });
      setData(value);
      setCopied(false);
      setAsking(value.login ? { kind: "login", login: value.login } : undefined);
      if (done) setNotice({ text: done });
      return true;
    } catch {
      setNotice({ text: "Could not reach the server. Check your connection.", bad: true });
    } finally {
      setBusy(false);
    }
  }
  const close = () => setAsking(undefined);
  const list = data?.testers ?? [];
  return (
    <section className="testers">
      {data && !data.open && (
        <p className="testers-note" role="status">
          <strong>The site is open to everyone,</strong> so test logins don’t work and test offers
          are hidden. Remove them when you’re finished.
        </p>
      )}
      <form
        className="testers-add"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await send({ action: "create", name, role }, "")) setName("");
        }}
      >
        <label>
          Tester’s name
          <input
            required
            maxLength={60}
            placeholder="e.g. Nimal"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Testing as
          <select value={role} onChange={(e) => setRole(e.target.value as Tester["role"])}>
            <option value="hotel">Hotel admin</option>
            <option value="traveller">Traveller</option>
          </select>
        </label>
        <button className="publish" disabled={busy || !data}>
          Create login
        </button>
      </form>
      <p role="status" className="testers-status" data-bad={notice?.bad || undefined}>
        {notice?.text ?? (data ? "" : "Loading test logins…")}
      </p>
      {data && !list.length && (
        <p className="testers-none">
          No test logins yet. Each one opens the locked site without the PIN, and stops working when
          you open the site to everyone.
        </p>
      )}
      <ul>
        {list.map((t) => (
          <li key={t.id} data-off={t.off || undefined}>
            <div>
              <strong>{t.name}</strong>
              <span className="testers-role">{kinds[t.role]}</span>
              {t.off && <span className="testers-role">Off</span>}
              <small>
                {[
                  t.username,
                  t.role === "hotel" && t.offers + (t.offers === 1 ? " offer" : " offers"),
                  t.lastSeen && "Last sign-in " + day.format(new Date(t.lastSeen)),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
            <div className="testers-actions">
              {t.role === "hotel" && (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={"Add test offers for " + t.name}
                  onClick={() => setAsking({ kind: "offers", tester: t })}
                >
                  Add test offers
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                aria-label={"New password for " + t.name}
                onClick={() => void send({ action: "password", id: t.id }, "")}
              >
                New password
              </button>
              <button
                type="button"
                disabled={busy}
                aria-label={(t.off ? "Turn on " : "Turn off ") + t.name}
                onClick={() =>
                  void send(
                    { action: t.off ? "on" : "off", id: t.id },
                    t.name + (t.off ? " can sign in again." : " can’t sign in any more."),
                  )
                }
              >
                {t.off ? "Turn on" : "Turn off"}
              </button>
              <button
                type="button"
                className="danger"
                disabled={busy}
                aria-label={"Remove " + t.name}
                onClick={() => setAsking({ kind: "remove", tester: t })}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
      {list.length > 1 && (
        <button
          type="button"
          className="danger testers-all"
          disabled={busy}
          onClick={() => setAsking({ kind: "all" })}
        >
          Remove all testers and their offers
        </button>
      )}
      {asking?.kind === "login" && (
        <Dialog title={"Login for " + asking.login.name} close={close}>
          <p>Send this to {asking.login.name}. The password isn’t shown again.</p>
          <pre className="testers-message">{message(asking.login)}</pre>
          <div className="ha-choices">
            <button type="button" onClick={close}>
              Done
            </button>
            <button
              type="button"
              className="publish"
              onClick={() =>
                navigator.clipboard.writeText(message(asking.login)).then(
                  () => setCopied(true),
                  () => {},
                )
              }
            >
              {copied ? "Copied" : "Copy message"}
            </button>
          </div>
        </Dialog>
      )}
      {asking?.kind === "offers" && (
        <Dialog title={"Add test offers for " + asking.tester.name + "?"} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(
                {
                  action: "offers",
                  id: asking.tester.id,
                  phone: new FormData(e.currentTarget).get("phone"),
                },
                "Test offers added for " + asking.tester.name + ".",
              );
            }}
          >
            <p>
              Adds 16 made-up offers: rooms, villas for 4, 10 and 20 guests, packages of 2 and 3
              days, restaurants and day outs. One is paused, one has ended and one starts later.
            </p>
            <label className="testers-phone">
              Phone number for test calls (optional)
              <input name="phone" type="tel" maxLength={30} placeholder="Use your own number" />
            </label>
            {/* A problem with the number is shown here, as the page is behind this box. */}
            {notice?.bad && <p role="alert">{notice.text}</p>}
            <div className="ha-choices">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button className="publish" disabled={busy}>
                {busy ? "Adding…" : "Add offers"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {(asking?.kind === "remove" || asking?.kind === "all") && (
        <Dialog
          title={
            asking.kind === "all" ? "Remove all testers?" : "Remove " + asking.tester.name + "?"
          }
          close={close}
        >
          <p>
            {asking.kind === "all" ? "Every test login" : "The login"} will be removed for good,
            with any offers, hotel profile and trips. Real accounts aren’t touched.
          </p>
          {notice?.bad && <p role="alert">{notice.text}</p>}
          <div className="ha-choices">
            <button type="button" onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() =>
                void (asking.kind === "all"
                  ? send({ action: "remove-all" }, "All testers removed.")
                  : send(
                      { action: "remove", id: asking.tester.id },
                      asking.tester.name + " removed.",
                    ))
              }
            >
              {busy ? "Removing…" : "Remove"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
