"use client";
import { useEffect, useState } from "react";

const colours = ["#dd9b34", "#105747", "#e4694f", "#35a39c"];
const rays = 14;
type Burst = { id: number; x: string; y: string; size: number; colour: number; delay?: number };
/** Around the edges, where there are no words to get in the way of. */
const show: Burst[] = [
  { id: -1, x: "12%", y: "24%", size: 190, colour: 0, delay: 1.9 },
  { id: -2, x: "87%", y: "20%", size: 230, colour: 1, delay: 3.1 },
  { id: -3, x: "79%", y: "66%", size: 150, colour: 2, delay: 4.6 },
  { id: -4, x: "17%", y: "70%", size: 170, colour: 3, delay: 5.5 },
  { id: -5, x: "67%", y: "11%", size: 130, colour: 0, delay: 6.6 },
];

function Firework({ x, y, size, colour, delay }: Burst) {
  const wait = { animationDelay: (delay ?? 0) + "s" };
  return (
    <svg
      className={delay === undefined ? "fw" : "fw fw-again"}
      viewBox="-50 -50 100 100"
      style={{
        left: x,
        top: y,
        width: size,
        color: colours[colour % colours.length],
      }}
    >
      {Array.from({ length: rays }, (_, i) => (
        <g key={i} transform={`rotate(${(i * 360) / rays})`}>
          {/* Every other ray is shorter, and ends in a spark. */}
          <line pathLength="1" x1="9" x2={i % 2 ? 33 : 44} style={wait} />
          <circle cx={i % 2 ? 38 : 48.5} r={i % 2 ? 1.1 : 0.8} style={wait} />
        </g>
      ))}
    </svg>
  );
}
/** Fireworks drawn in fine lines. Pressing anywhere that isn't a button or a box sets one off. */
export default function Fireworks() {
  const [mine, setMine] = useState<Burst[]>([]);
  useEffect(() => {
    let next = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    function light(e: PointerEvent) {
      if (e.button || (e.target as Element).closest("a, button, input, label, summary, form"))
        return;
      const id = ++next;
      const burst = {
        id,
        x: e.pageX + "px",
        y: e.pageY + "px",
        size: 150 + ((id * 47) % 110),
        colour: id,
      };
      // A few at a time are enough, however fast someone taps.
      setMine((old) => [...old.slice(-7), burst]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setMine((old) => old.filter((b) => b.id !== id));
      }, 1800);
      timers.add(timer);
    }
    document.addEventListener("pointerdown", light);
    return () => {
      document.removeEventListener("pointerdown", light);
      timers.forEach(clearTimeout);
    };
  }, []);
  return (
    <div className="fw-sky" aria-hidden="true">
      {[...show, ...mine].map((burst) => (
        <Firework key={burst.id} {...burst} />
      ))}
    </div>
  );
}
