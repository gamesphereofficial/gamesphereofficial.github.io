export const DOWNLOAD_CATEGORY_LABELS = Object.freeze({
  html: "HTML game",
  uf2: "MakeCode Arcade UF2",
  hex: "MakeCode Arcade HEX",
  n64: "Nintendo 64",
  pbp: "PlayStation / PSP PBP",
  "bin-cue": "PlayStation BIN + CUE",
  nes: "NES",
  gba: "Game Boy Advance",
  gbc: "Game Boy Color",
  gb: "Game Boy",
  snes: "SNES / SFC",
  fba: "FBA / FBNeo arcade"
});

function isSupportedCategory(category) {
  return typeof category === "string" &&
    Object.prototype.hasOwnProperty.call(DOWNLOAD_CATEGORY_LABELS, category);
}

function parseReleaseMetadata(body) {
  try {
    const metadata = JSON.parse(body);
    return metadata?.source === "gamesphere-download-v1" &&
      isSupportedCategory(metadata.category) &&
      typeof metadata.name === "string" &&
      metadata.name.trim()
      ? metadata
      : null;
  } catch {
    return null;
  }
}

export function isValidDownload(item, owner, repository) {
  if (!item || typeof item.id !== "string" || !/^\d+-\d+$/.test(item.id) ||
      typeof item.name !== "string" || !isSupportedCategory(item.category) ||
      typeof item.fileName !== "string" || !Number.isSafeInteger(item.size) || item.size < 1 ||
      typeof item.downloadUrl !== "string") return false;
  try {
    const url = new URL(item.downloadUrl);
    return url.protocol === "https:" &&
      url.origin === "https://github.com" &&
      url.pathname.startsWith(`/${owner}/${repository}/releases/download/`);
  } catch {
    return false;
  }
}

export function mapGameSphereReleases(releases, owner, repository) {
  const downloads = [];
  for (const release of releases) {
    if (!release || typeof release !== "object" || release.draft ||
        typeof release.tag_name !== "string" || !release.tag_name.startsWith("gamesphere-download-")) continue;
    const metadata = parseReleaseMetadata(release.body);
    if (!metadata || !Array.isArray(release.assets)) continue;
    for (const asset of release.assets) {
      if (!asset || typeof asset !== "object" || asset.state !== "uploaded" ||
          !Number.isSafeInteger(asset.size) || asset.size < 1 ||
          typeof asset.name !== "string" || typeof asset.browser_download_url !== "string") continue;
      const item = {
        id: `${release.id}-${asset.id}`,
        name: metadata.name,
        category: metadata.category,
        fileName: asset.name,
        size: asset.size,
        downloadUrl: asset.browser_download_url,
        publishedAt: release.published_at || release.created_at || ""
      };
      if (isValidDownload(item, owner, repository)) downloads.push(item);
    }
  }
  return downloads;
}
