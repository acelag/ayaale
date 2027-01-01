"use client";
import AyaaleLogo from "./ayaale-logo";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useHotelName, useSavedAccount, useSavedCount, useTraveller } from "./saved";
import "./navigation.css";

const paths = {
  Offers: "M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3Z",
  Trips:
    "M5 7h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M8 7v14M16 7v14",
  Calendar:
    "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 15h2",
  Map: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  Currency: "M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4",
  Saved: "M12 21 3.7 12.5C-1 7 5 0 10.3 4.7L12 6l1.7-1.3C19 0 25 7 20.3 12.5Z",
  Menu: "M3 6h18M3 12h18M3 18h18",
  Close: "M5 5l14 14M5 19 19 5",
  Down: "m6 9 6 6 6-6",
  Account: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
};
function Glyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
/** The first letter as people see it, which in Sinhala and Tamil can be several characters. */
const initial = (name: string) => {
  const [first] = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(name);
  return first?.segment.toUpperCase() ?? "";
};
const links = [
  ["Offers", "/"],
  ["Map", "/map"],
  ["Trips", "/trips"],
  ["Calendar", "/calendar"],
  ["Currency", "/currency-converter"],
  ["Saved", "/?saved=1"],
] as const;
// Each page has its own header, so this keeps the logo from replaying on every page change.
// It is only set in the browser, and a reload starts afresh.
let logoSettled = false;

export default function Navigation({
  role,
  account,
  preview,
}: {
  role: "guest" | "hotel" | "super" | "traveller";
  /** Whose saved offers to show, if anyone is signed in. */
  account?: string;
  preview: boolean;
}) {
  useSavedAccount(account);
  const [settling] = useState(() => !logoSettled);
  useEffect(() => {
    logoSettled = true;
  }, []);
  const path = usePathname();
  const params = useSearchParams();
  const isSaved = path === "/" && params.get("saved") === "1";
  const [open, setOpen] = useState(false);
  const count = useSavedCount();
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const guest = role === "guest";
  const traveller = useTraveller();
  const hotelName = useHotelName();
  // Empty until it is known, or if they haven't told us.
  const name = role === "hotel" ? hotelName : role === "traveller" ? (traveller?.name ?? "") : "";
  const close = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <header className="site-head" id="top">
      <div className="site-row">
        <Link
          href="/"
          className={settling ? "site-logo settling" : "site-logo"}
          aria-label="Ayaale home"
        >
          <AyaaleLogo />
        </Link>
        {preview && (
          <span className="site-preview" title="Private preview">
            Preview
          </span>
        )}
        <nav aria-label="Main navigation" className="site-tabs">
          {links.map(([label, url]) => {
            const active =
              label === "Saved"
                ? isSaved
                : label === "Offers"
                  ? !isSaved && (path === "/" || path.startsWith("/offers/"))
                  : path === url;
            return (
              <Link
                key={url}
                href={url}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                <Glyph name={label} />
                {label === "Offers"
                  ? "Explore Offers"
                  : label === "Trips"
                    ? role === "traveller"
                      ? "My trips"
                      : "Plan a Trip"
                    : label}
                {label === "Saved" && count > 0 && (
                  <span className="site-count">{count > 99 ? "99+" : count}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="site-tools">
          {(guest || role === "hotel") && (
            <Link className="site-business" href="/admin">
              {guest ? "List your offers" : "Partner Admin"}
            </Link>
          )}
          {guest && (
            <Link href="/account" className="site-login">
              Sign in
            </Link>
          )}
          <div className="site-menu" ref={menu}>
            <button
              className={guest ? "site-toggle" : "site-toggle site-who"}
              type="button"
              ref={toggle}
              aria-label={
                guest ? (open ? "Close menu" : "Open menu") : "Account menu" + (name && ", " + name)
              }
              aria-expanded={open}
              aria-controls="site-options"
              onClick={() => setOpen(!open)}
            >
              {guest ? (
                <Glyph name={open ? "Close" : "Menu"} />
              ) : (
                <>
                  <span className="site-face" aria-hidden="true">
                    {name ? initial(name) : <Glyph name="Account" />}
                  </span>
                  <span className="site-name">
                    {role === "super" ? "Super Admin" : name || "Account"}
                  </span>
                  <Glyph name="Down" />
                </>
              )}
            </button>
            <div id="site-options" hidden={!open} className="site-options">
              {name && <strong className="site-hello">{name}</strong>}
              {guest && (
                <Link href="/account" onClick={close}>
                  Sign in or register
                </Link>
              )}
              {role === "super" && (
                <Link href="/super-admin" onClick={close}>
                  Super Admin
                </Link>
              )}
              {role === "hotel" && (
                <Link href="/admin" onClick={close}>
                  Partner Admin
                </Link>
              )}
              {(role === "traveller" || role === "super") && (
                <Link href="/trips" onClick={close}>
                  My trips
                </Link>
              )}
              {/* The first hotel's own password has no account behind it. */}
              {account && role !== "super" && (
                <Link href={role === "traveller" ? "/trips#account" : "/account"} onClick={close}>
                  Your account
                </Link>
              )}
              <Link className="dest-short" href="/currency-converter" onClick={close}>
                Currency converter
              </Link>
              {(guest || role === "traveller") && (
                <Link className={guest ? undefined : "site-minor"} href="/admin" onClick={close}>
                  {guest ? "List your offers" : "For partners"}
                </Link>
              )}
              {(preview || !guest) && (
                <form action="/access" method="post">
                  <button name="action" value="logout">
                    {guest ? "Exit private preview" : "Sign out"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
