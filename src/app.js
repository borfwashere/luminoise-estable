import { buildSpectrum, loadImageFromFile, loadImageFromUrl } from "./source.js?v=20261002a";
import { rgbToLab } from "./color.js?v=20261002a";
import { extractBeams, coverageRatio } from "./beams.js?v=20261002a";
import { createOptics, propagate, meanDeltaE } from "./optics.js?v=20261124ac";
import { expose } from "./expose.js?v=20261002a";
import { bindUI } from "./ui.js?v=20261124a";
import {
  startRecording,
  stopRecording,
  isRecording,
  getRecordingInfo,
} from "./export.js?v=20261124g";
import {
  startAudio,
  stopAudio,
  toggleMute,
  setVolume,
  isMuted,
  updateAudio,
  debug as audioDebug,
  getPulses,
  resetPulses,
  setInverseMode,
  getRecordStream,
  getEngine,
  setEngine,
  loadTrack,
  playTrack,
  stopTrack,
  isTrackPlaying,
  getTrackName,
  setTrackLoop,
} from "./audio.js?v=20261124z";

const SOURCE_DIR = "assets/fuente/";
const SOURCE_API =
  "https://api.github.com/repos/borfwashere/luminoise-estable/contents/assets/fuente";
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif|bmp)$/i;
let sourceImages = [];
let sourceIndex = 0;
let sourceLoading = false;

async function discoverSourceImages() {
  if (sourceImages.length) return sourceImages;

  // GitHub Pages no sirve listados de directorio: la API publica del repo es la
  // unica forma de descubrir cualquier imagen nueva sin mantener una lista a mano.
  try {
    const res = await fetch(SOURCE_API, { cache: "no-store" });
    if (res.ok) {
      const items = await res.json();
      const found = items
        .filter((item) => item.type === "file" && IMAGE_EXT.test(item.name))
        .map((item) => ({ url: SOURCE_DIR + item.name, name: item.name }))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      if (found.length) {
        sourceImages = found.map((x) => x.url);
        return sourceImages;
      }
    }
  } catch (err) {
    console.error(err);
  }

  // Servidor local: python -m http.server si genera el listado HTML.
  try {
    const res = await fetch(SOURCE_DIR, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const found = [];
    for (const a of doc.querySelectorAll("a[href]")) {
      const href = a.getAttribute("href");
      if (!href || href.startsWith("?") || href.endsWith("/")) continue;
      let name = href.split("?")[0].split("#")[0];
      try {
        name = decodeURIComponent(name);
      } catch {}
      if (!IMAGE_EXT.test(name)) continue;
      found.push({ url: SOURCE_DIR + href, name });
    }
    found.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (found.length) sourceImages = found.map((x) => x.url);
  } catch (err) {
    console.error(err);
  }

  if (!sourceImages.length) sourceImages = [SOURCE_DIR + "p.jpg"];
  return sourceImages;
}

const canvas = document.getElementById("view");
const ctx = canvas.getContext("2d");

const state = {
  density: 0.25,
  dispersion: 0.15,
  minArea: 2,
  gridW: 64,
  kColors: 12,
  sat: 1.1,
  focus: 0.4,
  step: 4,
  fps: 10,
  seed: 1,
  halos: true,
  halosPct: 100,
  streaks: true,
  maxStreaks: 40,
  shadows: true,
  shadowChains: 1,
  volume: 0.18,
  inverse: false,
  drive: 0.6,
  trackLoop: true,
  mode: "glass",
  manualPalette: null,
  useManual: false,
  playing: false,
  frame: 0,
};

const DEFAULTS = { ...state };

let sourceImage = null;
let spectrum = null;
let beams = [];
let colorWeights = [];
let optics = null;
let lastTick = 0;
let beamsEmptyRetried = false;

const ui = bindUI(state, {
  onParam: handleParam,
  onMode: () => paint(),
  onImage: handleFile,
  onDemo: handleDemo,
  onManualColor: (rgb) => {
    if (!state.manualPalette) {
      state.manualPalette = (spectrum?.palette || []).map((c) => c.slice());
    }
    state.manualPalette.push(rgb);
    state.useManual = true;
    ui.renderPalette(state.manualPalette, { keepManual: true });
    rebuildAll();
  },
  onEditColor: (i, rgb) => {
    if (!spectrum || !spectrum.palette[i]) return;
    if (!state.manualPalette) {
      state.manualPalette = spectrum.palette.map((c) => c.slice());
    }
    const entry = spectrum.palette[i];
    const oldR = entry[0];
    const oldG = entry[1];
    const oldB = entry[2];
    const isOld = (c) => c[0] === oldR && c[1] === oldG && c[2] === oldB;
    for (const p of spectrum.palette) {
      if (isOld(p)) {
        p[0] = rgb[0];
        p[1] = rgb[1];
        p[2] = rgb[2];
      }
    }
    for (const p of state.manualPalette) {
      if (isOld(p)) {
        p[0] = rgb[0];
        p[1] = rgb[1];
        p[2] = rgb[2];
      }
    }
    state.useManual = true;
    const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
    for (const f of beams) {
      if (f.color[0] === rgb[0] && f.color[1] === rgb[1] && f.color[2] === rgb[2]) {
        f.lab = lab;
      }
    }
    paint();
    updateHud();
  },
  onTogglePlay: togglePlay,
  onSingleStep: () => {
    if (optics && beams.length) {
      propagate(beams, optics, state.inverse ? getPulses() : null, state.inverse ? state.drive : 0);
      state.frame += 1;
      paint();
      updateHud();
    }
  },
  onReset: resetOptics,
  onMute: () => {
    const muted = toggleMute();
    ui.setMuteLabel(muted);
  },
  onRecord: toggleRecording,
  onFullscreen: toggleFullscreen,
  onTogglePopout: togglePopout,
  onToggleAuto: toggleAuto,
  onTrackFile: handleTrackFile,
  onEngine: (name) => setEngine(name),
});

function handleParam(key) {
  if (key === "volume") {
    setVolume(state.volume);
    return;
  }
  if (key === "trackLoop") {
    setTrackLoop(state.trackLoop);
    return;
  }
  if (key === "drive") return;
  if (key === "inverse") {
    resetPulses();
    syncAudioSource();
    paint();
    return;
  }
  if (key === "kColors") {
    resetManual();
    rebuildAll();
    return;
  }
  if (key === "gridW" || key === "sat") {
    rebuildAll();
    return;
  }
  if (key === "density" || key === "dispersion" || key === "minArea" || key === "seed") {
    rebuildBeams();
    return;
  }
  if (key === "focus" && optics) optics.focus = state.focus;
  if (key === "step") {
    state.step = Math.max(3, state.step);
    if (optics) optics.step = state.step;
  }
  paint();
  updateHud();
}

async function handleFile(file) {
  try {
    sourceImage = await loadImageFromFile(file);
    resetManual();
    rebuildAll();
  } catch (err) {
    console.error(err);
    ui.setStats("error cargando imagen");
  }
}

async function handleDemo() {
  try {
    await discoverSourceImages();
    const photon = sourceImages.findIndex((u) => u.endsWith("/photon.png"));
    sourceIndex = photon >= 0 ? photon : 0;
    sourceImage = await loadImageFromUrl(sourceImages[sourceIndex]);
    resetManual();
    rebuildAll();
  } catch (err) {
    console.error(err);
    ui.setStats("error en demo (¿servidor local?)");
  }
}

async function changeSource(delta) {
  if (sourceLoading) return;
  sourceLoading = true;
  try {
    if (!sourceImages.length) await discoverSourceImages();
    const next = (sourceIndex + delta + sourceImages.length) % sourceImages.length;
    const img = await loadImageFromUrl(sourceImages[next]);
    sourceImage = img;
    sourceIndex = next;
    resetManual();
    rebuildAll();
  } catch (err) {
    console.error(err);
    ui.setStats("error cargando imagen");
  } finally {
    sourceLoading = false;
  }
}

function rebuildAll() {
  if (!sourceImage) return;
  const manual = state.useManual ? state.manualPalette : null;
  spectrum = buildSpectrum(sourceImage, {
    gridW: state.gridW,
    kColors: state.kColors,
    sat: state.sat,
    manualPalette: manual,
  });
  if (!state.useManual) {
    state.manualPalette = spectrum.palette.map((c) => c.slice());
    ui.renderPalette(spectrum.palette);
  } else {
    ui.renderPalette(state.manualPalette, { keepManual: true });
  }
  rebuildBeams();
}

function rebuildBeams() {
  if (!spectrum) return;
  beamsEmptyRetried = false;
  beams = extractBeams(spectrum, {
    minArea: state.minArea,
    density: state.density,
    dispersion: state.dispersion,
    seed: state.seed,
  });
  colorWeights = computeWeights();
  optics = createOptics(beams, {
    focus: state.focus,
    step: state.step,
    seed: state.seed,
    gridW: spectrum.gridW,
    gridH: spectrum.gridH,
  });
  state.frame = 0;
  paint();
  updateHud();
}

function resetManual() {
  state.useManual = false;
  state.manualPalette = null;
}

function computeWeights() {
  if (!spectrum) return [];
  const index = new Map(spectrum.palette.map((c, i) => [c, i]));
  const w = new Array(spectrum.palette.length).fill(0);
  for (const f of beams) {
    const i = index.get(f.color);
    if (i !== undefined) w[i] += f.filled;
  }
  const total = spectrum.gridW * spectrum.gridH;
  return w.map((v) => v / total);
}

function resetOptics() {
  stopAudio();
  stopTrack();
  if (state.playing) {
    state.playing = false;
    ui.setPlayLabel(false);
  }
  Object.assign(state, DEFAULTS, {
    manualPalette: state.manualPalette,
    useManual: state.useManual,
    playing: false,
    frame: 0,
    mode: state.mode,
  });
  ui.setMode(state.mode);
  ui.syncControls(DEFAULTS);
  setVolume(state.volume);
  setTrackLoop(state.trackLoop);
  ui.setTrackLabel(getTrackName());
  ui.setEngineEnabled(true);
  ui.setEngine(getEngine());
  if (optics) {
    optics.focus = state.focus;
    optics.step = state.step;
    optics.t = 0;
    for (const f of beams) {
      f.x = f.ox;
      f.y = f.oy;
      f.vx = 0;
      f.vy = 0;
    }
  }
  state.frame = 0;
  paint();
  updateHud();
}

function syncAudioSource() {
  setInverseMode(state.inverse);
  ui.setEngineEnabled(!state.inverse);
  if (state.inverse) {
    if (state.playing) playTrack();
    else stopTrack();
  } else {
    stopTrack();
    if (state.playing) startAudio().catch(() => {});
    else stopAudio();
  }
}

async function handleTrackFile(file) {
  ui.setTrackLabel("cargando…");
  const ok = await loadTrack(file);
  ui.setTrackLabel(ok ? getTrackName() : "error al cargar");
  if (ok) {
    setTrackLoop(state.trackLoop);
    if (state.inverse && state.playing) playTrack();
  }
}

function togglePlay() {
  state.playing = !state.playing;
  ui.setPlayLabel(state.playing);
  lastTick = performance.now();
  if (state.playing) {
    if (state.inverse) playTrack();
    else startAudio().catch(() => {});
  } else {
    if (state.inverse) stopTrack();
    else stopAudio();
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else if (canvas.requestFullscreen) {
    canvas.requestFullscreen().catch(() => {});
  }
}

document.addEventListener("fullscreenchange", () => {
  ui.setFullLabel(Boolean(document.fullscreenElement));
});

const POP_W = 960;
const POP_H = 720;
const POP_KEY = "luminoise.popout.box";

let popWin = null;
let popCtx = null;
let popCanvas = null;
let popPoll = null;
let popFitted = false;

function popStopPoll() {
  if (popPoll) {
    clearInterval(popPoll);
    popPoll = null;
  }
}

function popIsOpen() {
  return Boolean(popWin && !popWin.closed);
}

function popReadBox() {
  try {
    const raw = localStorage.getItem(POP_KEY);
    const b = raw ? JSON.parse(raw) : null;
    if (b && Number.isFinite(b.x) && Number.isFinite(b.y) && b.w > 200 && b.h > 200) return b;
  } catch {}
  return null;
}

function popSaveBox() {
  if (!popIsOpen() || popWin.document.fullscreenElement) return;
  const scr = popWin.screen;
  if (scr && popWin.outerWidth >= scr.width && popWin.outerHeight >= scr.height) return;
  try {
    localStorage.setItem(
      POP_KEY,
      JSON.stringify({
        x: popWin.screenX,
        y: popWin.screenY,
        w: popWin.outerWidth,
        h: popWin.outerHeight,
      }),
    );
  } catch {}
}

function popAjustarCanvas() {
  if (!popCanvas || !popWin || popWin.closed) return false;
  const ancho = popWin.innerWidth;
  const alto = popWin.innerHeight;
  if (!(ancho > 2 && alto > 2)) return false;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(ancho * dpr));
  const h = Math.max(1, Math.round(alto * dpr));
  if (popCanvas.width === w && popCanvas.height === h) return false;
  popCanvas.width = w;
  popCanvas.height = h;
  return true;
}

function popToggleFullscreen() {
  if (!popIsOpen()) return;
  const d = popWin.document;
  if (d.fullscreenElement) {
    d.exitFullscreen().catch(() => {});
    return;
  }
  if (!d.documentElement.requestFullscreen) return;
  popSaveBox();
  d.documentElement.requestFullscreen().catch(() => {});
}

function popFitWindow() {
  if (!popIsOpen() || popFitted) return false;
  const innerW = popWin.innerWidth;
  const innerH = popWin.innerHeight;
  if (!(innerW > 0 && innerH > 0)) return false;
  const chromeW = popWin.outerWidth - innerW;
  const chromeH = popWin.outerHeight - innerH;
  popWin.resizeTo(POP_W + chromeW, POP_H + chromeH);
  popFitted = true;
  return true;
}

function popBuildDoc() {
  const d = popWin.document;
  d.title = "Luminoise - out";
  d.documentElement.style.cssText = "background:#000;overflow:hidden;height:100%";
  d.body.style.cssText = "margin:0;padding:0;background:#000;overflow:hidden;height:100vh;width:100vw";
  const c = d.createElement("canvas");
  c.id = "popview";
  c.width = POP_W;
  c.height = POP_H;
  c.style.cssText = "display:block;width:100vw;height:100vh;image-rendering:pixelated";
  d.body.appendChild(c);
  popCanvas = c;
  d.addEventListener("keydown", (e) => {
    if (e.key !== "f" && e.key !== "F") return;
    e.preventDefault();
    popToggleFullscreen();
  });
  popWin.addEventListener("resize", () => {
    popFitWindow();
    if (popAjustarCanvas()) syncPopout();
  });
  d.addEventListener("fullscreenchange", () => {
    if (popAjustarCanvas()) syncPopout();
  });
  return c.getContext("2d");
}

function openPopout() {
  const box = popReadBox();
  const feats = "menubar=no,toolbar=no,location=no,status=no";
  popWin = box
    ? window.open(
        "",
        "luminoise-popout",
        `${feats},left=${box.x},top=${box.y},width=${box.w},height=${box.h}`,
      )
    : window.open("", "luminoise-popout", `${feats},width=700,height=560`);
  if (!popWin) return false;
  popCtx = popBuildDoc();
  popFitted = false;
  popFitWindow();
  popWin.focus();
  popWin.addEventListener("beforeunload", popSaveBox);
  popStopPoll();
  popPoll = setInterval(() => {
    if (!popIsOpen()) {
      closePopout();
      return;
    }
    if (popIsOpen()) popFitWindow();
    if (popAjustarCanvas()) syncPopout();
  }, 700);
  syncPopout();
  return true;
}

function closePopout() {
  if (popIsOpen()) {
    popSaveBox();
    popWin.removeEventListener("beforeunload", popSaveBox);
    popWin.close();
  }
  popStopPoll();
  popWin = null;
  popCtx = null;
  popCanvas = null;
  ui.setPopLabel(false);
}

function togglePopout() {
  if (popIsOpen()) {
    closePopout();
    return;
  }
  const ok = openPopout();
  ui.setPopLabel(ok);
  if (!ok) ui.setStats("el navegador ha bloqueado la ventana");
}

function syncPopout() {
  if (!popIsOpen()) {
    if (popWin || popCtx) {
      popWin = null;
      popCtx = null;
      popCanvas = null;
      popStopPoll();
      ui.setPopLabel(false);
    }
    return;
  }
  if (!popCtx) return;
  popAjustarCanvas();
  try {
    popCtx.drawImage(canvas, 0, 0, popCanvas.width, popCanvas.height);
  } catch {
    closePopout();
  }
}

window.addEventListener("beforeunload", () => closePopout());
window.addEventListener("pagehide", () => closePopout());

window.addEventListener("keydown", (e) => {
  if (e.key !== "f" && e.key !== "F") return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  toggleFullscreen();
});

window.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  e.preventDefault();
  changeSource(e.key === "ArrowRight" ? 1 : -1).catch(() => {});
});

canvas.addEventListener("dblclick", toggleFullscreen);

const AUTO_STEP_MS = 33000;
const AUTO_MODES = ["continuous", "glass", "diffraction", "grain"];
let autoTimer = null;

const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

async function autoStep() {
  if (!state.playing) return;
  const values = {
    density: Number(rand(0.15, 0.45).toFixed(2)),
    dispersion: Number(rand(0, 0.6).toFixed(2)),
    minArea: randInt(1, 8),
    gridW: randInt(32, 128),
    kColors: randInt(4, 24),
    sat: Number(rand(1, 1.3).toFixed(2)),
    focus: Number(rand(0, 1).toFixed(2)),
    step: randInt(3, 10),
    seed: randInt(1, 99),
    halos: Math.random() > 0.2,
    halosPct: randInt(0, 20) * 5,
    streaks: Math.random() > 0.2,
    maxStreaks: randInt(0, 24) * 5,
    shadows: Math.random() > 0.3,
    shadowChains: randInt(0, 4),
    mode: AUTO_MODES[randInt(0, AUTO_MODES.length - 1)],
  };
  const modeChanged = values.mode !== state.mode;
  const { mode, ...params } = values;
  Object.assign(state, params);
  ui.syncControls(params);
  if (modeChanged) {
    state.mode = mode;
    ui.setMode(mode);
  }

  await discoverSourceImages();
  if (!state.playing) return;
  if (!sourceLoading) {
    sourceLoading = true;
    const next = (sourceIndex + 1) % sourceImages.length;
    try {
      const img = await loadImageFromUrl(sourceImages[next]);
      if (!state.playing) return;
      sourceImage = img;
      sourceIndex = next;
      resetManual();
    } catch (err) {
      console.error(err);
    } finally {
      sourceLoading = false;
    }
  }
  if (!state.playing) return;
  rebuildAll();
}

function toggleAuto() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  } else {
    autoTimer = setInterval(() => autoStep().catch(() => {}), AUTO_STEP_MS);
    autoStep().catch(() => {});
  }
  ui.setAutoLabel(Boolean(autoTimer));
}

function paint() {
  if (!spectrum) {
    ctx.fillStyle = "#111111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#777777";
    ctx.font = "14px monospace";
    ctx.fillText("Carga una imagen o pulsa Ejemplo", 24, 40);
    syncPopout();
    return;
  }
  expose(ctx, canvas, spectrum, beams, {
    mode: state.mode,
    halos: state.halos,
    halosPct: state.halosPct,
    streaks: state.streaks,
    maxStreaks: state.maxStreaks,
    shadows: state.shadows,
    shadowChains: state.shadowChains,
    frame: state.frame,
  });
  if (!state.inverse) {
    updateAudio({
      colors: spectrum.palette,
      weights: colorWeights,
      focus: state.focus,
      mode: state.mode,
      fps: state.fps,
      sat: state.sat,
      seed: state.seed,
    });
  }
  syncPopout();
}

function updateHud() {
  if (!spectrum) {
    ui.setStats("sin espectro");
    return;
  }
  const cov = beams.length ? coverageRatio(beams, spectrum.gridW, spectrum.gridH) : 0;
  const dE = meanDeltaE(beams);
  ui.setStats(
    `elems <b>${beams.length}</b> · grid <b>${spectrum.gridW}×${spectrum.gridH}</b> · cov <b>${(cov * 100).toFixed(0)}%</b> · ΔE <b>${dE.toFixed(1)}</b>`,
  );
}

function toggleRecording() {
  if (isRecording()) {
    stopRecording();
    ui.setRecordLabel(false);
    return;
  }
  const started = startRecording(canvas, getRecordStream(), Math.max(24, state.fps));
  ui.setRecordLabel(started);
}

function tick(now) {
  if (!state.playing || !optics) return;
  if (!beams.length && spectrum && !beamsEmptyRetried) {
    rebuildBeams();
    beamsEmptyRetried = true;
  }
  if (!beams.length) return;
  const interval = 1000 / state.fps;
  if (now - lastTick < interval) return;
  lastTick = now;
  propagate(beams, optics, state.inverse ? getPulses() : null, state.inverse ? state.drive : 0);
  state.frame += 1;
  paint();
  if (state.frame % 5 === 0) updateHud();
}

function loop(now) {
  requestAnimationFrame(loop);
  tick(performance.now());
}

const BG_TICK_MS = 33;
setInterval(() => {
  if (!state.playing) return;
  tick(performance.now());
}, BG_TICK_MS);

ui.setEngine(getEngine());
ui.setEngineEnabled(!state.inverse);
paint();
updateHud();
requestAnimationFrame(loop);
handleDemo().catch(() => {});

window.__luminoise = {
  state,
  paint,
  autoStep,
  toggleAuto,
  toggleFullscreen,
  get auto() {
    return Boolean(autoTimer);
  },
  get recording() {
    return getRecordingInfo();
  },
  get beams() {
    return beams;
  },
  get spectrum() {
    return spectrum;
  },
  audio: {
    startAudio,
    stopAudio,
    toggleMute,
    setVolume,
    isMuted,
    updateAudio,
    debug: audioDebug,
    getPulses,
    resetPulses,
    setInverseMode,
    loadTrack,
    playTrack,
    stopTrack,
    isTrackPlaying,
    getTrackName,
    setTrackLoop,
    getEngine,
    setEngine,
  },
};
