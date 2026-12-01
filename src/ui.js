export function bindUI(state, handlers) {
  const $ = (id) => document.getElementById(id);

  const ranges = [
    ["p_density", "o_density", "density", (v) => Number(v).toFixed(2)],
    ["p_dispersion", "o_dispersion", "dispersion", (v) => Number(v).toFixed(2)],
    ["p_minArea", "o_minArea", "minArea", (v) => String(v)],
    ["p_gridW", "o_gridW", "gridW", (v) => String(v)],
    ["p_k", "o_k", "kColors", (v) => String(v)],
    ["p_sat", "o_sat", "sat", (v) => Number(v).toFixed(2)],
    ["p_focus", "o_focus", "focus", (v) => Number(v).toFixed(2)],
    ["p_step", "o_step", "step", (v) => String(v)],
    ["p_fps", "o_fps", "fps", (v) => String(v)],
    ["p_seed", "o_seed", "seed", (v) => String(v)],
    ["p_halos", null, "halos", String],
    ["p_halosPct", "o_halosPct", "halosPct", (v) => String(v)],
    ["p_streaks", null, "streaks", String],
    ["p_maxStreaks", "o_maxStreaks", "maxStreaks", (v) => String(v)],
    ["p_shadows", null, "shadows", String],
    ["p_shadowChains", "o_shadowChains", "shadowChains", (v) => String(v)],
    ["p_vol", "o_vol", "volume", (v) => Number(v).toFixed(2)],
    ["p_drive", "o_drive", "drive", (v) => Number(v).toFixed(2)],
    ["p_inverse", null, "inverse", String],
    ["p_trackLoop", null, "trackLoop", String],
  ];

  const boolKeys = new Set(["halos", "streaks", "shadows", "inverse", "trackLoop"]);
  const controls = new Map();

  for (const [pid, oid, key, fmt] of ranges) {
    const el = $(pid);
    const out = oid ? $(oid) : null;
    if (!el) continue;
    const isBool = boolKeys.has(key);
    controls.set(key, { el, out, fmt, isBool });
    if (isBool) el.checked = Boolean(state[key]);
    else el.value = state[key];
    if (out) out.textContent = fmt(state[key]);
    el.addEventListener("input", () => {
      if (isBool) state[key] = el.checked;
      else state[key] = Number(el.value);
      if (out) out.textContent = fmt(isBool ? (state[key] ? "1" : "0") : el.value);
      handlers.onParam?.(key, state[key]);
    });
  }

  function writeControl(key, value) {
    const c = controls.get(key);
    if (!c) return;
    if (c.isBool) {
      c.el.checked = Boolean(value);
      if (c.out) c.out.textContent = value ? "1" : "0";
    } else {
      c.el.value = value;
      if (c.out) c.out.textContent = c.fmt(value);
    }
  }

  const modes = $("modes");
  modes?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-mode]");
    if (!btn) return;
    setMode(btn.dataset.mode);
    state.mode = btn.dataset.mode;
    handlers.onMode?.(state.mode);
  });

  function setMode(mode) {
    modes?.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === mode);
    });
  }

  const drop = $("drop");
  const file = $("file");
  const handleFiles = async (files) => {
    if (!files?.[0]) return;
    const f = files[0];
    if (file) file.value = "";
    await handlers.onImage?.(f);
  };
  file?.addEventListener("change", () => handleFiles(file.files));
  drop?.addEventListener("dragover", (e) => {
    e.preventDefault();
    drop.classList.add("over");
  });
  drop?.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop?.addEventListener("drop", (e) => {
    e.preventDefault();
    drop.classList.remove("over");
    handleFiles(e.dataTransfer.files);
  });

  $("btnDemo")?.addEventListener("click", () => handlers.onDemo?.());
  $("btnPlay")?.addEventListener("click", () => handlers.onTogglePlay?.());
  $("btnStep")?.addEventListener("click", () => handlers.onSingleStep?.());
  $("btnReset")?.addEventListener("click", () => handlers.onReset?.());
  $("btnMute")?.addEventListener("click", () => handlers.onMute?.());
  $("btnRec")?.addEventListener("click", () => handlers.onRecord?.());
  $("btnFull")?.addEventListener("click", () => handlers.onFullscreen?.());
  $("btnPop")?.addEventListener("click", () => handlers.onTogglePopout?.());
  $("btnAuto")?.addEventListener("click", () => handlers.onToggleAuto?.());
  $("btnTrack")?.addEventListener("click", () => $("p_track")?.click());
  $("p_track")?.addEventListener("change", () => {
    const el = $("p_track");
    const f = el?.files?.[0];
    if (f) handlers.onTrackFile?.(f);
    if (el) el.value = "";
  });

  const audioModes = $("audioModes");
  audioModes?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-engine]");
    if (!btn || btn.disabled) return;
    handlers.onEngine?.(btn.dataset.engine);
  });
  window.addEventListener("luminoise:engine", (e) => setEngine(e.detail));

  function setEngine(name) {
    audioModes?.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset.engine === name);
    });
  }

  function setEngineEnabled(on) {
    audioModes?.querySelectorAll("button").forEach((b) => {
      b.disabled = !on;
    });
  }

  return {
    setPlayLabel(playing) {
      const b = $("btnPlay");
      if (b) b.textContent = playing ? "■ Pause" : "▶ Play";
    },
    setFullLabel(on) {
      const b = $("btnFull");
      if (b) b.textContent = on ? "Salir full" : "Full";
    },
    setPopLabel(on) {
      const b = $("btnPop");
      if (b) {
        b.textContent = on ? "Out activo" : "Out";
        b.classList.toggle("primary", on);
      }
    },
    setAutoLabel(on) {
      const b = $("btnAuto");
      if (b) {
        b.textContent = on ? "Auto on" : "Auto off";
        b.classList.toggle("primary", on);
      }
    },
    setRecordLabel(on) {
      const b = $("btnRec");
      if (b) {
        b.textContent = on ? "■ Stop" : "● Rec";
        b.classList.toggle("primary", on);
      }
    },
    syncControls(values) {
      for (const [key, v] of Object.entries(values)) writeControl(key, v);
    },
    setMode,
    setEngine,
    setEngineEnabled,
    setMuteLabel(muted) {
      const b = $("btnMute");
      if (b) b.textContent = muted ? "Audio off" : "Audio on";
    },
    setStats(html) {
      const el = $("stats");
      if (el) el.innerHTML = html;
    },
    setTrackLabel(name) {
      const el = $("trackName");
      if (el) el.textContent = name || "sin pista";
    },
    renderPalette(palette, { keepManual = false } = {}) {
      const el = $("palette");
      if (!el) return;
      el.innerHTML = "";
      const list = keepManual && state.manualPalette?.length ? state.manualPalette : palette;
      list.forEach(([r, g, b], i) => {
        const wrap = document.createElement("span");
        wrap.className = "sw";
        const hex = `#${[r, g, b].map((v) => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, "0")).join("")}`;
        const edit = document.createElement("input");
        edit.type = "color";
        edit.value = hex;
        edit.title = `rgb(${r},${g},${b})`;
        edit.addEventListener("change", () => {
          const h = edit.value;
          handlers.onEditColor?.(i, [
            parseInt(h.slice(1, 3), 16),
            parseInt(h.slice(3, 5), 16),
            parseInt(h.slice(5, 7), 16),
          ]);
        });
        wrap.appendChild(edit);
        el.appendChild(wrap);
      });
      const add = document.createElement("input");
      add.type = "color";
      add.title = "añadir color";
      add.value = "#edff45";
      add.addEventListener("change", () => {
        const hex = add.value;
        const rr = parseInt(hex.slice(1, 3), 16);
        const gg = parseInt(hex.slice(3, 5), 16);
        const bb = parseInt(hex.slice(5, 7), 16);
        handlers.onManualColor?.([rr, gg, bb]);
      });
      el.appendChild(add);
      if (!keepManual) state.manualPalette = palette.map((c) => c.slice());
    },
  };
}
