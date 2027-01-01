/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript modules. */
const { test } = require("node:test");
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
const { pageMeta, defaults } = require("../app/seo.ts");
const tells =
  /\b(hotels?|stays|dining|day[- ]?outs?|day packages?|offers?|deals?|trips?|getaway)\b/i;
const site = (locked, seo = {}) => ({
  locked,
  digest: null,
  revision: "r",
  seo: { ...defaults, ...seo },
});

test("a closed site doesn't say what Ayaale does, whatever was typed for the open one", () => {
  for (const seo of [{}, { title: "Hotel deals", description: "Dining offers" }]) {
    const meta = pageMeta(site(true, seo), "/");
    assert.doesNotMatch(JSON.stringify(meta), tells);
    assert.equal(meta.openGraph.images[0], "https://ayaale.com/share-image/soon");
  }
  assert.doesNotMatch(JSON.stringify(pageMeta(site(true), "/map")), tells);
  assert.doesNotMatch(JSON.stringify(pageMeta(null, "/")), tells);
});
test("an open site says it again", () => {
  const meta = pageMeta(site(false), "/");
  assert.match(meta.title, /Hotel Offers/);
  assert.match(meta.description, tells);
  assert.equal(meta.openGraph.images[0], "https://ayaale.com/share-image");
  assert.equal(pageMeta(site(false, { title: "Mine" }), "/").title, "Mine");
  const offer = { title: "t", description: "d", image: "/a.webp" };
  assert.equal(
    pageMeta(site(false), "/offers/1", offer).openGraph.images[0],
    "https://ayaale.com/a.webp",
  );
});
test("the words on both closed pages and their picture keep the secret", () => {
  for (const file of ["new-year.tsx", "coming-soon.tsx", "share-image/soon/route.tsx"]) {
    const source = ts.createSourceFile(
      file,
      fs.readFileSync("app/" + file, "utf8"),
      ts.ScriptTarget.ES2022,
      true,
      ts.ScriptKind.TSX,
    );
    // Only what people read: the text between tags, and the sign-up's words.
    (function read(node) {
      if (ts.isJsxText(node)) assert.doesNotMatch(node.text, tells, file);
      if (ts.isJsxAttribute(node) && ["title", "about"].includes(node.name.getText()))
        assert.doesNotMatch(node.getText(), tells, file);
      ts.forEachChild(node, read);
    })(source);
  }
});
