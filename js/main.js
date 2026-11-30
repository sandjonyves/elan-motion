/* Élan — logique du panneau */
(function () {
  "use strict";

  const PRESETS = window.ELAN_PRESETS || [];
  const Ease = window.ElanEase;
  const isCEP = !!(window.__adobe_cep__ && window.__adobe_cep__.evalScript);

  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const STORE_KEY = "elan.settings.v1";
  const FAV_KEY = "elan.favorites.v1";

  // ---------- État ----------
  const settings = Object.assign(
    { duration: 0.5, intensity: 1, ease: "default", dir: "left", cat: "in" },
    readJSON(STORE_KEY, {})
  );
  const favorites = new Set(readJSON(FAV_KEY, []));
  let query = "";
  let busy = false;

  function readJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function saveSettings() { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); }
  function saveFavs() { localStorage.setItem(FAV_KEY, JSON.stringify([...favorites])); }

  // ---------- Communication avec Premiere ----------
  function evalHost(script) {
    return new Promise(resolve => {
      if (!isCEP) { resolve("DEMO|"); return; }
      window.__adobe_cep__.evalScript(script, res => resolve(res == null ? "" : String(res)));
    });
  }

  function parseResult(res) {
    if (res === "EvalScript error.") return { ok: false, msg: "Erreur du script Premiere (EvalScript)." };
    const i = res.indexOf("|");
    const code = i < 0 ? res : res.slice(0, i);
    const msg = i < 0 ? "" : res.slice(i + 1);
    return { ok: code === "OK" || code === "DEMO", demo: code === "DEMO", msg };
  }

  function extensionPath() {
    let p = decodeURI(window.__adobe_cep__.getSystemPath("extension"));
    p = navigator.platform.indexOf("Win") === 0 ? p.replace("file:///", "") : p.replace("file://", "");
    return p;
  }

  // Le manifest charge déjà host.jsx ; on le recharge si besoin (ex. après un rechargement du panneau).
  async function ensureHost() {
    if (!isCEP) return;
    const t = await evalHost("typeof Elan");
    if (t !== "object") {
      const path = extensionPath().replace(/\\/g, "/") + "/jsx/host.jsx";
      await evalHost('$.evalFile("' + path.replace(/"/g, '\\"') + '")');
    }
  }

  // ---------- Construction des données d'animation ----------
  function scaleState(state, k) {
    state = state || {};
    return {
      slide: (state.slide || 0) * k,
      scale: state.scale === undefined ? 1 : 1 + (state.scale - 1) * k,
      rot: (state.rot || 0) * k,
      opacity: state.opacity === undefined ? 1 : state.opacity
    };
  }

  function easeFamily(preset) {
    return settings.ease === "default" ? preset.ease : settings.ease;
  }

  function dirVec(preset, flip) {
    if (!preset.directional) return [0, 0];
    const d = DIRS[settings.dir] || DIRS.left;
    return flip ? [-d[0], -d[1]] : d.slice();
  }

  function samples(mode, family, dur, fps) {
    const fn = Ease.forMode(family, mode);
    const frames = Math.max(2, Math.round(dur * fps));
    const out = [];
    for (let i = 0; i <= frames; i++) {
      const f = i / frames;
      out.push([+f.toFixed(5), +fn(f).toFixed(5)]);
    }
    return out;
  }

  function makePart(mode, state, preset, flip, maxFrac, fps) {
    const family = easeFamily(preset);
    return {
      mode,
      state: scaleState(state, settings.intensity),
      dir: dirVec(preset, flip),
      dur: settings.duration,
      maxFrac,
      samples: samples(mode, family, settings.duration, fps)
    };
  }

  function buildPayload(preset, fps) {
    if (preset.cat === "transition") {
      return {
        kind: "transition",
        a: makePart("out", preset.a.to, preset, !!preset.a.flip, 0.5, fps),
        b: makePart("in", preset.b.from, preset, !!preset.b.flip, 0.5, fps)
      };
    }
    const mode = preset.cat;
    const state = mode === "in" ? preset.from : preset.to;
    return { kind: mode, part: makePart(mode, state, preset, false, 1, fps) };
  }

  // ---------- Application ----------
  async function applyPreset(preset, card) {
    if (busy) return;
    if (!isCEP) {
      setStatus("Mode démo : ouvre le panneau dans Premiere Pro pour appliquer « " + preset.name + " ».", "");
      return;
    }
    busy = true;
    card && card.classList.add("busy");
    setStatus("Application de « " + preset.name + " »…", "");
    try {
      await ensureHost();
      const info = parseResult(await evalHost("Elan.info()"));
      if (!info.ok) { setStatus(info.msg, "err"); return; }
      const fps = parseFloat(info.msg) || 25;
      const payload = buildPayload(preset, fps);
      const res = parseResult(await evalHost("Elan.apply(" + JSON.stringify(payload) + ")"));
      setStatus(res.ok ? "✔ " + res.msg : res.msg, res.ok ? "ok" : "err");
    } catch (e) {
      setStatus("Erreur : " + e.message, "err");
    } finally {
      busy = false;
      card && card.classList.remove("busy");
    }
  }

  async function resetSelected() {
    if (!isCEP) { setStatus("Mode démo : rien à supprimer.", ""); return; }
    await ensureHost();
    const res = parseResult(await evalHost("Elan.reset()"));
    setStatus(res.ok ? "✔ " + res.msg : res.msg, res.ok ? "ok" : "err");
  }

  // ---------- Aperçu animé ----------
  function cssFor(stateScaled, dir, t) {
    // t = 0 -> état normal, t = 1 -> état extrême
    const s = stateScaled;
    const x = dir[0] * s.slide * t * 100;
    const y = dir[1] * s.slide * t * 100;
    const sc = 1 + (s.scale - 1) * t;
    const r = s.rot * t;
    const o = 1 + (s.opacity - 1) * t;
    return {
      transform: `translate(${x}%, ${y}%) scale(${Math.max(sc, 0)}) rotate(${r}deg)`,
      opacity: Math.min(Math.max(o, 0), 1)
    };
  }

  function applyCss(el, css) {
    el.style.transform = css.transform;
    el.style.opacity = css.opacity;
  }

  function startPreview(card, preset) {
    const a = card.querySelector(".clip.a");
    const b = card.querySelector(".clip.b");
    const dur = Math.min(Math.max(settings.duration, 0.25), 1.5) * 1000;
    const hold = 450;
    const family = easeFamily(preset);
    let raf, t0 = performance.now();

    function frame(now) {
      const el = now - t0;
      if (preset.cat === "in") {
        const cycle = dur + hold * 2;
        const t = (el % cycle) - hold;
        const p = Math.min(Math.max(t / dur, 0), 1);
        const e = Ease.forMode(family, "in")(p);
        applyCss(a, cssFor(scaleState(preset.from, settings.intensity), dirVec(preset), 1 - e));
      } else if (preset.cat === "out") {
        const cycle = dur + hold * 2;
        const t = (el % cycle) - hold;
        const p = Math.min(Math.max(t / dur, 0), 1);
        const e = Ease.forMode(family, "out")(p);
        applyCss(a, cssFor(scaleState(preset.to, settings.intensity), dirVec(preset), e));
      } else {
        const cycle = dur * 2 + hold * 2;
        const t = (el % cycle) - hold;
        if (t < dur) {
          const p = Math.min(Math.max(t / dur, 0), 1);
          const e = Ease.forMode(family, "out")(p);
          b.style.visibility = "hidden";
          a.style.visibility = "visible";
          applyCss(a, cssFor(scaleState(preset.a.to, settings.intensity), dirVec(preset, !!preset.a.flip), e));
        } else {
          const p = Math.min((t - dur) / dur, 1);
          const e = Ease.forMode(family, "in")(p);
          a.style.visibility = "hidden";
          b.style.visibility = "visible";
          applyCss(b, cssFor(scaleState(preset.b.from, settings.intensity), dirVec(preset, !!preset.b.flip), 1 - e));
        }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      [a, b].forEach(el => { if (el) { el.style.transform = ""; el.style.opacity = ""; el.style.visibility = ""; } });
      if (b) b.style.visibility = "hidden";
    };
  }

  // ---------- Rendu ----------
  const grid = document.getElementById("grid");
  const statusEl = document.getElementById("status");

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function catLabel(c) {
    return { in: "entrée", out: "sortie", transition: "transition" }[c] || c;
  }

  function render() {
    const q = query.trim().toLowerCase();
    const list = PRESETS.filter(p => {
      if (settings.cat === "fav") { if (!favorites.has(p.id)) return false; }
      else if (p.cat !== settings.cat) return false;
      return !q || p.name.toLowerCase().includes(q);
    });

    grid.innerHTML = "";
    if (!list.length) {
      const div = document.createElement("div");
      div.className = "empty";
      div.textContent = settings.cat === "fav"
        ? "Aucun favori. Survole un preset et clique sur ☆."
        : "Aucun preset trouvé.";
      grid.appendChild(div);
      return;
    }

    for (const p of list) {
      const card = document.createElement("div");
      card.className = "card";
      card.title = p.cat === "transition"
        ? "Sélectionne 2 clips consécutifs ou plus, puis clique."
        : "Sélectionne un ou plusieurs clips, puis clique.";

      const stage = document.createElement("div");
      stage.className = "stage";
      const a = document.createElement("div");
      a.className = "clip a"; a.textContent = "A";
      stage.appendChild(a);
      if (p.cat === "transition") {
        const b = document.createElement("div");
        b.className = "clip b"; b.textContent = "B";
        b.style.visibility = "hidden";
        stage.appendChild(b);
      }

      const name = document.createElement("div");
      name.className = "name";
      name.textContent = p.name;
      if (settings.cat === "fav") {
        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = catLabel(p.cat);
        name.appendChild(badge);
      }

      const fav = document.createElement("button");
      fav.className = "fav" + (favorites.has(p.id) ? " on" : "");
      fav.textContent = favorites.has(p.id) ? "★" : "☆";
      fav.title = "Favori";
      fav.addEventListener("click", ev => {
        ev.stopPropagation();
        if (favorites.has(p.id)) favorites.delete(p.id); else favorites.add(p.id);
        saveFavs();
        if (settings.cat === "fav") render();
        else { fav.classList.toggle("on"); fav.textContent = favorites.has(p.id) ? "★" : "☆"; }
      });

      card.append(stage, name, fav);

      let stop = null;
      card.addEventListener("mouseenter", () => { stop = startPreview(card, p); });
      card.addEventListener("mouseleave", () => { if (stop) stop(); stop = null; });
      card.addEventListener("click", () => applyPreset(p, card));

      grid.appendChild(card);
    }
  }

  // ---------- Contrôles ----------
  function initControls() {
    const dur = document.getElementById("duration");
    const durVal = document.getElementById("durationVal");
    const inten = document.getElementById("intensity");
    const intenVal = document.getElementById("intensityVal");
    const ease = document.getElementById("ease");
    const search = document.getElementById("search");

    dur.value = settings.duration;
    inten.value = settings.intensity;
    const showDur = () => { durVal.textContent = Number(settings.duration).toFixed(2) + " s"; };
    const showInt = () => { intenVal.textContent = Math.round(settings.intensity * 100) + " %"; };
    showDur(); showInt();

    dur.addEventListener("input", () => { settings.duration = parseFloat(dur.value); showDur(); saveSettings(); });
    inten.addEventListener("input", () => { settings.intensity = parseFloat(inten.value); showInt(); saveSettings(); });

    const optDefault = new Option("Par défaut (preset)", "default");
    ease.add(optDefault);
    for (const [key, f] of Object.entries(Ease.families)) ease.add(new Option(f.label, key));
    ease.value = settings.ease;
    ease.addEventListener("change", () => { settings.ease = ease.value; saveSettings(); });

    search.addEventListener("input", () => { query = search.value; render(); });

    document.querySelectorAll("#tabs button").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.cat === settings.cat);
      btn.addEventListener("click", () => {
        settings.cat = btn.dataset.cat;
        saveSettings();
        document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("active", b === btn));
        render();
      });
    });

    document.querySelectorAll("#dirs button").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.dir === settings.dir);
      btn.addEventListener("click", () => {
        settings.dir = btn.dataset.dir;
        saveSettings();
        document.querySelectorAll("#dirs button").forEach(b => b.classList.toggle("active", b === btn));
      });
    });

    document.getElementById("resetBtn").addEventListener("click", resetSelected);
  }

  initControls();
  render();
  if (!isCEP) setStatus("Mode démo (hors Premiere) : survole les presets pour les prévisualiser.", "");
  else ensureHost();

  // Exposé pour les tests
  window.__elan = { buildPayload, scaleState, samples };
})();
