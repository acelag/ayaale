"use client";
import { useEffect, useRef } from "react";
import Image from "next/image";
import beach from "./footer-beach.webp";

/** The shore above the footer. A still picture until someone is near it, then the waves roll in. */
export default function FooterBeach() {
  const root = useRef<HTMLDivElement>(null);
  const water = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const box = root.current;
    const canvas = water.current;
    if (!box || !canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    let stop = () => {};
    const lost = () => {
      stop();
      delete box.dataset.ready;
    };
    async function begin() {
      const [{ painter, rolling }, { shore, shoreHeight, shoreWidth }] = await Promise.all([
        import("./painter"),
        import("./shore"),
      ]);
      if (gone || !box || !canvas) return;
      // Water is soft, so a smaller picture is enough.
      const sharp = Math.min(devicePixelRatio, 1.5);
      const scale = Math.min(0.7, (box.offsetHeight * sharp) / shoreHeight);
      canvas.width = Math.round(shoreWidth * scale);
      canvas.height = Math.round(shoreHeight * scale);
      const brush = painter(canvas, shore);
      if (!brush) return;
      const waves = rolling(box, (seconds) => brush.draw(seconds));
      stop = waves.stop;
      waves.start();
      box.dataset.ready = "";
    }
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        // The still picture stays if this fails.
        begin().catch(() => {});
      },
      { rootMargin: "300px" },
    );
    near.observe(box);
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      gone = true;
      near.disconnect();
      stop();
      canvas.removeEventListener("webglcontextlost", lost);
    };
  }, []);
  return (
    <div className="foot-beach" ref={root} aria-hidden="true">
      <Image src={beach} alt="" unoptimized />
      {/* The same shape as the picture, so nothing jumps when the waves start. */}
      <canvas ref={water} width={1200} height={150} />
    </div>
  );
}
