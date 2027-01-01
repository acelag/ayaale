"use client";
import { useEffect, useState } from "react";
import type { Summary } from "../api/account/store";
import { noteTraveller } from "../saved";
import type { Traveller } from "../traveller";
import DeleteAccount from "./delete-account";
import DetailsForm from "./details-form";
import { messages } from "./messages";
import "./account.css";

type Loaded = { account: string; summary: Summary | null; details: Traveller | null };

/** A traveller's details and sign-in, beside their trips. */
export default function YourAccount({ account, shown }: { account: string; shown: boolean }) {
  const [loaded, load] = useState<Loaded>();
  const [failed, fail] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const wanted = shown && !loaded && !failed;
  useEffect(() => {
    if (!wanted) return;
    const c = new AbortController();
    fetch("/api/account", { cache: "no-store", signal: c.signal })
      .then(async (r) => {
        const data: Loaded | null = r.ok ? await r.json() : null;
        if (c.signal.aborted) return;
        if (data?.account !== account)
          return fail(
            r.status === 401 || data
              ? "You’re no longer signed in. Refresh the page to sign in again."
              : "We can’t load your account right now. Refresh to try again.",
          );
        // Left in the address by a form that had to reload the page. Used once.
        const url = new URL(window.location.href);
        const said = url.searchParams.get("status") ?? "";
        if (said) {
          url.searchParams.delete("status");
          window.history.replaceState(null, "", url);
        }
        setStatus(said);
        load(data);
      })
      .catch(() => {
        if (!c.signal.aborted) fail("We can’t load your account right now. Refresh to try again.");
      });
    return () => c.abort();
  }, [wanted, account]);
  async function save(form: HTMLFormElement) {
    if (saving || !loaded) return;
    setSaving(true);
    setStatus("");
    try {
      const r = await fetch("/account/details", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new URLSearchParams(new FormData(form) as unknown as Record<string, string>),
      });
      const answer: { status: string; details?: Traveller } = await r.json();
      if (answer.details) {
        load({ ...loaded, details: answer.details });
        noteTraveller(answer.details);
      }
      setStatus(answer.status);
    } catch {
      setStatus("unkept");
    } finally {
      setSaving(false);
    }
  }
  const message = Object.hasOwn(messages, status) && messages[status];
  const deleting = status === "unconfirmed" || status === "undeleted";
  return (
    <div className="member yours-page" hidden={!shown}>
      {failed && <p role="alert">{failed}</p>}
      {!loaded && !failed && <p role="status">Loading your account…</p>}
      {loaded && (
        <>
          <section>
            {loaded.details ? (
              <DetailsForm
                // Shows what was kept, such as a number with its country code.
                key={JSON.stringify(loaded.details)}
                account={account}
                details={loaded.details}
                save={save}
              />
            ) : (
              <p role="alert">We can’t load your details right now. Refresh to try again.</p>
            )}
            <div role="status">
              {saving && <p>Saving…</p>}
              {message && !deleting && <p className="message">{message}</p>}
            </div>
          </section>
          <section>
            <h2>Sign-in</h2>
            <p className="yours-email">
              {loaded.summary?.email ? (
                <>
                  Signed in as <strong>{loaded.summary.email}</strong>
                </>
              ) : (
                "You’re signed in."
              )}
            </p>
            <form method="post" action="/access">
              <button name="action" value="logout">
                Sign out
              </button>
            </form>
            {message && deleting && (
              <p className="message" role="alert">
                {message}
              </p>
            )}
            <DeleteAccount summary={loaded.summary} details open={deleting} />
          </section>
        </>
      )}
    </div>
  );
}
