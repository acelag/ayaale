"use client";
import AyaaleLogo from "../ayaale-logo";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import Users, { wholeDirectory } from "./users";
import Hotels from "./hotels";
import Testers from "./testers";
import { superMenu } from "../admin/menu";
import { Glyph, MenuButton, useMenuSize } from "../admin/parts";

const groups = [
  {
    title: "",
    sections: [
      {
        id: "analytics",
        label: "Overview",
        about: "How many people visit Ayaale, and what they look at.",
        path: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
      },
    ],
  },
  {
    title: "Listings",
    sections: [
      {
        id: "users",
        label: "Users & partners",
        about: "Find registered travellers, partner accounts and site administrators.",
        path: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM17 4a4 4 0 0 1 0 7.5M22 21v-2a4 4 0 0 0-3-3.9",
      },
      {
        id: "hotels",
        label: "Partners & offers",
        about: "Approve partners and look after every offer on the site.",
        path: "M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2",
      },
      {
        id: "places",
        label: "Places",
        about: "The sights and stops shown on the map and in the trip planner.",
        path: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
      },
    ],
  },
  {
    title: "Marketing",
    sections: [
      {
        id: "banners",
        label: "Homepage banner",
        about: "Choose what visitors see first on the homepage.",
        path: "M3 4h18v16H3zM3 15l5-5 5 5 3-3 5 5M16 8h.1",
      },
      {
        id: "newsletter",
        label: "Newsletter",
        about: "Write an email to everyone who subscribed.",
        path: "M3 5h18v14H3zM3 5l9 8 9-8",
      },
      {
        id: "seo",
        label: "Search engines",
        about: "How Ayaale appears on Google and other search engines.",
        path: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6",
      },
      {
        id: "effects",
        label: "Effects",
        about: "Seasonal touches for the homepage and Coming Soon page.",
        path: "M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4zM4 2v4M2 4h4",
      },
    ],
  },
  {
    title: "Site",
    sections: [
      {
        id: "access",
        label: "Site access",
        about: "Open the site to everyone, or keep it behind a PIN.",
        path: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
      },
      {
        id: "testers",
        label: "Testers",
        about: "Logins for people trying the site before it opens.",
        path: "M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7.5 15h9",
      },
      {
        id: "services",
        label: "Services",
        about: "Whether the services behind Ayaale are working.",
        path: "M2 12h5l3-9 4 18 3-9h5",
      },
      {
        id: "notes",
        label: "Notes",
        about: "Your plan for what to build next.",
        path: "M5 3h14v12l-5 6H5zM14 21v-6h5M9 8h6M9 12h4",
      },
    ],
  },
] as const;
type Tab = (typeof groups)[number]["sections"][number]["id"];
const sections = groups.flatMap(
  (g): readonly { id: Tab; label: string; about: string }[] => g.sections,
);
/** Loaded when first opened, then kept, so moving between pages never loses unfinished work. */
const lazy: Tab[] = ["banners", "newsletter", "places"];
type Props = Record<Exclude<Tab, "hotels" | "users" | "testers">, ReactNode> & {
  locked?: boolean;
  showAccess: boolean;
  smallMenu: boolean;
};
export default function Dashboard(props: Props) {
  const initial = props.showAccess ? "access" : "analytics";
  const [small, resize] = useMenuSize(superMenu, props.smallMenu);
  const [opened, setOpened] = useState<Tab[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [directory, setDirectory] = useState(wholeDirectory);
  const [active, setActive] = useState<Tab>(initial);
  useEffect(() => {
    function sync() {
      const hash = location.hash.slice(1);
      const next = sections.find(({ id }) => id === hash)?.id ?? initial;
      setOpened((ids) => (ids.includes(next) ? ids : [...ids, next]));
      setActive(next);
      setMenuOpen(false);
    }
    window.addEventListener("hashchange", sync);
    queueMicrotask(sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [initial]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/hotels", { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const { hotels } = (await res.json()) as {
          hotels: { approved: boolean; declined: boolean; submitted?: boolean }[];
        };
        setWaiting(
          hotels.filter((h) => !h.approved && !h.declined && h.submitted !== false).length,
        );
      })
      // The Hotels page explains any problem.
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const page = sections.find(({ id }) => id === active)!;
  const status =
    props.locked === undefined
      ? "Access unavailable"
      : props.locked
        ? "Maintenance on"
        : "Public access";
  return (
    <main className="sa-shell" data-menu={small ? "small" : undefined}>
      <div
        className="sa-rail"
        data-open={menuOpen || undefined}
        onKeyDown={(e) => {
          if (e.key === "Escape") setMenuOpen(false);
        }}
      >
        <div className="sa-brand">
          <Link href="/" className="wordmark" aria-label="Ayaale home">
            <AyaaleLogo white />
            <AyaaleLogo compact />
          </Link>
          <span className="sa-label">Super Admin</span>
          <MenuButton className="sa-resize" small={small} resize={resize} />
        </div>
        <button
          type="button"
          className="sa-menu"
          aria-expanded={menuOpen}
          aria-controls="sa-nav"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? "Close" : "Menu"}
          {!menuOpen && waiting > 0 && <span className="sa-badge" aria-hidden="true" />}
        </button>
        <nav id="sa-nav" aria-label="Super Admin">
          {groups.map(({ title, sections }) => (
            <div key={title} role="group" aria-label={title || undefined}>
              {title && <p aria-hidden="true">{title}</p>}
              {sections.map(({ id, label, path }) => (
                <a
                  key={id}
                  href={"#" + id}
                  aria-current={active === id ? "page" : undefined}
                  title={small ? label : undefined}
                  onClick={() => {
                    setMenuOpen(false);
                    window.scrollTo(0, 0);
                  }}
                >
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    aria-hidden="true"
                  >
                    <path d={path} />
                  </svg>
                  <span className="sa-label">{label}</span>
                  {id === "hotels" && waiting > 0 && (
                    <span className="sa-badge">
                      {waiting}
                      <span className="sr-only"> waiting for approval</span>
                    </span>
                  )}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <form method="post" action="/access">
          <button name="action" value="logout" title={small ? "Sign out" : undefined}>
            <Glyph kind="out" size={19} />
            <span className="sa-label">Sign out</span>
          </button>
        </form>
      </div>
      <div className="sa-body">
        <div className="sa-top">
          <div>
            <h1>{page.label}</h1>
            <p>{page.about}</p>
          </div>
          <div className="sa-links">
            <a href="#access" className="sa-state" data-public={props.locked === false}>
              {status}
            </a>
            <Link href="/" target="_blank" rel="noopener">
              View site ↗
            </Link>
          </div>
        </div>
        {active === "analytics" && waiting > 0 && (
          <a className="sa-todo" href="#hotels">
            <strong>
              {waiting} {waiting === 1 ? "partner is" : "partners are"} waiting for your approval.
            </strong>{" "}
            Their offers stay hidden until then. <span>Review now</span>
          </a>
        )}
        {active === "users" && <Users view={directory} setView={setDirectory} />}
        {active === "hotels" && <Hotels onWaiting={setWaiting} />}
        {active === "testers" && <Testers />}
        {sections.map(
          ({ id }) =>
            id !== "hotels" &&
            id !== "users" &&
            id !== "testers" && (
              <div key={id} hidden={active !== id}>
                {lazy.includes(id) && !opened.includes(id)
                  ? null
                  : props[id] || (
                      <p role="alert">Settings are unavailable. Refresh to try again.</p>
                    )}
              </div>
            ),
        )}
      </div>
    </main>
  );
}
