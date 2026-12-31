"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSavedAccount, useSavedCount } from "./saved";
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
  const hotel =
    role === "hotel" ? "Hotel Admin" : role === "super" ? "Super Admin" : "Hotel owners";
  const admin = role === "super" ? "/super-admin" : "/admin";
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
          {Array.from("ayaale.", (letter, i) => (
            <span key={i} style={{ "--i": i } as CSSProperties}>
              {letter}
            </span>
          ))}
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
                {label === "Offers" ? "Explore Offers" : label === "Trips" ? "Plan a Trip" : label}
                {label === "Saved" && count > 0 && (
                  <span className="site-count">{count > 99 ? "99+" : count}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="site-tools">
          <Link className="site-business" href={admin}>
            {hotel}
          </Link>
          {guest && (
            <Link href="/account" className="site-login">
              Sign in
            </Link>
          )}
          <div className="site-menu" ref={menu}>
            <button
              className="site-toggle"
              type="button"
              ref={toggle}
              aria-label={open ? "Close menu" : "Open account menu"}
              aria-expanded={open}
              aria-controls="site-options"
              onClick={() => setOpen(!open)}
            >
              <Glyph name={open ? "Close" : guest ? "Menu" : "Account"} />
            </button>
            <div id="site-options" hidden={!open} className="site-options">
              {guest ? (
                <Link href="/account" onClick={() => setOpen(false)}>
                  Sign in or register
                </Link>
              ) : (
                <>
                  <Link href="/trips" onClick={() => setOpen(false)}>
                    My Trips
                  </Link>
                  {role !== "super" && (
                    <Link href="/account" onClick={() => setOpen(false)}>
                      Your account
                    </Link>
                  )}
                </>
              )}
              <Link
                className="dest-short"
                href="/currency-converter"
                onClick={() => setOpen(false)}
              >
                Currency converter
              </Link>
              <Link href={admin} onClick={() => setOpen(false)}>
                {hotel}
              </Link>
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
