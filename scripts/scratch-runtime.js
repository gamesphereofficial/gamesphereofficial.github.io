import AudioEngine from "scratch-audio";
import ScratchRender from "../node_modules/scratch-render/src/RenderWebGL.js";
import ScratchSVGRenderer from "scratch-svg-renderer";
import { ScratchStorage } from "scratch-storage";
import VirtualMachine from "scratch-vm";
import { validateScratchProject } from "./scratch-project.js";

let vm;
let detachInputHandlers;

function connectScratchInput(activeVm, canvas) {
  const pressedKeys = new Set();
  let pointerStart;
  let lastPointerEvent;

  function getMouseData(event, isDown) {
    const bounds = canvas.getBoundingClientRect();
    const data = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
      canvasWidth: bounds.width,
      canvasHeight: bounds.height
    };
    if (typeof isDown === "boolean") data.isDown = isDown;
    return data;
  }

  function onPointerMove(event) {
    lastPointerEvent = event;
    activeVm.postIOData("mouse", getMouseData(event));
    if (pointerStart &&
        Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 4) {
      pointerStart.wasDragged = true;
    }
  }

  function onPointerDown(event) {
    lastPointerEvent = event;
    pointerStart = { x: event.clientX, y: event.clientY, wasDragged: false };
    canvas.focus({ preventScroll: true });
    activeVm.postIOData("mouse", getMouseData(event, true));
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function onPointerUp(event) {
    lastPointerEvent = event;
    const data = getMouseData(event, false);
    if (pointerStart?.wasDragged) data.wasDragged = true;
    activeVm.postIOData("mouse", data);
    pointerStart = undefined;
    event.preventDefault();
  }

  function onPointerCancel(event) {
    const data = getMouseData(event, false);
    data.wasDragged = true;
    activeVm.postIOData("mouse", data);
    pointerStart = undefined;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onKeyDown(event) {
    activeVm.postIOData("keyboard", { key: event.key, isDown: true });
    pressedKeys.add(event.key);
    if (event.key === " " || event.key.startsWith("Arrow")) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    activeVm.postIOData("keyboard", { key: event.key, isDown: false });
    pressedKeys.delete(event.key);
    if (event.key === " " || event.key.startsWith("Arrow")) {
      event.preventDefault();
    }
  }

  function releaseInput() {
    for (const key of pressedKeys) {
      activeVm.postIOData("keyboard", { key, isDown: false });
    }
    pressedKeys.clear();
    if (pointerStart && lastPointerEvent) {
      const data = getMouseData(lastPointerEvent, false);
      data.wasDragged = true;
      activeVm.postIOData("mouse", data);
    }
    pointerStart = undefined;
  }

  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", releaseInput);

  return () => {
    releaseInput();
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerCancel);
    canvas.removeEventListener("contextmenu", onContextMenu);
    canvas.removeEventListener("keydown", onKeyDown);
    canvas.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", releaseInput);
  };
}

export async function playScratchProject(buffer, canvas, onStatus) {
  stopScratchProject();
  validateScratchProject(buffer);
  onStatus("Preparing Scratch stage…");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute("aria-label", "Scratch game stage. Click to interact or focus and use the keyboard.");

  const renderer = new ScratchRender(canvas);
  renderer.setStageSize(-240, 240, -180, 180);
  const audioEngine = new AudioEngine();
  const storage = new ScratchStorage();
  storage.addWebStore(
    [storage.AssetType.ImageVector, storage.AssetType.ImageBitmap, storage.AssetType.Sound],
    asset => `https://assets.scratch.mit.edu/internalapi/asset/${asset.assetId}.${asset.dataFormat}/get/`
  );

  const activeVm = new VirtualMachine();
  vm = activeVm;
  detachInputHandlers = connectScratchInput(activeVm, canvas);
  activeVm.attachV2BitmapAdapter(new ScratchSVGRenderer.BitmapAdapter());
  activeVm.attachRenderer(renderer);
  activeVm.attachAudioEngine(audioEngine);
  activeVm.attachStorage(storage);
  activeVm.setCompatibilityMode(true);
  activeVm.start();

  try {
    await activeVm.loadProject(buffer);
    if (vm !== activeVm) return;
    activeVm.greenFlag();
    canvas.focus({ preventScroll: true });
    onStatus("Scratch project ready. Use the green flag or stop button above.");
  } catch (error) {
    if (vm === activeVm) stopScratchProject();
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not load this Scratch project: ${message}`);
  }
}

export function greenFlagScratchProject() {
  vm?.greenFlag();
}

export function stopScratchProject() {
  detachInputHandlers?.();
  detachInputHandlers = undefined;
  if (!vm) return;
  vm.stopAll();
  vm.quit();
  vm = null;
}

export function stopAllScratchScripts() {
  vm?.stopAll();
}
