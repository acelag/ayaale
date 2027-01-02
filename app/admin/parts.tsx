"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { MenuCookie } from "./menu";
import "./menu.css";

const paths = {
  offers: "M3 12V4h8l10 10-8 8zM7.5 8h.1",
  add: "M12 5v14M5 12h14",
  hotel: "M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2",
  site: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  out: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  eye: "M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  edit: "M4 20l1-5L16 4l4 4L9 19zM13 7l4 4",
  link: "M10 14a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l1-1",
  copy: "M9 9h11v11H9zM15 9V4H4v11h5",
  bin: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  back: "M20 12H4M10 6l-6 6 6 6",
  tick: "M5 13l4 4L19 7",
  photo: "M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M16 9h.1",
};
export function Glyph({ kind, size = 18 }: { kind: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[kind]} />
    </svg>
  );
}

/** Whether a menu shows only its icons, and a way to change that. */
export function useMenuSize(cookie: MenuCookie, initial: boolean) {
  const [small, setSmall] = useState(initial);
  function resize() {
    setSmall(!small);
    document.cookie = `${cookie.name}=${small ? "full" : "small"}; path=${cookie.path}; max-age=31536000; samesite=lax`;
  }
  return [small, resize] as const;
}
export function MenuButton({
  small,
  resize,
  className,
}: {
  small: boolean;
  resize: () => void;
  className: string;
}) {
  const label = small ? "Expand menu" : "Collapse menu";
  return (
    <button type="button" className={className} aria-label={label} title={label} onClick={resize}>
      {/* A window with its side menu: wide when open, a thin line when collapsed. */}
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect
          x="2.75"
          y="4.25"
          width="18.5"
          height="15.5"
          rx="4.5"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect className="menu-size" x="5.75" y="7.25" width="5" height="9.5" rx="1.75" />
      </svg>
    </button>
  );
}

/** Signing in happens in another tab, so whatever is being written stays here. */
export function SignInAgain() {
  return (
    <p role="alert">
      You’ve been signed out of Partner Admin.{" "}
      <Link href="/admin" target="_blank" rel="noopener">
        Sign in again
      </Link>
      , then come back to this page. Your work is still here.
    </p>
  );
}

/** What to fix in a field, right under it. */
export function FieldProblem({ id, text }: { id: string; text?: string }) {
  return text ? (
    <small id={"problem-" + id} className="field-problem">
      {text}
    </small>
  ) : null;
}

/** A titled white card that groups a few related fields. */
export function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="ha-card">
      <h2>{title}</h2>
      {hint && <p className="ha-hint">{hint}</p>}
      <div className="ha-fields">{children}</div>
    </section>
  );
}

export function Dialog({
  title,
  close,
  wide,
  children,
}: {
  wide?: boolean;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={box}
      className={wide ? "ha-dialog wide" : "ha-dialog"}
      aria-labelledby="ha-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <h2 id="ha-dialog-title">{title}</h2>
      {children}
    </dialog>
  );
}

/** Asks the browser to check before the page closes with unsaved work in it. */
export function useUnsaved(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
}
