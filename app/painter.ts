const vertex = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

/** Shader helpers for natural-looking randomness. */
export const grain = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, part = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += part * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    part *= 0.5;
  }
  return sum;
}
`;

/** Fills a canvas with a fragment shader. Null where the browser can't. */
export function painter(canvas: HTMLCanvasElement, fragment: string) {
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

/**
 * Keeps calling `draw` while the element can be seen. Stops for people who prefer less motion,
 * and for good on devices that keep falling behind.
 */
export function rolling(box: HTMLElement, draw: (seconds: number) => void) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let last = 0;
  let before = 0;
  let slow = 0;
  let seconds = 20;
  let seen = true;
  let started = false;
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
      draw(seconds);
    }
    play();
  };
  const play = () => {
    if (started && !frame && slow <= 40 && seen && !document.hidden && !still.matches)
      frame = requestAnimationFrame(tick);
  };
  const view = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    play();
  });
  view.observe(box);
  document.addEventListener("visibilitychange", play);
  still.addEventListener("change", play);
  return {
    /** Draws once straight away, so a resized canvas is never left empty. */
    start() {
      started = true;
      draw(seconds);
      play();
    },
    stop() {
      started = false;
      cancelAnimationFrame(frame);
      view.disconnect();
      document.removeEventListener("visibilitychange", play);
      still.removeEventListener("change", play);
    },
  };
}
