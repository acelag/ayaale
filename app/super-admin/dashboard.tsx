"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

const sections = [
  ["analytics", "Overview", "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
  ["hotels", "Hotels & offers", "M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2"],
  [
    "places",
    "Places",
    "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  ],
  ["banners", "Homepage banners", "M3 4h18v16H3zM3 15l5-5 5 5 3-3 5 5M16 8h.1"],
  ["newsletter", "Newsletter", "M3 5h18v14H3zM3 5l9 8 9-8"],
  ["services", "Services", "M2 12h5l3-9 4 18 3-9h5"],
  ["access", "Site access", "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3"],
  ["seo", "SEO", "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6"],
  ["effects", "Effects", "M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4zM4 2v4M2 4h4"],
  ["notes", "Notes", "M5 3h14v12l-5 6H5zM14 21v-6h5M9 8h6M9 12h4"],
] as const;
type Tab = (typeof sections)[number][0];
type Props = Record<Tab, ReactNode> & { locked?: boolean; showAccess: boolean };
export default function Dashboard(props: Props) {
  const initial = props.showAccess ? "access" : "analytics";
  const [openedBanners, setOpenedBanners] = useState(false);
  const [active, setActive] = useState<Tab>(initial);
  useEffect(() => {
    function sync() {
      const hash = location.hash.slice(1);
      if (hash === "banners") setOpenedBanners(true);
      setActive(sections.find(([id]) => id === hash)?.[0] ?? initial);
    }
    window.addEventListener("hashchange", sync);
    queueMicrotask(sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [initial]);
  const status =
    props.locked === undefined
      ? "Access unavailable"
      : props.locked
        ? "Maintenance on"
        : "Public access";
  return (
    <main className="sa-shell">
      <div className="sa-rail">
        <div className="sa-brand">
          <Link href="/" className="wordmark">
            ayaale<span>.</span>
          </Link>
          <span>Super Admin</span>
        </div>
        <nav aria-label="Dashboard sections">
          {sections.map(([id, label, path]) => (
            <a
              key={id}
              href={"#" + id}
              aria-current={active === id ? "page" : undefined}
              onClick={() => window.scrollTo(0, 0)}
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
              {label}
            </a>
          ))}
        </nav>
        <form method="post" action="/access">
          <button name="action" value="logout">
            Sign out
          </button>
        </form>
      </div>
      <div className="sa-body">
        <div className="sa-top">
          <h1>{sections.find(([id]) => id === active)?.[1]}</h1>
          <div>
            <a href="#access" className="sa-state" data-public={props.locked === false}>
              {status}
            </a>
            <Link href="/" target="_blank" rel="noopener">
              View site ↗
            </Link>
          </div>
        </div>
        {sections.map(([id]) => (
          <div key={id} hidden={active !== id}>
            {(id === "banners" && !openedBanners) ||
            ((id === "hotels" || id === "places" || id === "newsletter") && active !== id)
              ? null
              : props[id] || <p role="alert">Settings are unavailable. Refresh to try again.</p>}
          </div>
        ))}
      </div>
    </main>
  );
}
