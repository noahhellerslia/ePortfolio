/* =====================================================================
   main.js — quantum-field engine, scene manager, router, and scenes.

   Structure
     1. Utilities
     2. Settings (sound, reduced motion) and Sound
     3. Themes: per-scene palettes and field behavior
     4. FieldEngine: Canvas 2D virtual particle pairs (+ grid fallback)
     4b. WebGL lattice-QCD vacuum: full-screen background and bubbles
     5. UI helpers: rich text, toggles, bubbles
     6. Scenes: each returns { init(root), update(dt, t), destroy() }
     7. SceneManager + hash router
     8. Boot: one shared requestAnimationFrame loop

   All copy comes from window.SITE (content.js).
   ===================================================================== */

(function () {
  "use strict";

  const SITE = window.SITE;
  if (!SITE) {
    console.error("content.js did not load; window.SITE is missing.");
    return;
  }

  /* -------------------------------------------------------------------
     1. Utilities
     ------------------------------------------------------------------- */

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  /** Tiny DOM builder: h("p", { class: "x", onClick: fn }, "text", childNode) */
  function h(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "style" && typeof value === "object") {
        for (const [prop, v] of Object.entries(value)) node.style.setProperty(prop, v);
      } else if (key.startsWith("on") && typeof value === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (value === true) node.setAttribute(key, "");
      else node.setAttribute(key, value);
    }
    for (const child of children.flat(Infinity)) {
      if (child == null || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  // localStorage can throw (private mode, some file:// contexts); never let that break the site.
  const store = {
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {}
    },
  };

  const session = {
    get(key) {
      try {
        return sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        sessionStorage.setItem(key, value);
      } catch {}
    },
  };

  /* -------------------------------------------------------------------
     2. Settings and Sound
     ------------------------------------------------------------------- */

  const STORAGE_KEYS = { music: "ep.music", sound: "ep.sound", reducedMotion: "ep.reducedMotion" };

  const Settings = {
    music: false, // off by default
    sound: false, // off by default
    reducedMotion: false,
    _subs: new Set(),

    init() {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      const saved = store.get(STORAGE_KEYS.reducedMotion);
      this.reducedMotion = saved === null ? mq.matches : saved === "1";
      this.sound = store.get(STORAGE_KEYS.sound) === "1";
      this.music = store.get(STORAGE_KEYS.music) === "1";
      // Follow OS changes until the visitor makes an explicit choice.
      mq.addEventListener?.("change", (e) => {
        if (store.get(STORAGE_KEYS.reducedMotion) === null) this._apply("reducedMotion", e.matches);
      });
      this._syncDom();
    },

    toggle(key) {
      const value = !this[key];
      store.set(STORAGE_KEYS[key], value ? "1" : "0");
      this._apply(key, value);
    },

    subscribe(fn) {
      this._subs.add(fn);
      return () => this._subs.delete(fn);
    },

    _apply(key, value) {
      this[key] = value;
      this._syncDom();
      this._subs.forEach((fn) => fn(key, value));
    },

    _syncDom() {
      document.documentElement.classList.toggle("reduce-motion", this.reducedMotion);
    },
  };

  /** Synthesized sounds; no audio files, nothing plays unless sound is on. */
  const Sound = {
    ctx: null,
    noise: null, // shared looping noise buffer for the water sound
    water: null, // live water voice while dragging

    _context() {
      if (!Settings.sound) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = this.ctx || new AC();
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    },

    /** A gain node, panned when the browser supports it. */
    _voice(ctx, dest, pan) {
      const env = ctx.createGain();
      if (ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        env.connect(p).connect(dest);
      } else env.connect(dest);
      return env;
    },

    /** One sine chirp from f0 to f1 with a fast attack and smooth decay. */
    _chirp(ctx, dest, t, f0, f1, glide, decay, level) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + glide);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(level, t + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(env).connect(dest);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    },

    /**
     * A deep water droplet: the rising "bloop" a drop makes, low and spread
     * across both ears (slightly detuned and delayed per side), over a
     * sub-bass body and a faint ripple after it.
     */
    drop(pitch = 1, gain = 0.27) {
      const ctx = this._context();
      if (!ctx) return;
      const t = ctx.currentTime;
      const out = ctx.createGain();
      out.gain.value = gain;
      const soften = ctx.createBiquadFilter();
      soften.type = "lowpass";
      soften.frequency.value = 1600;
      soften.connect(out).connect(ctx.destination);

      const left = this._voice(ctx, soften, -0.7);
      const right = this._voice(ctx, soften, 0.7);
      this._chirp(ctx, left, t, 190 * pitch, 560 * pitch, 0.06, 0.17, 0.8);
      this._chirp(ctx, right, t + 0.009, 196 * pitch, 575 * pitch, 0.06, 0.17, 0.8);
      this._chirp(ctx, soften, t, 120 * pitch, 62 * pitch, 0.12, 0.22, 1);
      this._chirp(ctx, left, t + 0.07, 420 * pitch, 900 * pitch, 0.04, 0.12, 0.14);
      this._chirp(ctx, right, t + 0.078, 430 * pitch, 920 * pitch, 0.04, 0.12, 0.14);
    },

    /** Short UI tap for ordinary button presses. */
    tap(pitch = 1) {
      const ctx = this._context();
      if (!ctx) return;
      const t = ctx.currentTime;
      const out = ctx.createGain();
      out.gain.value = 0.16;
      out.connect(ctx.destination);
      this._chirp(ctx, out, t, 520 * pitch, 780 * pitch, 0.018, 0.07, 0.9);
      this._chirp(ctx, out, t + 0.012, 260 * pitch, 180 * pitch, 0.04, 0.09, 0.35);
    },

    /** Looping noise with the harshest highs removed, made once. */
    _noise(ctx) {
      if (this.noise) return this.noise;
      const len = ctx.sampleRate * 2;
      const fade = Math.round(ctx.sampleRate * 0.1);
      const g = new Float32Array(len + fade);
      let last = 0;
      for (let i = 0; i < g.length; i++) {
        last = last * 0.5 + (Math.random() * 2 - 1) * 0.5;
        g[i] = last * 1.5;
      }
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      // Crossfade the overhang into the start so the loop has no seam.
      for (let i = 0; i < len; i++) {
        d[i] = i < fade ? g[i] * (i / fade) + g[len + i] * (1 - i / fade) : g[i];
      }
      return this.noise;
    },

    /**
     * Rushing water while dragging over the field: a broad hiss (the flow)
     * plus a narrow band whose pitch wobbles at two unrelated rates, which
     * reads as gurgling. Starts with a small surge.
     */
    waterStart() {
      const ctx = this._context();
      if (!ctx || this.water) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noise(ctx);
      src.loop = true;
      const level = ctx.createGain();
      level.gain.setValueAtTime(0.0001, t);
      level.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
      level.gain.setTargetAtTime(0.012, t + 0.06, 0.15);
      level.connect(ctx.destination);

      const low = ctx.createBiquadFilter();
      low.type = "highpass";
      low.frequency.value = 220;
      const flow = ctx.createBiquadFilter();
      flow.type = "lowpass";
      flow.frequency.value = 1100;
      flow.Q.value = 0.4;
      src.connect(low).connect(flow).connect(level);

      const gurgle = ctx.createBiquadFilter();
      gurgle.type = "bandpass";
      gurgle.frequency.value = 750;
      gurgle.Q.value = 3.5;
      const gurgleLevel = ctx.createGain();
      gurgleLevel.gain.value = 1.4;
      src.connect(gurgle).connect(gurgleLevel).connect(level);
      const lfos = [
        [5.3, 260],
        [8.9, 170],
      ].map(([rate, depth]) => {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = rate;
        const amount = ctx.createGain();
        amount.gain.value = depth;
        lfo.connect(amount).connect(gurgle.frequency);
        lfo.start(t);
        return lfo;
      });

      src.start(t, Math.random() * 1.5);
      this.water = { src, lfos, flow, gurgle, level };
    },

    /** `speed` is 0..1: faster drags rush louder and brighter. */
    waterSet(speed) {
      if (!this.water) return;
      const t = this.ctx.currentTime;
      this.water.level.gain.setTargetAtTime(0.012 + 0.045 * speed, t, 0.08);
      this.water.flow.frequency.setTargetAtTime(1100 + 2400 * speed, t, 0.1);
      this.water.gurgle.frequency.setTargetAtTime(750 + 500 * speed, t, 0.15);
    },

    waterStop() {
      if (!this.water) return;
      const { src, lfos, level } = this.water;
      const t = this.ctx.currentTime;
      level.gain.cancelScheduledValues(t);
      level.gain.setTargetAtTime(0.0001, t, 0.12);
      src.stop(t + 0.6);
      lfos.forEach((lfo) => lfo.stop(t + 0.6));
      this.water = null;
    },
  };

  const MUSIC_VOLUME = 0.21;

  /**
   * Background music: the tracks in content.js in a shuffled loop, faded in
   * and out. Follows Settings.music. Browsers only allow audio after a
   * click or key press, so if music was left on from earlier in the session
   * it starts on the first interaction. Pauses while the tab is hidden.
   */
  const Music = {
    audio: null,
    order: [],
    index: -1,
    fade: null,

    init() {
      const tracks = SITE.music || [];
      if (!tracks.length) return;
      this.audio = new Audio();
      this.audio.preload = "none";
      this.audio.volume = 0;
      this.audio.addEventListener("ended", () => this._next());
      // Skip a track that fails to load, but give up if every track fails.
      this.failures = 0;
      this.audio.addEventListener("playing", () => (this.failures = 0));
      this.audio.addEventListener("error", () => {
        if (Settings.music && ++this.failures < tracks.length) this._next();
      });

      Settings.subscribe((key, on) => key === "music" && (on ? this.play() : this.pause()));
      if (Settings.music) {
        const start = () => {
          document.removeEventListener("pointerdown", start);
          document.removeEventListener("keydown", start);
          if (Settings.music) this.play();
        };
        document.addEventListener("pointerdown", start);
        document.addEventListener("keydown", start);
      }
      document.addEventListener("visibilitychange", () => {
        if (!Settings.music) return;
        if (document.hidden) this.audio.pause();
        else this.play();
      });
    },

    _next() {
      const tracks = SITE.music;
      if (++this.index >= this.order.length) {
        const last = this.order[this.order.length - 1];
        this.order = tracks.map((_, i) => i).sort(() => Math.random() - 0.5);
        // Never repeat the same track across a reshuffle.
        if (this.order.length > 1 && this.order[0] === last) this.order.push(this.order.shift());
        this.index = 0;
      }
      this.audio.src = tracks[this.order[this.index]];
      this.play();
    },

    play() {
      if (!this.audio) return;
      if (!this.audio.src) return this._next();
      this.audio.play().catch(() => {});
      this._fadeTo(MUSIC_VOLUME, 2);
    },

    pause() {
      if (!this.audio) return;
      this._fadeTo(0, 0.8, () => this.audio.pause());
    },

    _fadeTo(target, seconds, done) {
      clearInterval(this.fade);
      const from = this.audio.volume;
      const start = performance.now();
      this.fade = setInterval(() => {
        const k = Math.min(1, (performance.now() - start) / (seconds * 1000));
        this.audio.volume = from + (target - from) * k;
        if (k < 1) return;
        clearInterval(this.fade);
        done?.();
      }, 50);
    },
  };

  /* -------------------------------------------------------------------
     3. Themes
     Every scene shares one design language; only these values change.
     Colors are [r, g, b]. Each theme needs exactly 4 particle colors so
     palettes can blend smoothly from one scene to the next.
     ------------------------------------------------------------------- */

  const FIELD_DEFAULTS = {
    density: 0.8, // fraction of the particle budget alive at once
    spread: [14, 44], // px a pair separates before re-annihilating
    life: [1.8, 3.8], // seconds per virtual pair
    drift: 5, // px/s random drift of a pair's center
    gridAlpha: 0.09,
    gridAmp: 5, // px of ambient grid ripple
  };

  // `orb` names the ORB_PALETTES entry used for that scene's bubbles.
  const THEMES = {
    welcome: {
      bg: [5, 7, 18],
      grid: [90, 120, 200],
      accent: [125, 211, 252],
      particles: [[125, 211, 252], [167, 139, 250], [236, 240, 255], [94, 234, 212]],
      orb: "lattice",
    },
    hub: {
      bg: [4, 8, 20],
      grid: [70, 140, 210],
      accent: [94, 234, 212],
      particles: [[94, 234, 212], [96, 165, 250], [244, 114, 182], [230, 240, 255]],
      density: 0.9,
      orb: "aurora",
    },
    "lattice-qcd": {
      bg: [10, 5, 14],
      grid: [160, 100, 180],
      accent: [248, 113, 113],
      particles: [[248, 113, 113], [74, 222, 128], [96, 165, 250], [250, 240, 255]],
      orb: "lattice",
    },
    "quantum-multiplication": {
      bg: [9, 8, 7],
      grid: [190, 150, 80],
      accent: [251, 191, 36],
      particles: [[251, 191, 36], [253, 230, 138], [129, 140, 248], [255, 250, 240]],
      orb: "gold",
    },
    qfirenet: {
      bg: [12, 6, 5],
      grid: [200, 110, 70],
      accent: [251, 146, 60],
      particles: [[251, 146, 60], [248, 113, 113], [253, 224, 71], [255, 240, 230]],
      orb: "ember",
    },
    limdd: {
      bg: [4, 11, 10],
      grid: [70, 180, 150],
      accent: [52, 211, 153],
      particles: [[52, 211, 153], [45, 212, 191], [190, 242, 100], [235, 255, 248]],
      orb: "emerald",
    },
    games: {
      bg: [5, 11, 12],
      grid: [70, 170, 160],
      accent: [45, 212, 191],
      particles: [[45, 212, 191], [251, 146, 60], [163, 230, 53], [255, 245, 235]],
      orb: "tropical",
    },
  };

  /*
   * Orb palettes, modeled on lattice-QCD action-density renders: a translucent
   * "shell" isosurface with hot cores ramping through three colors as the
   * density rises. "lattice" is the classic cyan / green / yellow / red.
   */
  const ORB_PALETTES = {
    lattice: { shell: [56, 120, 255], core: [[70, 225, 235], [255, 222, 70], [255, 84, 36]] },
    aurora: { shell: [150, 125, 255], core: [[90, 215, 255], [255, 120, 210], [255, 200, 110]] },
    gold: { shell: [255, 204, 96], core: [[255, 140, 70], [240, 80, 150], [150, 90, 255]] },
    ember: { shell: [255, 150, 95], core: [[255, 206, 90], [255, 84, 60], [205, 40, 110]] },
    emerald: { shell: [64, 232, 176], core: [[185, 255, 120], [255, 230, 100], [255, 120, 90]] },
    tropical: { shell: [64, 222, 214], core: [[255, 176, 84], [255, 90, 130], [180, 90, 255]] },
  };

  function resolveTheme(id) {
    const base = THEMES[id] || THEMES.hub;
    return structuredCloneSafe({ ...FIELD_DEFAULTS, ...base });
  }

  function structuredCloneSafe(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /** Move every numeric value in `cur` a fraction k toward `target`, in place. */
  function blendInto(cur, target, k) {
    for (const key of Object.keys(target)) {
      const a = cur[key];
      const b = target[key];
      if (typeof b === "number") cur[key] = lerp(a, b, k);
      else if (Array.isArray(b)) blendInto(a, b, k);
    }
  }

  /* -------------------------------------------------------------------
     4. FieldEngine
     A rippling grid plus virtual particle pairs: each pair appears at a
     point, separates along mirrored curved paths, then reconverges and
     annihilates (sometimes with a faint flash). Scenes call setTheme()
     to recolor it and may set `overlay` to draw themed visuals on top.
     ------------------------------------------------------------------- */

  class FieldEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      // When the WebGL vacuum is active this canvas only draws the vignette
      // (and any scene overlay); otherwise it draws the grid and virtual pairs.
      this.overlayMode = false;
      this.pairs = [];
      this.flashes = [];
      this.ripples = [];
      this.t = 0;
      this.spawnAcc = 0;
      this.theme = resolveTheme("welcome"); // current, blended values
      this.target = resolveTheme("welcome");
      this.sprites = [];
      this.spriteKey = "";
      this.spriteBuiltAt = 0;
      this.overlay = null; // (ctx, w, h, t) => void, set by scenes

      this.resize();
      this.prefill();

      let timer;
      window.addEventListener("resize", () => {
        clearTimeout(timer);
        timer = setTimeout(() => this.resize(), 120);
      });
    }

    resize() {
      // Cap DPR at 2: sharper than that costs fill-rate without a visible gain.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.w = w;
      this.h = h;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Particle budget scales with screen area, trimmed on dense displays.
      const base = clamp((w * h) / 7000, 36, 240);
      this.maxPairs = Math.round(base / (dpr > 1.5 ? 1.35 : 1));
      this.gridStep = w < 600 ? 40 : 56;

      this.vignette = this.ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.6);
      this.vignette.addColorStop(0, "rgba(0,0,0,0)");
      this.vignette.addColorStop(1, "rgba(0,0,0,0.6)");
    }

    /** Start with a populated field instead of an empty screen. */
    prefill() {
      const n = Math.round(this.maxPairs * this.theme.density * 0.8);
      for (let i = 0; i < n; i++) {
        this.spawnPair(rand(0, this.w), rand(0, this.h));
        const p = this.pairs[this.pairs.length - 1];
        if (p) p.age = rand(0, p.life);
      }
    }

    setTheme(id) {
      this.target = resolveTheme(id);
      document.documentElement.style.setProperty("--accent", this.target.accent.join(" "));
    }

    /** A circular wave through the grid, e.g. where the visitor clicks. */
    ripple(x, y, strength = 1) {
      if (Settings.reducedMotion) return;
      this.ripples.push({ x, y, age: 0, strength });
      if (this.ripples.length > 6) this.ripples.shift();
    }

    /** A cluster of energetic pairs, used when a bubble is activated. */
    burst(x, y, count = 12) {
      if (Settings.reducedMotion || this.overlayMode) return;
      for (let i = 0; i < count; i++) {
        this.spawnPair(x + rand(-8, 8), y + rand(-8, 8), { spreadMul: rand(1.6, 3), life: rand(0.8, 1.5), force: true });
      }
      this.ripple(x, y, 1.4);
    }

    spawnPair(x, y, opts = {}) {
      if (!opts.force && this.pairs.length >= this.maxPairs) return;
      const th = this.target;
      const angle = rand(0, TAU);
      this.pairs.push({
        x,
        y,
        dx: Math.cos(angle),
        dy: Math.sin(angle),
        spread: rand(th.spread[0], th.spread[1]) * (opts.spreadMul || 1),
        curl: rand(-0.45, 0.45), // sideways bend, like opposite charges in a field
        life: opts.life || rand(th.life[0], th.life[1]),
        age: 0,
        c: (Math.random() * th.particles.length) | 0,
        vx: rand(-1, 1) * th.drift,
        vy: rand(-1, 1) * th.drift,
        size: rand(1, 2.3),
      });
    }

    update(dt) {
      const calm = Settings.reducedMotion;
      const sdt = dt * (calm ? 0.12 : 1); // reduced motion: near-static field
      this.t += sdt;

      blendInto(this.theme, this.target, 1 - Math.exp(-dt * 2.2));

      // Spawn to hold a steady population of about maxPairs * density.
      const avgLife = (this.theme.life[0] + this.theme.life[1]) / 2;
      const density = this.overlayMode ? 0 : this.theme.density * (calm ? 0.45 : 1);
      this.spawnAcc += ((this.maxPairs * density) / avgLife) * sdt;
      while (this.spawnAcc >= 1) {
        this.spawnAcc -= 1;
        this.spawnPair(rand(0, this.w), rand(0, this.h));
      }

      const pairs = this.pairs;
      for (let i = pairs.length - 1; i >= 0; i--) {
        const p = pairs[i];
        p.age += sdt;
        p.x += p.vx * sdt;
        p.y += p.vy * sdt;
        if (p.age >= p.life) {
          if (!calm && Math.random() < 0.35) this.flashes.push({ x: p.x, y: p.y, age: 0, life: 0.6, c: p.c });
          pairs[i] = pairs[pairs.length - 1];
          pairs.pop();
        }
      }

      for (let i = this.flashes.length - 1; i >= 0; i--) {
        this.flashes[i].age += dt;
        if (this.flashes[i].age >= this.flashes[i].life) this.flashes.splice(i, 1);
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        this.ripples[i].age += dt;
        if (this.ripples[i].age > 2.5) this.ripples.splice(i, 1);
      }
    }

    /** Grid displacement at (x, y). axis 0 = vertical offset, 1 = horizontal. */
    displacement(x, y, axis, amp) {
      const t = this.t;
      let d =
        axis === 0
          ? Math.sin(x * 0.0065 + t * 0.55 + y * 0.0021) * amp + Math.sin(x * 0.017 - t * 0.9) * amp * 0.35
          : Math.sin(y * 0.0072 - t * 0.5 + x * 0.0018) * amp + Math.sin(y * 0.015 + t * 0.8) * amp * 0.35;

      for (const r of this.ripples) {
        const rx = x - r.x;
        const ry = y - r.y;
        const dist = Math.hypot(rx, ry) || 1;
        const band = (dist - r.age * 420) / 60; // distance from the wavefront
        if (band < -3 || band > 3) continue;
        const fall = Math.exp(-band * band) * Math.exp(-r.age * 1.4) * 14 * r.strength;
        d += ((axis === 0 ? ry : rx) / dist) * fall * Math.cos(band * 2.5);
      }
      return d;
    }

    drawGrid() {
      const { ctx, w, h, theme } = this;
      const step = this.gridStep;
      const seg = 24;
      const amp = theme.gridAmp * (Settings.reducedMotion ? 0.3 : 1);

      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(theme.grid, theme.gridAlpha);
      ctx.beginPath();
      for (let y = 0; y <= h + step; y += step) {
        for (let x = -seg; x <= w + seg; x += seg) {
          const yy = y + this.displacement(x, y, 0, amp);
          if (x === -seg) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
      }
      for (let x = 0; x <= w + step; x += step) {
        for (let y = -seg; y <= h + seg; y += seg) {
          const xx = x + this.displacement(x, y, 1, amp);
          if (y === -seg) ctx.moveTo(xx, y);
          else ctx.lineTo(xx, y);
        }
      }
      ctx.stroke();
    }

    /** Pre-rendered glow sprites per palette color; rebuilt as palettes blend. */
    ensureSprites(now) {
      const key = this.theme.particles.map((c) => c.map((v) => v >> 3).join(",")).join("|");
      if (this.sprites.length && (key === this.spriteKey || now - this.spriteBuiltAt < 120)) return;
      this.spriteKey = key;
      this.spriteBuiltAt = now;
      this.sprites = this.theme.particles.map((c) => {
        const s = document.createElement("canvas");
        s.width = s.height = 64;
        const g = s.getContext("2d");
        const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, "rgba(255,255,255,1)");
        grad.addColorStop(0.12, rgba(c, 1));
        grad.addColorStop(0.35, rgba(c, 0.32));
        grad.addColorStop(1, rgba(c, 0));
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        return s;
      });
    }

    draw(now) {
      const { ctx, w, h, theme } = this;

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      if (this.overlayMode) {
        ctx.clearRect(0, 0, w, h);
      } else {
        ctx.fillStyle = rgba(theme.bg, 1);
        ctx.fillRect(0, 0, w, h);

        // Faint accent nebula behind the center of the screen
        const neb = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, Math.max(w, h) * 0.65);
        neb.addColorStop(0, rgba(theme.accent, 0.08));
        neb.addColorStop(1, rgba(theme.accent, 0));
        ctx.fillStyle = neb;
        ctx.fillRect(0, 0, w, h);

        this.drawGrid();
      }
      this.ensureSprites(now);

      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 0.6;
      for (const p of this.pairs) {
        const t = p.age / p.life;
        const env = Math.sin(Math.PI * t);
        const alpha = Math.pow(env, 0.7);
        const sep = p.spread * env;
        const bend = p.curl * p.spread * Math.sin(TAU * t);
        // Mirrored positions about the pair's center
        const ox = p.dx * sep - p.dy * bend;
        const oy = p.dy * sep + p.dx * bend;
        const color = theme.particles[p.c];

        ctx.globalAlpha = 1;
        ctx.strokeStyle = rgba(color, alpha * 0.16);
        ctx.beginPath();
        ctx.moveTo(p.x + ox, p.y + oy);
        ctx.lineTo(p.x - ox, p.y - oy);
        ctx.stroke();

        const s = p.size * 7;
        const sprite = this.sprites[p.c];
        ctx.globalAlpha = alpha * 0.85;
        ctx.drawImage(sprite, p.x + ox - s / 2, p.y + oy - s / 2, s, s);
        ctx.drawImage(sprite, p.x - ox - s / 2, p.y - oy - s / 2, s, s);
      }

      // Annihilation flashes
      ctx.globalAlpha = 1;
      for (const f of this.flashes) {
        const t = f.age / f.life;
        ctx.strokeStyle = rgba(theme.particles[f.c], (1 - t) * 0.45);
        ctx.beginPath();
        ctx.arc(f.x, f.y, 2 + t * 16, 0, TAU);
        ctx.stroke();
      }

      ctx.globalCompositeOperation = "source-over";
      if (this.overlay) this.overlay(ctx, w, h, this.t);

      ctx.globalAlpha = 1;
      ctx.fillStyle = this.vignette;
      ctx.fillRect(0, 0, w, h);
    }
  }

  /* -------------------------------------------------------------------
     4b. Lattice-QCD vacuum rendering (WebGL)

     The background and every bubble raymarch the same density field: a
     sum of instanton-like lumps. A BPST instanton's action density in 4D
     Euclidean space-time is proportional to rho^4 / (x^2 + rho^2)^4. A 3D
     slice taken at Euclidean time tau from the lump's center gives

         s(r) = w * (rho^2 / (r^2 + tau^2 + rho^2))^4

     so as the slice moves through time, each lump swells into view, peaks,
     and fades away — the behavior of the CSSM "action density in four
     dimensions" animations. Colors follow those renders: an outer
     isosurface, then nested isosurfaces at rising density (core colors).

     The background adds a "web" term: smooth 3D noise whose dense regions
     form one connected, sprawling network, the way the lumps in a large
     lattice configuration overlap into extended structures. Each noise
     octave drifts differently, so the network keeps splitting and
     rejoining, and thin necks pinch off into short-lived pieces. Only a
     few large structures fit on screen, so their total coverage would
     swing widely; VacuumBackground measures it and steers the threshold
     to keep the screen about equally full.

     Nothing is ever cut open: each surface is most solid where it faces
     the viewer and fades toward its silhouette, so the nested inner
     surfaces and filled interior show through the edges. Bubbles use the
     same renderer on a transparent canvas; a CSS ring marks them as buttons.
     ------------------------------------------------------------------- */

  // Even, and small enough that the uniforms fit the 64-vector minimum
  // many mobile GPUs report.
  const MAX_LUMPS = 28;
  const LIGHT_CAM = [-0.48, 0.67, 0.57]; // light direction in camera space

  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const normalize3 = (v) => {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  };
  /** Random unit vector; `zScale` < 1 keeps it closer to the screen plane. */
  const randomDir = (zScale = 1) => normalize3([rand(-1, 1), rand(-1, 1), rand(-1, 1) * zScale]);

  const GLSL_COMMON = `
precision highp float;
#define MAX_LUMPS ${MAX_LUMPS}
uniform vec4 uLump[MAX_LUMPS];   // xyz = center, w = rho^2 + tau^2
uniform vec4 uLumpW[MAX_LUMPS / 2]; // per lump: (peak weight, rho^2), two lumps per vec4
uniform int uCount;
uniform vec3 uShell;
uniform vec3 uDeep;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec3 uLight;
uniform mat3 uView;
uniform float uTime;
uniform float uWarp;

// Slow domain warp: overlapping lumps in cooled lattice configurations are
// irregular, not perfect spheres.
vec3 warp(vec3 p) {
  vec3 w = vec3(sin(p.y * 2.1 + uTime * 0.31), sin(p.z * 1.9 + uTime * 0.23 + 1.7), sin(p.x * 2.3 + uTime * 0.27 + 3.1));
  w += 0.45 * vec3(sin(p.z * 4.3 - uTime * 0.41 + 0.6), sin(p.x * 4.7 + uTime * 0.37 + 2.2), sin(p.y * 4.1 - uTime * 0.33 + 4.0));
  // Fine ripples give surfaces the wispy texture of volume-rendered lattice data.
  w += 0.18 * vec3(sin(p.x * 9.3 + p.z * 3.1 + uTime * 0.6), sin(p.y * 8.7 - p.x * 2.9 + uTime * 0.53), sin(p.z * 9.1 + p.y * 3.3 - uTime * 0.57));
  return p + uWarp * w;
}

// A macro, not a function: WebGL1 only allows uniform array indices built
// from loop counters and constants.
#define lumpW(i) ((i) - 2 * ((i) / 2) == 0 ? uLumpW[(i) / 2].xy : uLumpW[(i) / 2].zw)

// Lumps add, plus a cross term (sum of s_i * s_j over pairs) that is only
// large where two lumps are both dense. A lone lump is unchanged and distant
// tails add almost nothing, but where lumps overlap the density climbs, so
// merging lumps fuse through their inner layers and cores instead of
// touching only at their outer shells.
#define FUSE 0.6
// Set once per ray: 1 for lumps whose bounding sphere the ray passes through.
// Every other lump contributes almost nothing along this ray, so field()
// skips it; a typical ray passes near only a few of the lumps.
float gNear[MAX_LUMPS];

#ifdef WEB
// The web lives in a slab of depth WEB_Z +- WEB_H and closes off smoothly
// before either face, so no structure is ever sliced flat.
#define WEB_Z -0.25
#define WEB_H 1.0
uniform float uWebThreshold; // higher = sparser network; steered from JS
#define WEB_GAIN 5.5       // density per unit of noise above the threshold
// Noise has many small local peaks; an innermost surface would cap each one
// in a speck too thin to sample reliably. The web shows two surfaces and a
// glowing core instead.
#define TOP_LAYER 2
#define CORE_LEVEL 2.9

float hash3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

// Value noise in -1..1 with quintic smoothing, so surface normals stay smooth.
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 e = vec2(1.0, 0.0);
  return 2.0 * mix(mix(mix(hash3(i), hash3(i + e.xyy), f.x),
                       mix(hash3(i + e.yxy), hash3(i + e.xxy), f.x), f.y),
                   mix(mix(hash3(i + e.yyx), hash3(i + e.xyx), f.x),
                       mix(hash3(i + e.yxx), hash3(i + e.xxx), f.x), f.y), f.z) - 1.0;
}

float web(vec3 p) {
  float t = uTime;
  // The two octaves drift different ways, so structures merge and break apart.
  float n = vnoise(p * 1.15 + vec3(0.0, t * 0.05, t * 0.03))
          + 0.5 * vnoise(p * 2.4 + vec3(t * -0.07, 3.7, t * 0.05));
  // Thin out smoothly with depth, so structures round off well before the
  // slab faces (with margin for the warp, as p is warped) rather than being
  // flattened into slabs with hard rims.
  float dz = (p.z - WEB_Z) / (WEB_H - 0.25);
  n -= 1.7 * dz * dz;
  return max(n - uWebThreshold, 0.0) * WEB_GAIN;
}
#endif

float field(vec3 p) {
  p = warp(p);
#ifdef WEB
  float w = web(p);
#else
  float w = 0.0;
#endif
  float s = 0.0;
  float s2 = 0.0;
  for (int i = 0; i < MAX_LUMPS; i++) {
    if (i >= uCount) break;
    if (gNear[i] < 0.5) continue;
    vec3 d = p - uLump[i].xyz;
    vec2 lw = lumpW(i);
    float q = lw.y / (dot(d, d) + uLump[i].w);
    q *= q;
    float si = lw.x * q * q;
    s += si;
    s2 += si * si;
  }
  return w + s + FUSE * 0.5 * (s * s - s2);
}

// Density increases inward, so the outward surface normal is -gradient.
vec3 gradient(vec3 p) {
  const float e = 0.012;
  vec2 k = vec2(1.0, -1.0);
  return k.xyy * field(p + k.xyy * e) + k.yyx * field(p + k.yyx * e) +
         k.yxy * field(p + k.yxy * e) + k.xxx * field(p + k.xxx * e);
}

vec3 densityColor(float f) {
  vec3 c = mix(uShell, uDeep, smoothstep(1.0, 1.7, f));
  c = mix(c, uC1, smoothstep(1.6, 2.2, f));
  c = mix(c, uC2, smoothstep(2.4, 3.0, f));
  c = mix(c, uC3, smoothstep(3.2, 3.9, f));
  return c;
}

#ifndef TOP_LAYER
#define TOP_LAYER 3
#define CORE_LEVEL 3.3
#endif

#define STEPS 44     // typical steps per ray
#define MAX_STEPS 80 // long rays take smaller steps so thin edges are not skipped
uniform float uSolid; // overall opacity of the surfaces and interior glow

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

// Nested isosurfaces at densities 1..3; the hottest core is a volumetric glow.
vec3 layerColor(int k) {
  if (k == 1) return uShell;
  if (k == 2) return mix(uShell, uC1, 0.7);
  return uC2;
}

// The outer shell is the most see-through, so the warmer inner layers and
// hot cores show through it, as in volume-rendered lattice data.
float layerAlpha(int k) {
  if (k == 1) return 0.22;
  if (k == 2) return 0.34;
  return 0.7;
}

// Front-to-back composite of the lumps along one ray. Returns premultiplied
// color and coverage. Nothing is ever cut open: each surface is most solid
// where it faces the viewer and fades toward its silhouette, so the nested
// inner layers and filled interior read through the edges.
vec4 renderVolume(vec3 ro, vec3 rd, float jitter, float tClip0, float tClip1, vec3 clipN) {
  // March only where the ray passes near some lump.
  float t0 = 1e4;
  float t1 = -1e4;
  // Smooth estimate of the densest point along the ray, from each lump's
  // closest approach inside the clip interval (unwarped). Used for coloring,
  // where sampled maxima would speckle.
  float ps = 0.0;
  float ps2 = 0.0;
  float clipLo = max(tClip0, 0.0);
  for (int i = 0; i < MAX_LUMPS; i++) {
    if (i >= uCount) break;
    vec3 oc = ro - uLump[i].xyz;
    float b = dot(oc, rd);
    float b2 = b * b;
    float oc2 = dot(oc, oc);
    float rho2 = lumpW(i).y;
    // Pad the bounds by the warp, which can push a surface outward. Culling
    // uses a wider sphere than marching, so the lump's faint tail never cuts
    // off visibly where its neighbors' surfaces cross that boundary.
    float pad = 2.0 * uWarp;
    float rc = sqrt(rho2 * 3.5) + pad;
    gNear[i] = (b2 - oc2 + rc * rc > 0.0 && b < rc) ? 1.0 : 0.0;
    float tc = clamp(-b, clipLo, tClip1);
    vec3 dc = ro + rd * tc - uLump[i].xyz;
    float q = rho2 / (dot(dc, dc) + uLump[i].w);
    q *= q;
    float si = lumpW(i).x * q * q * gNear[i];
    ps += si;
    ps2 += si * si;
    float r = sqrt(rho2 * 2.4) + pad;
    float h = b2 - oc2 + r * r;
    if (h > 0.0) {
      h = sqrt(h);
      t0 = min(t0, -b - h);
      t1 = max(t1, -b + h);
    }
  }
#ifdef WEB
  // March the whole web slab as well as any lumps (rd.z is always negative).
  t0 = min(t0, (WEB_Z + WEB_H - ro.z) / rd.z);
  t1 = max(t1, (WEB_Z - WEB_H - ro.z) / rd.z);
  // Density-weighted mean density inside the structure. The weights fade to
  // zero at the outer shell, so jittered samples barely move it; a sampled
  // maximum would speckle.
  float inSum = 0.0;
  float inLen = 0.0;
#endif
  t0 = max(t0, clipLo);
  t1 = min(t1, tClip1);
  if (t1 <= t0) return vec4(0.0);
  // Scaled down: summing each lump's own peak overestimates the true maximum.
  float peak = 0.6 * (ps + FUSE * 0.5 * (ps * ps - ps2));

  vec3 acc = vec3(0.0);
  float a = 0.0;
  float span = t1 - t0;
  float dt = max(span / float(MAX_STEPS), min(span / float(STEPS), 0.03));
  float fmax = 0.0;
  // When a lump crosses a front cube face, render its sliced cross-section
  // flush with that face so the cut reads as a 3D cube boundary.
  if (tClip0 > 0.0 && t0 <= tClip0 + 1e-3) {
    float f0 = field(ro + rd * t0);
    fmax = f0;
    if (f0 > 1.0) {
      peak = max(peak, f0);
      float capDiff = max(dot(clipN, vec3(-0.48, 0.67, 0.57)), 0.0);
      vec3 capCol = densityColor(f0) * (0.55 + 0.45 * capDiff);
      float capA = clamp(smoothstep(1.0, 1.35, f0) * 0.72 * uSolid, 0.0, 0.92);
      acc += (1.0 - a) * capCol * capA;
      a += (1.0 - a) * capA;
    }
  }
  float t = t0 + dt * jitter;
  float prev = field(ro + rd * t);
  fmax = max(fmax, prev);
  for (int i = 0; i < MAX_STEPS; i++) {
    t += dt;
    if (t > t1) break;
    vec3 p = ro + rd * t;
    float f = field(p);
    fmax = max(fmax, f);

#ifdef WEB
    float wgt = max(f - 1.0, 0.0) * dt;
    inSum += wgt * f;
    inLen += wgt;
#endif
    // Glow from the filled interior: the lumps are solid, not hollow.
    if (f > 1.0) {
      float g = clamp(f - 1.0, 0.0, 2.0) * dt * 0.35 * uSolid;
      acc += (1.0 - a) * densityColor(f) * g;
      a += (1.0 - a) * g;
    }
    // Hot core: dense, smooth glow rather than a hard surface.
    if (f > CORE_LEVEL) {
      float g = clamp((f - CORE_LEVEL) * dt * 1.6, 0.0, 0.5);
      acc += (1.0 - a) * mix(uC2, uC3, smoothstep(CORE_LEVEL, CORE_LEVEL + 0.9, f)) * g * 1.3;
      a += (1.0 - a) * g;
    }

    for (int k = 1; k <= 3; k++) {
      if (k > TOP_LAYER) break;
      float L = float(k);
      if ((prev - L) * (f - L) < 0.0) {
        vec3 ps = p - rd * dt * (f - L) / (f - prev);
        vec3 n = -normalize(gradient(ps));
        bool entering = f > prev;
        if (!entering) n = -n; // far side of a shell, seen from inside
        float facing = abs(dot(n, rd));
        float diff = max(dot(n, uLight), 0.0);
        float spec = pow(max(dot(n, normalize(uLight - rd)), 0.0), 48.0);
        vec3 base = layerColor(k);
        vec3 c = base * (0.45 + 0.55 * diff) + base * pow(1.0 - facing, 3.0) * 0.3 + vec3(spec * 0.18);
        // Solid toward the middle, fading toward the silhouette.
        float al = min(layerAlpha(k) * uSolid * smoothstep(0.0, 0.85, facing), 0.95);
        if (!entering) al *= 0.35;
        acc += (1.0 - a) * c * al;
        a += (1.0 - a) * al;
      }
    }
    prev = f;
    if (a > 0.97) break;
  }
  // Blue layers over yellow ones composite toward grey. Pull each ray's
  // color toward the hue of the densest point it crossed, so edges stay blue
  // while dense centers read yellow and red, as in lattice volume renders.
#ifdef WEB
  if (inLen > 0.0) peak = max(peak, inSum / inLen);
#endif
  float lum = dot(acc, vec3(0.3, 0.55, 0.15));
  acc = mix(acc, densityColor(peak) * lum * 1.5, 0.6);
  // Soft halo where rays graze a lump.
  float halo = smoothstep(0.45, 1.0, min(fmax, 1.0)) * 0.1;
  acc += (1.0 - a) * uShell * halo;
  a += (1.0 - a) * halo;
  return vec4(acc, a);
}
`;

  const VERT = "attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }";

  const BG_FRAG =
    "#define WEB\n" +
    GLSL_COMMON +
    `
uniform vec2 uRes;
uniform vec3 uBg;
uniform float uIntensity;

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * uRes.y);
  vec3 ro = uView * vec3(0.0, 0.0, 3.2);
  vec3 rd = uView * normalize(vec3(uv, -3.2));
  vec4 v = renderVolume(ro, rd, hash(gl_FragCoord.xy), 0.0, 1e4, vec3(0.0, 0.0, 1.0));
  gl_FragColor = vec4(uBg * (1.0 - v.a * uIntensity) + v.rgb * uIntensity, 1.0);
}
`;

  // Bubbles: the same volume on a transparent canvas; the canvas spans -1..1.
  const ORB_FRAG =
    GLSL_COMMON +
    `
uniform vec2 uSize;
uniform vec2 uOrigin; // this bubble's corner within the shared canvas
uniform float uClip;      // 1 = clip raymarch in 3D cube space
uniform vec3 uClipC;      // card center, cube space, CSS px
uniform vec3 uClipCam;    // CSS perspective camera, cube space, CSS px
uniform float uClipHalf;  // cube half-edge, CSS px
uniform vec4 uClipA;      // cos/sin of the card's counter-rotation
uniform float uCss;       // card size in CSS px
uniform float uUvScale;   // keep the web's world size when the card is larger
uniform float uGlitch;    // 1 = signal noise/jitter inside the clipped cube
uniform float uGlitchTime;// independent clock so glitch animates when fields freeze

void main() {
  vec2 uv = (gl_FragCoord.xy - uOrigin - 0.5 * uSize) / (0.5 * uSize.y);
  float tClip0 = 0.0;
  float tClip1 = 1e4;
  vec3 clipN = vec3(0.0, 0.0, 1.0);
  vec2 uvRay = uv;
  float gBand = 0.0;
  float gGrain = 0.0;
  if (uClip > 0.5) {
    // gl_FragCoord y grows upward; cube y grows downward.
    float h = 0.5 * uCss;
    float dx = uv.x * h;
    float dy = -uv.y * h;
    float y1 = dy * uClipA.x;
    float z1 = dy * uClipA.y;
    vec3 qCube = vec3(
      uClipC.x + dx * uClipA.z + z1 * uClipA.w,
      uClipC.y + y1,
      uClipC.z - dx * uClipA.w + z1 * uClipA.z
    );
    vec3 rayCube = normalize(qCube - uClipCam);
    vec3 safeRay = vec3(
      abs(rayCube.x) < 1e-6 ? 1e-6 : rayCube.x,
      abs(rayCube.y) < 1e-6 ? 1e-6 : rayCube.y,
      abs(rayCube.z) < 1e-6 ? 1e-6 : rayCube.z
    );
    vec3 invD = 1.0 / safeRay;
    vec3 tA = (-vec3(uClipHalf) - qCube) * invD;
    vec3 tB = ( vec3(uClipHalf) - qCube) * invD;
    vec3 tMin3 = min(tA, tB);
    vec3 tMax3 = max(tA, tB);
    float distMin = max(max(tMin3.x, tMin3.y), tMin3.z);
    float distMax = min(min(tMax3.x, tMax3.y), tMax3.z);
    if (distMax <= distMin) discard;

    // Outward normal of the entry cube face, rotated to camera space (+Y up).
    vec3 cubeN = vec3(0.0);
    if (tMin3.x >= tMin3.y && tMin3.x >= tMin3.z) {
      cubeN.x = rayCube.x > 0.0 ? -1.0 : 1.0;
    } else if (tMin3.y >= tMin3.z) {
      cubeN.y = rayCube.y > 0.0 ? -1.0 : 1.0;
    } else {
      cubeN.z = rayCube.z > 0.0 ? -1.0 : 1.0;
    }
    float nx1 = cubeN.x * uClipA.z - cubeN.z * uClipA.w;
    float ny1 = cubeN.y;
    float nz1 = cubeN.x * uClipA.w + cubeN.z * uClipA.z;
    float nvx = nx1;
    float nvy = ny1 * uClipA.x + nz1 * uClipA.y;
    float nvz = -ny1 * uClipA.y + nz1 * uClipA.x;
    clipN = normalize(vec3(nvx, -nvy, nvz));

    uvRay = uv * uUvScale;
    if (uGlitch > 0.5) {
      // Horizontal slice jitter strictly inside the clipped cube silhouette.
      float tick = floor(uGlitchTime * 11.0);
      float band = floor(uv.y * 14.0);
      float r = hash(vec2(band, tick));
      gBand = step(0.76, r);
      uvRay.x += gBand * (r - 0.88) * 1.15;
      gGrain = hash(floor(gl_FragCoord.xy * 0.5) + vec2(tick * 13.7, tick * 7.3));
    }
    vec3 rdCam = normalize(vec3(uvRay, -4.5));
    float tPlane = 4.5 / (-rdCam.z);
    float pxPerUnit = h / uUvScale;
    tClip0 = max(tPlane + distMin / pxPerUnit, 0.0);
    tClip1 = tPlane + distMax / pxPerUnit;
    if (tClip1 <= tClip0) discard;
  }
  vec3 ro = uView * vec3(0.0, 0.0, 4.5);
  vec3 rd = uView * normalize(vec3(uvRay, -4.5));
  vec4 col = renderVolume(ro, rd, hash(gl_FragCoord.xy), tClip0, tClip1, clipN); // premultiplied alpha
  if (uGlitch > 0.5 && col.a > 0.02) {
    // Subtle chromatic shift and signal static on glitched bands.
    col.rgb += gBand * vec3(0.16, -0.05, 0.14) * col.a;
    col.rgb += (gGrain - 0.5) * 0.18 * col.a;
    col.rgb = max(col.rgb, vec3(0.0));
  }
  gl_FragColor = col;
}
`;

  /** Compile a full-screen-triangle program. Returns { u(name) } for uniform lookups. */
  function createProgram(gl, fragSrc) {
    const compile = (type, src) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
    gl.bindAttribLocation(prog, 0, "aPos");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);

    const cache = {};
    return {
      u(name) {
        if (!(name in cache)) cache[name] = gl.getUniformLocation(prog, name);
        return cache[name];
      },
    };
  }

  /** Palette as 0..1 vectors for the shaders. */
  function paletteVectors(name) {
    const p = ORB_PALETTES[name] || ORB_PALETTES.lattice;
    const n = (c) => c.map((v) => v / 255);
    return {
      shell: n(p.shell),
      deep: n(mix(p.shell, [40, 30, 140], 0.45)),
      c1: n(p.core[0]),
      c2: n(p.core[1]),
      c3: n(p.core[2]),
    };
  }

  function uploadPalette(gl, P, pal) {
    gl.uniform3fv(P.u("uShell"), pal.shell);
    gl.uniform3fv(P.u("uDeep"), pal.deep);
    gl.uniform3fv(P.u("uC1"), pal.c1);
    gl.uniform3fv(P.u("uC2"), pal.c2);
    gl.uniform3fv(P.u("uC3"), pal.c3);
  }

  /** Column-major rotation: yaw about Y, then pitch about X. */
  function rotYX(yaw, pitch) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    return new Float32Array([cy, 0, -sy, sy * sp, cp, cy * sp, sy * cp, -sp, cy * cp]);
  }

  const mulMat3 = (m, v) => [
    m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
    m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
    m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
  ];

  /** Packs lumps into the uniform arrays the shaders expect. */
  class LumpBuffer {
    constructor() {
      this.pos = new Float32Array(MAX_LUMPS * 4);
      this.wt = new Float32Array(MAX_LUMPS * 2);
      this.count = 0;
    }

    set(i, x, y, z, rho, tau, w) {
      const r2 = rho * rho;
      const o = i * 4;
      this.pos[o] = x;
      this.pos[o + 1] = y;
      this.pos[o + 2] = z;
      this.pos[o + 3] = r2 + tau * tau;
      this.wt[i * 2] = w;
      this.wt[i * 2 + 1] = r2;
    }

    upload(gl, P) {
      gl.uniform4fv(P.u("uLump[0]"), this.pos);
      gl.uniform4fv(P.u("uLumpW[0]"), this.wt);
      gl.uniform1i(P.u("uCount"), this.count);
    }
  }

  /**
   * Full-screen vacuum: the sprawling web, generated in the shader.
   * Rendered at reduced resolution
   * (it is soft by nature) with adaptive scaling for slow GPUs.
   */
  const COVERAGE = 0.75; // fraction of the screen the web keeps filled

  class VacuumBackground {
    static create(canvas) {
      let gl = null;
      try {
        gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false });
      } catch {}
      if (!gl) return null;
      try {
        return new VacuumBackground(canvas, gl);
      } catch (err) {
        console.warn("WebGL background disabled:", err);
        return null;
      }
    }

    constructor(canvas, gl) {
      this.canvas = canvas;
      this.gl = gl;
      this.P = createProgram(gl, BG_FRAG);
      this.lumps = new LumpBuffer();
      // Coverage control: a tiny copy of each sampled frame is measured.
      this.threshold = -0.1;
      this.thresholdTarget = -0.1;
      this.coverageGoal = COVERAGE;
      this.intensity = 0.96;
      this.intensityTarget = 0.96;
      this.warp = 0.15;
      this.warpTarget = 0.15;
      this.solid = 1.6;
      this.solidTarget = 1.6;
      this.probe = document.createElement("canvas");
      this.probe.width = 32;
      this.probe.height = 20;
      this.probeCtx = this.probe.getContext("2d", { willReadFrequently: true });
      this.probeFrame = 0;
      this.t = 0;
      this.palette = paletteVectors("lattice");
      this.target = paletteVectors("lattice");
      this.perf = { time: 0, frames: 0 };
      this.calmFrame = 0;
      this.resize();

      let timer;
      window.addEventListener("resize", () => {
        clearTimeout(timer);
        timer = setTimeout(() => this.resize(), 150);
      });
    }

    resize() {
      // Prefer the canvas's laid-out size so boxed walkthrough views work.
      const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
      const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
      this.aspect = w / h;
      // Render at half CSS resolution, capped at ~400k pixels.
      this.scale = Math.min(this.scale || 0.5, 0.5, Math.sqrt(400000 / (w * h)));
      this.canvas.width = Math.max(1, Math.round(w * this.scale));
      this.canvas.height = Math.max(1, Math.round(h * this.scale));
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    setTheme(id) {
      this.target = paletteVectors((THEMES[id] || THEMES.hub).orb);
    }

    /** Direct palette name (walkthroughs): "lattice" | "gold" | "ember" | … */
    setPalette(name) {
      this.target = paletteVectors(name || "lattice");
    }

    /**
     * Walkthrough mood knobs. coverage 0..1 fills the screen with web;
     * intensity/warp/solid shape how vivid the volume looks.
     */
    setMood({ coverage, intensity, warp, solid } = {}) {
      if (coverage != null) this.coverageGoal = clamp(coverage, 0.05, 0.95);
      if (intensity != null) this.intensityTarget = clamp(intensity, 0.15, 1.35);
      if (warp != null) this.warpTarget = clamp(warp, 0.02, 0.45);
      if (solid != null) this.solidTarget = clamp(solid, 0.6, 2.4);
    }

    resetMood() {
      this.coverageGoal = COVERAGE;
      this.intensityTarget = 0.96;
      this.warpTarget = 0.15;
      this.solidTarget = 1.6;
    }

    update(dt) {
      const speed = Settings.reducedMotion ? 0.03 : 1;
      const sdt = dt * speed;
      this.t += sdt;

      // Ease toward the steered threshold so structures swell or thin gradually.
      this.threshold = lerp(this.threshold, this.thresholdTarget, 1 - Math.exp(-dt * 0.6));
      const ease = 1 - Math.exp(-dt * 2.2);
      this.intensity = lerp(this.intensity, this.intensityTarget, ease);
      this.warp = lerp(this.warp, this.warpTarget, ease);
      this.solid = lerp(this.solid, this.solidTarget, ease);

      const k = 1 - Math.exp(-dt * 2);
      for (const key of Object.keys(this.palette)) {
        const a = this.palette[key];
        const b = this.target[key];
        for (let i = 0; i < 3; i++) a[i] = lerp(a[i], b[i], k);
      }
      // Adaptive resolution: if frames run long, render fewer pixels.
      if (!Settings.reducedMotion) {
        this.perf.time += dt;
        if (++this.perf.frames === 90) {
          if (this.perf.time / 90 > 0.018 && this.scale > 0.28) {
            this.scale *= 0.8;
            this.resize();
          }
          this.perf.time = 0;
          this.perf.frames = 0;
        }
      }
    }

    render(bg) {
      // Under reduced motion the field barely changes; redraw occasionally.
      if (Settings.reducedMotion && this.calmFrame++ % 20 !== 0) return;
      const gl = this.gl;
      const P = this.P;
      const view = rotYX(0.12 * Math.sin(this.t * 0.03), 0.06 * Math.sin(this.t * 0.021));
      gl.uniform2f(P.u("uRes"), this.canvas.width, this.canvas.height);
      gl.uniform3f(P.u("uBg"), bg[0] / 255, bg[1] / 255, bg[2] / 255);
      gl.uniform1f(P.u("uIntensity"), this.intensity);
      gl.uniform1f(P.u("uSolid"), this.solid);
      gl.uniform1f(P.u("uTime"), this.t);
      gl.uniform1f(P.u("uWarp"), this.warp);
      gl.uniform1f(P.u("uWebThreshold"), this.threshold);
      gl.uniformMatrix3fv(P.u("uView"), false, view);
      gl.uniform3fv(P.u("uLight"), mulMat3(view, LIGHT_CAM));
      uploadPalette(gl, P, this.palette);
      this.lumps.upload(gl, P);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (++this.probeFrame % 30 === 0) this.measureCoverage();
    }

    /**
     * Fraction of the screen the web covers, read from a 32x20 copy of the
     * frame just drawn, nudges the threshold toward coverageGoal.
     */
    measureCoverage() {
      const { probe, probeCtx: ctx } = this;
      ctx.drawImage(this.canvas, 0, 0, probe.width, probe.height);
      const d = ctx.getImageData(0, 0, probe.width, probe.height).data;
      let lit = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) lit++;
      const coverage = lit / (d.length / 4);
      this.thresholdTarget = clamp(this.thresholdTarget + (coverage - this.coverageGoal) * 0.25, -0.7, 0.5);
    }
  }

  /**
   * One hidden WebGL context renders every bubble in turn; each result is
   * copied into that bubble's own 2D canvas, so bubbles layer correctly
   * with the page while sharing a single GPU context.
   */
  const OrbRenderer = {
    gl: null,
    failed: false,

    ready() {
      if (this.gl) return true;
      if (this.failed) return false;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      let gl = null;
      try {
        gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
        if (gl) this.P = createProgram(gl, ORB_FRAG);
      } catch (err) {
        console.warn("WebGL bubbles disabled:", err);
        gl = null;
      }
      if (!gl) {
        this.failed = true;
        return false;
      }
      this.canvas = canvas;
      this.gl = gl;
      return true;
    },

    /**
     * Render every due bubble side by side in one pass, then copy each into
     * its own canvas. Copying out of WebGL waits for the GPU, so batching
     * means one wait per frame instead of one per bubble.
     */
    drawAll(orbs) {
      const { gl, P, canvas } = this;
      const width = orbs.reduce((w, o) => w + o.px, 0);
      const height = Math.max(...orbs.map((o) => o.px));
      if (canvas.width < width || canvas.height < height) {
        canvas.width = Math.max(width, canvas.width);
        canvas.height = Math.max(height, canvas.height);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      let x = 0;
      for (const orb of orbs) {
        const px = orb.px;
        gl.viewport(x, 0, px, px);
        const view = rotYX(orb.spin, -0.25 + 0.1 * Math.sin(orb.t * 0.2));
        gl.uniform2f(P.u("uSize"), px, px);
        gl.uniform2f(P.u("uOrigin"), x, 0);
        const clip = orb.cubeClip;
        if (clip && clip.size) {
          const css = orb.canvas.clientWidth;
          const box = css / clip.size;
          const ax = -clip.pitch;
          const ay = -clip.yaw;
          const cax = Math.cos(ax);
          const sax = Math.sin(ax);
          const cay = Math.cos(ay);
          const say = Math.sin(ay);
          // CSS camera in view space relative to cube center:
          // perspective: 900px, perspective-origin: 50% 45%, solid at top: 52%, height 1.3 * box.
          const camVy = -0.091 * box;
          const camVz = 900;
          const cy1 = camVy * cax - camVz * sax;
          const cz1 = camVy * sax + camVz * cax;
          gl.uniform1f(P.u("uClip"), 1);
          gl.uniform3f(P.u("uClipC"), clip.x * box, clip.y * box, clip.z * box);
          gl.uniform3f(P.u("uClipCam"), cz1 * say, cy1, cz1 * cay);
          gl.uniform1f(P.u("uClipHalf"), box * 0.5);
          gl.uniform4f(P.u("uClipA"), cax, sax, cay, say);
          gl.uniform1f(P.u("uCss"), css);
          gl.uniform1f(P.u("uUvScale"), clip.uvScale || 1);
          gl.uniform1f(P.u("uGlitch"), clip.glitch && !Settings.reducedMotion ? 1 : 0);
        } else {
          gl.uniform1f(P.u("uClip"), 0);
          gl.uniform1f(P.u("uUvScale"), 1);
          gl.uniform1f(P.u("uGlitch"), 0);
        }
        gl.uniform1f(P.u("uGlitchTime"), performance.now() * 0.001);
        gl.uniform1f(P.u("uTime"), orb.t);
        gl.uniform1f(P.u("uWarp"), orb.warp ?? 0.07);
        gl.uniform1f(P.u("uSolid"), orb.solid ?? 1.15);
        gl.uniformMatrix3fv(P.u("uView"), false, view);
        gl.uniform3fv(P.u("uLight"), mulMat3(view, LIGHT_CAM));
        uploadPalette(gl, P, orb.palette);
        orb.lumps.upload(gl, P);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        x += px;
      }

      x = 0;
      for (const orb of orbs) {
        const px = orb.px;
        orb.ctx.clearRect(0, 0, px, px);
        orb.ctx.drawImage(canvas, x, canvas.height - px, px, px, 0, 0, px, px);
        x += px;
      }
    },
  };

  /** Small deterministic PRNG so a given label always grows the same blob. */
  function mulberry32(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const hashString = (str) => [...str].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);

  /**
   * A bubble: the same instanton lumps as the background, drawn in its own
   * canvas (spanning -1..1). Three kinds of lumps give it a changing shape:
   *   body       2–3 overlapping lumps near the center: an irregular core
   *   satellites drift out until they pinch off, then drift back and merge
   *   sparks     small lumps that pass through Euclidean time near the
   *              surface, so they form, bud off, and fade, then respawn
   */
  class LatticeOrb {
    constructor(canvas, { palette = "lattice", seed = 1, sprawl = false } = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.palette = paletteVectors(palette);

      const rng = mulberry32(seed);
      this.rng = rng;

      this.body = [];
      const nb = sprawl ? 3 : 2 + Math.floor(rng() * 2);
      for (let i = 0; i < nb; i++) {
        this.body.push({
          ox: (rng() - 0.5) * (sprawl ? 0.72 : 0.36),
          oy: (rng() - 0.5) * (sprawl ? 0.72 : 0.36),
          oz: (rng() - 0.5) * (sprawl ? 0.72 : 0.36),
          amp: sprawl ? 0.1 + rng() * 0.12 : 0.06 + rng() * 0.08,
          wf: 0.25 + rng() * 0.35,
          ph: rng() * TAU,
          rho: sprawl ? 0.5 + rng() * 0.22 : 0.4 + rng() * 0.16,
          w: 3.4 + rng() * 1.4,
        });
      }

      this.sats = [];
      const ns = sprawl ? 8 : 3 + Math.floor(rng() * 3);
      for (let i = 0; i < ns; i++) {
        this.sats.push({
          theta: rng() * TAU,
          phi: (rng() - 0.5) * (sprawl ? 2.4 : 1.6),
          wTheta: (0.12 + rng() * 0.3) * (rng() < 0.5 ? -1 : 1),
          wPhi: 0.15 + rng() * 0.3,
          rMin: sprawl ? 0.25 + rng() * 0.2 : 0.1 + rng() * 0.1,
          rMax: sprawl ? 1.05 + rng() * 0.55 : 0.55 + rng() * 0.3,
          wr: 0.22 + rng() * 0.4,
          pr: rng() * TAU,
          rho: sprawl ? 0.3 + rng() * 0.22 : 0.22 + rng() * 0.16,
          w: 3.0 + rng() * 1.8,
        });
      }

      this.sparks = [0, 1].map(() => this.newSpark(true));

      this.lumps = new LumpBuffer();
      this.lumps.count = this.body.length + this.sats.length + this.sparks.length;

      this.t = rng() * 100;
      this.form = sprawl ? 1 : 0; // buttons condense in; cube webs stay formed
      this.warp = sprawl ? 0.26 : 0.07;
      this.solid = sprawl ? 1.4 : 1.15;
      this.hover = 0;
      this.hoverTarget = 0;
      this.kick = 0;
      this.spin = rng() * TAU;
      this.frozen = false;
      this.dirty = true;
      this.resize();
    }

    newSpark(initial) {
      const rng = this.rng;
      const theta = rng() * TAU;
      const phi = (rng() - 0.5) * 2.4;
      const r = 0.35 + rng() * 0.3;
      const life = 2.5 + rng() * 3;
      return {
        x: r * Math.cos(phi) * Math.cos(theta),
        y: r * Math.sin(phi),
        z: r * Math.cos(phi) * Math.sin(theta),
        rho: 0.18 + rng() * 0.14,
        w: 3.2 + rng() * 1.4,
        life,
        age: initial ? rng() * life : 0,
      };
    }

    resize() {
      const css = this.canvas.clientWidth || 200;
      // Raymarching is per pixel and the volume is soft, so render below CSS
      // size and let the browser scale it up.
      this.px = Math.max(32, Math.round(css * 0.6));
      this.canvas.width = this.canvas.height = this.px;
      this.dirty = true;
    }

    /** Replay the formation: lumps drift in from outside and merge. */
    reform() {
      this.form = Settings.reducedMotion ? 1 : 0;
    }

    pulse() {
      this.kick = 1;
    }

    update(dt) {
      if (this.frozen) return;
      const calm = Settings.reducedMotion;
      this.hover = lerp(this.hover, this.hoverTarget, 1 - Math.exp(-dt * 6));
      this.kick = Math.max(0, this.kick - dt * 1.6);
      this.form = calm ? 1 : Math.min(1, this.form + dt / 1.6);
      const speed = (calm ? 0.04 : 1) * (1 + this.hover * 0.9);
      this.t += dt * speed;
      this.spin += dt * 0.1 * speed;
      this.sparks.forEach((s, i) => {
        s.age += dt * speed;
        if (s.age >= s.life) this.sparks[i] = this.newSpark(false);
      });
    }

    fillLumps() {
      const form = easeOutCubic(this.form);
      const spread = (1 + 1.6 * (1 - form)) * (1 + 0.45 * this.kick);
      const energy = form * (1 + 0.2 * this.hover + 0.4 * this.kick);
      const t = this.t;
      let i = 0;

      for (const b of this.body) {
        const x = b.ox + Math.sin(t * b.wf + b.ph) * b.amp;
        const y = b.oy + Math.sin(t * b.wf * 1.3 + b.ph * 1.7) * b.amp;
        const z = b.oz + Math.sin(t * b.wf * 0.8 + b.ph * 2.3) * b.amp;
        this.lumps.set(i++, x * spread, y * spread, z * spread, b.rho, 0.12 * b.rho * Math.sin(t * 0.4 + b.ph), b.w * energy);
      }

      for (const s of this.sats) {
        const r = s.rMin + (s.rMax - s.rMin) * (0.5 - 0.5 * Math.cos(t * s.wr + s.pr));
        const theta = s.theta + t * s.wTheta;
        const phi = s.phi + 0.6 * Math.sin(t * s.wPhi);
        const x = r * Math.cos(phi) * Math.cos(theta);
        const y = r * Math.sin(phi);
        const z = r * Math.cos(phi) * Math.sin(theta);
        this.lumps.set(i++, x * spread, y * spread, z * spread, s.rho, 0, s.w * energy);
      }

      for (const s of this.sparks) {
        const tau = s.rho * 1.2 * ((2 * s.age) / s.life - 1);
        this.lumps.set(i++, s.x * spread, s.y * spread, s.z * spread, s.rho, tau, s.w * energy);
      }
    }

    /** Prepare for OrbRenderer.drawAll. */
    prepare() {
      this.fillLumps();
      this.dirty = false;
    }
  }

  /** Every live bubble, driven by the shared animation loop. */
  const Orbs = {
    set: new Set(),
    frame: 0,
    add(orb) {
      this.set.add(orb);
    },
    update(dt) {
      this.frame++;
      // Each bubble redraws every other frame (staggered); they move slowly
      // enough that 30 updates a second looks the same.
      let i = 0;
      const due = [];
      for (const orb of this.set) {
        // Bubbles may be built before they are attached; drop them only once removed.
        if (!orb.canvas.isConnected) {
          if (orb.attached) this.set.delete(orb);
          continue;
        }
        orb.attached = true;
        orb.update(dt);
        const glitching = !!(orb.cubeClip?.glitch && !Settings.reducedMotion);
        const now = orb.frozen
          ? glitching && (this.frame + i) % 2 === 0
          : Settings.reducedMotion
            ? this.frame % 30 === 0
            : (this.frame + i) % 2 === 0;
        if (orb.dirty || now) due.push(orb);
        i++;
      }
      if (due.length && OrbRenderer.ready()) {
        due.forEach((orb) => orb.prepare());
        OrbRenderer.drawAll(due);
      }
    },
  };

  /* -------------------------------------------------------------------
     5. UI helpers
     ------------------------------------------------------------------- */

  const RING_R = 12; // px, the ring's resting radius
  const RING_MEMORY = 0.16; // s of pointer history the tail follows

  /**
   * The press ring, drawn on its own 2D canvas only while it is visible.
   * At rest it is a circle styled like the bubbles' rings. Moving, it
   * flattens a little in the direction of travel and its back stretches
   * into a tail that follows the recent pointer path, so the outline is
   * one smooth comet shape.
   */
  class PointerRing {
    constructor() {
      this.canvas = h("canvas", { id: "pointer-fx", "aria-hidden": "true" });
      document.body.append(this.canvas);
      this.ctx = this.canvas.getContext("2d");
      this.hist = []; // {x, y, t}, oldest first; the last entry is the pointer
      this.active = false;
      this.age = 0; // since press
      this.release = 1; // 0 → 1 after letting go
      this.u = [1, 0]; // direction of travel
      this.speed = 0; // 0..1
      this.drawn = false;
      this.resize();
      window.addEventListener("resize", () => this.resize());
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(window.innerWidth * this.dpr);
      this.canvas.height = Math.round(window.innerHeight * this.dpr);
      this.drawn = true; // force a clear on the next frame
    }

    down(x, y) {
      this.active = true;
      this.age = 0;
      this.release = 0;
      this.hist = [{ x, y, t: performance.now() / 1000 }];
    }

    move(x, y) {
      this.hist.push({ x, y, t: performance.now() / 1000 });
    }

    up() {
      this.active = false;
    }

    /** Point at arc length `s` back along the path from the pointer. */
    _along(path, lens, s) {
      for (let i = 1; i < path.length; i++) {
        if (lens[i] >= s) {
          const k = (s - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
          return [lerp(path[i - 1][0], path[i][0], k), lerp(path[i - 1][1], path[i][1], k)];
        }
      }
      // Past the recorded path: continue straight behind the ring.
      const end = path[path.length - 1];
      const over = s - lens[lens.length - 1];
      return [end[0] - this.u[0] * over, end[1] - this.u[1] * over];
    }

    update(dt) {
      const live = this.active || this.release < 1;
      if (!live) {
        if (this.drawn) this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawn = false;
        return;
      }
      this.age += dt;
      if (!this.active) this.release = Math.min(1, this.release + dt / 0.3);

      // Forget history older than RING_MEMORY, but keep the pointer itself.
      const now = performance.now() / 1000;
      while (this.hist.length > 1 && now - this.hist[0].t > RING_MEMORY) this.hist.shift();
      const calm = Settings.reducedMotion;
      const head = this.hist[this.hist.length - 1];
      const path = (calm ? [head] : this.hist.slice().reverse()).map((p) => [p.x, p.y]);
      const lens = [0];
      for (let i = 1; i < path.length; i++) {
        lens.push(lens[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
      }
      const pathLen = lens[lens.length - 1];

      const target = clamp(pathLen / RING_MEMORY / 1400, 0, 1);
      this.speed = lerp(this.speed, target, 1 - Math.exp(-dt * 12));
      if (pathLen > 2) {
        const [bx, by] = this._along(path, lens, Math.min(pathLen, RING_R));
        const d = Math.hypot(head.x - bx, head.y - by);
        if (d > 0.5) this.u = [(head.x - bx) / d, (head.y - by) / d];
      }

      const appear = 1 - Math.pow(1 - Math.min(1, this.age / 0.12), 3);
      const r = RING_R * appear * (1 + 0.5 * this.release);
      const s = this.speed;
      const front = r * (1 - 0.28 * s); // flattened along the travel direction
      const side = r * (1 + 0.1 * s);
      const tail = Math.max(Math.min(pathLen, r * 7), front);
      const stretch = clamp((tail - front) / (r * 3), 0, 1);
      this._draw(head, path, lens, r, front, side, tail, stretch, 1 - this.release);
    }

    _draw(head, path, lens, r, front, side, tail, stretch, alpha) {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.drawn = true;
      if (r < 0.5 || alpha <= 0) return;

      const [ux, uy] = this.u;
      const nx = -uy;
      const ny = ux;
      ctx.beginPath();
      // Front half: an ellipse flattened along the direction of travel.
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI;
        const c = Math.cos(a) * side;
        const f = Math.sin(a) * front;
        ctx.lineTo(head.x + nx * c + ux * f, head.y + ny * c + uy * f);
      }
      // Back half: a tail along the recent path, round at rest, tapering
      // to a point as it stretches.
      const N = 24;
      const edge = [];
      for (let i = 1; i <= N; i++) {
        const t = i / N;
        const p = this._along(path, lens, t * tail);
        const q = this._along(path, lens, Math.max(0, t * tail - 2));
        let tx = q[0] - p[0];
        let ty = q[1] - p[1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        const round = Math.sqrt(Math.max(0, 1 - t * t));
        const taper = Math.pow(Math.cos((t * Math.PI) / 2), 1.6);
        const w = side * lerp(round, taper, stretch);
        edge.push([p, -ty * w, tx * w]);
      }
      for (const [p, ox, oy] of edge) ctx.lineTo(p[0] - ox, p[1] - oy);
      for (let i = edge.length - 2; i >= 0; i--) {
        const [p, ox, oy] = edge[i];
        ctx.lineTo(p[0] + ox, p[1] + oy);
      }
      ctx.closePath();

      ctx.lineJoin = "round";
      ctx.fillStyle = `rgba(255,255,255,${0.06 * alpha})`;
      ctx.fill();
      ctx.shadowColor = `rgba(255,255,255,${0.45 * alpha})`;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(255,255,255,${0.85 * alpha})`;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // A thin echo that expands off the ring when it is first pressed.
      const e = this.age / 0.7;
      if (e < 1 && !Settings.reducedMotion) {
        ctx.beginPath();
        ctx.arc(head.x, head.y, RING_R * (1 + 0.9 * e), 0, TAU);
        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - e) * alpha})`;
        ctx.stroke();
      }
    }
  }

  /** Render a content.js "segments" array into DOM nodes. */
  function renderRich(segments) {
    return [].concat(segments).map((seg) => {
      if (typeof seg === "string") return seg;
      if (seg.href) {
        const internal = seg.href.startsWith("#");
        return h(
          "a",
          {
            href: seg.href,
            class: internal ? "inline-link" : null,
            title: seg.title || null,
            target: internal ? null : "_blank",
            rel: internal ? null : "noopener",
          },
          seg.text
        );
      }
      if (seg.kbd) return h("kbd", {}, seg.kbd);
      if (seg.strong) return h("strong", {}, seg.strong);
      if (seg.sup) return h("sup", {}, seg.sup);
      return "";
    });
  }

  const ICONS = {
    music:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    sound:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    reducedMotion:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 8c3-3 6 3 9 0s6 3 9 0"/><path d="M3 16h18"/></svg>',
  };

  /** A switch-style button bound to a Settings key. Returns { node, cleanup }. */
  function makeToggle(key) {
    const label = SITE.ui.toggles[key].label;
    const icon = h("span", { class: "toggle__icon" });
    icon.innerHTML = ICONS[key];
    const btn = h(
      "button",
      { type: "button", class: "toggle", "aria-pressed": String(Settings[key]) },
      icon,
      h("span", { class: "toggle__label" }, label),
      h("span", { class: "toggle__state", "aria-hidden": "true" })
    );
    btn.addEventListener("click", () => {
      Settings.toggle(key);
    });
    const cleanup = Settings.subscribe((k, v) => {
      if (k === key) btn.setAttribute("aria-pressed", String(v));
    });
    return { node: btn, cleanup };
  }

  /**
   * A guiding bubble: a real <button> (focusable, keyboard-operable) whose
   * visual is a LatticeOrb drawn in a canvas larger than the hit area.
   * opts: { label, ariaLabel, describedBy, className, size, palette, seed, onActivate }
   * The orb is exposed as button.orb (e.g. to call reform()).
   */
  function createBubble(opts) {
    const style = {};
    if (opts.size) style["--b-size"] = `${opts.size}px`;
    const canvas = h("canvas", { class: "bubble__orb", "aria-hidden": "true" });
    const btn = h(
      "button",
      {
        type: "button",
        class: `bubble ${opts.className || ""}`.trim(),
        "aria-label": opts.ariaLabel || null,
        "aria-describedby": opts.describedBy || null,
        style,
      },
      canvas,
      h("span", { class: "bubble__label" }, opts.label)
    );

    const orb = new LatticeOrb(canvas, {
      palette: opts.palette || engine.target.orb,
      seed: opts.seed ?? hashString(opts.label),
    });
    btn.orb = orb;
    Orbs.add(orb);
    if (!OrbRenderer.ready()) btn.classList.add("bubble--flat"); // CSS fallback without WebGL

    // Size the orb canvas once it is in the layout, and whenever CSS changes its size.
    new ResizeObserver(() => orb.resize()).observe(canvas);

    const energize = (on) => () => (orb.hoverTarget = on ? 1 : 0);
    btn.addEventListener("pointerenter", energize(true));
    btn.addEventListener("pointerleave", energize(false));
    btn.addEventListener("focus", energize(true));
    btn.addEventListener("blur", energize(false));

    btn.addEventListener("click", (e) => {
      const r = btn.getBoundingClientRect();
      const at = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      orb.pulse();
      engine.burst(at.x, at.y);
      Sound.drop(rand(0.92, 1.08)); // bubble activation keeps the water-drop voice
      opts.onActivate?.(e, at);
    });
    return btn;
  }

  const homeBubble = (label = SITE.ui.home, hash = "#hub") =>
    createBubble({ label, size: 104, className: "bubble--nav", onActivate: () => (location.hash = hash) });

  /* -------------------------------------------------------------------
     6. Scenes
     ------------------------------------------------------------------- */

  /**
   * Landing scene, in two phases:
   *   intro      a greeting and a single bubble to click
   *   statement  the welcome text revealed paragraph by paragraph, then a
   *              bubble onward to the hub
   * Visitors who passed the intro earlier this session start at the statement.
   */
  function WelcomeScene() {
    const W = SITE.welcome;
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const fade = () => (Settings.reducedMotion ? 0 : 350);
    let root;
    let current;
    let phase;
    let leaving = false;

    /** Dissolve the current phase, then show the next one. */
    function swap(next) {
      const prev = current;
      current = next;
      prev.classList.add("is-dissolving");
      later(() => {
        prev.remove();
        root.append(next);
        next.querySelector("h1")?.focus({ preventScroll: true });
      }, fade());
    }

    function intro() {
      const bubble = createBubble({
        label: SITE.ui.begin,
        className: "bubble--intro",
        onActivate: () => {
          if (leaving) return;
          leaving = true;
          session.set("ep.introSeen", "1");
          phase = "statement";
          swap(statement(fade()));
          updateBackButton();
          later(() => (leaving = false), fade());
        },
      });
      return h(
        "section",
        { class: "intro", "aria-labelledby": "intro-title" },
        h("h1", { id: "intro-title", class: "intro__greeting", tabindex: "-1" }, W.intro.greeting),
        h("p", { class: "intro__prompt" }, W.intro.prompt),
        bubble
      );
    }

    /** The welcome statement panel; its reveal starts after `delay` ms. */
    function statement(delay) {
      const paragraphs = W.paragraphs.map((segs) => h("p", { class: "reveal" }, renderRich(segs)));
      const revealTimers = [];
      const reveal = (fn, ms) => {
        const id = setTimeout(fn, ms);
        revealTimers.push(id);
        timers.push(id);
      };
      const skip = h("button", { type: "button", class: "text-btn" }, SITE.ui.showAll);
      const explore = createBubble({
        label: SITE.ui.explore,
        className: "bubble--begin",
        onActivate: () => {
          if (leaving) return;
          leaving = true;
          panel.classList.add("is-dissolving");
          later(() => (location.hash = "#hub"), fade());
        },
      });
      const footer = h("div", { class: "panel__footer reveal" }, explore);

      const panel = h(
        "section",
        { class: "panel panel--welcome", "aria-labelledby": "welcome-title" },
        h(
          "header",
          { class: "panel__header" },
          h("p", { class: "eyebrow" }, SITE.meta.tagline),
          h("h1", { id: "welcome-title", tabindex: "-1" }, W.heading),
          skip
        ),
        h(
          "div",
          { class: "panel__scroll prose", tabindex: "0", role: "region", "aria-labelledby": "welcome-title" },
          paragraphs
        ),
        footer
      );

      // Reveal order: each paragraph, then the bubble onward.
      const steps = [...paragraphs, footer];
      const showExplore = () => {
        if (!footer.classList.contains("is-visible")) explore.orb.reform();
      };
      const revealAll = () => {
        revealTimers.forEach(clearTimeout);
        showExplore();
        steps.forEach((s) => s.classList.add("is-visible"));
        skip.hidden = true;
      };
      skip.addEventListener("click", () => {
        revealAll();
        explore.focus();
      });

      if (session.get("ep.welcomeSeen") || Settings.reducedMotion) {
        reveal(revealAll, delay);
      } else {
        let at = delay + 80;
        steps.forEach((step, i) => {
          reveal(() => {
            if (step === footer) showExplore();
            step.classList.add("is-visible");
            if (i === steps.length - 1) skip.hidden = true;
          }, at);
          // Crisp cascade so the statement appears quickly without snapping all at once.
          at += i < paragraphs.length ? clamp(step.textContent.length * 1.0, 120, 220) : 140;
        });
        session.set("ep.welcomeSeen", "1");
      }
      return panel;
    }

    return {
      title: W.heading,

      init(sceneRoot) {
        root = sceneRoot;
        phase = session.get("ep.introSeen") ? "statement" : "intro";
        current = phase === "statement" ? statement(0) : intro();
        root.append(current);
      },

      canGoBack: () => phase === "statement",

      /** From the statement, Back returns to the greeting. */
      back() {
        if (phase !== "statement" || leaving) return false;
        leaving = true;
        session.set("ep.introSeen", "");
        phase = "intro";
        swap(intro());
        updateBackButton();
        later(() => (leaving = false), fade());
        return true;
      },

      destroy() {
        timers.forEach(clearTimeout);
      },
    };
  }

  // Hub layout: each artifact's spot (percent of the stage, in navigation
  // order so the zig-zag reads left to right) and its largest bubble size.
  const HUB_LAYOUT = [
    { x: 15, y: 30, size: 152 },
    { x: 33, y: 74, size: 138 },
    { x: 51, y: 30, size: 160 },
    { x: 69, y: 74, size: 142 },
    { x: 86, y: 32, size: 150 },
  ];
  // Matches the CSS breakpoint where the hub becomes a scrolling list.
  const hubListQuery = window.matchMedia("(max-width: 700px), (max-height: 560px)");

  /**
   * Hub: one bubble per artifact drifting in the field, each in its
   * artifact's palette, plus a small bubble back to the welcome. Hover or
   * focus previews the teaser; arrow keys move between bubbles. Choosing one
   * swells it while the others fade and the field shifts to that artifact's
   * palette, then the artifact scene takes over.
   */
  function HubScene() {
    const H = SITE.hub;
    const nodes = [];
    let hub;
    let readout;
    let buttons = [];
    let active = null;
    let leaving = false;

    const setReadout = (art) => {
      active = art;
      readout.replaceChildren(
        ...(art ? [h("strong", {}, art.shortTitle), " · ", art.teaser] : [H.hint])
      );
      readout.classList.toggle("is-active", !!art);
    };

    const center = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };

    // Arrow keys move focus to the nearest bubble in that direction.
    const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const onKey = (e) => {
      const d = DIRS[e.key];
      if (!d || leaving || e.altKey || e.metaKey || e.ctrlKey) return;
      const cur = buttons.indexOf(document.activeElement);
      e.preventDefault();
      if (cur < 0) return buttons[0].focus();
      const c = center(buttons[cur]);
      let best = null;
      let bestScore = Infinity;
      for (const b of buttons) {
        if (b === buttons[cur]) continue;
        const p = center(b);
        const along = (p.x - c.x) * d[0] + (p.y - c.y) * d[1];
        if (along <= 4) continue;
        const across = Math.abs((p.x - c.x) * d[1]) + Math.abs((p.y - c.y) * d[0]);
        const score = along + 2 * across;
        if (score < bestScore) {
          bestScore = score;
          best = b;
        }
      }
      best?.focus();
    };

    return {
      title: H.heading,

      init(root) {
        readout = h("p", { class: "hub__readout", "aria-hidden": "true" });
        const stage = h("div", { class: "hub__stage" });

        SITE.artifacts.forEach((art, i) => {
          const spot = HUB_LAYOUT[i % HUB_LAYOUT.length];
          const teaserId = `teaser-${art.id}`;
          const node = { art, hover: 0, hoverTarget: 0, ph: rand(0, TAU), fx: rand(0.18, 0.28), fy: rand(0.15, 0.24) };
          node.bubble = createBubble({
            label: art.shortTitle,
            describedBy: teaserId,
            className: "bubble--hub",
            palette: (THEMES[art.id] || THEMES.hub).orb,
            seed: hashString(art.id),
            onActivate: () => this.choose(node),
          });
          const focusOn = () => {
            node.hoverTarget = 1;
            setReadout(art);
          };
          const focusOff = () => {
            node.hoverTarget = 0;
            if (active === art) setReadout(null);
          };
          node.bubble.addEventListener("pointerenter", focusOn);
          node.bubble.addEventListener("focus", focusOn);
          node.bubble.addEventListener("pointerleave", focusOff);
          node.bubble.addEventListener("blur", focusOff);

          node.el = h(
            "div",
            {
              class: "hub__node",
              style: { "--x": `${spot.x}%`, "--y": `${spot.y}%`, "--hub-size": `${spot.size}px`, "--i": i },
            },
            node.bubble,
            // Read by screen readers via aria-describedby; shown as text in the list layout.
            h("p", { class: "hub__teaser", id: teaserId }, h("strong", {}, art.title), h("span", {}, art.teaser))
          );
          nodes.push(node);
          stage.append(node.el);
        });

        const welcome = createBubble({
          label: SITE.ui.welcomeBubble,
          className: "bubble--nav bubble--small",
          palette: THEMES.welcome.orb,
          onActivate: () => {
            if (!leaving) location.hash = "#welcome";
          },
        });
        buttons = [...nodes.map((n) => n.bubble), welcome];
        stage.append(
          h("div", { class: "hub__node hub__node--welcome", style: { "--x": "51%", "--y": "86%", "--i": nodes.length } }, welcome)
        );

        hub = h(
          "section",
          { class: "hub", "aria-labelledby": "hub-title" },
          h(
            "header",
            { class: "hub__header" },
            h("h1", { id: "hub-title", tabindex: "-1" }, H.heading),
            h("p", { class: "hub__intro" }, H.intro),
            readout
          ),
          stage
        );
        setReadout(null);
        root.append(hub);
        document.addEventListener("keydown", onKey);
      },

      /** Returning from an artifact puts focus back on its bubble. */
      focus(previousId) {
        const from = nodes.find((n) => n.art.id === previousId);
        (from ? from.bubble : hub.querySelector("h1")).focus({ preventScroll: true });
      },

      update(dt, t) {
        // Gentle drift that slows to a stop where it is while hovered, so a
        // bubble never slides out from under the pointer.
        const still = Settings.reducedMotion || hubListQuery.matches;
        for (const n of nodes) {
          n.hover = lerp(n.hover, n.hoverTarget, 1 - Math.exp(-dt * 8));
          n.clock = (n.clock ?? t) + dt * (1 - n.hover);
          const amp = still ? 0 : 9;
          const x = Math.sin(n.clock * n.fx + n.ph) * amp;
          const y = Math.cos(n.clock * n.fy + n.ph * 1.7) * amp * 1.2;
          n.el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
        }
      },

      choose(node) {
        if (leaving) return;
        leaving = true;
        this.handedOff = true; // this scene animates its own exit
        hub.classList.add("is-choosing");
        node.el.classList.add("is-chosen");
        engine.setTheme(node.art.id);
        vacuum?.setTheme(node.art.id);
        setTimeout(() => (location.hash = `#${node.art.id}`), Settings.reducedMotion ? 0 : 650);
      },

      destroy() {
        document.removeEventListener("keydown", onKey);
      },
    };
  }

  /** Fill "{key}" placeholders in a content.js string. */
  const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

  /** A link that opens outside the site, announced as such to screen readers. */
  function externalLink(url, text, className) {
    return h(
      "a",
      { href: url, class: className || null, target: "_blank", rel: "noopener noreferrer" },
      text,
      h("span", { class: "sr-only" }, ` ${SITE.ui.artifact.newTab}`)
    );
  }

  /**
   * One shared modal for every media item: an image lightbox (fit or full
   * size, arrow keys between images) and a PDF viewer that always offers
   * open and download links in case the browser can't embed PDFs. A native
   * <dialog> keeps the rest of the page inert; Esc and the backdrop close it,
   * and focus returns to whatever opened it.
   */
  const Viewer = {
    dialog: null,
    list: [],
    index: 0,
    opener: null,

    _build() {
      const U = SITE.ui.artifact;
      this.title = h("h2", { class: "viewer__title", id: "viewer-title" });
      this.count = h("span", { class: "viewer__count" });
      this.actions = h("div", { class: "viewer__actions" });
      this.zoom = h("button", { type: "button", class: "viewer__btn", onClick: () => this._toggleZoom() });
      const close = h("button", { type: "button", class: "viewer__btn viewer__close", onClick: () => this.close() }, "×");
      close.setAttribute("aria-label", U.close);
      this.prev = h("button", { type: "button", class: "viewer__step viewer__step--prev", onClick: () => this._step(-1) }, "‹");
      this.next = h("button", { type: "button", class: "viewer__step viewer__step--next", onClick: () => this._step(1) }, "›");
      this.prev.setAttribute("aria-label", U.previousItem);
      this.next.setAttribute("aria-label", U.nextItem);
      this.body = h("div", { class: "viewer__body" });
      this.caption = h("p", { class: "viewer__caption" });

      this.dialog = h(
        "dialog",
        { class: "viewer", "aria-labelledby": "viewer-title" },
        h(
          "div",
          { class: "viewer__frame" },
          h("div", { class: "viewer__bar" }, h("div", { class: "viewer__heading" }, this.title, this.count), this.actions, this.zoom, close),
          h("div", { class: "viewer__stage" }, this.body, this.prev, this.next),
          this.caption
        )
      );
      // A click on the dialog element itself is a click on the backdrop.
      this.dialog.addEventListener("click", (e) => e.target === this.dialog && this.close());
      this.dialog.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation(); // Esc closes the viewer, not the page
          this.close();
          return;
        }
        if (this.mode !== "image" || this.list.length < 2) return;
        if (e.key === "ArrowLeft") this._step(-1);
        else if (e.key === "ArrowRight") this._step(1);
      });
      this.dialog.addEventListener("close", () => {
        document.documentElement.classList.remove("has-modal");
        this.body.replaceChildren(); // stops a loading PDF
        this.opener?.focus({ preventScroll: true });
      });
      document.body.append(this.dialog);
    },

    _open(opener) {
      if (!this.dialog) this._build();
      this.opener = opener;
      if (!this.dialog.open) {
        this.dialog.showModal();
        document.documentElement.classList.add("has-modal");
      }
    },

    /** Show `list[index]`; the list is every image on the page, in order. */
    openImage(list, index, opener) {
      this.mode = "image";
      this.list = list;
      this.index = index;
      this._open(opener);
      this._showImage();
      this.dialog.querySelector(".viewer__close").focus();
    },

    _showImage() {
      const U = SITE.ui.artifact;
      const item = this.list[this.index];
      const many = this.list.length > 1;
      this.prev.hidden = this.next.hidden = !many;
      this.zoom.hidden = false;
      this.count.textContent = many ? fill(U.counter, { i: this.index + 1, n: this.list.length }) : "";
      this.title.textContent = item.title;
      this.caption.replaceChildren(...renderRich(item.caption || ""), item.source ? h("span", { class: "viewer__source" }, ` ${item.source}`) : "");
      this.actions.replaceChildren(
        externalLink(item.src, U.fullSize, "viewer__link"),
        item.vector ? externalLink(item.vector, U.vector, "viewer__link") : ""
      );
      const img = h("img", { src: item.src, alt: item.alt, width: item.size?.[0], height: item.size?.[1], decoding: "async" });
      img.addEventListener("click", () => this._toggleZoom());
      this.body.replaceChildren(img);
      this._setZoom(false);
    },

    _setZoom(on) {
      const U = SITE.ui.artifact;
      this.zoomed = on;
      this.body.classList.toggle("is-zoomed", on);
      this.zoom.textContent = on ? U.zoomOut : U.zoomIn;
      this.zoom.setAttribute("aria-pressed", String(on));
      this.body.scrollTo(0, 0);
    },

    _toggleZoom() {
      if (this.mode === "image") this._setZoom(!this.zoomed);
    },

    _step(d) {
      this.index = (this.index + d + this.list.length) % this.list.length;
      this._showImage();
    },

    openPdf(item, opener) {
      const U = SITE.ui.artifact;
      this.mode = "pdf";
      this._open(opener);
      this.prev.hidden = this.next.hidden = this.zoom.hidden = true;
      this.count.textContent = "";
      this.title.textContent = item.title;
      this.caption.replaceChildren(...renderRich(item.caption || ""));
      this.actions.replaceChildren(
        externalLink(item.src, U.openNewTab, "viewer__link"),
        h("a", { href: item.src, download: "", class: "viewer__link" }, U.downloadPdf)
      );
      this.body.classList.remove("is-zoomed");
      // <object> shows its fallback content when the browser can't embed PDFs.
      this.body.replaceChildren(
        h(
          "object",
          { class: "viewer__pdf", data: item.src, type: "application/pdf", "aria-label": item.alt || item.title },
          h("p", { class: "viewer__fallback" }, U.pdfFallback)
        )
      );
      this.dialog.querySelector(".viewer__close").focus();
    },

    openVideo(item, opener) {
      const U = SITE.ui.artifact;
      this.mode = "video";
      this._open(opener);
      this.prev.hidden = this.next.hidden = this.zoom.hidden = true;
      this.count.textContent = "";
      this.title.textContent = item.title;
      this.caption.replaceChildren(...renderRich(item.caption || ""));
      this.actions.replaceChildren(externalLink(item.src, U.openVideo, "viewer__link"));
      this.body.classList.remove("is-zoomed");
      const video = h(
        "video",
        { class: "viewer__video", controls: true, autoplay: true, playsinline: true, poster: item.poster, "aria-label": item.alt },
        h("source", { src: item.src, type: "video/mp4" })
      );
      this.body.replaceChildren(video);
      this.dialog.querySelector(".viewer__close").focus();
    },

    close() {
      if (this.dialog?.open) this.dialog.close();
    },
  };

  /**
   * Media & Documents: groups of cards. Images open the lightbox, PDFs the
   * PDF viewer, the video plays inline, and "missing" items show a labeled
   * placeholder with the path where the file belongs.
   */
  function renderMedia(groups, videos) {
    const U = SITE.ui.artifact;
    const images = groups.flatMap((g) => g.items.filter((it) => it.type === "image"));

    const card = (item) => {
      if (item.type === "image") {
        const open = h(
          "button",
          { type: "button", class: "media-card__view", "aria-label": `${U.enlarge}: ${item.alt}` },
          h("img", {
            src: item.thumb || item.src,
            alt: item.alt,
            width: item.size?.[0],
            height: item.size?.[1],
            loading: "lazy",
            decoding: "async",
          })
        );
        open.addEventListener("click", () => Viewer.openImage(images, images.indexOf(item), open));
        return h(
          "figure",
          { class: `media-card${item.wide ? " media-card--panorama" : ""}` },
          open,
          h(
            "figcaption",
            {},
            h("strong", { class: "media-card__title" }, item.title),
            h("span", { class: "media-card__caption" }, ...renderRich(item.caption || "")),
            item.source ? h("span", { class: "media-card__source" }, item.source) : "",
            h(
              "span",
              { class: "media-card__links" },
              externalLink(item.src, U.fullSize),
              item.vector ? externalLink(item.vector, U.vector) : ""
            )
          )
        );
      }

      if (item.type === "pdf") {
        const view = h("button", { type: "button", class: "pill-btn" }, U.viewPdf);
        view.addEventListener("click", () => Viewer.openPdf(item, view));
        let cover = h("span", { class: "media-card__icon", "aria-hidden": "true" }, "PDF");
        if (item.preview) {
          cover = h(
            "button",
            { type: "button", class: "media-card__page", "aria-label": `${U.viewPdf}: ${item.alt || item.title}` },
            h("img", { src: item.preview, alt: "", width: item.size?.[0], height: item.size?.[1], loading: "lazy", decoding: "async" })
          );
          cover.addEventListener("click", () => Viewer.openPdf(item, cover));
        }
        return h(
          "div",
          { class: "media-card media-card--doc" },
          cover,
          h("strong", { class: "media-card__title" }, item.title),
          h("span", { class: "media-card__caption" }, ...renderRich(item.caption || "")),
          h(
            "span",
            { class: "media-card__links" },
            view,
            h("a", { href: item.src, download: "", class: "pill-btn pill-btn--quiet" }, U.downloadPdf)
          )
        );
      }

      if (item.type === "video") {
        // preload="none": nothing downloads until the visitor presses play.
        const video = h(
          "video",
          {
            class: "media-card__video",
            controls: true,
            preload: "none",
            playsinline: true,
            poster: item.poster,
            width: item.size?.[0],
            height: item.size?.[1],
            "aria-label": item.alt,
          },
          h("source", { src: item.src, type: "video/mp4" }),
          externalLink(item.src, U.openVideo)
        );
        videos.push(video);
        return h(
          "figure",
          { class: "media-card media-card--wide" },
          video,
          h(
            "figcaption",
            {},
            h("strong", { class: "media-card__title" }, item.title),
            h("span", { class: "media-card__caption" }, ...renderRich(item.caption || "")),
            h("span", { class: "media-card__links" }, externalLink(item.src, U.openVideo))
          )
        );
      }

      // type "missing": a clearly labeled placeholder, never a fake file.
      return h(
        "div",
        { class: "media-card media-card--missing" },
        h("span", { class: "badge badge--muted" }, U.missing),
        h("strong", { class: "media-card__title" }, item.title),
        item.note ? h("span", { class: "media-card__caption" }, ...renderRich(item.note)) : "",
        h("code", { class: "media-card__path" }, item.path)
      );
    };

    return groups.map((g) =>
      h(
        "div",
        { class: "media-group" },
        g.heading
          ? h("h3", { class: "media-group__heading" }, g.heading, g.badge ? h("span", { class: "badge" }, g.badge) : "")
          : "",
        g.note ? h("p", { class: "media-group__note" }, ...renderRich(g.note)) : "",
        h("div", { class: `media-grid${g.items.length === 1 ? " media-grid--single" : ""}` }, ...g.items.map(card))
      )
    );
  }

  /**
   * The shared artifact page: header, the six sections, and Home / Previous
   * / Next bubbles. Everything it shows comes from the artifact's entry in
   * content.js. (Themed backgrounds and interactions arrive in Stage 5.)
   */
  let pendingWalkthrough = null;

  function ArtifactScene(id) {
    const U = SITE.ui.artifact;
    const S = U.sections;
    const arts = SITE.artifacts;
    const i = arts.findIndex((a) => a.id === id);
    const art = arts[i];
    const prev = arts[(i - 1 + arts.length) % arts.length];
    const next = arts[(i + 1) % arts.length];
    const videos = [];
    let sceneRef = null;
    // Themed field overlay + optional guided walkthrough.
    const overlay = window.ArtifactThemes?.createOverlay(id);
    const walkthrough = window.ArtifactWalkthrough?.create(id, {
      h,
      fill,
      renderRich,
      SITE,
      engine,
      Settings,
      Sound,
      artifactOverlay: overlay,
      FieldVisuals: window.FieldVisuals,
      themeOrb: (THEMES[id] || THEMES.hub).orb,
      onNextArtifactWalkthrough(targetId) {
        if (sceneRef) sceneRef.handedOff = true;
        pendingWalkthrough = targetId;
        location.hash = `#${targetId}`;
      },
    });

    const section = (key, ...children) =>
      h(
        "section",
        { class: "artifact__card", "aria-labelledby": `art-${key}` },
        h("h2", { id: `art-${key}` }, S[key]),
        ...children
      );

    // Figures beside the statements: each { see: id } segment becomes a
    // numbered marker, and the first marker for an id also places that
    // figure in the column next to the paragraph.
    const figureItems = new Map();
    for (const it of [...(art.details || []), ...(art.media || []).flatMap((g) => g.items)]) {
      if (it.id) figureItems.set(it.id, it);
    }
    const figureNumbers = new Map();
    const figureImages = []; // the lightbox steps through these, in figure order

    const openFigure = (item, opener) => {
      if (item.type === "image") Viewer.openImage(figureImages, figureImages.indexOf(item), opener);
      else if (item.type === "video") Viewer.openVideo(item, opener);
      else if (item.type === "pdf") Viewer.openPdf(item, opener);
    };

    const linkFigure = (el, id) => {
      const on = (state) => () => {
        for (const x of el.closest(".artifact")?.querySelectorAll(`[data-fig="${id}"]`) || []) {
          x.classList.toggle("is-linked", state);
        }
      };
      el.addEventListener("pointerenter", on(true));
      el.addEventListener("pointerleave", on(false));
      el.addEventListener("focusin", on(true));
      el.addEventListener("focusout", on(false));
    };

    const figureMarker = (id, item) => {
      const n = figureNumbers.get(id);
      const btn = h(
        "button",
        { type: "button", class: "fig-ref", "data-fig": id, "aria-label": fill(U.figureRef, { n, title: item.title }) },
        String(n)
      );
      btn.addEventListener("click", () => openFigure(item, btn));
      linkFigure(btn, id);
      return btn;
    };

    const figureNote = (id) => {
      const item = figureItems.get(id);
      const video = item.type === "video";
      const view = h(
        "button",
        {
          type: "button",
          class: `fig-note__view${video ? " fig-note__view--video" : ""}`,
          "aria-label": `${video ? U.playVideo : item.type === "pdf" ? U.viewPdf : U.enlarge}: ${item.alt || item.title}`,
        },
        item.type === "pdf" && !item.preview
          ? h("span", { class: "media-card__icon", "aria-hidden": "true" }, "PDF")
          : h("img", {
              src: video ? item.poster : item.preview || item.thumb || item.src,
              alt: item.alt || "",
              width: item.size?.[0],
              height: item.size?.[1],
              loading: "lazy",
              decoding: "async",
            })
      );
      view.addEventListener("click", () => openFigure(item, view));
      const note = h(
        "figure",
        { class: `fig-note${item.wide ? " fig-note--wide" : ""}`, "data-fig": id },
        view,
        h(
          "figcaption",
          {},
          h("span", { class: "fig-note__num", "aria-hidden": "true" }, String(figureNumbers.get(id))),
          h("strong", { class: "fig-note__title" }, item.title),
          h("span", { class: "fig-note__caption" }, ...renderRich(item.caption || "")),
          item.source ? h("span", { class: "fig-note__source" }, item.source) : ""
        )
      );
      linkFigure(note, id);
      return note;
    };

    const statement = (segments) => {
      const side = [];
      const band = [];
      const text = [].concat(segments).flatMap((seg) => {
        if (!seg?.see) return renderRich([seg]);
        const item = figureItems.get(seg.see);
        if (!item || item.type === "missing") {
          console.warn(`No figure "${seg.see}" for ${art.id}`);
          return [];
        }
        if (!figureNumbers.has(seg.see)) {
          figureNumbers.set(seg.see, figureNumbers.size + 1);
          (item.wide ? band : side).push(seg.see);
          if (item.type === "image") figureImages.push(item);
        }
        return [figureMarker(seg.see, item)];
      });
      const quote = h(
        "blockquote",
        { class: "statement" },
        h("p", { class: "statement__label" }, U.statementLabel),
        h("p", {}, ...text)
      );
      if (!side.length && !band.length) return quote;
      // Wide figures always sit under the text at full width; ordinary ones
      // go in the side column (or under it too, when the layout stacks).
      return h(
        "div",
        { class: `statement-block${side.length ? "" : " is-wide-only"}` },
        quote,
        side.length
          ? h("div", { class: "statement__figures", role: "group", "aria-label": U.figuresLabel }, ...side.map(figureNote))
          : "",
        band.length
          ? h("div", { class: "statement__band", role: "group", "aria-label": U.figuresLabel }, ...band.map(figureNote))
          : ""
      );
    };

    // Side by side, each figure starts level with its marker's line of text,
    // pushed down only as far as needed to clear the figure above it. If
    // the stack then runs past the paragraph, figures slide back up, but
    // never so far that a figure no longer reaches its marker's line. When
    // the figures would still run far below the text, they go underneath it
    // instead ("is-stacked"), as on narrow screens.
    const wide = window.matchMedia("(min-width: 960px)");
    const GAP = 16;
    let blocks = [];
    const placeFigures = () => {
      for (const block of blocks) {
        const col = block.querySelector(".statement__figures");
        if (!col) continue; // only a full-width band under the text
        const notes = [...col.children];
        const unplace = () => {
          for (const note of notes) note.style.top = "";
          col.style.minHeight = "";
        };
        block.classList.remove("is-stacked"); // measure the side-by-side layout
        if (!wide.matches) {
          unplace();
          continue;
        }
        const text = block.querySelector(".statement");
        const heights = notes.map((n) => n.offsetHeight);
        const lines = notes.map((n) => {
          const m = block.querySelector(`.fig-ref[data-fig="${n.dataset.fig}"]`);
          return m.offsetTop - col.offsetTop;
        });
        const tops = [];
        let floor = 0;
        notes.forEach((_, i) => {
          tops[i] = Math.max(0, lines[i] - 8, floor);
          floor = tops[i] + heights[i] + GAP;
        });
        const textBottom = text.offsetTop + text.offsetHeight - col.offsetTop;
        let ceiling = textBottom;
        for (let i = notes.length - 1; i >= 0; i--) {
          const reach = Math.max(0, lines[i] + 24 - heights[i]);
          tops[i] = Math.min(tops[i], Math.max(reach, ceiling - heights[i]));
          ceiling = tops[i] - GAP;
        }
        floor = 0;
        notes.forEach((_, i) => {
          tops[i] = Math.max(tops[i], floor);
          floor = tops[i] + heights[i] + GAP;
        });
        const overhang = floor - GAP - textBottom;
        if (overhang > Math.max(160, textBottom * 0.25)) {
          block.classList.add("is-stacked");
          unplace();
          continue;
        }
        notes.forEach((note, i) => (note.style.top = `${tops[i]}px`));
        col.style.minHeight = `${floor - GAP}px`;
      }
    };
    let resizeObserver = null;

    const navBubble = (target, label, ariaLabel, hash) =>
      createBubble({
        label,
        ariaLabel,
        size: 96,
        className: "bubble--nav bubble--small",
        palette: (THEMES[target] || THEMES.hub).orb,
        seed: hashString(`${target}-nav`),
        onActivate: () => (location.hash = hash),
      });

    sceneRef = {
      title: art.title,
      init(root) {
        const links = (art.links || []).map((l) =>
          h(
            "li",
            {},
            l.url ? externalLink(l.url, l.label, "link-list__label") : h("span", { class: "link-list__label" }, l.label),
            l.note ? h("span", { class: "link-list__note" }, l.note) : ""
          )
        );

        // Media & Documents starts as a short preview; the button opens it.
        // While collapsed the region is inert, so keyboard focus can't land
        // on cards that are faded out or clipped.
        const mediaBody = h("div", { class: "media-body", id: "art-media-body" }, ...renderMedia(art.media || [], videos));
        const itemCount = (art.media || []).reduce((n, g) => n + g.items.length, 0);
        const mediaToggle = h("button", {
          type: "button",
          class: "pill-btn media-toggle",
          "aria-controls": "art-media-body",
        });
        const setMediaOpen = (open) => {
          mediaBody.classList.toggle("is-collapsed", !open);
          mediaBody.inert = !open;
          mediaToggle.setAttribute("aria-expanded", String(open));
          mediaToggle.textContent = open ? U.hideMedia : fill(U.showMedia, { n: itemCount });
        };
        mediaToggle.addEventListener("click", () => {
          const open = mediaToggle.getAttribute("aria-expanded") !== "true";
          setMediaOpen(open);
          if (!open) {
            const heading = document.getElementById("art-media");
            if (heading.getBoundingClientRect().top < 0) heading.scrollIntoView({ block: "start" });
          }
        });
        setMediaOpen(false);

        root.append(
          h(
            "article",
            { class: "artifact", "aria-labelledby": "art-title" },
            h(
              "header",
              { class: "artifact__card artifact__header" },
              h("p", { class: "eyebrow" }, art.shortTitle),
              h("h1", { id: "art-title", tabindex: "-1" }, art.title),
              h("p", { class: "artifact__teaser" }, art.teaser),
              art.status
                ? h("p", { class: "artifact__status" }, h("span", { class: "badge" }, U.status), " ", art.status)
                : "",
              h(
                "div",
                { class: "artifact__header-actions" },
                walkthrough?.startButton || "",
                art.cta ? externalLink(art.cta.url, art.cta.label, "pill-btn pill-btn--cta") : ""
              )
            ),
            section(
              "overview",
              art.overview ? h("p", { class: "artifact__lead" }, ...renderRich(art.overview)) : "",
              statement(art.statement.descriptive)
            ),
            section("role", h("ul", { class: "artifact__list" }, ...(art.role || []).map((r) => h("li", {}, ...renderRich(r))))),
            section("learned", statement(art.statement.analytical)),
            section("media", mediaBody, mediaToggle),
            links.length ? section("links", h("ul", { class: "link-list" }, ...links)) : "",
            section(
              "credits",
              h("ul", { class: "artifact__list" }, ...(art.credits || []).map((c) => h("li", {}, ...renderRich(c))))
            ),
            h(
              "nav",
              { class: "artifact__nav", "aria-label": U.navLabel },
              navBubble(prev.id, SITE.ui.previous, fill(U.previousTo, { title: prev.title }), `#${prev.id}`),
              navBubble("hub", SITE.ui.home, U.homeTo, "#hub"),
              navBubble(next.id, SITE.ui.next, fill(U.nextTo, { title: next.title }), `#${next.id}`)
            )
          )
        );

        // Nothing to expand when everything already fits in the preview.
        if (mediaBody.scrollHeight <= mediaBody.clientHeight + 48) {
          setMediaOpen(true);
          mediaToggle.hidden = true;
        }

        blocks = [...root.querySelectorAll(".statement-block")];
        placeFigures();
        resizeObserver = new ResizeObserver(placeFigures);
        for (const block of blocks) {
          resizeObserver.observe(block.querySelector(".statement"));
          for (const note of block.querySelectorAll(".fig-note")) resizeObserver.observe(note);
        }
        document.fonts?.ready.then(placeFigures);

        if (overlay) engine.overlay = overlay;
        if (pendingWalkthrough === id) {
          pendingWalkthrough = null;
          walkthrough?.open?.();
        }
      },

      focus() {
        if (walkthrough?.isOpen?.()) return;
        document.getElementById("art-title")?.focus({ preventScroll: true });
      },

      destroy() {
        if (engine.overlay === overlay) engine.overlay = null;
        walkthrough?.destroy?.();
        resizeObserver?.disconnect();
        Viewer.close();
        // Stop playback and release the video's network connection.
        for (const v of videos) {
          v.pause();
          v.replaceChildren();
          v.load();
        }
      },
    };
    return sceneRef;
  }

  /* -------------------------------------------------------------------
     7. SceneManager + router
     ------------------------------------------------------------------- */

  class SceneManager {
    constructor(root) {
      this.root = root;
      this.factories = {};
      this.current = null;
      this.currentId = null;
      this.queue = Promise.resolve();
    }

    register(id, factory) {
      this.factories[id] = factory;
    }

    has(id) {
      return id in this.factories;
    }

    /** Transitions are queued so rapid back/forward clicks never overlap. */
    go(id) {
      this.queue = this.queue.then(() => this._switch(id)).catch((err) => console.error(err));
      return this.queue;
    }

    async _switch(id) {
      if (id === this.currentId) return;
      const root = this.root;
      const animate = !Settings.reducedMotion && this.current;

      const previousId = this.currentId;
      if (this.current) {
        // A scene that already animated its own exit (the hub) hands off directly.
        if (!this.current.handedOff) root.classList.add("is-leaving");
        if (animate && !this.current.handedOff) await new Promise((r) => setTimeout(r, 450));
        this.current.destroy?.();
        engine.overlay = null;
        root.replaceChildren();
        root.scrollTop = 0;
      }

      engine.setTheme(id);
      vacuum?.setTheme(id);
      const scene = this.factories[id]();
      this.current = scene;
      this.currentId = id;
      scene.init(root);

      root.classList.remove("is-leaving");
      root.classList.add("is-entering");
      void root.offsetWidth; // commit the start state so the fade-in transitions
      root.classList.remove("is-entering");

      const name = SITE.meta.ownerName ? `${SITE.meta.ownerName} · ${SITE.meta.siteTitle}` : SITE.meta.siteTitle;
      document.title = scene.title ? `${scene.title} · ${name}` : name;
      document.getElementById("announcer").textContent = `${SITE.ui.nowViewing} ${scene.title || ""}`;

      updateBackButton();
      // Move focus into the new scene (its heading, unless the scene chooses)
      // so keyboard and screen-reader users land there.
      if (scene.focus) scene.focus(previousId);
      else root.querySelector("h1")?.focus({ preventScroll: true });
    }
  }

  const ARTIFACT_IDS = SITE.artifacts.map((a) => a.id);

  function currentRoute() {
    const id = decodeURIComponent(location.hash.slice(1));
    return manager.has(id) ? id : "welcome";
  }

  /* -------------------------------------------------------------------
     8. Boot
     ------------------------------------------------------------------- */

  Settings.init();

  const engine = new FieldEngine(document.getElementById("field"));
  const vacuum = VacuumBackground.create(document.getElementById("vacuum"));
  engine.overlayMode = !!vacuum;
  if (vacuum) engine.pairs.length = 0;

  /** Shared visuals API for guided walkthroughs (full-screen vacuum + 3D orbs). */
  const vacuumEl = document.getElementById("vacuum");

  window.FieldVisuals = {
    setPalette(name) {
      vacuum?.setPalette(name);
    },
    setMood(mood) {
      vacuum?.setMood(mood);
    },
    resetMood() {
      vacuum?.resetMood();
      this.setVacuumOpacity(1);
    },
    /** Fade the full-screen vacuum (0 = gone, 1 = full). */
    setVacuumOpacity(op) {
      if (!vacuumEl) return;
      vacuumEl.style.opacity = String(clamp(op, 0, 1));
    },
    _activeBoxes: new Set(),
    /**
     * Lightweight lattice cube: CSS 3D wireframe + shared LatticeOrb bubbles.
     * opts: { glitch?: boolean, frozen?: boolean, zoom?: number, palette?: string, mood?: object }
     */
    createVacuumBox(opts = {}) {
      const palette = opts.palette || "lattice";
      let zoom = clamp(opts.zoom ?? 1, 0.75, 1.45);
      let zoomTarget = zoom;
      const wrap = document.createElement("div");
      wrap.className = `walkthrough__vacuum-box${opts.glitch ? " is-glitch" : ""}`;
      wrap.style.setProperty("--box-zoom", zoom.toFixed(4));
      wrap.setAttribute("aria-hidden", "true");

      const scene = document.createElement("div");
      scene.className = "walkthrough__vacuum-box-scene";
      const solid = document.createElement("div");
      solid.className = "walkthrough__vacuum-box-solid";

      // Separate wireframe scene on top so the 3 visible front faces sit cleanly
      // over the 3D-clipped billboards without CSS plane-intersection seams.
      const wireScene = document.createElement("div");
      wireScene.className = "walkthrough__vacuum-box-scene";
      const wireSolid = document.createElement("div");
      wireSolid.className = "walkthrough__vacuum-box-solid";

      for (const side of ["front", "back", "left", "right", "top", "bottom"]) {
        const face = document.createElement("div");
        face.className = `walkthrough__vacuum-box-face walkthrough__vacuum-box-face--${side}`;
        const grid = document.createElement("div");
        grid.className = "walkthrough__vacuum-box-grid";
        face.append(grid);
        wireSolid.append(face);
      }

      // Large overlapping webs so the lumps fuse across the lattice volume.
      // Positions and spread are fractions of the cube edge. Every card is
      // big enough to cover the cube silhouette; the shader clips the 3D ray
      // to the cube AABB so all six cube faces slice the volume cleanly.
      const cover = 2.2;
      const placements = [
        [0, 0, 0, 1.2],
        [-0.2, 0.16, 0.14, 1.0],
        [0.22, -0.14, 0.12, 0.95],
        [0.1, 0.2, -0.2, 0.92],
        [-0.18, -0.18, -0.14, 0.9],
        [0.04, -0.06, 0.24, 0.88],
        [-0.24, 0.04, 0.02, 0.86],
        [0.18, 0.08, -0.06, 0.84],
      ];

      const orbs = [];
      const ros = [];
      // Same angles as .walkthrough__vacuum-box --yaw / --pitch.
      const yaw = (38 * Math.PI) / 180;
      const pitch = (-26 * Math.PI) / 180;
      placements.forEach(([x, y, z, size], i) => {
        const canvas = document.createElement("canvas");
        canvas.className = "walkthrough__vacuum-box-blob";
        // Offsets are fractions of the cube edge (not the blob itself).
        canvas.style.setProperty("--bx", `calc(var(--box) * ${x})`);
        canvas.style.setProperty("--by", `calc(var(--box) * ${y})`);
        canvas.style.setProperty("--bz", `calc(var(--box) * ${z})`);
        canvas.style.setProperty("--bs", `${cover * 100}%`);
        const orb = new LatticeOrb(canvas, {
          palette,
          seed: (0x51f1 ^ (i * 9973)) >>> 0,
          sprawl: true,
        });
        orb.frozen = !!opts.frozen;
        orb.cubeClip = { x, y, z, size: cover, yaw, pitch, uvScale: cover / size, glitch: !!opts.glitch };
        Orbs.add(orb);
        orbs.push(orb);
        solid.append(canvas);
        const ro = new ResizeObserver(() => orb.resize());
        ros.push(ro);
      });

      // 3D pion particles inside `solid` so they physically enter the cube and
      // depth-sort through the QCD lava-lamp billboards (behind the front wireframe).
      const pionColors = [
        ["#f472b6", "#60a5fa"],
        ["#fb923c", "#7dd3fc"],
        ["#f87171", "#a78bfa"],
      ];
      const pionEls = pionColors.map(([c1, c2]) => {
        const el = document.createElement("div");
        el.className = "walkthrough__pion";
        el.style.setProperty("--c1", c1);
        el.style.setProperty("--c2", c2);
        const gc = document.createElement("span");
        gc.className = "walkthrough__pion-ghost walkthrough__pion-ghost--c";
        const gm = document.createElement("span");
        gm.className = "walkthrough__pion-ghost walkthrough__pion-ghost--m";
        const core = document.createElement("span");
        core.className = "walkthrough__pion-core";
        const pair = document.createElement("span");
        pair.className = "walkthrough__pion-pair";
        const qa = document.createElement("span");
        qa.className = "walkthrough__pion-q walkthrough__pion-q--a";
        const qb = document.createElement("span");
        qb.className = "walkthrough__pion-q walkthrough__pion-q--b";
        pair.append(qa, qb);
        el.append(gc, gm, core, pair);
        solid.append(el);
        return el;
      });

      scene.append(solid);
      wireScene.append(wireSolid);
      wrap.append(scene, wireScene);

      const attach = () => {
        if (!wrap.isConnected) {
          requestAnimationFrame(attach);
          return;
        }
        orbs.forEach((orb, i) => {
          ros[i].observe(orb.canvas);
          orb.resize();
        });
      };
      requestAnimationFrame(attach);

      const boxTicker = (dt) => {
        if (Math.abs(zoom - zoomTarget) <= 0.0005) return;
        zoom = Settings.reducedMotion
          ? zoomTarget
          : lerp(zoom, zoomTarget, 1 - Math.exp(-dt * 5.5));
        if (Math.abs(zoom - zoomTarget) <= 0.0005) zoom = zoomTarget;
        wrap.style.setProperty("--box-zoom", zoom.toFixed(4));
        for (const orb of orbs) orb.dirty = true;
      };
      this._activeBoxes.add(boxTicker);

      return {
        el: wrap,
        // Compatible with walkthrough mood/palette retunes between steps.
        vacuum: {
          setPalette(name) {
            const pal = paletteVectors(name || "lattice");
            for (const orb of orbs) {
              orb.palette = pal;
              orb.dirty = true;
            }
          },
          setMood() {
            // Leave the webs running. Pulsing them on Next made them snap and reform.
          },
        },
        setGlitch(on) {
          const active = !!on;
          wrap.classList.toggle("is-glitch", active);
          for (const orb of orbs) {
            if (orb.cubeClip) orb.cubeClip.glitch = active;
            orb.dirty = true;
          }
        },
        setFrozen(on) {
          const active = !!on;
          for (const orb of orbs) {
            orb.frozen = active;
            orb.dirty = true;
          }
        },
        setZoom(z) {
          zoomTarget = clamp(z ?? 1, 0.75, 1.45);
          if (Settings.reducedMotion) {
            zoom = zoomTarget;
            wrap.style.setProperty("--box-zoom", zoom.toFixed(4));
            for (const orb of orbs) orb.dirty = true;
          }
        },
        setPions(list) {
          for (let i = 0; i < pionEls.length; i++) {
            const el = pionEls[i];
            const st = list && list[i];
            if (!st || st.alpha <= 0.01) {
              el.style.setProperty("--pa", "0");
              continue;
            }
            el.style.setProperty("--px", st.x.toFixed(4));
            el.style.setProperty("--py", st.y.toFixed(4));
            el.style.setProperty("--pz", st.z.toFixed(4));
            el.style.setProperty("--pa", clamp(st.alpha, 0, 1).toFixed(3));
            el.style.setProperty("--spin", `${(st.spin || 0).toFixed(3)}rad`);
            el.style.setProperty("--gx", `${(st.gx || 0).toFixed(1)}px`);
            el.style.setProperty("--gy", `${(st.gy || 0).toFixed(1)}px`);
            el.style.setProperty("--ga", clamp(st.ga || 0, 0, 1).toFixed(3));
          }
        },
        destroy() {
          window.FieldVisuals?._activeBoxes?.delete(boxTicker);
          for (const ro of ros) ro.disconnect();
          for (const orb of orbs) {
            Orbs.set.delete(orb);
            orb.canvas.remove();
          }
          wrap.remove();
        },
      };
    },
    /** Smoothly ease active cube zoom without touching CSS transforms. */
    tick(dt) {
      for (const fn of this._activeBoxes) fn(dt);
    },
    /**
     * A large LatticeOrb canvas for walkthrough hero moments.
     * opts: { palette, seed, sizeCss }
     */
    createHero(opts = {}) {
      const canvas = document.createElement("canvas");
      canvas.className = "walkthrough__hero";
      canvas.setAttribute("aria-hidden", "true");
      if (opts.sizeCss) canvas.style.setProperty("--hero-size", opts.sizeCss);
      const orb = new LatticeOrb(canvas, {
        palette: opts.palette || "lattice",
        seed: opts.seed ?? Math.floor(Math.random() * 1e9),
      });
      Orbs.add(orb);
      const ro = new ResizeObserver(() => orb.resize());
      // Observe once attached; caller appends then we can observe on next frame.
      const attach = () => {
        if (canvas.isConnected) {
          ro.observe(canvas);
          orb.resize();
          orb.reform();
        } else requestAnimationFrame(attach);
      };
      requestAnimationFrame(attach);
      return {
        canvas,
        orb,
        setPalette(name) {
          orb.palette = paletteVectors(name);
          orb.dirty = true;
        },
        pulse() {
          orb.pulse();
        },
        reform() {
          orb.reform();
        },
        destroy() {
          ro.disconnect();
          Orbs.set.delete(orb);
          canvas.remove();
        },
      };
    },
  };

  const manager = new SceneManager(document.getElementById("scene-root"));

  manager.register("welcome", WelcomeScene);
  manager.register("hub", HubScene);
  ARTIFACT_IDS.forEach((id) => manager.register(id, () => ArtifactScene(id)));

  // UI strings that live in index.html
  document.querySelectorAll("[data-ui]").forEach((node) => {
    node.textContent = SITE.ui[node.dataset.ui] || "";
  });

  const controls = document.getElementById("controls");
  controls.setAttribute("aria-label", SITE.ui.settingsLabel);
  controls.append(makeToggle("music").node, makeToggle("sound").node, makeToggle("reducedMotion").node);
  Music.init();

  const backIcon = h("span", { class: "toggle__icon" });
  backIcon.innerHTML = ICONS.back;
  const backBtn = h(
    "button",
    { type: "button", class: "toggle back-btn", hidden: true },
    backIcon,
    h("span", { class: "toggle__label" }, SITE.ui.back)
  );
  backBtn.addEventListener("click", goBack);
  document.body.insertBefore(backBtn, controls);

  /** Back (and Esc): within the welcome scene first, then up a level. */
  function goBack() {
    if (manager.current?.back?.()) return;
    if (ARTIFACT_IDS.includes(manager.currentId)) location.hash = "#hub";
    else if (manager.currentId === "hub") location.hash = "#welcome";
  }

  function updateBackButton() {
    const welcome = manager.currentId === "welcome";
    backBtn.hidden = welcome && !manager.current?.canGoBack?.();
  }

  document.getElementById("skip-link").addEventListener("click", () => {
    const target = manager.root.querySelector("h1") || manager.root;
    target.focus();
  });

  // Pressing a button or the field shows a small ring that stretches into a
  // comet as it is dragged. Only the field adds a rushing-water sound, and
  // dragging on the field never selects text. Presses on text do neither, so
  // text stays selectable.
  const PRESSABLE = "button, a, [role='button']";
  const TEXTUAL = "p, h1, h2, h3, li, input, textarea, label, .panel, .artifact__card, .walkthrough__sidepanel, dialog";
  const ring = new PointerRing();
  let pressing = false;
  let drag = false;
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const onButton = !!e.target.closest(PRESSABLE);
    if (!onButton && e.target.closest(TEXTUAL)) return;
    pressing = true;
    ring.down(e.clientX, e.clientY);
    if (onButton) return;
    drag = true;
    Sound.waterStart();
    document.documentElement.classList.add("is-dragging");
    window.getSelection()?.removeAllRanges();
  });
  document.addEventListener("pointermove", (e) => {
    if (pressing) ring.move(e.clientX, e.clientY);
  });
  const endDrag = () => {
    if (!pressing) return;
    pressing = false;
    ring.up();
    if (!drag) return;
    drag = false;
    Sound.waterStop();
    document.documentElement.classList.remove("is-dragging");
  };
  ["pointerup", "pointercancel"].forEach((type) => document.addEventListener(type, endDrag));
  window.addEventListener("blur", endDrag);
  document.addEventListener("selectstart", (e) => drag && e.preventDefault());

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
    goBack();
  });

  // Every button / button-like control gets a UI tap (bubbles keep their drop too).
  document.addEventListener(
    "click",
    (e) => {
      const el = e.target.closest("button, [role='button'], a.pill-btn, summary");
      if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return;
      if (el.classList.contains("bubble")) return; // bubbles already Sound.drop
      Sound.tap(0.92 + Math.random() * 0.2);
    },
    true
  );

  window.addEventListener("hashchange", () => manager.go(currentRoute()));

  // One shared animation loop for the whole site.
  const loop = {
    running: false,
    last: 0,
    frame(now) {
      if (!loop.running) return;
      const dt = Math.min(0.05, (now - loop.last) / 1000); // clamp after stalls
      loop.last = now;
      engine.update(dt);
      if (vacuum) {
        vacuum.update(dt);
        vacuum.render(engine.theme.bg);
      }
      window.FieldVisuals?.tick?.(dt, [0, 0, 0]);
      manager.current?.update?.(dt, now / 1000);
      ring.update(dt);
      if (drag) Sound.waterSet(ring.speed);
      engine.draw(now);
      Orbs.update(dt);
      requestAnimationFrame(loop.frame);
    },
    start() {
      if (loop.running) return;
      loop.running = true;
      loop.last = performance.now();
      requestAnimationFrame(loop.frame);
    },
    stop() {
      loop.running = false;
    },
  };

  // Pause entirely while the tab is hidden.
  document.addEventListener("visibilitychange", () => (document.hidden ? loop.stop() : loop.start()));

  manager.go(currentRoute());
  loop.start();
})();
