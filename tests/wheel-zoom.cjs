/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript module. */
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    f,
  );
const { wheelZoom } = require("../app/map/wheel-zoom.ts");
let now = 1000;
performance.now = () => now;
global.window = new EventTarget();
const el = new EventTarget();
let on = true;
const stop = wheelZoom({
  getContainer: () => el,
  scrollWheelZoom: { enable: () => (on = true), disable: () => (on = false) },
});
const move = (clientX, pointerType = "mouse") =>
  el.dispatchEvent(Object.assign(new Event("pointermove"), { clientX, clientY: 5, pointerType }));
const leave = () => el.dispatchEvent(new Event("pointerleave"));

assert.equal(on, false, "off until the mouse is used on the map");
// The page scrolls and the map arrives under a mouse that stays still.
window.dispatchEvent(new Event("scroll"));
move(10);
move(10);
assert.equal(on, false);
move(11);
assert.equal(on, false, "a nudge while the page is still scrolling");
now += 300;
move(12);
assert.equal(on, true, "moved on purpose");
leave();
assert.equal(on, false, "the wheel goes back to the page");
move(10, "touch");
move(20, "touch");
assert.equal(on, false, "fingers don't have a wheel");
stop();
move(30);
move(40);
assert.equal(on, false, "nothing is left behind");
console.log("wheel zoom ok");
