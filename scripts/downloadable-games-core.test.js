import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidDownload, mapGameSphereReleases } from "./downloadable-games-core.js";

const OWNER = "gamesphereofficial";
const REPOSITORY = "gamesphereofficial.github.io";
const validRelease = {
  id: 21,
  tag_name: "gamesphere-download-a1b2c3",
  body: JSON.stringify({ source: "gamesphere-download-v1", category: "html", name: "Sample game" }),
  draft: false,
  published_at: "2026-11-20T12:00:00Z",
  assets: [{
    id: 55,
    name: "sample.html",
    size: 1024,
    state: "uploaded",
    browser_download_url: `https://github.com/${OWNER}/${REPOSITORY}/releases/download/gamesphere-download-a1b2c3/sample.html`
  }]
};

test("maps public GameSphere releases into download records", () => {
  const [download] = mapGameSphereReleases([validRelease], OWNER, REPOSITORY);
  assert.deepEqual(download, {
    id: "21-55",
    name: "Sample game",
    category: "html",
    fileName: "sample.html",
    size: 1024,
    downloadUrl: validRelease.assets[0].browser_download_url,
    publishedAt: validRelease.published_at
  });
});

test("ignores drafts, unrelated releases, invalid metadata, and non-GameSphere download URLs", () => {
  const drafts = { ...validRelease, id: 22, draft: true };
  const unrelated = { ...validRelease, id: 23, tag_name: "v1.0.0" };
  const wrongCategory = {
    ...validRelease,
    id: 24,
    body: JSON.stringify({ source: "gamesphere-download-v1", category: "toString", name: "Blocked" })
  };
  const externalAsset = {
    ...validRelease,
    id: 25,
    assets: [{
      ...validRelease.assets[0],
      browser_download_url: "https://attacker.example/file.html"
    }]
  };

  assert.deepEqual(mapGameSphereReleases([null, drafts, unrelated, wrongCategory, externalAsset], OWNER, REPOSITORY), []);
});

test("validates cached download records before rendering", () => {
  assert.equal(isValidDownload({
    id: "1-2",
    name: "Game",
    category: "nes",
    fileName: "game.nes",
    size: 8,
    downloadUrl: `https://github.com/${OWNER}/${REPOSITORY}/releases/download/tag/game.nes`
  }, OWNER, REPOSITORY), true);
  assert.equal(isValidDownload({
    id: "1-2",
    name: "Game",
    category: "nes",
    fileName: "game.nes",
    size: 8,
    downloadUrl: "https://attacker.example/game.nes"
  }, OWNER, REPOSITORY), false);
});
