import { useEffect, useRef, type ReactNode } from "react";

/** A More button whose menu closes on a choice, a click elsewhere or Escape. */
export function MoreMenu({ label, children }: { label?: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  useEffect(() => {
    function outside(e: Event) {
      if (!menu.current?.contains(e.target as Node)) menu.current?.removeAttribute("open");
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || !menu.current?.open) return;
      menu.current.removeAttribute("open");
      menu.current.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <details className="trip-more" ref={menu}>
      <summary aria-label={label}>
        More
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      {/* Closes before the choice runs, so it isn't left open behind a dialog. */}
      <div
        onClickCapture={(e) => {
          if ((e.target as Element).closest("button")) close();
        }}
        onChangeCapture={close}
      >
        {children}
      </div>
    </details>
  );
}
