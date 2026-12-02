import assert from "node:assert/strict";
import { test } from "node:test";
import { getJavaScriptAssetReferences, rewriteJavaScriptAssetReferences } from "./local-game-assets.js";

const assets = new Map([
  ["game/physics.js", "data:text/javascript;base64,cGh5c2ljcw=="],
  ["game/jolt.wasm", "data:application/wasm;base64,am9sdA=="]
]);

test("rewrites relative module imports and import.meta URL asset lookups", () => {
  const source = 'import("./physics.js"); new URL("jolt.wasm", import.meta.url);';
  const rewritten = rewriteJavaScriptAssetReferences(source, "game/main.js", assets);

  assert.equal(
    rewritten,
    'import("data:text/javascript;base64,cGh5c2ljcw=="); new URL("jolt.wasm", "https://gamesphere-local.invalid/game/main.js");'
  );
  assert.deepEqual(getJavaScriptAssetReferences(source), ["./physics.js", "jolt.wasm"]);
});

test("rewrites static imports and retains URL suffixes", () => {
  const source = 'export { default } from "./physics.js?worker";';
  const rewritten = rewriteJavaScriptAssetReferences(source, "game/main.js", assets);

  assert.equal(
    rewritten,
    'export { default } from "data:text/javascript;base64,cGh5c2ljcw==?worker";'
  );
});

test("provides a valid encoded module URL for computed relative asset paths", () => {
  const source = 'const file = "jolt-physics.wasm"; new URL(file, import.meta.url);';
  assert.equal(
    rewriteJavaScriptAssetReferences(source, "New folder/physics/module.js", assets),
    'const file = "jolt-physics.wasm"; new URL(file, "https://gamesphere-local.invalid/New%20folder/physics/module.js");'
  );
});

test("provides a virtual script URL to loaders using document.currentScript", () => {
  const source = 'new URL("../libs/draco/draco_decoder.wasm", document.currentScript.src);';
  assert.equal(
    rewriteJavaScriptAssetReferences(source, "New folder/pixi-renderers/ThreeAddons.js", assets),
    'new URL("../libs/draco/draco_decoder.wasm", "https://gamesphere-local.invalid/New%20folder/pixi-renderers/ThreeAddons.js");'
  );
});

test("leaves external and unavailable resources unchanged", () => {
  const source = 'import("https://example.com/module.js"); new URL("./missing.wasm", import.meta.url);';
  assert.equal(
    rewriteJavaScriptAssetReferences(source, "game/main.js", assets),
    'import("https://example.com/module.js"); new URL("./missing.wasm", "https://gamesphere-local.invalid/game/main.js");'
  );
});
