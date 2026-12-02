import { zipSync } from "fflate";
import { MAX_RETRO_FILE_BYTES, validateRetroFiles } from "./retro-game.js";
import {
  DOWNLOAD_CATEGORY_LABELS as CATEGORY_LABELS,
  isValidDownload,
  mapGameSphereReleases
} from "./downloadable-games-core.js";

const REPO_OWNER = "gamesphereofficial";
const REPO_NAME = "gamesphereofficial.github.io";
const REPO_API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`;
const GITHUB_API_HEADERS = Object.freeze({
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28"
});
const DOWNLOADS_CACHE_KEY = "gamesphere.public-downloads.github.v1";
const DOWNLOADS_CACHE_TTL = 5 * 60 * 1000;
const CATEGORY_RETRO_SYSTEMS = Object.freeze({
  n64: "n64",
  pbp: "psp",
  "bin-cue": "bin-cue",
  nes: "nes",
  gba: "gba",
  gbc: "gbc",
  gb: "gb",
  snes: "snes",
  fba: "arcade"
});
const input = document.getElementById("downloadable-files");
const categoryInput = document.getElementById("downloadable-category");
const titleInput = document.getElementById("downloadable-title");
const rightsInput = document.getElementById("downloadable-rights");
const publishButton = document.getElementById("downloadable-publish-button");
const tokenInput = document.getElementById("downloadable-github-token");
const connectButton = document.getElementById("downloadable-github-connect");
const disconnectButton = document.getElementById("downloadable-github-disconnect");
const authStatus = document.getElementById("downloadable-github-status");
const status = document.getElementById("downloadable-status");
const grid = document.getElementById("downloadable-games-grid");
const emptyMessage = document.getElementById("downloadable-games-empty");
let githubToken = "";
let selectedFiles = [];

function setStatus(message) {
  status.textContent = message;
}

function setAuthStatus(message) {
  authStatus.textContent = message;
}

function sanitizeTitle(value) {
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 80) || "Downloadable game";
}

async function validateFileNames(category, files) {
  if (!files.length) throw new Error("Choose at least one game file.");
  if (files.some(file => !file.name || file.size < 1)) throw new Error("The selected game files are empty or invalid.");
  if (new Set(files.map(file => file.name.toLowerCase())).size !== files.length) {
    throw new Error("The selected files contain duplicate filenames.");
  }
  if (files.reduce((total, file) => total + file.size, 0) > MAX_RETRO_FILE_BYTES) {
    throw new Error("The complete upload must be 96 MB or smaller.");
  }

  if (category === "html") {
    if (files.length === 1 && /\.(?:html?|zip)$/i.test(files[0].name)) return;
    if (!files.some(file => /\.html?$/i.test(file.name))) {
      throw new Error("Choose an HTML file, an HTML game ZIP, or an HTML file with its assets.");
    }
    return;
  }
  if (category === "uf2" || category === "hex") {
    const extension = category === "uf2" ? ".uf2" : ".hex";
    if (files.length !== 1 || !files[0].name.toLowerCase().endsWith(extension)) {
      throw new Error(`Choose exactly one ${CATEGORY_LABELS[category]} file (${extension}).`);
    }
    return;
  }

  const system = CATEGORY_RETRO_SYSTEMS[category];
  if (!system) throw new Error("Choose a supported game format.");
  await validateRetroFiles(system, files);
}

async function createUploadFile(category, files, title) {
  if (category === "bin-cue" || (category === "html" && files.length > 1)) {
    const entries = Object.create(null);
    for (const file of files) entries[file.name] = new Uint8Array(await file.arrayBuffer());
    const archiveName = `${title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")}.zip`;
    return new File([zipSync(entries, { level: 0 })], archiveName, { type: "application/zip" });
  }
  return files[0];
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderDownloads(downloads) {
  grid.replaceChildren();
  for (const item of downloads.filter(item => isValidDownload(item, REPO_OWNER, REPO_NAME))) {
    const card = document.createElement("article");
    card.className = "downloadable-card";
    const details = document.createElement("div");
    details.className = "downloadable-details";
    const title = document.createElement("h3");
    title.textContent = item.name;
    const meta = document.createElement("div");
    meta.className = "downloadable-meta";
    meta.textContent = `${CATEGORY_LABELS[item.category]} · ${item.fileName} · ${formatBytes(item.size)}`;
    const download = document.createElement("a");
    download.className = "downloadable-button";
    download.href = item.downloadUrl;
    download.textContent = "Download";
    download.setAttribute("aria-label", `Download ${item.name}`);
    details.append(title, meta);
    card.append(details, download);
    grid.append(card);
  }
  emptyMessage.hidden = grid.children.length > 0;
  if (!grid.children.length) emptyMessage.textContent = "No downloadable games have been published yet.";
}

async function githubRequest(url, { token, method = "GET", body } = {}) {
  const parsedUrl = new URL(url);
  if (parsedUrl.origin !== "https://api.github.com" ||
      !(parsedUrl.pathname === "/user" || parsedUrl.pathname.startsWith(`/repos/${REPO_OWNER}/${REPO_NAME}/`))) {
    throw new Error("The GitHub API request URL is not allowed.");
  }
  const headers = { ...GITHUB_API_HEADERS };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(url, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  if (response.status === 204) return null;
  let result;
  try {
    result = await response.json();
  } catch {
    if (response.ok) throw new Error("GitHub returned an unreadable API response.");
    result = {};
  }
  if (!response.ok) {
    throw new Error(result.message || `GitHub returned ${response.status}.`);
  }
  return result;
}

async function fetchReleasePages() {
  const releases = [];
  let nextUrl = `${REPO_API}/releases?per_page=100&page=1`;
  while (nextUrl) {
    const url = new URL(nextUrl);
    if (url.origin !== "https://api.github.com" || url.pathname !== `/repos/${REPO_OWNER}/${REPO_NAME}/releases`) {
      throw new Error("GitHub returned an invalid release-list URL.");
    }
    const response = await fetch(url, { headers: GITHUB_API_HEADERS, cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load public GitHub releases (${response.status}).`);
    const page = await response.json();
    if (!Array.isArray(page)) throw new Error("GitHub returned an invalid release list.");
    releases.push(...page);
    const nextLink = response.headers.get("Link")?.match(/<([^>]+)>;\s*rel="next"/);
    nextUrl = nextLink ? nextLink[1] : "";
  }
  return releases;
}

function readCachedDownloads() {
  try {
    const cache = JSON.parse(localStorage.getItem(DOWNLOADS_CACHE_KEY) || "null");
    if (cache && Date.now() - cache.fetchedAt < DOWNLOADS_CACHE_TTL && Array.isArray(cache.downloads)) {
      return cache.downloads.filter(item => isValidDownload(item, REPO_OWNER, REPO_NAME));
    }
  } catch (error) {
    console.error("Could not read the public-download cache:", error);
  }
  return null;
}

async function loadDownloads(forceRefresh = false) {
  if (!["http:", "https:"].includes(window.location.protocol)) {
    emptyMessage.textContent = "Open GameSphere online to browse published downloads.";
    return;
  }
  if (!forceRefresh) {
    const cached = readCachedDownloads();
    if (cached) {
      renderDownloads(cached);
      return;
    }
  }
  try {
    const releases = await fetchReleasePages();
    const downloads = mapGameSphereReleases(releases, REPO_OWNER, REPO_NAME);
    try {
      localStorage.setItem(DOWNLOADS_CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), downloads }));
    } catch (error) {
      console.error("Could not cache public GitHub downloads:", error);
    }
    renderDownloads(downloads);
  } catch (error) {
    console.error("Could not load downloadable games from GitHub:", error);
    emptyMessage.textContent = "Public downloads are temporarily unavailable. Please try again later.";
  }
}

function updatePublishAvailability() {
  publishButton.disabled = !githubToken || !rightsInput.checked || selectedFiles.length === 0;
}

async function verifyGithubToken() {
  const token = tokenInput.value.trim();
  tokenInput.value = "";
  if (!token) {
    setAuthStatus("Paste a fine-grained GitHub token to continue.");
    return;
  }
  connectButton.disabled = true;
  setAuthStatus("Checking repository access with GitHub…");
  try {
    const repository = await githubRequest(REPO_API, { token });
    if (repository.full_name?.toLowerCase() !== `${REPO_OWNER}/${REPO_NAME}`.toLowerCase() ||
        repository.permissions?.push !== true) {
      throw new Error(`This token needs write access to ${REPO_OWNER}/${REPO_NAME}.`);
    }
    githubToken = token;
    disconnectButton.hidden = false;
    setAuthStatus("Token verified for this repository. It stays in memory only; disconnect or close the page to clear it.");
    updatePublishAvailability();
  } catch (error) {
    console.error("Could not verify GitHub publishing token:", error);
    setAuthStatus(error.message);
  } finally {
    connectButton.disabled = false;
  }
}

function disconnectGithub() {
  githubToken = "";
  disconnectButton.hidden = true;
  setAuthStatus("GitHub disconnected. Downloading public games does not require sign-in.");
  updatePublishAvailability();
}

function uploadReleaseAsset(uploadUrl, file) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", uploadUrl);
    request.responseType = "json";
    request.setRequestHeader("Accept", "application/vnd.github+json");
    request.setRequestHeader("Authorization", `Bearer ${githubToken}`);
    request.setRequestHeader("X-GitHub-Api-Version", "2022-11-28");
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.upload.addEventListener("progress", event => {
      if (event.lengthComputable) {
        setStatus(`Uploading game to GitHub Releases… ${Math.round(event.loaded / event.total * 100)}%`);
      }
    });
    request.addEventListener("load", () => {
      const result = request.response || {};
      if (request.status !== 201) {
        reject(new Error(result.message || `GitHub asset upload returned ${request.status}.`));
        return;
      }
      resolve(result);
    });
    request.addEventListener("error", () => reject(new Error("GitHub asset upload failed. Check your connection and try again.")));
    request.addEventListener("abort", () => reject(new Error("The upload was cancelled.")));
    request.send(file);
  });
}

async function cleanupDraftRelease(releaseId, tag, token) {
  const releaseUrl = `${REPO_API}/releases/${releaseId}`;
  try {
    await githubRequest(releaseUrl, { token, method: "DELETE" });
  } catch (error) {
    console.error("Could not remove the incomplete GitHub draft release:", error);
  }
  try {
    await githubRequest(`${REPO_API}/git/refs/tags/${encodeURIComponent(tag)}`, { token, method: "DELETE" });
  } catch (error) {
    console.error("Could not remove the tag for the incomplete GitHub draft release:", error);
  }
}

async function publishDownload() {
  if (!githubToken) {
    setStatus("Verify a GitHub token with repository write access before publishing.");
    return;
  }
  if (!rightsInput.checked) {
    setStatus("Confirm that you own or have permission to publish these files.");
    return;
  }

  const category = categoryInput.value;
  const title = sanitizeTitle(titleInput.value);
  let releaseId;
  const token = githubToken;
  const tag = `gamesphere-download-${crypto.randomUUID().replaceAll("-", "")}`;
  try {
    await validateFileNames(category, selectedFiles);
    const file = await createUploadFile(category, selectedFiles, title);
    if (file.size < 1 || file.size > MAX_RETRO_FILE_BYTES) {
      throw new Error("The complete upload must be between 1 byte and 96 MB.");
    }
    publishButton.disabled = true;
    setStatus("Creating a draft GitHub Release…");
    const release = await githubRequest(`${REPO_API}/releases`, {
      token,
      method: "POST",
      body: {
        tag_name: tag,
        name: `GameSphere Download - ${title}`,
        body: JSON.stringify({ source: "gamesphere-download-v1", category, name: title }),
        draft: true,
        prerelease: false
      }
    });
    if (!Number.isSafeInteger(release.id) || release.id < 1) throw new Error("GitHub returned an invalid release ID.");
    releaseId = release.id;
    const releaseUrl = `${REPO_API}/releases/${releaseId}`;
    const uploadUrl = new URL(release.upload_url.replace(/\{\?.*$/, ""));
    if (uploadUrl.origin !== "https://uploads.github.com" ||
        uploadUrl.pathname !== `/repos/${REPO_OWNER}/${REPO_NAME}/releases/${releaseId}/assets`) {
      throw new Error("GitHub returned an invalid release upload URL.");
    }
    uploadUrl.searchParams.set("name", file.name);
    setStatus("Uploading game to GitHub Releases…");
    await uploadReleaseAsset(uploadUrl.href, file);
    await githubRequest(releaseUrl, { token, method: "PATCH", body: { draft: false } });
    releaseId = null;
    localStorage.removeItem(DOWNLOADS_CACHE_KEY);
    setStatus(`"${title}" is published as a public download. It cannot be played on GameSphere.`);
    input.value = "";
    titleInput.value = "";
    selectedFiles = [];
    await loadDownloads(true);
  } catch (error) {
    console.error("Could not publish downloadable game to GitHub:", error);
    if (releaseId) await cleanupDraftRelease(releaseId, tag, token);
    setStatus(`Could not publish the game: ${error.message}`);
  } finally {
    updatePublishAvailability();
  }
}

async function checkSelection() {
  try {
    selectedFiles = [...input.files];
    await validateFileNames(categoryInput.value, selectedFiles);
    setStatus(`${CATEGORY_LABELS[categoryInput.value]} ready: ${selectedFiles.map(file => file.name).join(", ")}. Publishing adds a download only; it will not be played here.`);
  } catch (error) {
    selectedFiles = [];
    setStatus(error.message);
  }
  updatePublishAvailability();
}

input.addEventListener("change", checkSelection);
categoryInput.addEventListener("change", () => {
  if (input.files.length) checkSelection();
});
rightsInput.addEventListener("change", updatePublishAvailability);
connectButton.addEventListener("click", verifyGithubToken);
disconnectButton.addEventListener("click", disconnectGithub);
publishButton.addEventListener("click", publishDownload);

setAuthStatus("Create a fine-grained token limited to this repository with Contents read/write permission. Public downloads do not need a token.");
loadDownloads();
