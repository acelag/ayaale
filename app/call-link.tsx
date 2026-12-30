"use client";

import HotelLogo from "./hotel-logo";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { track } from "./metrics";

export default function CallLink({
  phone,
  number,
  name,
  logo,
  id,
  children,
}: {
  phone: string;
  number: string;
  name: string;
  logo?: string;
  id: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const href = "tel:" + phone;

  useEffect(() => {
    if (!open) return;
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, [open]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(phone);
      setMessage("Number copied");
    } catch {
      setMessage("Select the number above and copy it manually.");
    }
  }

  return (
    <>
      <a
        href={phone ? href : undefined}
        aria-disabled={!phone}
        onClick={(event) => {
          if (!phone) return;
          track("Call", id);
          if (
            /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent) ||
            window.matchMedia("(pointer: coarse) and (max-width: 767px)").matches
          )
            return;
          event.preventDefault();
          setMessage("");
          setOpen(true);
        }}
      >
        {children}
      </a>
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            className="call-dialog"
            aria-labelledby={title}
            onClose={() => setOpen(false)}
            onClick={(event) => {
              if (event.target !== event.currentTarget) return;
              const box = event.currentTarget.getBoundingClientRect();
              if (
                event.clientX < box.left ||
                event.clientX > box.right ||
                event.clientY < box.top ||
                event.clientY > box.bottom
              )
                event.currentTarget.close();
            }}
          >
            <button
              type="button"
              className="close"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              ×
            </button>
            <h2 id={title}>
              Call <HotelLogo logo={logo} />
              {name}
            </h2>
            <strong>{number}</strong>
            <button type="button" className="copy-number" onClick={copy}>
              Copy number
            </button>
            <div role="status">{message}</div>
            <QRCodeSVG value={href} size={174} level="M" marginSize={4} title={"Call " + number} />
            <p>Scan with your phone’s camera to call</p>
            <a href={href}>Call from this device</a>
          </dialog>,
          document.body,
        )}
    </>
  );
}
