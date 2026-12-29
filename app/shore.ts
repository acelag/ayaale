import { grain } from "./painter";

/** The still picture, footer-beach.webp, is this shore at 20 seconds. */
export const shoreWidth = 2400;
export const shoreHeight = 300;

/** A shore seen from above. Sand fades in at the top, and the sea ends in the footer's green. */
export const shore =
  `
precision highp float;
uniform vec2 size;
uniform float time;
` +
  grain +
  `
float lace(vec2 p) {
  p += 1.6 * vec2(fbm(p * 0.6), fbm(p * 0.6 + 7.0));
  float a = abs(noise(p) - 0.5) * 2.0, b = abs(noise(p * 2.1 + 9.0) - 0.5) * 2.0;
  return 1.0 - smoothstep(0.0, 0.36, min(a, b * 1.15));
}
void main() {
  vec2 v = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) * 300.0 / size.y;
  float coast = 116.0 + 17.0 * sin(v.x * 0.0041 + 0.6) + 9.0 * sin(v.x * 0.0093 + 2.0)
              + 16.0 * (fbm(vec2(v.x * 0.009, 1.0)) - 0.5);

  // The water's edge slides up the sand and back, not everywhere at once.
  float run = 0.5 + 0.5 * sin(time * 0.62 + 5.0 * noise(vec2(v.x * 0.0028, 5.0)));
  run = run * run * (3.0 - 2.0 * run);
  float ragged = 9.0 * (noise(vec2(v.x * 0.03, 3.0)) - 0.5)
               + 4.0 * (noise(vec2(v.x * 0.11, time * 0.25)) - 0.5);
  float edge = coast + ragged - 15.0 * run;

  // Sand stays dark as far up as the waves reach.
  float dunes = fbm(v * vec2(0.007, 0.02));
  vec3 sand = mix(vec3(0.86, 0.72, 0.52), vec3(0.99, 0.91, 0.76),
                  0.3 + 0.55 * dunes + 0.08 * (noise(v * 0.9) + noise(v * 0.37)));
  float reach = coast - 25.0 + 12.0 * (fbm(vec2(v.x * 0.006, 9.0)) - 0.5);
  vec3 color = mix(sand, sand * vec3(0.74, 0.67, 0.6), smoothstep(reach - 5.0, reach + 6.0, v.y));

  float d = v.y - edge;
  float cover = smoothstep(-1.2, 1.2, d);
  if (cover > 0.0) {
    float depth = clamp(d / 165.0, 0.0, 1.0);
    float slow = fbm(v * vec2(0.018, 0.034) + vec2(time * 0.05, time * 0.11));
    float fine = fbm(v * vec2(0.05, 0.11) + vec2(-time * 0.09, time * 0.22) + 3.0);
    vec3 water = mix(vec3(0.55, 0.87, 0.81), vec3(0.13, 0.63, 0.62), smoothstep(0.0, 0.28, depth));
    water = mix(water, vec3(0.035, 0.4, 0.42), smoothstep(0.22, 0.62, depth));
    water *= 0.8 + 0.26 * slow + 0.22 * fine;
    // Clear shallows show the sand.
    water = mix(water, sand * vec3(0.8, 0.97, 0.9), 0.6 * smoothstep(0.14, 0.0, depth));
    water += vec3(0.5, 0.5, 0.42) * pow(clamp(fine * 1.45 - 0.28, 0.0, 1.0), 6.0) * (1.0 - depth);
    float foam = smoothstep(5.0, 0.5, d) * 0.95
               + smoothstep(26.0, 0.0, d) * 0.72 * lace(v * vec2(0.04, 0.06) + vec2(0.0, 0.8 * run));

    // Three waves roll in, break and melt into the edge.
    for (int i = 0; i < 3; i++) {
      float turn = time * 0.055 + float(i) / 3.0;
      float t = fract(turn), id = mod(floor(turn), 50.0) + float(i) * 17.0;
      float line = coast + mix(118.0, 0.0, t) + 40.0 * (fbm(vec2(v.x * 0.0046 + id * 3.1, id)) - 0.5)
                 + (4.0 + 5.0 * t) * (noise(vec2(v.x * 0.032, id + time * 0.15)) - 0.5)
                 + 5.0 * (noise(vec2(v.x * 0.1, id + time * 0.3)) - 0.5);
      float along = smoothstep(0.38, 0.56, fbm(vec2(v.x * 0.0042 + id * 1.7, id + 4.0)) + 0.08 * t);
      // Crests thicken and thin along their length.
      float crest = 1.2 + 3.4 * t * noise(vec2(v.x * 0.05, id + time * 0.2));
      float life = along * smoothstep(0.0, 0.25, t) * smoothstep(1.0, 0.86, t);
      float e = v.y - line;
      water *= 1.0 - 0.2 * life * smoothstep(13.0, 0.0, abs(e + 8.0)) * step(e, 0.0);
      float trail = smoothstep(26.0, 0.0, e) * step(0.0, e) * smoothstep(0.2, 0.6, t);
      foam += life * (0.55 + 0.4 * t)
            * (smoothstep(crest + 1.2, 0.3, abs(e)) + 0.8 * trail * lace(v * vec2(0.045, 0.07) + id));
    }
    water = mix(water, vec3(1.0, 0.99, 0.96), clamp(foam, 0.0, 0.95));
    color = mix(color, water, cover);
  }
  color = mix(color, vec3(12.0, 64.0, 55.0) / 255.0,
              smoothstep(188.0, 288.0, v.y + 16.0 * (fbm(v * 0.012) - 0.5)));
  float show = smoothstep(2.0, 66.0, v.y + 18.0 * (fbm(v * 0.011 + 4.0) - 0.5));
  gl_FragColor = vec4(color * show, show);
}`;
