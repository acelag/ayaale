"use client";
import { useUnsaved } from "../admin/parts";

/** Stays in view at the bottom of a page while it has changes to save. */
export function SaveBar({
  dirty,
  busy,
  message,
  problem,
  onSave,
  onDiscard,
}: {
  dirty: boolean;
  busy: boolean;
  message?: string;
  /** Why this can't be saved yet. */
  problem?: string;
  onSave: () => void;
  onDiscard: () => void;
}) {
  useUnsaved(dirty);
  const text = problem || message || (dirty ? "You have unsaved changes." : "");
  return (
    <div className="sa-save" data-show={!!text || undefined}>
      <span role="status" data-bad={!!problem || undefined}>
        {text}
      </span>
      {dirty && (
        <>
          <button type="button" disabled={busy} onClick={onDiscard}>
            Discard
          </button>
          <button type="button" className="publish" disabled={busy || !!problem} onClick={onSave}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </>
      )}
    </div>
  );
}
