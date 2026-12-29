// The picture is drawn in the scene's own units: 1440 wide and 500 high, with y pointing down.
export const sceneWidth = 1440;
export const sceneHeight = 500;

export const vertex = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const common = `
precision highp float;
uniform vec2 size;
uniform float time;
// Rows of dots below the scene, where the beach runs on under the footer.
uniform float under;
vec2 place() {
  float scale = max(size.x / 1440.0, (size.y - under) / 500.0);
  return vec2((gl_FragCoord.x - size.x * 0.5) / scale + 720.0, 500.0 - (gl_FragCoord.y - under) / scale);
}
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

const land = `
const vec3 haze = vec3(0.96, 0.89, 0.8);
float ridged(vec2 p) {
  float sum = 0.0, part = 0.5;
  for (int i = 0; i < 6; i++) {
    sum += part * (1.0 - abs(noise(p) * 2.0 - 1.0));
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    part *= 0.5;
  }
  return sum;
}
// Tree crowns seen from the side: round, lit from the upper right, each a slightly different green.
vec3 jungle(vec2 v, float crown, vec3 dark, vec3 light) {
  vec2 p = v / crown, cell = floor(p);
  float best = -1.0, tint = 0.0, lit = 0.0;
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = cell + vec2(x, y);
    vec2 d = p - c - vec2(hash(c), hash(c + 7.3));
    d.y *= 1.15;
    float r = 0.62 + 0.75 * hash(c + 3.1);
    float inside = 1.0 - dot(d, d) / (r * r);
    // Lower crowns stand in front of the ones above them.
    float front = c.y + 0.4 * hash(c + 5.0);
    if (inside > 0.0 && front > best - 1000.0 * step(best, -0.5)) {
      best = front;
      tint = hash(c + 11.0);
      lit = clamp(0.45 + 0.45 * d.x / r - 0.62 * d.y / r, 0.0, 1.0);
    }
  }
  float leaves = fbm(v * 0.55);
  float glow = clamp(0.16 + lit * 0.62 + 0.75 * (leaves - 0.45), 0.0, 1.0);
  vec3 color = mix(dark, light, glow);
  // Groups of trees differ: some yellower, some deep green.
  float grove = fbm(v * 0.035 + 11.0);
  color = mix(color, color * vec3(1.25, 1.08, 0.7), smoothstep(0.45, 0.7, grove));
  return color * (0.86 + 0.26 * tint);
}
void over(inout vec4 below, vec3 color, float cover) {
  below = vec4(mix(below.rgb * below.a, color, cover), cover + below.a * (1.0 - cover));
  below.rgb /= max(below.a, 0.0001);
}
`;

/** Mountains, Sigiriya, the far jungle and the bridge. The sky stays clear. */
export const farLand =
  common +
  land +
  `
// Noise together with its slope, so that steep ground can be worn differently from flat ground.
vec3 sloped(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  float k = a - b - c + d;
  return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * (vec2(b - a, c - a) + k * u.yx));
}
// Hills as rain leaves them: smooth where steep, with spurs and gullies running down.
float worn(vec2 p) {
  float sum = 0.0, part = 0.5;
  vec2 slope = vec2(0.0);
  for (int i = 0; i < 7; i++) {
    vec3 n = sloped(p);
    slope += n.yz;
    sum += part * n.x / (1.0 + dot(slope, slope));
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    part *= 0.44;
  }
  return sum;
}
// A range of hills seen from the front. x runs along it and z runs away from the beach.
// "peak" is where a single cone stands, like Sri Pada: its x and its height.
float ground(vec2 p, float tall, float seed, vec2 peak) {
  float low = 0.4 + 0.6 * smoothstep(50.0, 400.0, abs(p.x - 775.0));
  float crest = 70.0 + 44.0 * (noise(vec2(p.x * 0.011 + seed, 3.0)) - 0.5);
  float tent = clamp(1.0 - abs(p.y - crest) / 82.0, 0.0, 1.0);
  float form = worn(p * 0.013 + seed);
  float h = tall * low * tent * (0.5 + 1.15 * form) * (0.62 + 0.7 * noise(vec2(p.x * 0.0085 + seed, 9.0)));
  vec2 away = p - vec2(peak.x, 66.0);
  float cone = peak.y * exp(-length(away) / 74.0) * (0.8 + 0.5 * form) - 6.0;
  return max(h, cone) + 0.12 * min(h, cone);
}
void mountains(inout vec4 o, vec2 v, float base, float tall, float seed, vec2 peak, float air) {
  float up = base - v.y;
  if (up < -12.0 || up > max(tall, peak.y) * 1.25 + 45.0) return;
  // Walk away from the beach until the ground rises above the line of sight.
  float z = -60.0, near = 1000.0, best = 0.0, hit = 0.0;
  for (int i = 0; i < 76; i++) {
    float gap = up - z * 0.3 - ground(vec2(v.x, z), tall, seed, peak);
    if (gap < near) { near = gap; best = z; }
    if (gap < 0.0) { hit = 1.0; break; }
    z += 2.7;
  }
  if (near > 0.9) return;
  if (hit > 0.5) {
    float a = best - 2.7, b = best;
    for (int i = 0; i < 5; i++) {
      float m = 0.5 * (a + b);
      if (up - m * 0.3 < ground(vec2(v.x, m), tall, seed, peak)) b = m; else a = m;
    }
    best = b;
  }
  vec2 p = vec2(v.x, best);
  float h = ground(p, tall, seed, peak);
  float e = 0.9;
  vec3 n = normalize(vec3(h - ground(p + vec2(e, 0.0), tall, seed, peak), e, h - ground(p + vec2(0.0, e), tall, seed, peak)));
  vec3 sun = normalize(vec3(0.72, 0.5, -0.42));
  // Ridges throw long shadows across the slopes behind them.
  float shade = 1.0;
  for (int i = 1; i < 13; i++) {
    float far = float(i) * 3.2;
    float over = ground(p + sun.xz * far, tall, seed, peak) - h - sun.y * far;
    shade = min(shade, 1.0 - clamp(over / (1.0 + far * 0.12), 0.0, 1.0));
  }
  float light = max(dot(n, sun), 0.0) * shade;
  float speck = fbm(p * vec2(0.5, 0.5) + vec2(0.0, h * 0.4));
  // Forest and tea on gentle ground, bare rock where it is too steep to hold soil.
  float bare = smoothstep(0.62, 0.4, n.y + 0.5 * (fbm(vec2(v.x, v.y) * 0.06 + seed) - 0.5));
  bare *= smoothstep(10.0, 48.0, h);
  vec3 green = mix(vec3(0.13, 0.25, 0.14), vec3(0.34, 0.42, 0.18), fbm(p * 0.03 + 30.0));
  green *= 0.62 + 0.8 * speck;
  vec3 rock = mix(vec3(0.42, 0.38, 0.35), vec3(0.66, 0.59, 0.51), fbm(vec2(v.x * 0.16, v.y * 0.05) + seed));
  vec3 color = mix(green, rock, bare);
  color *= vec3(0.36, 0.45, 0.58) * (0.75 + 0.5 * n.y) + vec3(1.5, 1.28, 0.98) * light;
  // Distance turns the hills blue, and morning mist fills the valleys.
  vec3 blue = mix(vec3(0.63, 0.74, 0.81), vec3(0.93, 0.87, 0.79), smoothstep(330.0, 40.0, abs(v.x - 775.0)) * 0.75);
  color = mix(color, blue, clamp(air + max(best, 0.0) * 0.0016, 0.0, 1.0));
  float mist = smoothstep(58.0, 0.0, up) * (0.55 + 0.6 * fbm(v * vec2(0.012, 0.04) + seed));
  over(o, mix(color, haze, clamp(mist, 0.0, 0.85)), smoothstep(0.9, 0.0, near));
}
float cliff(float y, float right) {
  float down = (y - 76.0) / 112.0;
  // One side is sheer and leans out a little. The other steps down over a shoulder.
  float left = 80.0 + 4.0 * sin(down * 4.0 + 0.4) + 7.0 * (noise(vec2(y * 0.06, 9.0)) - 0.5);
  left += 26.0 * smoothstep(0.55, 1.05, down) - 15.0 * pow(1.0 - clamp(down / 0.16, 0.0, 1.0), 2.0);
  float other = 69.0 + 11.0 * smoothstep(0.16, 0.42, down) + 7.0 * (noise(vec2(y * 0.07, 31.0)) - 0.5);
  other += 38.0 * smoothstep(0.52, 1.05, down) - 13.0 * pow(1.0 - clamp(down / 0.14, 0.0, 1.0), 2.0);
  return mix(left, other, right) + 2.6 * (noise(vec2(y * 0.36, 2.0 + 5.0 * right)) - 0.5);
}
// How far the rock stands out towards the beach at each point of its face.
float face(vec2 v) {
  float x = v.x - 566.0, down = (v.y - 76.0) / 112.0;
  float across = clamp(x / cliff(v.y, step(0.0, x)), -1.0, 1.0);
  float a2 = across * across;
  float out_ = 46.0 * sqrt(max(1.0 - a2 * a2, 0.0));
  vec2 bend = vec2(x + 16.0 * (fbm(v * 0.025) - 0.5), v.y);
  out_ += 17.0 * ridged(bend * vec2(0.021, 0.0055) + 4.0);
  out_ += 9.0 * fbm(bend * vec2(0.075, 0.03) + 9.0);
  out_ += 1.9 * ridged(bend * vec2(0.16, 0.05) + 2.0);
  // The upper wall hangs over a long hollow, where the frescoes and the Mirror Wall are.
  float hollow = v.y + 0.07 * x + 9.0 * (noise(vec2(v.x * 0.03, 40.0)) - 0.5);
  out_ -= 7.0 * smoothstep(127.0, 132.0, hollow) * smoothstep(154.0, 136.0, hollow) * smoothstep(0.3, 0.6, noise(vec2(v.x * 0.02, 60.0)));
  // Worn beds, in broken lengths.
  float level = (v.y + 0.05 * x + 6.0 * (noise(vec2(v.x * 0.045, 41.0)) - 0.5)) / 10.5;
  float row = floor(level);
  out_ += 2.4 * smoothstep(0.42, 0.7, noise(vec2(v.x * 0.04 + row * 7.0, row * 3.0))) * fract(level) * smoothstep(1.0, 0.86, fract(level));
  out_ += 22.0 * smoothstep(0.6, 1.1, down);
  return out_ + 1.1 * fbm(v * vec2(0.42, 0.36));
}
void sigiriya(inout vec4 o, vec2 v) {
  float x = v.x - 566.0, down = (v.y - 76.0) / 112.0;
  float top = 77.0 + 0.045 * x + 6.0 * (noise(vec2(v.x * 0.022, 12.0)) - 0.5) + 2.0 * (noise(vec2(v.x * 0.13, 3.0)) - 0.5);
  float side = max(x - cliff(v.y, 1.0), -x - cliff(v.y, 0.0));
  float cover = smoothstep(0.7, -0.7, side) * smoothstep(-0.7, 0.7, v.y - top);
  if (side < 14.0 && v.y > 55.0) {
    float f = face(v), e = 0.4;
    vec3 n = normalize(vec3(f - face(v + vec2(e, 0.0)), face(v + vec2(0.0, e)) - f, e * 1.25));
    vec3 sun = normalize(vec3(0.7, 0.5, 0.5));
    // Buttresses and overhangs shade the rock beside and below them.
    float shade = 1.0;
    for (int i = 1; i < 15; i++) {
      float far = float(i) * 1.25;
      vec2 at = v + vec2(sun.x, -sun.y) * far;
      if (at.y < top) break;
      shade = min(shade, 1.0 - clamp((face(at) - f - sun.z * far) / (0.5 + 0.13 * far), 0.0, 1.0));
    }
    float around = 0.25 * (face(v + vec2(5, 0)) + face(v - vec2(5, 0)) + face(v + vec2(0, 5)) + face(v - vec2(0, 5)));
    float open = clamp(1.0 - 0.14 * (around - f), 0.45, 1.15);
    float light = max(dot(n, sun), 0.0) * mix(0.12, 1.0, shade);
    // Honey and ochre rock, rusty bands, pale scars, and black stains where rain runs off the top.
    vec3 rock = mix(vec3(0.66, 0.5, 0.36), vec3(0.86, 0.73, 0.57), smoothstep(0.36, 0.66, fbm(v * vec2(0.045, 0.03) + 17.0)));
    rock = mix(rock, vec3(0.66, 0.41, 0.28), 0.55 * smoothstep(0.48, 0.7, fbm(vec2(v.x * 0.05, v.y * 0.05) + 60.0)));
    rock = mix(rock, vec3(0.93, 0.85, 0.73), 0.5 * smoothstep(0.56, 0.7, fbm(vec2(v.x * 0.08, v.y * 0.04) + 33.0)));
    float streak = fbm(vec2(x * 0.3 + 2.0 * fbm(v * 0.03), v.y * 0.012) + 3.0);
    float run = smoothstep(0.47, 0.66, streak) * smoothstep(1.05, 0.1, down + 0.7 * (noise(vec2(v.x * 0.11, 5.0)) - 0.5));
    rock = mix(rock, vec3(0.2, 0.17, 0.17), 0.68 * run);
    rock *= 0.84 + 0.34 * fbm(v * vec2(0.8, 0.6));
    vec3 color = rock * open * (vec3(0.52, 0.55, 0.62) + vec3(0.86, 0.76, 0.62) * light);
    // Shrubs hold on where the rock leans back.
    float shrub = smoothstep(0.55, 0.66, fbm(v * vec2(0.11, 0.16) + 80.0) + 0.3 * n.y - 0.1) * smoothstep(0.15, 0.7, down);
    color = mix(color, vec3(0.19, 0.27, 0.12) * (0.5 + 1.1 * light), 0.85 * shrub);
    over(o, mix(color, haze, 0.17 + 0.2 * smoothstep(0.5, 1.1, down)), cover);
    // Trees and the palace terraces on the summit.
    float bush = top - 1.2 - 5.5 * noise(vec2(v.x * 0.16, 5.0)) * smoothstep(0.25, 0.6, noise(vec2(v.x * 0.045, 21.0))) - 1.8 * noise(vec2(v.x * 0.7, 1.0));
    float rim = smoothstep(0.8, -0.8, side + 1.0);
    float trees = rim * smoothstep(-0.5, 0.5, v.y - bush) * smoothstep(3.0, 0.5, v.y - top - 3.0 * noise(vec2(v.x * 0.3, 8.0)));
    over(o, mix(jungle(v, 2.3, vec3(0.08, 0.16, 0.08), vec3(0.43, 0.5, 0.22)), haze, 0.13), trees);
  }
  // Forest climbs the fallen rock at its feet.
  float reach = smoothstep(190.0, 60.0, abs(x - 8.0));
  float skirt = 196.0 - 38.0 * reach * (0.55 + 0.75 * noise(vec2(v.x * 0.035, 14.0))) - 4.0 * noise(vec2(v.x * 0.3, 2.0));
  over(o, mix(jungle(v, 3.2, vec3(0.09, 0.2, 0.13), vec3(0.45, 0.57, 0.3)), haze, 0.22), smoothstep(-0.6, 0.6, v.y - skirt));
}
void bridge(inout vec4 o, vec2 v) {
  if (v.x < 425.0 || v.x > 1025.0 || v.y < 187.0) return;
  float bay = mod(v.x - 725.0 + 28.5, 57.0) - 28.5;
  float curve = 219.0;
  float reach = v.y > curve ? abs(bay) : length(vec2(bay, v.y - curve));
  float open = smoothstep(0.7, -0.7, reach - 18.5);
  // The far side of each arch shows the thickness of the wall.
  vec2 back = vec2(bay + 5.0, v.y - curve + 1.0);
  float seen = v.y > curve ? abs(back.x) : length(back);
  float through = smoothstep(0.7, -0.7, seen - 18.5);
  vec2 block = vec2(v.x / 5.0 + 0.5 * mod(floor(v.y / 2.6), 2.0), v.y / 2.6);
  vec2 joint = abs(fract(block) - 0.5);
  float mortar = max(smoothstep(0.4, 0.5, joint.x), smoothstep(0.3, 0.5, joint.y));
  float stain = fbm(vec2(v.x * 0.11, v.y * 0.03));
  vec3 stone = mix(vec3(0.52, 0.41, 0.32), vec3(0.88, 0.74, 0.57), stain * 0.75 + 0.35 * hash(floor(block)));
  stone *= 1.0 - 0.16 * mortar;
  stone *= 1.0 - 0.3 * smoothstep(3.0, 0.0, reach - 18.5) * step(v.y, 240.0) * 0.6;
  stone = mix(stone, vec3(0.34, 0.4, 0.23), 0.6 * smoothstep(0.52, 0.72, fbm(v * 0.05 + 3.0)) * smoothstep(200.0, 262.0, v.y));
  if (v.y < 200.0) stone *= v.y < 191.0 ? 1.14 : 0.98;
  if (v.y > 197.5 && v.y < 200.0) stone *= 0.62;
  stone = mix(stone, haze, 0.1);
  over(o, stone * vec3(0.44, 0.42, 0.45), open * (1.0 - through));
  over(o, stone, 1.0 - open);
}
void main() {
  vec2 v = place();
  vec4 o = vec4(0.0);
  mountains(o, v, 196.0, 104.0, 5.2, vec2(1330.0, 40.0), 0.66);
  mountains(o, v, 206.0, 74.0, 21.7, vec2(404.0, 150.0), 0.34);
  sigiriya(o, v);
  float top = 192.0 - 20.0 * fbm(vec2(v.x * 0.012, 4.0)) - 5.0 * noise(vec2(v.x * 0.2, 1.0));
  vec3 trees = jungle(v, 5.0, vec3(0.1, 0.25, 0.17), vec3(0.48, 0.62, 0.32));
  float mist = 0.3 + 0.3 * smoothstep(0.35, 0.75, fbm(v * vec2(0.008, 0.026) + 7.0));
  over(o, mix(trees, haze, mist), smoothstep(-0.6, 0.6, v.y - top));
  bridge(o, v);
  gl_FragColor = vec4(o.rgb * o.a, o.a);
}`;

/** The hills on both sides, which hide the train as it comes and goes. */
export const nearLand =
  common +
  land +
  `
void main() {
  vec2 v = place();
  vec4 o = vec4(0.0);
  float left = smoothstep(610.0, 300.0, v.x), right = smoothstep(845.0, 1150.0, v.x);
  float rise = max(left, right);
  float top = 268.0 - 158.0 * rise;
  top -= (fbm(vec2(v.x * 0.009, 2.0)) - 0.5) * 60.0 * rise;
  top -= 7.0 * noise(vec2(v.x * 0.13, 6.0)) + 3.0 * noise(vec2(v.x * 0.5, 9.0));
  float drop = v.y - top;
  vec3 trees = jungle(v + 5.0 * vec2(fbm(v * 0.05), fbm(v * 0.05 + 8.0)), 6.2, vec3(0.05, 0.17, 0.11), vec3(0.45, 0.57, 0.25));
  float folds = fbm(v * vec2(0.014, 0.02) + 40.0);
  trees *= 0.6 + 0.8 * smoothstep(0.25, 0.75, folds);
  trees = mix(trees, vec3(0.93, 0.75, 0.42), 0.16 * smoothstep(26.0, 0.0, drop));
  float air = fbm(v * vec2(0.006, 0.022) + 3.0);
  trees = mix(trees, vec3(0.86, 0.89, 0.83), 0.1 + 0.34 * smoothstep(0.42, 0.72, air) * smoothstep(0.0, 40.0, drop));
  over(o, trees, smoothstep(-0.7, 0.7, drop));
  // A thin beach on the far side of the bay.
  float shore = 286.0 + 2.5 * noise(vec2(v.x * 0.02, 3.0));
  vec3 sand = vec3(0.95, 0.83, 0.62) * (0.9 + 0.2 * noise(v * 0.8));
  over(o, sand, smoothstep(-0.8, 0.8, v.y - shore));
  gl_FragColor = vec4(o.rgb * o.a, o.a) * smoothstep(300.0, 298.0, v.y);
}`;

/** The bay: swell, sun on the water, and waves that break, run up the sand and slide back. */
export const sea =
  common +
  `
float swell(vec2 p) {
  return 0.55 * noise(p + vec2(time * 0.22, time * 0.5))
       + 0.3 * noise(p * 2.3 + vec2(-time * 0.4, time * 0.7))
       + 0.15 * noise(p * 5.1 + vec2(time * 0.6, time));
}
float lace(vec2 p) {
  float a = abs(noise(p) - 0.5) * 2.0, b = abs(noise(p * 2.1 + 9.0) - 0.5) * 2.0;
  return 1.0 - smoothstep(0.0, 0.42, min(a, b * 1.15));
}
void main() {
  vec2 v = place();
  if (v.y < 289.0) { gl_FragColor = vec4(0.0); return; }
  float far = 1.0 / (v.y - 268.0);
  vec2 w = vec2((v.x - 720.0) * far * 9.0, far * 900.0);

  // Where the land ends, and how far the last wave has run up it.
  float coast = 447.0 + 11.0 * sin(v.x * 0.0052 + 0.8) + 7.0 * (noise(vec2(v.x * 0.011, 1.0)) - 0.5);
  float beat = time * 0.62 + 1.6 * noise(vec2(v.x * 0.0035, 5.0));
  float run = sin(beat) * 0.5 + 0.5;
  run = run * run * (3.0 - 2.0 * run);
  // Each wave leaves its own edge. It changes while the water is fully out, so no seam shows.
  float turnover = floor((beat + 1.5708) / 6.2832);
  float ragged = run * 9.0 * (noise(vec2(v.x * 0.028, turnover * 3.0)) - 0.5) + 2.5 * (noise(vec2(v.x * 0.11, time * 0.3)) - 0.5);
  float edge = coast + 19.0 * run + ragged - 6.0;
  float reach = coast + 15.0;

  // Sand, darker and shinier where the sea has just been.
  float grain = noise(v * 2.6) * 0.5 + noise(v * 1.1) * 0.5;
  float dunes = fbm(v * vec2(0.018, 0.07));
  vec3 sand = mix(vec3(0.83, 0.67, 0.45), vec3(0.99, 0.88, 0.69), 0.25 + 0.55 * dunes + 0.2 * grain);
  sand *= 1.0 - 0.07 * smoothstep(490.0, 580.0, v.y);
  float wet = 1.0 - smoothstep(reach - 5.0, reach + 7.0 + 5.0 * dunes, v.y);
  vec3 damp = mix(sand * vec3(0.66, 0.6, 0.56), vec3(0.98, 0.83, 0.66), 0.3 * smoothstep(9.0, 0.0, abs(v.y - edge - 5.0)));
  vec3 color = mix(sand, damp, wet);

  float cover = smoothstep(1.2, -1.2, v.y - edge);
  if (cover > 0.0) {
    float depth = clamp((edge - v.y) / 135.0, 0.0, 1.0);
    float e = 0.09;
    float h = swell(w);
    vec2 tilt = vec2(swell(w + vec2(e, 0.0)) - h, swell(w + vec2(0.0, e)) - h) / e;
    // Far ripples are too small to see one by one.
    float calm = mix(0.22, 1.0, smoothstep(291.0, 352.0, v.y));
    tilt *= calm;
    h = mix(0.5, h, calm);
    vec3 water = mix(vec3(0.5, 0.86, 0.8), vec3(0.1, 0.62, 0.64), smoothstep(0.02, 0.3, depth));
    water = mix(water, vec3(0.03, 0.38, 0.47), smoothstep(0.25, 0.85, depth));
    water *= 0.86 + 0.34 * h - 0.16 * tilt.y;
    // Sky on the flat distant water, and the hills' green under the far shore.
    float skim = smoothstep(0.35, 1.0, depth);
    water = mix(water, vec3(0.97, 0.84, 0.7), skim * clamp(0.34 + 0.5 * tilt.y + 0.25 * h, 0.0, 0.62));
    float side = smoothstep(150.0, 480.0, abs(v.x - 740.0));
    float shade = smoothstep(302.0 + 42.0 * side + 14.0 * tilt.x, 289.0, v.y);
    water = mix(water, vec3(0.07, 0.24, 0.18), 0.62 * shade * (0.55 + 0.45 * side));
    // Sunlight breaking up on the ripples.
    float path = exp(-pow((v.x - 775.0 + 30.0 * tilt.x) / (34.0 + (v.y - 289.0) * 1.05), 2.0));
    float spark = smoothstep(0.62, 0.86, noise(vec2(v.x * 0.16, v.y * 0.62 - time * 1.5) + tilt * 0.7));
    float spark2 = smoothstep(0.7, 0.9, noise(vec2(v.x * 0.31 + time * 0.8, v.y * 1.2)));
    water += vec3(1.0, 0.8, 0.5) * path * (0.12 + 0.62 * spark + 0.4 * spark2) * smoothstep(0.03, 0.3, depth);
    // Clear shallows show the sand.
    water = mix(water, sand * vec3(0.78, 0.97, 0.9), 0.62 * smoothstep(0.16, 0.0, depth));

    // Three waves roll in, steepen and break.
    float foam = 0.0;
    for (int i = 0; i < 3; i++) {
      float turn = time * 0.075 + float(i) / 3.0;
      float t = fract(turn), id = floor(turn) + float(i) * 17.0;
      float bend = 16.0 * (noise(vec2(v.x * 0.006 + id * 3.1, id)) - 0.5) + 4.0 * (noise(vec2(v.x * 0.03, id + 4.0)) - 0.5);
      float line = mix(352.0, coast - 2.0, pow(t, 1.25)) + bend * (0.4 + t);
      float tall = 2.0 + 9.0 * t;
      float d = v.y - line;
      float along = smoothstep(0.2, 0.55, noise(vec2(v.x * 0.0075 + id * 1.7, id * 2.0)) + 0.55 * t);
      float life = smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.9, t) * along;
      // The face is dark and glassy, the back catches the light.
      water = mix(water, vec3(0.04, 0.46, 0.48), 0.5 * life * smoothstep(tall, 0.0, abs(d - tall * 0.75)));
      water += vec3(0.16, 0.17, 0.13) * life * smoothstep(tall, 0.0, abs(d + tall * 0.7));
      float crest = smoothstep(1.4 + 2.6 * t, 0.0, abs(d + 0.6 * tall * (noise(vec2(v.x * 0.09, time * 0.5 + id)) - 0.5)));
      float broken = smoothstep(0.4, 0.75, t);
      foam += life * crest * (0.35 + 0.75 * broken);
      float trail = smoothstep(-26.0 * t - 4.0, 0.0, d) * step(d, 0.0);
      foam += life * broken * trail * 0.75 * lace(vec2(v.x * 0.055, v.y * 0.15 + time * 0.12) + id);
    }
    // The thin sheet that runs up the beach.
    float sheet = smoothstep(27.0, 0.0, edge - v.y);
    foam += sheet * 0.72 * lace(vec2(v.x * 0.05, v.y * 0.12 - run * 1.1));
    foam += smoothstep(3.6, 0.4, edge - v.y) * (0.65 + 0.35 * noise(vec2(v.x * 0.2, time)));
    water = mix(water, vec3(1.0, 0.985, 0.95), clamp(foam, 0.0, 0.96));
    color = mix(color, water, cover);
  }
  float show = smoothstep(289.0, 291.0, v.y);
  gl_FragColor = vec4(color * show, show);
}`;

/** Thin high cloud, warmer near the horizon. */
export const sky =
  common +
  `
void main() {
  vec2 v = gl_FragCoord.xy / size.y;
  vec2 p = vec2(v.x * 1.5, v.y * 4.2);
  float curl = fbm(p * 0.9 + 4.0);
  float body = fbm(p + vec2(curl * 1.3, curl * 0.5));
  float wisp = fbm(vec2(v.x * 2.2 + curl, v.y * 15.0) + 30.0);
  float cloud = smoothstep(0.47, 0.8, body * 0.72 + wisp * 0.32);
  cloud *= smoothstep(0.3, 0.55, v.y);
  float light = smoothstep(0.35, 0.75, fbm(p * 1.6 + vec2(0.2, -0.5)));
  vec3 color = mix(vec3(0.96, 0.9, 0.87), vec3(1.0), light);
  gl_FragColor = vec4(color, 1.0) * cloud * 0.85;
}`;
