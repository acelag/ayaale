"use client";
import { PageView, track } from "../../metrics";
import { toggleSaved, useSaved } from "../../saved";
import { useState, useEffect, useRef } from "react";
import { Contacts, validity, Icon, offerPath, type Hotel } from "../../card";
export default function Actions({
  h,
  now,
  owner,
  preview,
}: {
  h: Hotel;
  now: number;
  owner: boolean;
  /** Only its hotel can see it, so there is nothing to call, save or share yet. */
  preview: boolean;
}) {
  const [time, setTime] = useState(now);
  const [social, setSocial] = useState("");
  const [notice, setNotice] = useState("");
  const viewed = useRef("");
  const saved = useSaved().includes(h.id);
  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 1000);
    if (!owner && viewed.current !== h.id && h.expires > Date.now()) {
      viewed.current = h.id;
      void fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "view", id: h.id }),
        keepalive: true,
      }).catch(() => {});
    }
    return () => clearInterval(timer);
  }, [h.id, h.expires, owner]);
  async function share(native: boolean) {
    track("Share", h.id);
    const url = location.origin + offerPath(h);
    if (native && navigator.share) {
      try {
        await navigator.share({
          title: h.name,
          text: h.name + " · " + h.discount + "% off on Ayaale",
          url,
        });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    if (native) {
      setSocial(encodeURIComponent(url));
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied");
    } catch {
      setNotice(url);
    }
  }
  return (
    <>
      {!preview && <PageView page="Offer" id={h.id} />}
      <div className="timer my-5">
        <Icon kind="calendar" />
        {validity(h.expires, time, h.kind)}
      </div>
      {preview && <Contacts h={h} preview />}
      {!preview && time < h.expires && (
        <>
          <Contacts h={h} />
          <div className="mt-6 flex flex-wrap gap-3 border-t border-[#d5ded6] pt-5">
            <button
              className="details save-offer"
              aria-pressed={saved}
              aria-label={"Save " + h.name}
              onClick={() => {
                if (!saved) track("Save", h.id);
                toggleSaved(h.id);
              }}
            >
              <Icon kind="heart" /> {saved ? "Saved" : "Save"}
            </button>
            <button className="details" onClick={() => share(true)}>
              Share offer <Icon kind="arrow" />
            </button>
            <button className="rounded-lg px-3 py-2 text-[#14624f]" onClick={() => share(false)}>
              Copy link
            </button>
          </div>
          {social && (
            <div className="mt-3 flex gap-4 text-sm font-semibold text-[#14624f] underline">
              <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text=" + social}>
                Share on WhatsApp
              </a>
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={"https://www.facebook.com/sharer/sharer.php?u=" + social}
              >
                Share on Facebook
              </a>
            </div>
          )}
          <div role="status" className="mt-2 text-sm select-all">
            {notice}
          </div>
        </>
      )}
    </>
  );
}
