"use client";
import { useEffect, useRef, useState } from "react";
import { nameOf, popular, search } from "./currencies";

export default function Picker({
  title,
  codes,
  current,
  pick,
  close,
}: {
  title: string;
  codes: string[];
  current?: string;
  pick: (code: string) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
    // On touch screens this would open the keyboard over the popular currencies.
    if (matchMedia("(pointer: fine)").matches) box.current?.focus();
  }, []);
  const found = search(codes, query);
  const common = popular.filter((c) => codes.includes(c));
  function take(code: string) {
    pick(code);
    // Closing the dialog, not just removing it, returns focus to the button that opened it.
    dialog.current?.close();
  }
  const list = (items: string[]) => (
    <ul>
      {items.map((c) => (
        <li key={c}>
          <button type="button" aria-current={c === current || undefined} onClick={() => take(c)}>
            <b>{c}</b>
            <span>{nameOf(c)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <dialog
      ref={dialog}
      className="fx-picker"
      aria-labelledby="fx-picker-title"
      onClose={close}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim() && found.length) take(found[0]);
        }}
      >
        <div className="fx-row">
          <h2 id="fx-picker-title">{title}</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
            ×
          </button>
        </div>
        <input
          ref={box}
          type="search"
          autoComplete="off"
          enterKeyHint="done"
          aria-label="Search currencies"
          placeholder="Search by currency or country"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="fx-list">
          {query.trim() ? (
            <>
              <p role="status">
                {found.length
                  ? found.length + (found.length === 1 ? " currency" : " currencies")
                  : "No currency found. Try its name or three-letter code."}
              </p>
              {list(found)}
            </>
          ) : (
            <>
              {!!common.length && (
                <>
                  <h3>Popular</h3>
                  {list(common)}
                </>
              )}
              <h3>All currencies</h3>
              {list(found.filter((c) => !common.includes(c)))}
            </>
          )}
        </div>
      </form>
    </dialog>
  );
}
