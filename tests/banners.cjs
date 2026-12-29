/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript module. */
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    f,
  );
const {
  automatic,
  bannerStyle,
  featuredOffers,
  slideStatus,
  validBanners,
} = require("../app/banners.ts");
const now = Date.parse("2026-12-28T00:00:00+05:30");
const slide = {
  id: "a",
  enabled: true,
  headline: "A",
  accent: "",
  description: "",
  start: "2026-12-28",
  end: "2026-12-28",
};
const config = { seconds: 6.5, slides: [slide, { ...slide, id: "b" }] };
assert(validBanners(config));
assert(!validBanners({ ...config, seconds: 31 }));
assert(!validBanners({ ...config, slides: [slide, slide] }));
assert(validBanners({ ...config, style: "scene" }));
assert(validBanners({ ...config, style: "carousel" }));
for (const style of ["other", null, 1]) assert(!validBanners({ ...config, style }));
assert.equal(bannerStyle(config), "scene");
assert.equal(bannerStyle({ ...config, style: "carousel" }), "carousel");
for (const end of ["2026-12-27", "2026-02-30", "tomorrow"])
  assert(!validBanners({ ...config, slides: [{ ...slide, end }] }));
assert.equal(slideStatus(slide, now - 1), "Scheduled");
assert.equal(slideStatus(slide, now), "Live");
assert.equal(slideStatus(slide, now + 86400000 - 1), "Live");
assert.equal(slideStatus(slide, now + 86400000), "Ended");
const offers = ["b", "a", "c", "d"].map((id) => ({ id, expires: now + 172800000 }));
const ids = (settings, time = now) => featuredOffers(offers, settings, time).map((h) => h.id);
assert.deepEqual(ids(automatic), ["b", "a"]);
assert.deepEqual(ids(config), ["a", "b"]);
assert.deepEqual(ids(config, now + 86400000), ["c", "d"]);
offers[1].expires = now;
assert.deepEqual(ids(config), ["b"]);
config.slides[1].enabled = false;
assert.deepEqual(ids(config), ["c", "d"]);
offers[2].enabled = false;
offers[3].starts = now + 1;
assert.deepEqual(ids(config), []);
console.log(
  "Passed banner validation, local midnight boundaries, ordering, expiry, pause and fallback.",
);
