/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript modules. */
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
require.extensions[".ts"] = require.extensions[".tsx"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    f,
  );
const file = require.resolve("../app/legal/details.ts");
const seo = require.resolve("../app/seo.ts");
const load = (env, filled) => {
  process.env.NODE_ENV = env;
  delete require.cache[file];
  delete require.cache[seo];
  const real = fs.readFileSync;
  fs.readFileSync = (path, ...rest) => {
    const text = real(path, ...rest);
    if (path !== file) return text;
    return text.replace(/^( {2}(?:owner|email|address)): ".*"/gm, `$1: "${filled ? "x" : ""}"`);
  };
  try {
    return { ...require(file), routes: require(seo).routes };
  } finally {
    fs.readFileSync = real;
  }
};
// The live site must never show a page with gaps in it, or list it for search engines.
const gaps = load("production", false);
assert.equal(gaps.showLegal, false);
assert(!gaps.routes.includes("/privacy"));
assert.equal(load("development", false).showLegal, true);
const ready = load("production", true);
assert.equal(ready.showLegal, true);
assert(ready.routes.includes("/privacy") && ready.routes.includes("/terms"));
console.log("Privacy and terms checks passed");
