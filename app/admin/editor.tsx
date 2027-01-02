"use client";
import AyaaleLogo from "../ayaale-logo";
import HotelLogo from "../hotel-logo";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Review } from "../api/hotels/store";
import type { Hotel } from "../card";
import { blankContact } from "../contact";
import { matchesVenue, type Profile } from "../hotel-profile";
import { citiesFor, districtFor } from "../offer-locations";
import { offerStatus } from "../offer-status";
import { useOffers } from "../use-offers";
import OfferForm, { type Photo } from "./offer-form";
import OfferList from "./offer-list";
import { Dialog, Glyph, MenuButton, SignInAgain, useMenuSize } from "./parts";
import { copyOf, face, forgetDraft, keepDraft, keptDraft, merge } from "./draft";
import { hotelMenu } from "./menu";
import { forgetPhoto, keepPhoto, keptPhoto } from "./photo";
import ProfilePanel from "./profile";

const blank: Hotel = {
  kind: "Stays",
  id: "",
  name: "",
  city: "",
  category: "",
  room: "",
  meal: "Breakfast included",
  rate: 0,
  // Left for the hotel to fill in, so nobody publishes a discount they didn't choose.
  discount: 0,
  expires: 0,
  image: "",
};
/** A new offer starts with the hotel's own place and numbers, or those on its last offer. */
function fresh(profile?: Profile | null, hotels?: Hotel[]): Hotel {
  return {
    ...blank,
    ...(profile && { name: profile.name, city: profile.city, district: profile.district }),
    // Samples were never this hotel's, so nothing is copied from them.
    contact: profile?.contact ?? hotels?.find((h) => h.contact && !h.sample)?.contact,
    category:
      (profile && hotels?.find((h) => !h.sample && matchesVenue(profile, h))?.category) || "",
  };
}
function editable(h: Hotel, hotels: Hotel[], now: number): Hotel {
  const district = h.district || districtFor(h.city);
  return {
    ...h,
    ...(h.expires <= now ? { enabled: true, starts: 0, expires: 0 } : {}),
    district,
    city: !district || citiesFor(district, hotels).includes(h.city) ? h.city : "",
  };
}
type Asking =
  | { kind: "delete"; offer: Hotel }
  | { kind: "discard"; next?: Hotel; copy?: boolean; leave?: boolean }
  | { kind: "link"; offer: Hotel; url: string; copied?: boolean };

export default function Editor({
  account,
  initialProfile,
  waiting,
  declined,
  review: reviewed,
  emailed,
  smallMenu,
}: {
  account: string;
  initialProfile?: Profile | null;
  waiting: boolean;
  /** Turned down by a Super Admin. Its offers stay hidden, as when waiting. */
  declined: boolean;
  /** How far it has got with being checked. Missing when that can’t be recorded, or is over. */
  review?: Review;
  /** Where the news of its approval goes, if emails are set up. */
  emailed?: string | null;
  smallMenu: boolean;
}) {
  const { hotels, setHotels, now, error, signedOut, setSignedOut, reload } = useOffers(account);
  const [profile, setProfile] = useState(initialProfile);
  const [small, resize] = useMenuSize(hotelMenu, smallMenu);
  const [route, setRoute] = useState("offers");
  const [edit, setEdit] = useState(() => ({ key: 0, saved: fresh(initialProfile) }));
  const [draft, setDraft] = useState(edit.saved);
  const [photo, setPhoto] = useState<Photo>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean }>();
  const [formError, setFormError] = useState("");
  const [asking, setAsking] = useState<Asking>();
  const [photoKept, setPhotoKept] = useState(false);
  // While the photo of an unfinished offer is being fetched from this browser.
  const [restoring, setRestoring] = useState(false);
  const [review, setReview] = useState(reviewed);
  const unsaved = !!photo || restoring || JSON.stringify(draft) !== JSON.stringify(edit.saved);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const keep = () =>
      keepDraft(account, { draft, before: face(edit.saved), photo: !!photo || restoring });
    if (!unsaved) return forgetDraft(account);
    keep();
    // There is only a warning when the browser can't keep everything.
    const warn = (e: BeforeUnloadEvent) => {
      if ((photo && !photoKept) || !keep()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [account, ready, unsaved, draft, edit.saved, photo, photoKept, restoring]);
  useEffect(() => {
    if (!ready || restoring) return;
    if (!photo) return void forgetPhoto(account);
    let active = true;
    void keepPhoto(account, photo.file).then((ok) => active && setPhotoKept(ok));
    return () => {
      active = false;
      setPhotoKept(false);
    };
  }, [account, ready, photo, restoring]);
  useEffect(() => {
    if (!restoring) return;
    let active = true;
    void keptPhoto(account).then((file) => {
      if (!active) return;
      setRestoring(false);
      if (file) setPhoto({ file, url: URL.createObjectURL(file) });
      else setNotice({ text: "We kept your unfinished offer. Please choose the photo again." });
    });
    return () => {
      active = false;
    };
  }, [account, restoring]);

  const [page, routeId = ""] = route.split("=");
  const view = page === "offer" || page === "profile" ? page : "offers";
  function begin(h?: Hotel) {
    const saved = h ? editable(h, hotels ?? [], now) : fresh(profile, hotels);
    setEdit({ key: edit.key + 1, saved });
    setDraft(saved);
    setPhoto(undefined);
    setRestoring(false);
    setFormError("");
  }
  /** Brings back an offer that was still being written, such as before a refresh. */
  function resume() {
    const kept = keptDraft(account);
    if (!kept || !hotels) return false;
    const h = hotels.find((o) => o.id === kept.draft.id);
    if (kept.draft.id && !h) return false;
    const saved = h ? editable(h, hotels, now) : fresh(profile, hotels);
    // Someone may have changed the offer since, which must not be undone.
    const changed = !!h && face(saved) !== kept.before;
    setEdit({ key: edit.key + 1, saved });
    setDraft(h ? merge(kept.draft, JSON.parse(kept.before), saved) : kept.draft);
    if (view === "offer" && routeId !== kept.draft.id) setRoute("offers");
    setNotice({
      text:
        "We kept your unfinished " +
        (h ? "changes." : "offer.") +
        (changed ? " The offer was also changed elsewhere, so check it before saving." : ""),
    });
    setRestoring(kept.photo);
    return true;
  }
  /** Starts a new offer from an existing one. */
  function startCopy(h: Hotel) {
    const saved = fresh(profile, hotels);
    setEdit({ key: edit.key + 1, saved });
    setDraft(copyOf(h, saved.contact, now));
    setPhoto(undefined);
    setFormError("");
    setNotice({ text: `Copied from ${h.room}. Change what’s different, then publish.` });
    go("offer");
  }
  // Opens the offer named in the address, such as after a refresh or the Back button.
  if (hotels && now && !ready) {
    setReady(true);
    if (!unsaved && !resume() && !routeId) begin();
  } else if (ready && hotels && view === "offer" && routeId !== draft.id && !unsaved) {
    const h = hotels.find((o) => o.id === routeId);
    if (h || !routeId) begin(h);
    else setRoute("offers");
  }

  useEffect(() => {
    const sync = () => setRoute(location.hash.slice(1));
    window.addEventListener("hashchange", sync);
    queueMicrotask(sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url);
    },
    [photo],
  );

  function go(to: string) {
    location.hash = to;
    setRoute(to);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function open(h?: Hotel) {
    setNotice(undefined);
    if (unsaved && (h?.id ?? "") !== draft.id) return setAsking({ kind: "discard", next: h });
    if (!unsaved) begin(h);
    go(h ? "offer=" + h.id : "offer");
  }
  function copy(h: Hotel) {
    if (unsaved) return setAsking({ kind: "discard", next: h, copy: true });
    startCopy(h);
  }
  async function send(body: BodyInit) {
    const res = await fetch("/api/offers", {
      method: "POST",
      ...(typeof body === "string" && { headers: { "Content-Type": "application/json" } }),
      body,
    });
    const data = await res.json();
    if (res.status === 401) setSignedOut(true);
    return res.ok ? { data } : { problem: String(data.message), newest: data.offers as Hotel[] };
  }
  /** Puts the changes being made on top of the newest version of the offer. */
  function catchUp(offers: Hotel[]) {
    const h = draft.id && offers.find((o) => o.id === draft.id);
    if (!h) return;
    const saved = editable(h, offers, now);
    setEdit({ ...edit, saved });
    setDraft(merge(draft, edit.saved, saved));
  }
  async function toggle(h: Hotel) {
    const enabled = h.enabled === false;
    setBusy(true);
    setNotice(undefined);
    try {
      const { data, problem } = await send(
        JSON.stringify({ action: "toggle", id: h.id, enabled, account }),
      );
      if (problem) return setNotice({ text: problem, bad: true });
      setHotels(data);
      catchUp(data);
      setNotice({
        text: `${h.room} is ${enabled ? (waiting ? "on. Guests will see it once your business is approved." : "on.") : "paused. Guests can’t see it."}`,
      });
    } catch {
      setNotice({ text: "Could not change the offer. Refresh and try again.", bad: true });
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    setFormError("");
    try {
      const payload = JSON.stringify({ ...draft, remove: false, account });
      const form = new FormData();
      if (photo) {
        form.set("offer", payload);
        form.set("cover", photo.file);
      }
      const { data, problem, newest } = await send(photo ? form : payload);
      if (newest) {
        setHotels(newest);
        catchUp(newest);
        return setFormError(
          "This offer was changed elsewhere while you were editing. We’ve added those changes to yours. Check it, then save again.",
        );
      }
      if (problem) return setFormError(problem);
      setHotels(data);
      const saved = fresh(profile, data);
      setEdit({ key: edit.key + 1, saved });
      setDraft(saved);
      setPhoto(undefined);
      setNotice({
        text:
          draft.room +
          (draft.enabled === false
            ? " is saved as paused."
            : offerStatus(draft, now) === "Scheduled"
              ? " is scheduled."
              : waiting
                ? review && !review.submitted
                  ? " is saved. Send your business for approval when you’re ready."
                  : " is saved. Guests will see it once your business is approved."
                : draft.id
                  ? " is updated."
                  : " is live."),
      });
      go("offers");
    } catch {
      setFormError("Could not save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(h: Hotel) {
    setAsking(undefined);
    setBusy(true);
    setNotice(undefined);
    try {
      const { data, problem } = await send(JSON.stringify({ ...h, remove: true, account }));
      if (problem) return setNotice({ text: problem, bad: true });
      setHotels(data);
      if (h.id === draft.id) begin();
      setNotice({ text: h.room + " is deleted." });
    } catch {
      setNotice({ text: "Could not delete the offer. Check your connection.", bad: true });
    } finally {
      setBusy(false);
    }
  }
  async function contactLink(h: Hotel) {
    setBusy(true);
    setNotice(undefined);
    try {
      const { data, problem } = await send(JSON.stringify({ action: "invite", id: h.id, account }));
      if (problem) return setNotice({ text: problem, bad: true });
      setAsking({
        kind: "link",
        offer: h,
        url: location.origin + "/hotel-contact#" + data.token,
      });
    } catch {
      setNotice({ text: "Could not create the link. Check your connection.", bad: true });
    } finally {
      setBusy(false);
    }
  }
  function profileSaved(p: Profile) {
    // An offer still being written gets the place and numbers it hasn't been given yet, and
    // moves with the business if it had the old ones.
    if (!draft.id) {
      const saved = fresh(p, hotels);
      const { name, city, district } = saved;
      const empty = !draft.name.trim() && !draft.city.trim();
      const same = !!profile && matchesVenue(profile, draft);
      const number = draft.contact;
      const numberless =
        !number ||
        blankContact(number) ||
        JSON.stringify(number) === JSON.stringify(profile?.contact);
      setEdit({ key: edit.key + 1, saved });
      setDraft(
        unsaved
          ? {
              ...draft,
              ...((empty || same) && { name, city, district }),
              ...(same && city !== draft.city && { coordinates: "" }),
              ...(numberless && { contact: saved.contact }),
              category: draft.category || saved.category,
            }
          : saved,
      );
    }
    setProfile(p);
    reload();
  }
  /** Asks Ayaale to check the business. */
  async function sendForApproval() {
    setBusy(true);
    setNotice(undefined);
    try {
      const res = await fetch("/api/hotel-approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account }),
      });
      if (res.status === 401) return setSignedOut(true);
      if (!res.ok) return setNotice({ text: String((await res.json()).message), bad: true });
      setReview({ submitted: true, reason: "" });
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch {
      setNotice({ text: "Could not send it. Check your connection and try again.", bad: true });
    } finally {
      setBusy(false);
    }
  }
  const close = () => setAsking(undefined);
  const tabs = [
    { id: "offers", label: "Offers", icon: "offers", act: () => go("offers") },
    { id: "offer", label: "New offer", icon: "add", act: () => open() },
    { id: "profile", label: "Business profile", icon: "hotel", act: () => go("profile") },
  ] as const;
  const started = !!hotels?.some((h) => !h.sample);
  const unsent = waiting && !!review && !review.submitted;
  const refused = waiting && declined && !review?.submitted;
  const sendable = unsent && !!profile && started;
  const steps = [
    { done: !!profile, label: "Fill in your business profile", act: () => go("profile") },
    { done: started, label: "Add your first offer", act: () => open() },
    ...(unsent ? [{ done: false, label: "Send for approval", act: undefined }] : []),
  ];
  const toApprove = refused ? "Not approved" : unsent ? "Not live yet" : "Awaiting approval";
  return (
    <div className="ha-shell" data-view={view} data-menu={small ? "small" : undefined}>
      <div className="ha-rail">
        <div className="ha-brand">
          <Link href="/" className="wordmark" aria-label="Ayaale home">
            <AyaaleLogo white />
            <AyaaleLogo compact />
          </Link>
          <span className="ha-label">Partner Admin</span>
          <MenuButton className="ha-resize" small={small} resize={resize} />
        </div>
        <nav aria-label="Partner Admin">
          {tabs.map((t) => (
            <button
              key={t.id}
              aria-current={
                view === t.id && !(t.id === "offer" && draft.id)
                  ? "page"
                  : t.id === "offers" && view === "offer" && draft.id
                    ? "true"
                    : undefined
              }
              title={small ? t.label : undefined}
              onClick={t.act}
            >
              <Glyph kind={t.icon} size={20} />
              <span className="ha-label">{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="ha-exits">
          <Link href="/" target="_blank" rel="noopener" title={small ? "View site" : undefined}>
            <Glyph kind="site" />
            <span className="ha-label">View site</span>
          </Link>
          <form method="post" action="/access">
            <button name="action" value="logout" title={small ? "Sign out" : undefined}>
              <Glyph kind="out" />
              <span className="ha-label">Sign out</span>
            </button>
          </form>
        </div>
      </div>
      <main>
        {/* While an offer is being written, only bad news is worth the room. */}
        {waiting && (refused || (view !== "offer" && !(sendable && view === "offers"))) && (
          <p role="status" className="ha-note">
            {refused ? (
              <>
                <strong>Your business hasn’t been approved yet.</strong>{" "}
                {review?.reason && "What Ayaale needs: " + review.reason + " "}
                {review
                  ? "Make the changes, then send it for approval again."
                  : "Guests can’t see your offers on Ayaale."}
              </>
            ) : unsent ? (
              <>
                <strong>Only you can see this so far.</strong> Set up your business, then send it to
                Ayaale for approval.
              </>
            ) : (
              <>
                <strong>
                  {review ? "Sent to Ayaale for approval." : "Waiting for Ayaale’s approval."}
                </strong>{" "}
                You can keep changing your profile and offers. Guests will see them once your
                business is approved.
                {emailed && " We’ll email " + emailed + " when it is."}
              </>
            )}
          </p>
        )}
        {signedOut && view === "offers" && (
          <div className="ha-note" data-bad>
            <SignInAgain />
          </div>
        )}
        {error && (
          <p role="alert" className="ha-note" data-bad>
            {error}
          </p>
        )}
        <div role="status" className="ha-notice" data-bad={notice?.bad || undefined}>
          {notice && (
            <>
              <span>{notice.text}</span>
              <button onClick={() => setNotice(undefined)}>Dismiss</button>
            </>
          )}
        </div>

        <div hidden={view !== "offers"}>
          <div className="ha-top">
            <div>
              <h1>Your offers</h1>
              <p>
                <HotelLogo logo={profile?.logo} size={30} />
                {profile?.name || "Welcome to Ayaale!"}
              </p>
            </div>
            <button className="ha-main" onClick={() => open()}>
              <Glyph kind="add" />
              New offer
            </button>
          </div>
          {unsaved && (
            <div className="ha-note ha-unfinished">
              <span>
                <strong>Unfinished {draft.id ? "changes" : "offer"}</strong>
                {draft.room && ": " + draft.room}
              </span>
              <button onClick={() => go(draft.id ? "offer=" + draft.id : "offer")}>Continue</button>
              <button onClick={() => setAsking({ kind: "discard", leave: true })}>Discard</button>
            </div>
          )}
          {sendable && (
            <section className="ha-card ha-ready">
              <div>
                <h2>{refused ? "Changed what was needed?" : "You’re ready for approval"}</h2>
                <p>
                  Only you can see this so far. Ayaale checks each new business before guests can.
                  {emailed && " We’ll email " + emailed + " with the answer."}
                </p>
              </div>
              <button className="ha-main" disabled={busy} onClick={() => void sendForApproval()}>
                {refused ? "Send again" : "Send for approval"}
              </button>
            </section>
          )}
          {!sendable && hotels && profile !== undefined && steps.some((s) => !s.done) && (
            <section className="ha-card ha-steps">
              <h2>Get started</h2>
              <ol>
                {steps.map((s, i) => (
                  <li key={s.label} data-done={s.done || undefined}>
                    <span>{s.done ? <Glyph kind="tick" /> : i + 1}</span>
                    {s.done ? (
                      <>
                        {s.label}
                        <span className="sr-only">, done</span>
                      </>
                    ) : s.act ? (
                      <button onClick={s.act}>{s.label}</button>
                    ) : (
                      s.label
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}
          {hotels ? (
            <OfferList
              profile={profile}
              hotels={hotels}
              now={now}
              waiting={waiting ? toApprove : undefined}
              busy={busy}
              onAdd={() => open()}
              onEdit={open}
              onCopy={copy}
              onToggle={(h) => void toggle(h)}
              onLink={(h) => void contactLink(h)}
              onDelete={(offer) => setAsking({ kind: "delete", offer })}
            />
          ) : (
            !error && <p className="ha-loading">Loading your offers…</p>
          )}
        </div>

        <div hidden={view !== "offer"}>
          <button className="ha-back" onClick={() => go("offers")}>
            <Glyph kind="back" />
            Your offers
          </button>
          <div className="ha-top">
            <h1>{draft.id ? "Edit offer" : "New offer"}</h1>
          </div>
          <OfferForm
            key={edit.key}
            draft={draft}
            update={(patch) => {
              setFormError("");
              setDraft((d) => ({
                ...d,
                ...patch,
                ...("city" in patch ? { coordinates: "" } : {}),
              }));
            }}
            photo={photo}
            setPhoto={setPhoto}
            profile={profile}
            hotels={hotels}
            now={now}
            waiting={waiting}
            busy={busy}
            unsaved={unsaved}
            error={signedOut ? <SignInAgain /> : formError && <p role="alert">{formError}</p>}
            onSave={() => void save()}
            onProfile={() => go("profile")}
            onCancel={() => (unsaved ? setAsking({ kind: "discard", leave: true }) : go("offers"))}
          />
        </div>

        <div hidden={view !== "profile"}>
          <div className="ha-top">
            <div>
              <h1>Business profile</h1>
              <p>
                Fill this in once and new offers start with your name, town, map pin and phone
                numbers.
              </p>
            </div>
          </div>
          <ProfilePanel
            account={account}
            saved={profile}
            offers={hotels}
            signedOut={signedOut}
            onSignedOut={() => setSignedOut(true)}
            onSave={profileSaved}
            next={
              unsaved && !draft.id
                ? { label: "Continue your offer", act: () => go("offer") }
                : !started
                  ? { label: "Add your first offer", act: () => open() }
                  : sendable
                    ? { label: "Next: approval", act: () => go("offers") }
                    : undefined
            }
          />
          {account !== "original-hotel" && (
            <p className="ha-account">
              <Link href="/account">Your account</Link> has your sign-in details, and a way to
              delete the account.
            </p>
          )}
        </div>
      </main>

      {asking?.kind === "delete" && (
        <Dialog title="Delete this offer?" close={close}>
          <p>
            {asking.offer.room} at{" "}
            <HotelLogo
              logo={profile && matchesVenue(profile, asking.offer) ? profile.logo : undefined}
            />
            {asking.offer.name} will be removed for good. To hide it for now, switch it off instead.
          </p>
          <div className="ha-choices">
            <button onClick={close}>Keep offer</button>
            <button className="ha-danger" onClick={() => void remove(asking.offer)}>
              Delete offer
            </button>
          </div>
        </Dialog>
      )}
      {asking?.kind === "discard" && (
        <Dialog title="Discard your changes?" close={close}>
          <p>
            Your changes to {draft.room || (draft.id ? "this offer" : "the new offer")} haven’t been
            saved.
          </p>
          <div className="ha-choices">
            <button onClick={close}>Keep editing</button>
            <button
              className="ha-danger"
              onClick={() => {
                close();
                setNotice(undefined);
                if (asking.copy && asking.next) return startCopy(asking.next);
                begin(asking.leave ? undefined : asking.next);
                go(asking.leave ? "offers" : asking.next ? "offer=" + asking.next.id : "offer");
              }}
            >
              Discard
            </button>
          </div>
        </Dialog>
      )}
      {asking?.kind === "link" && (
        <Dialog title="Contact link" close={close}>
          <p>
            Anyone with this private link can change the phone and WhatsApp numbers on{" "}
            {asking.offer.room}. It works for 24 hours.
          </p>
          <input
            readOnly
            aria-label="Private contact link"
            value={asking.url}
            onFocus={(e) => e.target.select()}
          />
          <div className="ha-choices">
            <button onClick={close}>Close</button>
            <button
              className="ha-main"
              onClick={() =>
                navigator.clipboard.writeText(asking.url).then(
                  () => setAsking({ ...asking, copied: true }),
                  () => {},
                )
              }
            >
              {asking.copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
