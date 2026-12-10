const GAME_IDS = Object.freeze({
  "Starfall Odyssey": "starfall-odyssey",
  "Neon Drift": "neon-drift",
  Wildwood: "wildwood"
});

function initFeaturedGames() {
  const modal = document.getElementById("featured-game-modal");
  const title = document.getElementById("featured-game-title");
  const stage = document.getElementById("featured-game-stage");
  const status = document.getElementById("featured-game-status");
  const closeButton = document.getElementById("featured-game-close");
  const fullscreenButton = document.getElementById("featured-game-fullscreen");
  if (!modal || !title || !stage || !status || !closeButton || !fullscreenButton) return;

  let runtimePromise;
  let activeGame;
  let loadId = 0;
  let returnFocusTarget;

  function setStatus(message) {
    status.textContent = message;
  }

  function loadRuntime() {
    if (window.GameSphereFeaturedGameRuntime?.createFeaturedGame) {
      return Promise.resolve(window.GameSphereFeaturedGameRuntime);
    }
    if (runtimePromise) return runtimePromise;
    runtimePromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("./featured-game-runtime.js", document.baseURI).href;
      script.onload = () => {
        const runtime = window.GameSphereFeaturedGameRuntime;
        if (runtime?.createFeaturedGame) resolve(runtime);
        else reject(new Error("The 3D game runtime did not initialize correctly."));
      };
      script.onerror = () => reject(new Error("Could not load the 3D game runtime. Refresh the page and try again."));
      document.head.append(script);
    }).catch(error => {
      runtimePromise = null;
      throw error;
    });
    return runtimePromise;
  }

  function updateFullscreenButton() {
    const isFullscreen = document.fullscreenElement === stage;
    fullscreenButton.textContent = isFullscreen ? "⛶ Exit full screen" : "⛶ Full screen";
    fullscreenButton.setAttribute("aria-label", isFullscreen ? "Exit full screen" : "Enter full screen");
    fullscreenButton.setAttribute("aria-pressed", String(isFullscreen));
  }

  async function closeGame() {
    loadId++;
    if (document.fullscreenElement === stage) {
      try {
        await document.exitFullscreen();
      } catch (error) {
        console.error("Could not exit featured-game full screen:", error);
        setStatus(`Could not exit full screen: ${error.message}`);
        return;
      }
    }
    activeGame?.dispose();
    activeGame = null;
    stage.replaceChildren();
    modal.hidden = true;
    document.body.classList.remove("local-game-open");
    returnFocusTarget?.focus();
    returnFocusTarget = null;
  }

  async function launchGame(gameTitle) {
    const gameId = GAME_IDS[gameTitle];
    if (!gameId) {
      setStatus("This featured game is not available.");
      return;
    }

    loadId++;
    const currentLoadId = loadId;
    activeGame?.dispose();
    activeGame = null;
    returnFocusTarget = document.activeElement;
    title.textContent = gameTitle;
    stage.replaceChildren();
    modal.hidden = false;
    document.body.classList.add("local-game-open");
    setStatus("Loading the 3D game...");
    closeButton.focus();

    try {
      const runtime = await loadRuntime();
      if (currentLoadId !== loadId || modal.hidden) return;
      activeGame = runtime.createFeaturedGame(gameId, stage, setStatus);
    } catch (error) {
      if (currentLoadId !== loadId) return;
      console.error(`Could not launch ${gameTitle}:`, error);
      setStatus(`Could not load ${gameTitle}: ${error.message}`);
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === stage) {
        await document.exitFullscreen();
      } else {
        if (typeof stage.requestFullscreen !== "function") {
          throw new Error("Fullscreen is not supported by this browser.");
        }
        await stage.requestFullscreen();
      }
      updateFullscreenButton();
    } catch (error) {
      console.error("Could not change featured-game full screen:", error);
      setStatus(`Could not change full screen: ${error.message}`);
    }
  }

  closeButton.addEventListener("click", closeGame);
  fullscreenButton.addEventListener("click", toggleFullscreen);
  modal.addEventListener("click", event => {
    if (event.target === modal) closeGame();
  });
  document.addEventListener("fullscreenchange", updateFullscreenButton);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || modal.hidden) return;
    if (document.fullscreenElement === stage) {
      event.preventDefault();
      document.exitFullscreen().catch(error => {
        console.error("Could not exit featured-game full screen:", error);
        setStatus(`Could not exit full screen: ${error.message}`);
      });
    } else {
      closeGame();
    }
  });
  updateFullscreenButton();
  window.GameSphereFeaturedGames = Object.freeze({ launchGame });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initFeaturedGames, { once: true });
} else {
  initFeaturedGames();
}
