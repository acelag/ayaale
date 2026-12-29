"use client";
import { useEffect, useRef, useState } from "react";
import TrainScene from "./train-scene";
import {
  boatBox,
  paintBoat,
  paintPalm,
  paintReflection,
  paintTower,
  paintTrain,
  palmBox,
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
  return {
    draw(seconds: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform1f(time, seconds);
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
  const tower = useRef<HTMLCanvasElement>(null);
  const train = useRef<HTMLCanvasElement>(null);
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
    const tick = (now: number) => {
      frame = 0;
      const gap = now - last;
      // Thirty pictures a second is smooth enough for water and easy on batteries.
      if (gap > 30) {
        seconds += Math.min(gap, 100) / 1000;
        last = now;
        brush?.draw(seconds);
      }
      play();
    };
    const play = () => {
      if (!frame && seen && !document.hidden && !still.matches) frame = requestAnimationFrame(tick);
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
      bay.height = Math.round(h * soft);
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
      if (tower.current) {
        const pen = paper(tower.current, towerBox, unit);
        if (pen) paintTower(pen);
      }
      if (train.current) {
        const pen = paper(train.current, trainBox, unit * 0.8);
        if (pen) paintTrain(pen);
      }
      if (boat.current && mirror.current) {
        const pen = paper(boat.current, boatBox, unit);
        if (pen) paintBoat(pen);
        const below = paper(mirror.current, boatBox, unit);
        if (below) paintReflection(below, boat.current, unit);
      }
      brush.draw(seconds);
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
        <div className="tv-tower" style={spot(905, 187, towerBox, 1)}>
          <canvas ref={tower} />
        </div>
        <div className="tv-train" style={spot(0, 189.3, trainBox, 0.8)}>
          <canvas ref={train} />
        </div>
        <canvas ref={near} />
        <canvas ref={water} />
        <div className="tv-boat">
          <div className="tv-bob" style={spot(sceneWidth / 2, 0, boatBox, 1)}>
            <canvas ref={mirror} />
            <canvas ref={boat} />
          </div>
        </div>
        <svg {...view}>
          <defs>
            <linearGradient id="tv-shade" x2="1">
              <stop offset="0" stopColor="#b8412f" />
              <stop offset="1" stopColor="#f58a68" />
            </linearGradient>
          </defs>
          <g
            className="tv-birds"
            fill="none"
            stroke="#3b4a4c"
            strokeWidth="1.600"
            strokeLinecap="round"
          >
            <path d="M660 56q7-7 11 0 5-7 11 0M694 68q5-5 8 0 4-5 8 0M705 44q5-5 8 0 4-5 8 0" />
          </g>
          <g transform="translate(872 488)">
            <ellipse className="cast" cx="-16" cy="1" rx="46" ry="4" />
            <path
              d="M-52-3 -20-3 -8-14"
              stroke="#7a5233"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M-52-6H-21L-9-17"
              stroke="#fdf3df"
              strokeWidth="3.500"
              fill="none"
              strokeLinecap="round"
            />
            <path d="M-46-3V2M-24-3V2" stroke="#7a5233" strokeWidth="2.500" />
            <path d="M4 0-2-54" stroke="#d9c4a4" strokeWidth="2.500" />
            <path
              d="M-46-40C-38-60-18-68-3-67 14-67 34-58 41-42 28-47 12-49-2-48-18-48-34-46-46-40Z"
              fill="url(#tv-shade)"
            />
            <path d="M-3-67C-12-62-18-55-20-47L15-48C13-56 7-63-3-67Z" fill="#fff1dc" />
          </g>
        </svg>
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
