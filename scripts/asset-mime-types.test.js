import assert from "node:assert/strict";
import test from "node:test";
import { getAssetMimeType } from "./asset-mime-types.js";

test("identifies Tiled TSX tilesets as XML and preserves TypeScript TSX", () => {
  const encoder = new TextEncoder();

  assert.equal(
    getAssetMimeType("tiles.tsx", encoder.encode('<?xml version="1.0"?><tileset version="1.10"/>')),
    "application/xml"
  );
  assert.equal(
    getAssetMimeType("component.tsx", encoder.encode("const Component = () => <div />;")),
    "application/typescript"
  );
});
