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

  const STORAGE_KEYS = { sound: "ep.sound", reducedMotion: "ep.reducedMotion" };

  const Settings = {
    sound: false, // off by default
    reducedMotion: false,
    _subs: new Set(),

    init() {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      const saved = store.get(STORAGE_KEYS.reducedMotion);
      this.reducedMotion = saved === null ? mq.matches : saved === "1";
      this.sound = store.get(STORAGE_KEYS.sound) === "1";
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

  /** Soft synthesized chimes; no audio files, nothing plays unless sound is on. */
  const Sound = {
    ctx: null,

    ping(freq = 520, gain = 0.07) {
      if (!Settings.sound) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = this.ctx || new AC();
      if (this.ctx.state === "suspended") this.ctx.resume();

      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.3);
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.exponentialRampToValueAtTime(gain, t + 0.02);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(amp).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.75);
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
    lattice: { shell: [70, 225, 255], core: [[90, 235, 130], [255, 226, 80], [255, 72, 48]] },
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
      // When the WebGL vacuum is active this canvas only overlays the
      // virtual pairs and vignette; otherwise it draws its own grid backdrop.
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
      if (Settings.reducedMotion) return;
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
      const density = this.theme.density * (calm ? 0.45 : 1) * (this.overlayMode ? 0.5 : 1);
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

     Nothing is ever cut open: each surface is most solid where it faces
     the viewer and fades toward its silhouette, so the nested inner
     surfaces and filled interior show through the edges. Bubbles use the
     same renderer on a transparent canvas; a CSS ring marks them as buttons.
     ------------------------------------------------------------------- */

  const MAX_LUMPS = 20;
  const LIGHT_CAM = [-0.48, 0.67, 0.57]; // light direction in camera space

  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const GLSL_COMMON = `
precision highp float;
#define MAX_LUMPS ${MAX_LUMPS}
uniform vec4 uLump[MAX_LUMPS];   // xyz = center, w = rho^2 + tau^2
uniform vec2 uLumpW[MAX_LUMPS];  // x = peak weight, y = rho^2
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
  return p + uWarp * w;
}

float field(vec3 p) {
  p = warp(p);
  float s = 0.0;
  for (int i = 0; i < MAX_LUMPS; i++) {
    if (i >= uCount) break;
    vec3 d = p - uLump[i].xyz;
    float q = uLumpW[i].y / (dot(d, d) + uLump[i].w);
    q *= q;
    s += uLumpW[i].x * q * q;
  }
  return s;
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

#define STEPS 44
uniform float uSolid; // overall opacity of the surfaces and interior glow

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

// Nested isosurfaces at densities 1..3; the hottest core is a volumetric glow.
vec3 layerColor(int k) {
  if (k == 1) return mix(uShell, vec3(1.0), 0.15);
  if (k == 2) return uC1;
  return uC2;
}

float layerAlpha(int k) {
  if (k == 1) return 0.34;
  if (k == 2) return 0.46;
  return 0.58;
}

// Front-to-back composite of the lumps along one ray. Returns premultiplied
// color and coverage. Nothing is ever cut open: each surface is most solid
// where it faces the viewer and fades toward its silhouette, so the nested
// inner layers and filled interior read through the edges.
vec4 renderVolume(vec3 ro, vec3 rd, float jitter) {
  // March only where the ray passes near some lump.
  float t0 = 1e4;
  float t1 = -1e4;
  for (int i = 0; i < MAX_LUMPS; i++) {
    if (i >= uCount) break;
    vec3 oc = ro - uLump[i].xyz;
    float b = dot(oc, rd);
    float c = dot(oc, oc) - uLumpW[i].y * 2.4;
    float h = b * b - c;
    if (h > 0.0) {
      h = sqrt(h);
      t0 = min(t0, -b - h);
      t1 = max(t1, -b + h);
    }
  }
  if (t1 <= t0) return vec4(0.0);

  vec3 acc = vec3(0.0);
  float a = 0.0;
  t0 = max(t0, 0.0);
  float dt = (t1 - t0) / float(STEPS);
  float t = t0 + dt * jitter;
  float prev = field(ro + rd * t);
  float fmax = prev;
  for (int i = 0; i < STEPS; i++) {
    t += dt;
    vec3 p = ro + rd * t;
    float f = field(p);
    fmax = max(fmax, f);

    // Glow from the filled interior: the lumps are solid, not hollow.
    if (f > 1.0) {
      float g = clamp(f - 1.0, 0.0, 2.0) * dt * 0.35 * uSolid;
      acc += (1.0 - a) * densityColor(f) * g;
      a += (1.0 - a) * g;
    }
    // Hot core: dense, smooth glow rather than a hard surface.
    if (f > 3.3) {
      float g = clamp((f - 3.3) * dt * 1.6, 0.0, 0.5);
      acc += (1.0 - a) * mix(uC2, uC3, smoothstep(3.3, 4.2, f)) * g * 1.3;
      a += (1.0 - a) * g;
    }

    for (int k = 1; k <= 3; k++) {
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
        vec3 c = base * (0.35 + 0.7 * diff) + base * pow(1.0 - facing, 3.0) * 0.35 + vec3(spec * 0.5);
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
  // Soft halo where rays graze a lump.
  float halo = smoothstep(0.45, 1.0, min(fmax, 1.0)) * 0.1;
  acc += (1.0 - a) * uShell * halo;
  a += (1.0 - a) * halo;
  return vec4(acc, a);
}
`;

  const VERT = "attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }";

  const BG_FRAG =
    GLSL_COMMON +
    `
uniform vec2 uRes;
uniform vec3 uBg;
uniform float uIntensity;

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * uRes.y);
  vec3 ro = uView * vec3(0.0, 0.0, 3.2);
  vec3 rd = uView * normalize(vec3(uv, -3.2));
  vec4 v = renderVolume(ro, rd, hash(gl_FragCoord.xy));
  gl_FragColor = vec4(uBg * (1.0 - v.a * uIntensity) + v.rgb * uIntensity, 1.0);
}
`;

  // Bubbles: the same volume on a transparent canvas; the canvas spans -1..1.
  const ORB_FRAG =
    GLSL_COMMON +
    `
uniform vec2 uSize;

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uSize) / (0.5 * uSize.y);
  vec3 ro = uView * vec3(0.0, 0.0, 4.5);
  vec3 rd = uView * normalize(vec3(uv, -4.5));
  gl_FragColor = renderVolume(ro, rd, hash(gl_FragCoord.xy)); // premultiplied alpha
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
      gl.uniform2fv(P.u("uLumpW[0]"), this.wt);
      gl.uniform1i(P.u("uCount"), this.count);
    }
  }

  /**
   * Full-screen vacuum: large, irregular lumps that form and dissolve as the
   * slice moves through Euclidean time. Lumps sometimes spawn beside living
   * ones so they merge into irregular clusters. Rendered at reduced
   * resolution (it is soft by nature) with adaptive scaling for slow GPUs.
   */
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
      this.items = [];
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
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.aspect = w / h;
      // Render at half CSS resolution, capped at ~400k pixels.
      this.scale = Math.min(this.scale || 0.5, 0.5, Math.sqrt(400000 / (w * h)));
      this.canvas.width = Math.max(1, Math.round(w * this.scale));
      this.canvas.height = Math.max(1, Math.round(h * this.scale));
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);

      // Fewer lumps on narrow screens so phones are not crowded.
      const count = clamp(Math.round(11 * this.aspect + 5), 10, MAX_LUMPS);
      while (this.items.length < count) this.items.push(this.spawn(true));
      this.items.length = count;
    }

    spawn(initial) {
      const A = this.aspect;
      const life = rand(10, 22);
      const rho = rand(0.34, 0.66);
      const live = this.items.filter((it) => it.age > 0 && it.age < it.life);
      // Otherwise-random placement favors empty regions: best of several
      // candidates, by distance to the nearest living lump.
      let x = 0;
      let y = 0;
      let z = 0;
      let best = -1;
      for (let c = 0; c < 6; c++) {
        const cx = rand(-A * 1.1, A * 1.1);
        const cy = rand(-1.1, 1.1);
        const near = live.reduce((m, it) => Math.min(m, Math.hypot(it.x - cx, it.y - cy)), Infinity);
        if (near > best) {
          best = near;
          x = cx;
          y = cy;
        }
      }
      z = rand(-1.1, 0.8);
      // Cluster beside a living lump so shapes merge into irregular blobs.
      if (live.length && Math.random() < 0.5) {
        const other = live[(Math.random() * live.length) | 0];
        const dir = [rand(-1, 1), rand(-1, 1), rand(-0.6, 0.6)];
        const len = Math.hypot(...dir) || 1;
        const d = other.rho * rand(0.6, 1.15);
        x = other.x + (dir[0] / len) * d;
        y = other.y + (dir[1] / len) * d;
        z = other.z + (dir[2] / len) * d;
      }
      return {
        x,
        y,
        z,
        rho,
        w: rand(3.0, 5.6),
        life,
        age: initial ? rand(0, life) : 0,
        vx: rand(-0.02, 0.02),
        vy: rand(-0.02, 0.02),
      };
    }

    /** A click nucleates a fresh lump at that point, replacing the oldest one. */
    nucleate(clientX, clientY) {
      if (Settings.reducedMotion) return;
      const z = 0.4;
      const k = (3.2 - z) / 3.2; // perspective: world units per screen unit at depth z
      const x = ((clientX - window.innerWidth / 2) / (window.innerHeight / 2)) * k;
      const y = (-(clientY - window.innerHeight / 2) / (window.innerHeight / 2)) * k;
      let oldest = 0;
      this.items.forEach((it, i) => {
        if (it.age / it.life > this.items[oldest].age / this.items[oldest].life) oldest = i;
      });
      this.items[oldest] = { x, y, z, rho: rand(0.3, 0.42), w: 5, life: 6, age: 0, vx: 0, vy: 0 };
    }

    setTheme(id) {
      this.target = paletteVectors((THEMES[id] || THEMES.hub).orb);
    }

    update(dt) {
      const speed = Settings.reducedMotion ? 0.03 : 1;
      const sdt = dt * speed;
      this.t += sdt;

      const k = 1 - Math.exp(-dt * 2);
      for (const key of Object.keys(this.palette)) {
        const a = this.palette[key];
        const b = this.target[key];
        for (let i = 0; i < 3; i++) a[i] = lerp(a[i], b[i], k);
      }

      this.items.forEach((it, i) => {
        it.age += sdt;
        it.x += it.vx * sdt;
        it.y += it.vy * sdt;
        if (it.age >= it.life) this.items[i] = this.spawn(false);
      });
      this.items.forEach((it, i) => {
        // Euclidean time runs from -1.15 rho to +1.15 rho over the lump's life.
        const tau = it.rho * 1.15 * ((2 * it.age) / it.life - 1);
        this.lumps.set(i, it.x, it.y, it.z, it.rho, tau, it.w);
      });
      this.lumps.count = this.items.length;

      // Adaptive resolution: if frames run long, render fewer pixels.
      if (!Settings.reducedMotion) {
        this.perf.time += dt;
        if (++this.perf.frames === 90) {
          if (this.perf.time / 90 > 0.024 && this.scale > 0.28) {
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
      gl.uniform1f(P.u("uIntensity"), 0.85);
      gl.uniform1f(P.u("uSolid"), 1);
      gl.uniform1f(P.u("uTime"), this.t);
      gl.uniform1f(P.u("uWarp"), 0.11);
      gl.uniformMatrix3fv(P.u("uView"), false, view);
      gl.uniform3fv(P.u("uLight"), mulMat3(view, LIGHT_CAM));
      uploadPalette(gl, P, this.palette);
      this.lumps.upload(gl, P);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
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

    draw(orb) {
      const { gl, P, canvas } = this;
      const px = orb.px;
      if (canvas.width < px || canvas.height < px) {
        canvas.width = canvas.height = Math.max(px, canvas.width);
      }
      gl.viewport(0, 0, px, px);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const view = rotYX(orb.spin, -0.25 + 0.1 * Math.sin(orb.t * 0.2));
      gl.uniform2f(P.u("uSize"), px, px);
      gl.uniform1f(P.u("uTime"), orb.t);
      gl.uniform1f(P.u("uWarp"), 0.07);
      gl.uniform1f(P.u("uSolid"), 1.15);
      gl.uniformMatrix3fv(P.u("uView"), false, view);
      gl.uniform3fv(P.u("uLight"), mulMat3(view, LIGHT_CAM));
      uploadPalette(gl, P, orb.palette);
      orb.lumps.upload(gl, P);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      orb.ctx.clearRect(0, 0, px, px);
      orb.ctx.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px);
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
    constructor(canvas, { palette = "lattice", seed = 1 } = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.palette = paletteVectors(palette);

      const rng = mulberry32(seed);
      this.rng = rng;

      this.body = [];
      const nb = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < nb; i++) {
        this.body.push({
          ox: (rng() - 0.5) * 0.36,
          oy: (rng() - 0.5) * 0.36,
          oz: (rng() - 0.5) * 0.36,
          amp: 0.06 + rng() * 0.08,
          wf: 0.25 + rng() * 0.35,
          ph: rng() * TAU,
          rho: 0.4 + rng() * 0.16,
          w: 3.4 + rng() * 1.4,
        });
      }

      this.sats = [];
      const ns = 3 + Math.floor(rng() * 3);
      for (let i = 0; i < ns; i++) {
        this.sats.push({
          theta: rng() * TAU,
          phi: (rng() - 0.5) * 1.6,
          wTheta: (0.12 + rng() * 0.3) * (rng() < 0.5 ? -1 : 1),
          wPhi: 0.15 + rng() * 0.3,
          rMin: 0.1 + rng() * 0.1,
          rMax: 0.55 + rng() * 0.3, // far enough to break away from the body
          wr: 0.22 + rng() * 0.4,
          pr: rng() * TAU,
          rho: 0.22 + rng() * 0.16,
          w: 3.0 + rng() * 1.8,
        });
      }

      this.sparks = [0, 1].map(() => this.newSpark(true));

      this.lumps = new LumpBuffer();
      this.lumps.count = this.body.length + this.sats.length + this.sparks.length;

      this.t = rng() * 100;
      this.form = 0; // 0 → 1 as the lumps condense into the bubble
      this.hover = 0;
      this.hoverTarget = 0;
      this.kick = 0;
      this.spin = rng() * TAU;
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
      // Raymarching is per pixel, so cap the backing resolution at 1.5x.
      this.px = Math.max(32, Math.round(css * Math.min(window.devicePixelRatio || 1, 1.5)));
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

    render() {
      if (!OrbRenderer.ready()) return;
      this.fillLumps();
      OrbRenderer.draw(this);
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
      // With many bubbles on screen, each redraws every other frame.
      const alternate = this.set.size > 2;
      let i = 0;
      for (const orb of this.set) {
        if (!orb.canvas.isConnected) {
          this.set.delete(orb);
          continue;
        }
        orb.update(dt);
        const due = Settings.reducedMotion ? this.frame % 30 === 0 : !alternate || (this.frame + i) % 2 === 0;
        if (orb.dirty || due) orb.render();
        i++;
      }
    },
  };

  /* -------------------------------------------------------------------
     5. UI helpers
     ------------------------------------------------------------------- */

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
      return "";
    });
  }

  const ICONS = {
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
      if (key === "sound") Sound.ping(660);
    });
    const cleanup = Settings.subscribe((k, v) => {
      if (k === key) btn.setAttribute("aria-pressed", String(v));
    });
    return { node: btn, cleanup };
  }

  /**
   * A guiding bubble: a real <button> (focusable, keyboard-operable) whose
   * visual is a LatticeOrb drawn in a canvas larger than the hit area.
   * opts: { label, ariaLabel, className, size, palette, seed, onActivate }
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
      Sound.ping(520);
      opts.onActivate?.(e, at);
    });
    return btn;
  }

  const homeBubble = (label = SITE.ui.home, hash = "#hub") =>
    createBubble({ label, size: 104, className: "bubble--nav", onActivate: () => (location.hash = hash) });

  /* -------------------------------------------------------------------
     6. Scenes
     ------------------------------------------------------------------- */

  /** Landing scene: welcome text revealed paragraph by paragraph, then "Begin". */
  function WelcomeScene() {
    const W = SITE.welcome;
    const timers = [];
    let panel;
    let leaving = false;

    return {
      title: W.heading,

      init(root) {
        const paragraphs = W.paragraphs.map((segs) => h("p", { class: "reveal" }, renderRich(segs)));

        const skip = h("button", { type: "button", class: "text-btn" }, SITE.ui.showAll);

        const begin = createBubble({
          label: SITE.ui.begin,
          className: "bubble--begin",
          onActivate: () => this.begin(),
        });
        const footer = h("div", { class: "panel__footer reveal" }, begin);

        panel = h(
          "section",
          { class: "panel panel--welcome", "aria-labelledby": "welcome-title" },
          h(
            "header",
            { class: "panel__header" },
            h("p", { class: "eyebrow" }, SITE.meta.ownerName || SITE.meta.tagline),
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
        root.append(panel);

        // Reveal order: each paragraph, then Begin.
        const steps = [...paragraphs, footer];
        const showBegin = () => {
          if (!footer.classList.contains("is-visible")) begin.orb.reform();
        };
        const revealAll = () => {
          timers.forEach(clearTimeout);
          showBegin();
          steps.forEach((s) => s.classList.add("is-visible"));
          skip.hidden = true;
        };
        skip.addEventListener("click", () => {
          revealAll();
          begin.focus();
        });

        // Returning visitors and reduced-motion users see everything at once.
        if (session.get("ep.welcomeSeen") || Settings.reducedMotion) {
          revealAll();
        } else {
          let at = 450;
          steps.forEach((step, i) => {
            timers.push(
              setTimeout(() => {
                if (step === footer) showBegin();
                step.classList.add("is-visible");
                if (i === steps.length - 1) skip.hidden = true;
              }, at)
            );
            // Longer paragraphs linger a little longer before the next fades in.
            at += i < paragraphs.length ? clamp(step.textContent.length * 6, 900, 1900) : 650;
          });
        }
        session.set("ep.welcomeSeen", "1");
      },

      begin() {
        if (leaving) return;
        leaving = true;
        panel.classList.add("is-dissolving");
        setTimeout(() => (location.hash = "#hub"), Settings.reducedMotion ? 0 : 600);
      },

      destroy() {
        timers.forEach(clearTimeout);
      },
    };
  }

  /** Temporary stand-in for the hub and artifact scenes until Stages 3–4. */
  function PlaceholderScene(id) {
    const art = SITE.artifacts.find((a) => a.id === id);
    const title = id === "hub" ? SITE.hub.heading : art.title;
    return {
      title,
      init(root) {
        root.append(
          h(
            "section",
            { class: "panel panel--stub", "aria-labelledby": "stub-title" },
            h(
              "header",
              { class: "panel__header" },
              h("p", { class: "eyebrow" }, id === "hub" ? "Hub" : art.shortTitle),
              h("h1", { id: "stub-title", tabindex: "-1" }, title),
              h("p", { class: "muted" }, id === "hub" ? SITE.hub.intro : art.teaser),
              // Developer note for the staged build; removed when the real scene lands.
              h("p", { class: "muted" }, `This scene is built in Stage ${id === "hub" ? 3 : 4}.`)
            ),
            h(
              "div",
              { class: "panel__footer" },
              id === "hub" ? homeBubble(SITE.ui.welcomeBubble, "#welcome") : homeBubble()
            )
          )
        );
      },
    };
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

      if (this.current) {
        root.classList.add("is-leaving");
        if (animate) await new Promise((r) => setTimeout(r, 450));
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

      // Move focus to the new heading so keyboard and screen-reader users land in the scene.
      root.querySelector("h1")?.focus({ preventScroll: true });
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
  const manager = new SceneManager(document.getElementById("scene-root"));

  manager.register("welcome", WelcomeScene);
  manager.register("hub", () => PlaceholderScene("hub"));
  ARTIFACT_IDS.forEach((id) => manager.register(id, () => PlaceholderScene(id)));

  // UI strings that live in index.html
  document.querySelectorAll("[data-ui]").forEach((node) => {
    node.textContent = SITE.ui[node.dataset.ui] || "";
  });

  const controls = document.getElementById("controls");
  controls.setAttribute("aria-label", SITE.ui.settingsLabel);
  controls.append(makeToggle("sound").node, makeToggle("reducedMotion").node);

  document.getElementById("skip-link").addEventListener("click", () => {
    const target = manager.root.querySelector("h1") || manager.root;
    target.focus();
  });

  // Every click or tap nucleates a new lump in the vacuum (or ripples the fallback grid).
  document.addEventListener("pointerdown", (e) =>
    vacuum ? vacuum.nucleate(e.clientX, e.clientY) : engine.ripple(e.clientX, e.clientY, 0.6)
  );

  // Esc steps back out: artifact -> hub -> welcome.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
    if (ARTIFACT_IDS.includes(manager.currentId)) location.hash = "#hub";
    else if (manager.currentId === "hub") location.hash = "#welcome";
  });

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
      manager.current?.update?.(dt, now / 1000);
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
