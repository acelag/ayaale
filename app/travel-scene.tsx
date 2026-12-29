"use client";
import { useEffect, useRef, useState } from "react";
import TrainScene from "./train-scene";
import {
  boatBox,
  crabBox,
  dogBox,
  paintBoat,
  paintCrab,
  paintCrabLegs,
  paintDog,
  paintLounger,
  paintPalm,
  paintPlane,
  paintReflection,
  paintStrand,
  paintTail,
  paintTower,
  paintTrain,
  paintUmbrella,
  palmBox,
  planeBox,
  restBox,
  strandBox,
  towerBox,
  trainBox,
} from "./travel-props";
import { farLand, nearLand, sceneHeight, sceneWidth, sea, sky, vertex } from "./travel-shaders";
import "./travel-scene.css";

function painter(canvas: HTMLCanvasElement, fragment: string) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const size = gl.getUniformLocation(program, "size");
  const time = gl.getUniformLocation(program, "time");
  const below = gl.getUniformLocation(program, "under");
  return {
    draw(seconds: number, under = 0) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform1f(time, seconds);
      gl.uniform1f(below, under);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    close: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

/** Land never moves, so it is drawn once and copied to an ordinary canvas. */
function paintLand(target: HTMLCanvasElement, fragment: string, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = target.width = width;
  canvas.height = target.height = height;
  const brush = painter(canvas, fragment);
  const paper = target.getContext("2d");
  if (!brush || !paper) return false;
  brush.draw(0);
  paper.drawImage(canvas, 0, 0);
  brush.close();
  return true;
}

/** Fits a picture drawn in scene units into place, whatever the size of the scene. */
function spot(x: number, y: number, box: typeof palmBox, scale: number) {
  // The scene is always 500 units high, so one unit is a fifth of a cqh.
  const cqh = (units: number) => (units / 5).toFixed(2) + "cqh";
  return {
    left: `calc(50% + ${cqh(x - sceneWidth / 2 - box.x * scale)})`,
    top: cqh(y - box.y * scale),
    width: cqh(box.width * scale),
    height: cqh(box.height * scale),
    transformOrigin: `${(box.x / box.width) * 100}% ${(box.y / box.height) * 100}%`,
  };
}

const palms = [
  { x: 96, y: 492, scale: 1.5, seed: 11 },
  { x: 1352, y: 494, scale: 1.58, seed: 29, flip: true },
  // Only for narrow screens, which crop the tall ones at the sides.
  { x: 466, y: 490, scale: 1.06, seed: 11, small: true },
  { x: 1006, y: 494, scale: 1.12, seed: 29, small: true, flip: true },
];

/** Gives a canvas enough dots for its size and a pen that works in the picture's own units. */
function paper(canvas: HTMLCanvasElement, box: typeof palmBox, unit: number) {
  canvas.width = Math.ceil(box.width * unit);
  canvas.height = Math.ceil(box.height * unit);
  const pen = canvas.getContext("2d");
  pen?.scale(unit, unit);
  return pen;
}

/** Each bird: where it flies in the flock, its size, and how long one wingbeat takes. */
const flock = [
  [26, 40, 1, 1.5],
  [62, 24, 0.86, 1.3],
  [70, 58, 0.8, 1.7],
  [104, 36, 0.7, 1.4],
  [112, 72, 0.62, 1.2],
];

function Birds() {
  return (
    <svg className="tv-birds" viewBox="0 0 140 90">
      <defs>
        <linearGradient id="tv-wing" x2="1" y2="0.2">
          <stop offset="0" stopColor="#fdfaf2" />
          <stop offset="0.6" stopColor="#c3ccce" />
          <stop offset="0.8" stopColor="#59666c" />
          <stop offset="1" stopColor="#2c363b" />
        </linearGradient>
        <linearGradient id="tv-breast" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="1" stopColor="#93a0a5" />
        </linearGradient>
      </defs>
      {flock.map(([x, y, size, beat]) => {
        const wing = (
          <g
            className="tv-wing"
            style={{ animationDuration: beat + "s", animationDelay: -x / 40 + "s" }}
          >
            <path
              d="M-1.5-.5C2-4 6-5.6 9.5-5.2 13.5-5 17-2.5 20 1.2 16-.6 13-1.4 10-1.3 6.5-1.2 3.5.6 1 1.8Z"
              fill="url(#tv-wing)"
            />
            <path d="M1 0C4-2.4 7-3.4 10-3.2" stroke="#7f8d92" strokeWidth="0.35" fill="none" />
          </g>
        );
        return (
          <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
            <g transform="translate(.8 -.6) scale(-.86 .92)">{wing}</g>
            <path
              d="M-6.5.8C-4-1.4 0-2 3.6-1.5 5-2.6 7-2.2 7.4-.9L9.4-.3 7.3.2C6 1.8 2 2.4-1 1.9L-6.8 2.2Z"
              fill="url(#tv-breast)"
            />
            <path d="M7.3-.9L9.6-.3 7.3.2Z" fill="#e39a3b" />
            <circle cx="6.2" cy="-1" r="0.35" fill="#1f2629" />
            <g transform="translate(-.4 0)">{wing}</g>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * A morning bay in Sri Lanka: Sigiriya, the Lotus Tower and the Ella train behind a beach whose
 * waves come and go. Decoration only. Browsers that can't draw it get the flat picture.
 */
export default function TravelScene() {
  const root = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const near = useRef<HTMLCanvasElement>(null);
  const clouds = useRef<HTMLCanvasElement>(null);
  const water = useRef<HTMLCanvasElement>(null);
  const plane = useRef<HTMLCanvasElement>(null);
  const tower = useRef<HTMLCanvasElement>(null);
  const train = useRef<HTMLCanvasElement>(null);
  const strand = useRef<HTMLCanvasElement>(null);
  const legs = useRef<HTMLCanvasElement>(null);
  const crab = useRef<HTMLCanvasElement>(null);
  const tail = useRef<HTMLCanvasElement>(null);
  const dog = useRef<HTMLCanvasElement>(null);
  const umbrella = useRef<HTMLCanvasElement>(null);
  const lounger = useRef<HTMLCanvasElement>(null);
  const boat = useRef<HTMLCanvasElement>(null);
  const mirror = useRef<HTMLCanvasElement>(null);
  const trees = useRef<(HTMLCanvasElement | null)[]>([]);
  const [plain, setPlain] = useState(false);
  useEffect(() => {
    const box = root.current;
    const bay = water.current;
    const heavens = clouds.current;
    if (plain || !box || !bay || !heavens || !far.current || !near.current) return;
    const lands = [
      [far.current, farLand],
      [near.current, nearLand],
    ] as const;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let brush: ReturnType<typeof painter> = null;
    let frame = 0;
    let resize = 0;
    let last = 0;
    let seconds = 20;
    let seen = true;
    let painted = "";
    let under = 0;
    let before = 0;
    let slow = 0;
    const tick = (now: number) => {
      frame = 0;
      // Devices that keep falling behind get a still picture.
      slow = Math.max(0, slow + (now - before > 60 ? 1 : -1));
      before = now;
      if (slow > 40) {
        box.dataset.still = "";
        return;
      }
      const gap = now - last;
      // Thirty pictures a second is smooth enough for water and easy on batteries.
      if (gap > 30) {
        seconds += Math.min(gap, 100) / 1000;
        last = now;
        brush?.draw(seconds, under);
      }
      play();
    };
    const play = () => {
      if (!frame && slow <= 40 && seen && !document.hidden && !still.matches)
        frame = requestAnimationFrame(tick);
    };
    const paint = () => {
      const { width, height } = box.getBoundingClientRect();
      const sharp = Math.min(window.devicePixelRatio || 1, 2, 2600 / width);
      const w = Math.round(width * sharp);
      const h = Math.round(height * sharp);
      if (!w || !h || painted === w + "x" + h) return;
      painted = w + "x" + h;
      const soft = Math.min(1, 1500 / w);
      bay.width = Math.round(w * soft);
      // The sand reaches past the scene, under the see-through footer.
      under = Math.round((bay.offsetHeight - height) * sharp * soft);
      bay.height = Math.round(h * soft) + under;
      brush ??= painter(bay, sea);
      if (!brush || !lands.every(([canvas, picture]) => paintLand(canvas, picture, w, h))) {
        setPlain(true);
        return;
      }
      // Clouds are soft, so a small picture is enough.
      paintLand(heavens, sky, 900, 520);
      const unit = h / sceneHeight;
      palms.forEach((palm, i) => {
        const canvas = trees.current[i];
        // Hidden palms have no size, and are painted if the screen later narrows.
        if (!canvas?.offsetWidth) return;
        const pen = paper(canvas, palmBox, unit * palm.scale);
        if (pen) paintPalm(pen, palm.seed);
      });
      for (const [canvas, frame, scale, draw] of [
        [plane.current, planeBox, 1.25, paintPlane],
        [tower.current, towerBox, 1, paintTower],
        [train.current, trainBox, 0.8, paintTrain],
        [strand.current, strandBox, 1, paintStrand],
        [legs.current, crabBox, 1, paintCrabLegs],
        [crab.current, crabBox, 1, paintCrab],
        [tail.current, dogBox, 1.1, paintTail],
        [dog.current, dogBox, 1.1, paintDog],
        [umbrella.current, restBox, 1.2, paintUmbrella],
        [lounger.current, restBox, 1.2, paintLounger],
      ] as const) {
        const pen = canvas && paper(canvas, frame, unit * scale);
        if (pen) draw(pen);
      }
      if (boat.current && mirror.current) {
        const pen = paper(boat.current, boatBox, unit);
        if (pen) paintBoat(pen);
        const below = paper(mirror.current, boatBox, unit);
        if (below) paintReflection(below, boat.current, unit);
      }
      brush.draw(seconds, under);
      box.dataset.ready = "";
      play();
    };
    const start = requestAnimationFrame(paint);
    const sizes = new ResizeObserver(() => {
      clearTimeout(resize);
      resize = window.setTimeout(paint, 150);
    });
    sizes.observe(box);
    const view = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      play();
    });
    view.observe(box);
    const lost = () => setPlain(true);
    bay.addEventListener("webglcontextlost", lost);
    document.addEventListener("visibilitychange", play);
    still.addEventListener("change", play);
    return () => {
      cancelAnimationFrame(start);
      cancelAnimationFrame(frame);
      clearTimeout(resize);
      sizes.disconnect();
      view.disconnect();
      bay.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", play);
      still.removeEventListener("change", play);
    };
  }, [plain]);
  if (plain) return <TrainScene />;
  const view = {
    viewBox: `0 0 ${sceneWidth} ${sceneHeight}`,
    preserveAspectRatio: "xMidYMax slice",
  };
  return (
    <>
      <canvas className="travel-sky" ref={clouds} aria-hidden="true" />
      <div className="travel-scene" ref={root} aria-hidden="true">
        <svg {...view}>
          <defs>
            <radialGradient id="tv-sun">
              <stop offset="0" stopColor="#fffbe8" />
              <stop offset="0.16" stopColor="#ffeeb8" />
              <stop offset="0.22" stopColor="#ffdf9a" stopOpacity="0.7" />
              <stop offset="0.5" stopColor="#ffd28a" stopOpacity="0.28" />
              <stop offset="1" stopColor="#ffd28a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle className="tv-sun" cx="775" cy="112" r="210" fill="url(#tv-sun)" />
        </svg>
        <canvas ref={far} />
        <div className="tv-prop tv-plane" style={spot(0, 9, planeBox, 1.25)}>
          <canvas ref={plane} />
        </div>
        <div className="tv-prop" style={spot(905, 187, towerBox, 1)}>
          <canvas ref={tower} />
        </div>
        <div className="tv-prop tv-train" style={spot(0, 189.3, trainBox, 0.8)}>
          <canvas ref={train} />
        </div>
        <canvas ref={near} />
        <canvas className="tv-sea" ref={water} />
        <div className="tv-boat">
          <div className="tv-prop tv-bob" style={spot(sceneWidth / 2, 0, boatBox, 1)}>
            <canvas ref={mirror} />
            <canvas ref={boat} />
          </div>
        </div>
        <div className="tv-prop" style={spot(290, 466, strandBox, 1)}>
          <canvas ref={strand} />
        </div>
        <div className="tv-prop tv-crab" style={spot(580, 480, crabBox, 1)}>
          <canvas className="tv-legs" ref={legs} />
          <canvas ref={crab} />
        </div>
        <div className="tv-prop" style={spot(716, 488, dogBox, 1.1)}>
          <canvas className="tv-tail" ref={tail} />
          <canvas ref={dog} />
        </div>
        <div className="tv-prop tv-rest" style={spot(856, 488, restBox, 1.2)}>
          <canvas ref={umbrella} />
          <canvas ref={lounger} />
        </div>
        <Birds />
        {palms.map((palm, i) => (
          <div
            key={i}
            className={palm.small ? "tv-stand tv-narrow" : "tv-stand"}
            style={{
              ...spot(palm.x, palm.y, palmBox, palm.scale),
              scale: palm.flip ? "-1 1" : undefined,
            }}
          >
            <canvas
              className={i % 2 ? "tv-palm late" : "tv-palm"}
              ref={(canvas) => {
                trees.current[i] = canvas;
              }}
            />
          </div>
        ))}
      </div>
    </>
  );
}
