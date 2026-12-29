// The palms and the boat are painted once, leaf by leaf, then only moved.
type Paper = CanvasRenderingContext2D;

/** The same "random" numbers every time, so the trees don't change between visits. */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A palm's picture in its own units: the foot of the trunk is at 150, 296. */
export const palmBox = { width: 320, height: 306, x: 150, y: 296 };

function trunkAt(t: number) {
  const u = 1 - t;
  return { x: 2 * u * t * -9 + t * t * 27, y: 2 * u * t * -92 + t * t * -172 };
}

function trunk(c: Paper, random: () => number) {
  const steps = 260;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const p = trunkAt(t);
    // Old leaf scars ring the trunk, closer together near the top.
    const ring = (t * 44 + 5 * t * t + 0.12 * Math.sin(i)) % 1;
    const half = mix(6.4, 3.5, Math.pow(t, 0.7)) + 6 * Math.pow(1 - t, 16) + (ring < 0.2 ? 0.5 : 0);
    const shade = (ring < 0.16 ? 0.62 : mix(1.08, 0.9, ring)) * (0.93 + random() * 0.14);
    const tone = (r: number, g: number, b: number) =>
      `rgb(${Math.round(r * shade)} ${Math.round(g * shade)} ${Math.round(b * shade)})`;
    const fill = c.createLinearGradient(p.x - half, 0, p.x + half, 0);
    fill.addColorStop(0, tone(58, 47, 40));
    fill.addColorStop(0.3, tone(98, 82, 68));
    fill.addColorStop(0.68, tone(158, 136, 110));
    fill.addColorStop(0.9, tone(196, 166, 126));
    fill.addColorStop(1, tone(120, 98, 76));
    c.fillStyle = fill;
    c.fillRect(p.x - half, p.y - 0.9, half * 2, 1.8);
  }
}

type Frond = { angle: number; length: number; light: number; dry?: number; flat: number };

function frond(c: Paper, random: () => number, { angle, length, light, dry = 0, flat }: Frond) {
  const parts = 46;
  const step = length / parts;
  let x = 0;
  let y = 0;
  let way = (angle * Math.PI) / 180;
  const stem: { x: number; y: number; way: number }[] = [];
  for (let i = 0; i <= parts; i++) {
    stem.push({ x, y, way });
    // Its own weight bends it, more and more towards the tip.
    way += Math.cos(way) * (0.012 + 0.05 * (i / parts)) * (1 + dry);
    x += Math.cos(way) * step;
    y += Math.sin(way) * step;
  }
  for (const side of [-1, 1]) {
    for (let i = 4; i <= parts; i++) {
      for (let twin = 0; twin < 2; twin++) {
        const t = Math.min(1, (i + twin * 0.5) / parts);
        const p = stem[i];
        const size =
          length *
          0.37 *
          Math.pow(Math.sin(Math.PI * (0.16 + 0.76 * t)), 0.8) *
          (0.82 + random() * 0.3) *
          (side < 0 ? flat : 1);
        const open = mix(1.15, 0.42, t) + (random() - 0.5) * 0.2;
        const out = p.way + side * open;
        const midX = p.x + Math.cos(out) * size * 0.5;
        const midY = p.y + Math.sin(out) * size * 0.5;
        const tipX = p.x + Math.cos(out) * size * 0.84;
        const tipY = p.y + Math.sin(out) * size * 0.68 + size * (0.34 + dry * 0.3);
        // Leaves that face up catch the sun. Hanging ones are darker, and glow a little at the tip.
        const up = 0.5 - 0.5 * Math.sin(out);
        const bright = Math.max(0.05, light * (0.5 + 0.75 * up) + (random() - 0.5) * 0.16);
        const hue = mix(mix(128, 74, bright), 36, dry);
        const fill = c.createLinearGradient(p.x, p.y, tipX, tipY);
        const lit = mix(11, 47, bright);
        fill.addColorStop(0, `hsl(${hue} ${mix(46, 40, dry)}% ${lit}%)`);
        fill.addColorStop(1, `hsl(${hue - 8} ${mix(44, 38, dry)}% ${lit * 1.22}%)`);
        c.fillStyle = fill;
        const wide = 0.95 * (length / 90);
        const nx = -Math.sin(out) * wide;
        const ny = Math.cos(out) * wide;
        c.beginPath();
        c.moveTo(p.x - nx * 0.5, p.y - ny * 0.5);
        c.quadraticCurveTo(midX - nx, midY - ny, tipX, tipY);
        c.quadraticCurveTo(midX + nx, midY + ny, p.x + nx * 0.5, p.y + ny * 0.5);
        c.fill();
      }
    }
  }
  c.strokeStyle = dry ? "#8d6c40" : `hsl(66 38% ${mix(24, 50, light)}%)`;
  c.lineCap = "round";
  for (let i = 1; i <= parts; i++) {
    c.lineWidth = mix(2.3, 0.4, i / parts);
    c.beginPath();
    c.moveTo(stem[i - 1].x, stem[i - 1].y);
    c.lineTo(stem[i].x, stem[i].y);
    c.stroke();
  }
}

export function paintPalm(c: Paper, seed: number) {
  const random = dice(seed);
  c.translate(palmBox.x, palmBox.y);
  trunk(c, random);
  // Grass around the foot.
  for (let i = 0; i < 46; i++) {
    const x = (random() - 0.5) * 34;
    const tall = 5 + random() * 11;
    c.strokeStyle = `hsl(${70 + random() * 30} 38% ${20 + random() * 24}%)`;
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(x, 3);
    c.quadraticCurveTo(x, -tall * 0.6, x + (random() - 0.5) * 14, -tall);
    c.stroke();
  }
  const top = trunkAt(1);
  c.translate(top.x, top.y);
  const many = (list: number[], light: number, length: number, flat: number, dry = 0) => {
    for (const angle of list)
      frond(c, random, {
        angle: angle + (random() - 0.5) * 13,
        length: length * (0.88 + random() * 0.24),
        light: light * (0.85 + random() * 0.3),
        flat,
        dry,
      });
  };
  // From the back of the crown to the front.
  many([-160, -28], 0.12, 92, 0.8);
  many([172, 14], 0.1, 74, 0.7, 0.85);
  many([-138, -112, -78, -50], 0.24, 96, 0.85);
  many([-186, 4], 0.3, 100, 0.8);
  for (const [x, y, r] of [
    [-6, 6, 5],
    [4, 8, 5.4],
    [-1, 11, 5],
    [9, 4, 4.4],
  ]) {
    const nut = c.createRadialGradient(x + 1.6, y - 2, 0.4, x, y, r);
    nut.addColorStop(0, "#c3b558");
    nut.addColorStop(0.55, "#6f7a2e");
    nut.addColorStop(1, "#2c3413");
    c.fillStyle = nut;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  many([-172, -148, -96, -62, -34, -10], 0.52, 98, 0.62);
  many([-124, -82, -46], 0.78, 80, 0.5);
}

/** The boat's picture. The waterline is at 92. */
export const boatBox = { width: 150, height: 150, x: 72, y: 92 };

/** An oruwa, the narrow outrigger that Sri Lankan fishers sail, with its square tan sail. */
export function paintBoat(c: Paper) {
  const random = dice(7);
  c.translate(boatBox.x, boatBox.y);
  c.lineCap = "round";
  const line = (color: string, width: number, points: number[]) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    if (points.length === 6) c.quadraticCurveTo(points[2], points[3], points[4], points[5]);
    else c.lineTo(points[2], points[3]);
    c.stroke();
  };
  // Two bamboo spars hold the sail by its corners.
  line("#5d4630", 1.5, [-3, -4, -25, -80]);
  line("#75583a", 1.6, [3, -4, 33, -76]);
  const sail = new Path2D(
    "M-24-78C-6-73 14-73 32-75 36-52 32-34 25-15 11-11-4-10-17-12-14-34-17-56-24-78Z",
  );
  c.save();
  c.clip(sail);
  const cloth = c.createLinearGradient(-26, -50, 36, -36);
  cloth.addColorStop(0, "#a8703f");
  cloth.addColorStop(0.35, "#d8a066");
  cloth.addColorStop(0.7, "#f3cd94");
  cloth.addColorStop(1, "#c08a54");
  c.fillStyle = cloth;
  c.fillRect(-40, -90, 90, 90);
  // Sewn strips, folds and old stains.
  for (let i = 0; i < 6; i++) {
    const x = -16 + i * 9;
    line("#7d4f2c55", 0.7, [x - 5, -80, x + 6, -45, x, -8]);
  }
  for (let i = 0; i < 26; i++) {
    const x = -28 + random() * 64;
    const y = -80 + random() * 70;
    line(random() > 0.5 ? "#fff0cf22" : "#6a3f2222", 1.5 + random() * 4, [
      x,
      y,
      x + 3,
      y + 9,
      x + 1,
      y + 20,
    ]);
  }
  const low = c.createLinearGradient(0, -32, 0, -8);
  low.addColorStop(0, "#5a341c00");
  low.addColorStop(1, "#5a341c88");
  c.fillStyle = low;
  c.fillRect(-40, -40, 90, 40);
  c.restore();
  c.strokeStyle = "#8a5a33";
  c.lineWidth = 0.8;
  c.stroke(sail);
  line("#4b392a", 0.5, [-25, -80, -34, -40, -44, -7]);
  line("#4b392a", 0.5, [33, -76, 42, -40, 49, -8]);

  // Two fishers: one steering, one by the sail.
  const person = (x: number, lean: number, shirt: string, wrap: string) => {
    c.fillStyle = wrap;
    c.fill(new Path2D(`M${x - 2.6}-5L${x - 1.8 + lean}-11H${x + 2 + lean}L${x + 2.8}-5Z`));
    c.fillStyle = shirt;
    c.fill(
      new Path2D(
        `M${x - 2.1 + lean}-10.5L${x - 2.3 + lean * 1.6}-17.5Q${x + lean * 1.7}-19 ${x + 2.4 + lean * 1.6}-17.5L${x + 2.1 + lean}-10.5Z`,
      ),
    );
    c.fillStyle = "#4a2d1e";
    c.beginPath();
    c.arc(x + lean * 1.9, -20.6, 1.9, 0, Math.PI * 2);
    c.fill();
  };
  person(-36, 0.6, "#e9e2d2", "#2f5f7c");
  line("#5a4028", 1, [-34, -14, -50, 4]);
  person(21, -0.5, "#b4483a", "#e2d6b8");

  // A slim, high-sided hull with planks sewn above the log.
  const hull = new Path2D(
    "M-59-10C-52-5.5-42-4.5-30-4.5H34C46-4.5 54-7 62-12.5 59-3 53 3.5 45 5H-42C-51 3.5-57-2-59-10Z",
  );
  const wood = c.createLinearGradient(0, -10, 0, 5);
  wood.addColorStop(0, "#9b6a41");
  wood.addColorStop(0.4, "#6d4428");
  wood.addColorStop(1, "#2b1a11");
  c.fillStyle = wood;
  c.fill(hull);
  c.save();
  c.clip(hull);
  line("#3a2416", 0.8, [-60, -1.5, 0, 1, 62, -3]);
  for (let x = -54; x < 58; x += 4.2) line("#d3a97155", 0.5, [x, -2.6, x + 1, 0.8]);
  c.restore();
  line("#d9a66e", 0.9, [-59, -10, -46, -4.5, -30, -4.5]);
  line("#d9a66e", 0.9, [-30, -4.5, 34, -4.5]);
  line("#d9a66e", 0.9, [34, -4.5, 50, -5, 62, -12.5]);

  // Curved booms out to the float.
  line("#8d6a44", 1.4, [-21, -5, -17, -3, -14, 9]);
  line("#8d6a44", 1.4, [23, -5, 27, -3, 29, 9]);
  c.fillStyle = "#5e4229";
  c.fill(
    new Path2D(
      "M-33 9.5C-28 7.5-20 7.5-8 7.7H34C41 7.6 46 8 50 9.8 45 11.8 40 12 34 12H-20C-27 12-31 11-33 9.5Z",
    ),
  );
  line("#c39a68", 0.7, [-30, 8.6, 10, 7.6, 47, 8.9]);
  // Foam where hull and float meet the water.
  for (const [from, to, y] of [
    [-55, 58, 5],
    [-36, 53, 12],
  ])
    for (let x = from; x < to; x += 2.6)
      line(`rgb(255 255 250 / ${0.18 + random() * 0.45})`, 0.9, [
        x,
        y + random(),
        x + 2 + random() * 3,
        y + random(),
      ]);
}

/** The boat upside down in broken strips, the way moving water shows it. */
export function paintReflection(c: Paper, boat: HTMLCanvasElement, unit: number) {
  const random = dice(3);
  const strip = 1.6;
  const deep = 62;
  for (let y = 0; y < deep; y += strip) {
    // Reflections of tall things look shorter on choppy water.
    const from = (boatBox.y + 4 - y * 1.35) * unit;
    if (from < 0) break;
    c.globalAlpha = 0.92 * Math.pow(1 - y / deep, 0.9) * (0.5 + random() * 0.5);
    const shift = Math.sin(y * 0.9) * (0.6 + y * 0.05) + (random() - 0.5) * (1 + y * 0.09);
    c.drawImage(boat, 0, from, boat.width, strip * unit, shift, y, boatBox.width, strip);
  }
}

/** The Lotus Tower's picture. The foot of the tower is at 30, 186. */
export const towerBox = { width: 60, height: 190, x: 30, y: 186 };

export function paintTower(c: Paper) {
  c.translate(towerBox.x, towerBox.y);
  const random = dice(5);
  // The shaft is a slim concrete tube that widens at the foot and under the flower.
  for (let i = 0; i < 208; i++) {
    const y = -i * 0.5;
    const t = i / 207;
    const half = 2.7 + 4.4 * Math.pow(1 - t, 3.2) + 2.6 * Math.pow(t, 16);
    // Joints between the rings of concrete, and a small window here and there.
    const dim = (i % 11 === 0 ? 0.9 : 1) * (0.985 + random() * 0.03);
    const tone = (r: number, g: number, b: number) =>
      `rgb(${Math.round(r * dim)} ${Math.round(g * dim)} ${Math.round(b * dim)})`;
    const fill = c.createLinearGradient(-half, 0, half, 0);
    fill.addColorStop(0, tone(92, 112, 110));
    fill.addColorStop(0.22, tone(118, 139, 133));
    fill.addColorStop(0.62, tone(196, 205, 190));
    fill.addColorStop(0.84, tone(240, 236, 214));
    fill.addColorStop(1, tone(172, 178, 162));
    c.fillStyle = fill;
    c.fillRect(-half, y - 0.6, half * 2, 1.1);
  }
  c.fillStyle = "#4b5f6466";
  for (let y = -12; y > -96; y -= 5.5) c.fillRect(-0.3, y, 0.6, 2.2);
  for (const side of [-1, 1]) {
    c.strokeStyle = side < 0 ? "#5a737055" : "#fffbe88c";
    c.lineWidth = 0.35;
    c.beginPath();
    c.moveTo(side * 3.6, 0);
    c.quadraticCurveTo(side * 1.4, -40, side * 1.5, -100);
    c.stroke();
  }

  // Mast: a lattice, then a thin pole in red and white.
  const mast = c.createLinearGradient(-1.4, 0, 1.4, 0);
  mast.addColorStop(0, "#6f7f82");
  mast.addColorStop(0.7, "#e5e6dc");
  mast.addColorStop(1, "#a2aaa6");
  c.fillStyle = mast;
  c.fillRect(-1.3, -156, 2.6, 14);
  c.fillRect(-0.85, -164, 1.7, 9);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 ? "#eeece2" : "#c4533f";
    c.fillRect(-0.45, -166 - i * 2.6, 0.9, 2.6);
  }
  c.fillStyle = "#5e6e7299";
  for (let y = -155; y < -143; y += 1.7) c.fillRect(-1.3, y, 2.6, 0.4);
  c.fillStyle = "#8d9a98";
  c.fillRect(-2.1, -156.4, 4.2, 0.8);
  c.fillRect(-1.5, -164.4, 3, 0.6);

  // One petal: its foot, its tip and how wide it is. Light falls from the right.
  const petal = (
    foot: number,
    tip: number,
    wide: number,
    low: number,
    high: number,
    front: number,
  ) => {
    const shape = new Path2D();
    const belly = low + (high - low) * 0.5;
    const middle = foot + (tip - foot) * 0.75;
    shape.moveTo(foot, low);
    shape.bezierCurveTo(foot - wide * 0.75, low - 3, middle - wide, belly, tip, high);
    shape.bezierCurveTo(middle + wide * 0.94, belly, foot + wide * 0.75, low - 3, foot, low);
    const lit = Math.max(0, Math.min(1, 0.46 + tip / 46));
    const shade = (hue: number, full: number, light: number) =>
      `hsl(${hue} ${full}% ${light * (0.62 + 0.5 * lit) * front}%)`;
    const fill = c.createLinearGradient(tip - wide * 0.5, high, foot + wide * 0.4, low);
    fill.addColorStop(0, shade(334, 58, 80));
    fill.addColorStop(0.3, shade(326, 48, 65));
    fill.addColorStop(0.7, shade(315, 42, 48));
    fill.addColorStop(1, shade(296, 34, 36));
    c.fillStyle = fill;
    c.fill(shape);
    c.save();
    c.clip(shape);
    // A curved panel: dark on the left, bright on the right, with seams between the sheets.
    const curve = c.createLinearGradient(middle - wide * 0.8, 0, middle + wide * 0.8, 0);
    curve.addColorStop(0, "#3c164466");
    curve.addColorStop(0.45, "#3c164400");
    curve.addColorStop(0.78, "#ffe9dc55");
    curve.addColorStop(1, "#5a204a44");
    c.fillStyle = curve;
    c.fillRect(-30, -160, 60, 80);
    c.lineWidth = 0.22;
    c.strokeStyle = "#4a1c4a55";
    for (let y = low - 3; y > high; y -= 2.7) {
      c.beginPath();
      c.moveTo(middle - wide, y - 0.8);
      c.quadraticCurveTo(middle, y + 1, middle + wide, y - 0.8);
      c.stroke();
    }
    c.strokeStyle = "#ffe3ee66";
    c.lineWidth = 0.35;
    c.beginPath();
    c.moveTo(foot, low);
    c.quadraticCurveTo(middle, belly, tip, high);
    c.stroke();
    c.restore();
    c.strokeStyle = "#ffe6ea8c";
    c.lineWidth = 0.4;
    c.stroke(shape);
  };
  for (const x of [-14, -7, 0, 7, 14]) petal(x * 0.3, x, 9, -103, -149 + Math.abs(x) * 0.15, 0.66);
  // The glass floors, with the viewing deck at the top.
  const glass = new Path2D("M-8-104C-13-112-15.5-124-14.5-139H14.5C15.5-124 13-112 8-104Z");
  const pane = c.createLinearGradient(-15, 0, 15, 0);
  pane.addColorStop(0, "#2b3548");
  pane.addColorStop(0.5, "#56708a");
  pane.addColorStop(0.8, "#e6d9bd");
  pane.addColorStop(1, "#6b7486");
  c.fillStyle = pane;
  c.fill(glass);
  c.save();
  c.clip(glass);
  for (let y = -138; y < -104; y += 3.4) {
    c.fillStyle = "#e9dfdca6";
    c.fillRect(-20, y, 40, 0.8);
  }
  c.fillStyle = "#26324866";
  for (let x = -14; x < 15; x += 2.3) c.fillRect(x, -140, 0.35, 40);
  c.restore();
  const roof = c.createLinearGradient(-14, 0, 14, 0);
  roof.addColorStop(0, "#77647c");
  roof.addColorStop(0.75, "#efd9d6");
  roof.addColorStop(1, "#a98a9c");
  c.fillStyle = roof;
  c.fill(new Path2D("M-14.8-138.5C-11-143-5-144.5 0-144.5S11-143 14.8-138.5Z"));
  // Two rings of broad petals in front, the outer one shorter and more open.
  for (const x of [-17, 17, 0, -9, 9])
    petal(x * 0.34, x, 9.4, -100.5, -145 + Math.abs(x) * 0.16, 0.92);
  for (const x of [-20.5, 20.5, -12.8, 12.8, -4.5, 4.5])
    petal(x * 0.3, x, 8, -98.5, -126 - Math.abs(x) * 0.2, 1.06);
  const collar = c.createLinearGradient(-6, 0, 6, 0);
  collar.addColorStop(0, "#5f7672");
  collar.addColorStop(0.75, "#eae8d4");
  collar.addColorStop(1, "#9fac9f");
  c.fillStyle = collar;
  c.fill(new Path2D("M-5.6-102C-3-99.5 3-99.5 5.6-102L4.4-97.5H-4.4Z"));

  // Morning air: thicker towards the ground.
  c.globalCompositeOperation = "source-atop";
  const air = c.createLinearGradient(0, -175, 0, 0);
  air.addColorStop(0, "#f6e6d022");
  air.addColorStop(0.55, "#f3e6d338");
  air.addColorStop(1, "#efe6d6a0");
  c.fillStyle = air;
  c.fillRect(-30, -186, 60, 190);
}

/** The train's picture, in units of its own. The rails are at 38. */
export const trainBox = { width: 366, height: 44, x: 8, y: 38 };

export function paintTrain(c: Paper) {
  const random = dice(17);
  c.translate(trainBox.x, trainBox.y);
  const box = (
    color: string | CanvasGradient,
    x: number,
    y: number,
    w: number,
    h: number,
    r = 0,
  ) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const down = (from: number, to: number, stops: [number, string][]) => {
    const fill = c.createLinearGradient(0, from, 0, to);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    return fill;
  };
  const paint = down(-31, -6.5, [
    [0, "#7fb2dc"],
    [0.1, "#3f80bf"],
    [0.36, "#20599a"],
    [0.72, "#1a4a86"],
    [1, "#10305c"],
  ]);
  const cream = down(-31, -6.5, [
    [0, "#fffdf2"],
    [0.6, "#eee6d2"],
    [1, "#bdb29c"],
  ]);
  const roof = down(-35.5, -30, [
    [0, "#d9dcd6"],
    [0.4, "#a3abad"],
    [1, "#5b666c"],
  ]);
  const glass = down(-26, -16.5, [
    [0, "#d8e6e8"],
    [0.3, "#7f9cac"],
    [0.55, "#33495a"],
    [1, "#1b2934"],
  ]);

  const bogie = (x: number) => {
    for (const wheel of [x - 6, x + 6]) {
      const steel = c.createRadialGradient(wheel + 0.8, -4.2, 0.3, wheel, -3.4, 3.5);
      steel.addColorStop(0, "#a9a49b");
      steel.addColorStop(0.4, "#5c5a57");
      steel.addColorStop(0.8, "#2e2f31");
      steel.addColorStop(1, "#8f8b84");
      c.fillStyle = steel;
      c.beginPath();
      c.arc(wheel, -3.4, 3.4, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#35383b";
    c.fill(
      new Path2D(
        `M${x - 10}-5.5L${x - 7}-6.8H${x + 7}L${x + 10}-5.5V-3.8H${x + 7}L${x + 4}-2.8H${x - 4}L${x - 7}-3.8H${x - 10}Z`,
      ),
    );
    for (const spring of [x - 2.4, x, x + 2.4]) box("#75746f", spring - 0.7, -6.4, 1.4, 3.2, 0.3);
    for (const end of [x - 6, x + 6]) box("#8a8780", end - 1.1, -4.6, 2.2, 1.9, 0.5);
  };
  const under = (from: number, to: number) => {
    box("#23282c", from, -8, to - from, 2.4);
    const tank = down(-7, -2.4, [
      [0, "#6b7072"],
      [0.35, "#44494c"],
      [1, "#1d2022"],
    ]);
    for (let x = from + 25; x < to - 30; x += 9.5)
      box(tank, x, -6.6, 6 + random() * 2.6, 3 + random() * 1.4, 0.7);
  };
  /** Someone at a window: only a head and shoulders show. */
  const rider = (x: number, shirt: string) => {
    c.fillStyle = "#3a2419";
    c.beginPath();
    c.arc(x, -20.4, 1.1, 0, Math.PI * 2);
    c.fill();
    box(shirt, x - 1.6, -19.2, 3.2, 2.6, 0.9);
  };
  const shirts = ["#d9c9a6", "#b1543f", "#e9e4d6", "#4f7f86", "#c98a3c"];
  const pane = (x: number, w: number) => {
    box("#dfe3df", x - 0.55, -26.5, w + 1.1, 10.4, 1.3);
    box(glass, x, -26, w, 9.4, 0.9);
    c.save();
    c.beginPath();
    c.roundRect(x, -26, w, 9.4, 0.9);
    c.clip();
    if (random() > 0.35) rider(x + w * (0.25 + random() * 0.5), shirts[Math.floor(random() * 5)]);
    // The sky slides across the glass, and the top part tilts open.
    c.fillStyle = "#fff6dc3d";
    c.fill(new Path2D(`M${x + w * 0.45}-26H${x + w * 0.9}L${x + w * 0.4}-16H${x}Z`));
    box("#e7ebe6", x, -23.2, w, 0.45);
    c.restore();
  };
  const door = (x: number, open: boolean, shirt = "#d9583f") => {
    box("#0e2747", x - 0.4, -27.6, 6.8, 20.8, 0.8);
    if (open) {
      box("#17130f", x, -27, 6, 19.8, 0.4);
      // Leaning out of the door is half the fun of the hill line.
      box("#26394f", x + 1.6, -13.4, 2.6, 5.8, 0.6);
      box(shirt, x + 1.3, -19.4, 3.4, 6.4, 1);
      c.strokeStyle = "#5a3524";
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(x + 4.2, -18.4);
      c.lineTo(x + 6.6, -20.4);
      c.stroke();
      c.fillStyle = "#4a2d1f";
      c.beginPath();
      c.arc(x + 3.4, -21, 1.35, 0, Math.PI * 2);
      c.fill();
    } else {
      box(paint, x, -27, 6, 19.8, 0.4);
      box(glass, x + 1.2, -25.4, 3.6, 7.6, 0.7);
    }
    box("#e9d9a4", x - 0.9, -22, 0.4, 11, 0.2);
    box("#e9d9a4", x + 6.5, -22, 0.4, 11, 0.2);
    box("#4d5254", x - 0.2, -6.6, 6.4, 0.8);
  };
  /** Stripes, seams, dust and shine that every car shares. */
  const finish = (body: Path2D, length: number) => {
    c.save();
    c.clip(body);
    box(cream, -2, -14.6, length + 8, 2.1);
    box("#e0a63a", -2, -12.1, length + 8, 0.6);
    box("#ffffff59", -2, -30.6, length + 8, 0.5);
    c.fillStyle = "#0a234530";
    for (let x = 9.3; x < length; x += 10.4) c.fillRect(x, -31, 0.25, 25);
    box(
      down(-13, -6, [
        [0, "#8a6f4c00"],
        [1, "#8a6f4c70"],
      ]),
      -2,
      -13,
      length + 8,
      7,
    );
    for (let i = 0; i < 40; i++) {
      c.fillStyle = random() > 0.5 ? "#ffffff0f" : "#0000001a";
      c.fillRect(random() * length, -31 + random() * 12, 0.4 + random(), 4 + random() * 14);
    }
    c.restore();
  };

  // Shade on the track.
  box("#1d1a1840", 0, -1.4, 346, 2.4, 1.2);
  for (const at of [0, 86, 172]) {
    c.save();
    c.translate(at, 0);
    under(1, 81);
    bogie(14);
    bogie(68);
    // Folding gangway to the next car.
    box("#25292c", 81, -28.6, 6, 20.8, 0.6);
    c.fillStyle = "#4b5054";
    for (let x = 81.6; x < 86.6; x += 1.3) c.fillRect(x, -28.4, 0.5, 20.4);
    box(roof, 0.6, -34.4, 80.8, 6, 3);
    const body = new Path2D();
    body.roundRect(0, -31, 82, 24.4, [2.2, 2.2, 0.9, 0.9]);
    c.fillStyle = paint;
    c.fill(body);
    finish(body, 82);
    door(2.4, at === 172, "#e8d9b0");
    door(73.4, at === 0);
    for (let i = 0; i < 6; i++) pane(11.8 + i * 10.4, 7.6);
    // Air conditioning on the roof.
    for (const x of [16, 52]) {
      box(roof, x, -36.6, 15, 3, 0.8);
      c.fillStyle = "#4d585e99";
      for (let g = x + 1.5; g < x + 14; g += 1.5) c.fillRect(g, -36, 0.6, 1.6);
    }
    c.restore();
  }

  // The driving car, with a sloping nose.
  c.save();
  c.translate(258, 0);
  under(1, 78);
  bogie(14);
  bogie(66);
  c.fillStyle = roof;
  c.fill(new Path2D("M1-31C1-33.5 2.5-34.4 5-34.4H58C64-34.4 69-32.5 73-29L60-28H1Z"));
  const nose = new Path2D(
    "M0-29.5C0-30.5 .8-31 2-31H61C69-30.5 76-25 81.5-18 85-13.5 87-10.5 87-8.5 87-7 86-6.6 84.5-6.6H1C.4-6.6 0-7 0-7.6Z",
  );
  c.fillStyle = paint;
  c.fill(nose);
  finish(nose, 88);
  door(3, false);
  for (let i = 0; i < 4; i++) pane(12.6 + i * 10.4, 7.6);
  door(55, false);
  // Cab side window and windscreen.
  c.fillStyle = "#101a22";
  c.fill(
    new Path2D("M63.5-27.5C70-26.5 76-21.5 80.5-16.3H72C70.5-16.3 69.5-16.8 68.5-17.7L63.5-22Z"),
  );
  c.fillStyle = down(-28, -16, [
    [0, "#e2ecea"],
    [0.35, "#86a3b0"],
    [1, "#1d2f3c"],
  ]);
  c.fill(new Path2D("M67-26C72-24.2 75.8-20.8 79-17H73L67-22.5Z"));
  c.fillStyle = "#fff8e066";
  c.fill(new Path2D("M68.5-25.3L71-24 74.5-17H72.5Z"));
  c.strokeStyle = "#ffffff73";
  c.lineWidth = 0.5;
  c.stroke(new Path2D("M61-30.7C69-30.2 76-24.7 81.5-17.7"));
  c.fillStyle = "#c8452f";
  c.fill(new Path2D("M80-10.5H86.7C87-9 87-8 86.5-7.2L85-6.6H78Z"));
  c.fillStyle = "#24282b";
  c.fill(new Path2D("M74-6.6H86L83.5-2.2H77Z"));
  box("#34383b", 86, -7.6, 3.4, 1.6, 0.5);
  for (const x of [22, 40]) box(roof, x, -36.4, 12, 2.8, 0.8);
  const lamp = c.createRadialGradient(84.4, -12.4, 0.2, 84.4, -12.4, 8);
  lamp.addColorStop(0, "#fffdf0");
  lamp.addColorStop(0.14, "#fff0b8");
  lamp.addColorStop(0.3, "#ffe19055");
  lamp.addColorStop(1, "#ffe19000");
  c.fillStyle = lamp;
  c.fillRect(74, -22, 20, 20);
  c.restore();

  c.globalCompositeOperation = "source-atop";
  c.fillStyle = "#f3e4cd1c";
  c.fillRect(-10, -40, 370, 46);
}
