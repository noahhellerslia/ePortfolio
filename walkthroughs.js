/* =====================================================================
   walkthroughs.js — immersive guided tours.
   The live WebGL vacuum + LatticeOrb heroes fill the screen; a caption
   dock floats on top. Copy lives on SITE.artifacts[].walkthrough.
   ===================================================================== */

window.ArtifactWalkthrough = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /* -----------------------------------------------------------------
     Optional full-bleed FX accents (never a framed “window”).
     ----------------------------------------------------------------- */

  function fxEmptyMark(ctx, w, h, t, age) {
    const a = ease(age / 0.7) * 0.35;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = rgba([180, 200, 255], 0.55);
    ctx.font = `600 ${Math.min(56, w * 0.08)}px Manrope, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("∅", w * 0.5, h * 0.38);
    ctx.restore();
  }

  function fxNoiseMap(ctx, w, h, t, age) {
    const appear = ease(age / 1);
    const cols = 7;
    const rows = 5;
    const padX = w * 0.18;
    const padY = h * 0.16;
    const cw = (w - 2 * padX) / cols;
    const ch = (h - 2 * padY - 80) / rows;
    ctx.save();
    ctx.globalAlpha = 0.72 * appear;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const noise = (i + j) / (cols + rows - 2);
        const level = clamp(noise + 0.06 * Math.sin(t * 2.5 + i + j), 0, 1);
        const c = level < 0.33 ? [74, 222, 128] : level < 0.66 ? [251, 146, 60] : [248, 113, 113];
        const x = padX + i * cw;
        const y = padY + j * ch;
        ctx.fillStyle = rgba(c, 0.28 + level * 0.35);
        roundRect(ctx, x + 4, y + 4, cw - 8, ch - 8, 10);
        ctx.fill();
      }
    }
    ctx.fillStyle = rgba([226, 232, 240], 0.7);
    ctx.font = `500 ${Math.min(15, w * 0.025)}px Manrope, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("momentum →   noisier →", w * 0.5, padY - 12);
    ctx.restore();
  }

  function fxBounds(ctx, w, h, t, age) {
    const appear = ease(age / 0.9);
    const x0 = w * 0.18;
    const x1 = w * 0.82;
    const y0 = h * 0.62;
    const y1 = h * 0.22;
    ctx.save();
    ctx.globalAlpha = 0.8 * appear;
    ctx.strokeStyle = rgba([148, 163, 184], 0.35);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y0);
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, y1);
    ctx.stroke();
    const curve = (fn, color, dash) => {
      ctx.strokeStyle = rgba(color, 0.85);
      ctx.setLineDash(dash || []);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = lerp(x0, x1, u);
        const y = lerp(y0, y1, fn(u) * appear);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    curve((u) => Math.min(1, Math.pow(u * 1.35, 2.5)), [248, 113, 113]);
    curve((u) => Math.min(1, u * 0.85 + 0.05), [74, 222, 128], [7, 6]);
    ctx.fillStyle = rgba([254, 202, 202], 0.85);
    ctx.font = `500 13px Manrope, system-ui, sans-serif`;
    ctx.fillText("older cost model", x0 + 10, y1 + 8);
    ctx.fillStyle = rgba([187, 247, 208], 0.85);
    ctx.fillText("modern bounds", x0 + 10, y1 + 28);
    ctx.restore();
  }

  function fxAudit(ctx, w, h, t, age) {
    const appear = ease(age / 0.9);
    const cells = 24;
    const cols = 8;
    const size = Math.min(40, (w * 0.55) / cols);
    const x0 = (w - cols * size) / 2;
    const y0 = h * 0.22;
    ctx.save();
    ctx.globalAlpha = 0.85 * appear;
    for (let i = 0; i < cells; i++) {
      const invisible = i >= 20;
      const x = x0 + (i % cols) * size;
      const y = y0 + Math.floor(i / cols) * size;
      const pulse = 0.45 + 0.25 * Math.sin(t * 2 + i);
      ctx.fillStyle = invisible ? rgba([248, 113, 113], 0.2 + pulse * 0.12) : rgba([52, 211, 153], 0.28 + pulse * 0.22);
      roundRect(ctx, x + 3, y + 3, size - 6, size - 6, 7);
      ctx.fill();
      if (invisible) {
        ctx.strokeStyle = rgba([248, 113, 113], 0.75);
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 10);
        ctx.lineTo(x + size - 10, y + size - 10);
        ctx.stroke();
      }
    }
    ctx.fillStyle = rgba([226, 232, 240], 0.85);
    ctx.font = `500 14px Manrope, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("24 stored · ≤20 visible", w * 0.5, y0 + 4 * size + 28);
    ctx.restore();
  }

  function fxProgress(ctx, w, h, t, age) {
    const appear = ease(age / 0.85);
    const cx = w * 0.5;
    const cy = h * 0.38;
    const prog = 0.48 + 0.16 * Math.sin(t * 0.8);
    ctx.save();
    ctx.globalAlpha = 0.85 * appear;
    ctx.strokeStyle = rgba([251, 191, 36], 0.22);
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba([251, 191, 36], 0.9);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, 78, -Math.PI / 2, -Math.PI / 2 + TAU * prog * appear);
    ctx.stroke();
    ctx.fillStyle = rgba([254, 243, 199], 0.92);
    ctx.font = `600 18px Manrope, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("in progress", cx, cy);
    ctx.restore();
  }

  function fxLink(ctx, w, h, t, age) {
    const appear = ease(age / 0.8);
    const cx = w * 0.5;
    const cy = h * 0.36;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    ctx.save();
    ctx.globalAlpha = 0.9 * appear;
    ctx.fillStyle = rgba([45, 212, 191], 0.12 + pulse * 0.1);
    ctx.beginPath();
    ctx.arc(cx, cy, 88 + pulse * 8, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba([45, 212, 191], 0.85);
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 150, cy - 28, 300, 56, 28);
    ctx.stroke();
    ctx.fillStyle = rgba([204, 251, 241], 0.95);
    ctx.font = `700 15px Manrope, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("freaky-tiki.onrender.com", cx, cy);
    ctx.restore();
  }

  function fxLatticePions(ctx, w, h, t, age, calm, momentumMode, extra) {
    const boxEl = document.querySelector(".walkthrough__vacuum-box");
    const vacuumBox = extra?.vacuumBox;
    const pionRun = extra?.pionRun;
    if (!boxEl) return;
    const rect = boxEl.getBoundingClientRect();
    if (rect.width < 10) return;

    const box = rect.width / 1.35;
    const cy = rect.top + rect.height * 0.52;
    const px0 = rect.left + rect.width * 0.5;
    const py0 = rect.top + rect.height * 0.45;
    const yaw = (38 * Math.PI) / 180;
    const pitch = (-26 * Math.PI) / 180;
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cpitch = Math.cos(pitch), spitch = Math.sin(pitch);

    const proj = (ux, uy, uz) => {
      const x = ux * box, y = uy * box, z = uz * box;
      const x1 = x * cyaw + z * syaw;
      const y1 = y;
      const z1 = -x * syaw + z * cyaw;
      const x2 = x1;
      const y2 = y1 * cpitch - z1 * spitch;
      const z2 = y1 * spitch + z1 * cpitch;
      const k = 900 / Math.max(120, 900 - z2);
      return { x: px0 + x2 * k, y: py0 + (cy - py0 + y2) * k, z: z2, k };
    };

    const hash1 = (n) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const pions = [
      { y: -0.16, z: 0.08, delay: 0.0, hue: [244, 114, 182], pair: [96, 165, 250], phase: 0.4 },
      { y: 0.01, z: -0.02, delay: 0.12, hue: [251, 146, 60], pair: [125, 211, 252], phase: 2.1 },
      { y: 0.17, z: 0.04, delay: 0.24, hue: [248, 113, 113], pair: [167, 139, 250], phase: 4.0 },
    ];

    const startX = -1.16;
    const entryX = -0.5;
    const edgeX = 0.49;
    const enter = ease(age / 0.4);
    const active = !!pionRun?.active;
    const elapsed = pionRun?.elapsed || 0;

    // On "How noisy is the data?", clicking the button sends the pions through 3 times:
    // low, medium, and high momentum with matching glitch levels.
    const runs = [
      { label: "Low momentum", color: [74, 222, 128], dur: 2.8, travel: 2.15, glitch: 0.14 },
      { label: "Medium momentum", color: [251, 146, 60], dur: 2.6, travel: 1.85, glitch: 0.54 },
      { label: "High momentum", color: [248, 113, 113], dur: 2.6, travel: 1.55, glitch: 1.0 },
    ];

    let shotT = elapsed;
    let travelDur = 2.75;
    let glitchAmt = 0;
    let activeRun = null;

    if (momentumMode && active) {
      let acc = 0;
      activeRun = runs[runs.length - 1];
      shotT = runs[runs.length - 1].dur;
      for (const r of runs) {
        if (elapsed < acc + r.dur) {
          activeRun = r;
          shotT = elapsed - acc;
          break;
        }
        acc += r.dur;
      }
      travelDur = activeRun.travel;
      glitchAmt = activeRun.glitch;
    }

    const gTick = Math.floor(t * (10 + glitchAmt * 10));
    const items = [];
    const domStates = [];

    pions.forEach((p, idx) => {
      const raw = active ? clamp((shotT - p.delay) / travelDur, 0, 1) : 0;
      // Fast launch into the cube, decelerating through the frozen quantum fields until hitting the right edge.
      const u = raw > 0 ? 1 - Math.pow(1 - raw, 3.2) : 0;
      const uxBase = lerp(startX, edgeX, u);
      const uyBase = p.y + (calm ? 0 : Math.sin(t * 2.2 + p.phase) * 0.01 * (1 - u * 0.7));
      const uzBase = p.z;

      let jx = 0, jy = 0, jz = 0, gxPx = 0, gyPx = 0, ga = 0;
      if (glitchAmt > 0 && active) {
        const r0 = hash1(gTick * 19.3 + idx * 7.1);
        const burst = !calm && r0 > (0.85 - glitchAmt * 0.45) ? 1 : 0;
        const amp = glitchAmt * (burst ? 1.0 : 0.38);
        if (!calm) {
          jx = (hash1(gTick * 31.7 + idx * 11.3) - 0.5) * 0.16 * amp;
          jy = (hash1(gTick * 47.1 + idx * 5.9) - 0.5) * 0.13 * amp;
          jz = (hash1(gTick * 13.9 + idx * 3.7) - 0.5) * 0.08 * amp;
        }
        gxPx = calm ? 4 : 3 + 11 * amp;
        gyPx = calm ? 0 : (hash1(gTick * 23.1 + idx * 5.3) - 0.5) * 8 * amp;
        ga = clamp(0.18 + glitchAmt * (burst ? 0.8 : 0.45), 0, 0.95);
      }

      const ux = clamp(uxBase + jx, startX - 0.08, edgeX + (glitchAmt > 0 ? 0.03 * glitchAmt : 0));
      const uy = uyBase + jy;
      const uz = uzBase + jz;
      const pt = proj(ux, uy, uz);
      const spin = calm ? p.phase : t * 4.4 + p.phase;
      items.push({ p, idx, u, ux, uy, uz, pt, gxPx, ga });
      domStates.push({ x: ux, y: uy, z: uz, alpha: enter, spin, gx: gxPx, gy: gyPx, ga });
    });

    // Update the real 3D pion elements inside `.walkthrough__vacuum-box-solid`
    // so they physically enter the cube and pass through the QCD lava-lamp billboards.
    vacuumBox?.setPions?.(domStates);

    ctx.save();
    for (const it of items) {
      const { p, idx, u, ux, uy, uz } = it;

      // 1. Entry ring when a pion crosses the left face (x = -0.5) into the cube.
      if (active && ux >= entryX - 0.03 && ux < entryX + 0.42) {
        const k = clamp((ux - entryX) / 0.42, 0, 1);
        const ep = proj(entryX, uy, uz);
        const rad = (8 + k * 24) * ep.k;
        ctx.save();
        ctx.strokeStyle = rgba(activeRun ? activeRun.color : p.hue, (1 - k) * 0.78 * enter);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(ep.x, ep.y, rad * 0.62, rad, -0.22, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Trajectory trail (clean on pion-sim, progressively noisier with momentum on noise-map).
      if (u > 0.01) {
        const tailStart = Math.max(startX, ux - lerp(0.58, 0.36, u));
        const segs = 16;
        ctx.save();
        ctx.lineCap = "round";
        for (let s = 0; s < segs; s++) {
          const f0 = s / segs;
          const f1 = (s + 1) / segs;
          const x0 = lerp(tailStart, ux, f0);
          const x1 = lerp(tailStart, ux, f1);
          const gOff0 = glitchAmt > 0 && !calm ? (hash1(gTick * 17 + idx * 13 + s * 3.1) - 0.5) * 0.08 * glitchAmt : 0;
          const gOff1 = glitchAmt > 0 && !calm ? (hash1(gTick * 17 + idx * 13 + (s + 1) * 3.1) - 0.5) * 0.08 * glitchAmt : 0;
          if (glitchAmt > 0.35 && !calm && hash1(gTick * 23 + idx * 9 + s * 5.7) > (1.05 - glitchAmt * 0.45)) continue;
          const a0 = proj(x0, uy + gOff0, uz);
          const a1 = proj(x1, uy + gOff1, uz);
          const fade = Math.pow(f1, 1.5);
          // Slightly softer alpha inside the cube so the 3D lava-lamp depth stays prominent.
          const insideMul = x1 > entryX ? 0.58 : 0.85;
          const col = glitchAmt > 0.4 && s % 3 === 0 ? [0, 245, 255] : (activeRun ? activeRun.color : p.hue);
          ctx.strokeStyle = rgba(col, fade * insideMul * enter);
          ctx.lineWidth = (1.2 + fade * 2.2) * a1.k;
          ctx.beginPath();
          ctx.moveTo(a0.x, a0.y);
          ctx.lineTo(a1.x, a1.y);
          ctx.stroke();
          // Vertical noisy error-bar ticks scaled by momentum glitch level.
          if (glitchAmt > 0 && s % 4 === 2) {
            const errH = (3 + hash1(gTick * 11 + idx * 7 + s) * 18 * glitchAmt) * a1.k;
            ctx.strokeStyle = rgba(activeRun.color, (0.28 + 0.45 * glitchAmt) * enter);
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(a1.x, a1.y - errH);
            ctx.lineTo(a1.x, a1.y + errH);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 3. Edge impact ripple when the pion slows to a stop at the far right edge (x = +0.49).
      if (u > 0.92) {
        const hit = clamp((u - 0.92) / 0.08, 0, 1);
        const ep = proj(edgeX, uy, uz);
        const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4.5 + p.phase);
        const rad = (10 + hit * 14 + pulse * 4) * ep.k;
        ctx.save();
        ctx.strokeStyle = rgba(activeRun ? activeRun.color : p.hue, (0.35 + 0.4 * hit) * enter);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(ep.x, ep.y, rad * 0.62, rad, -0.22, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Crisp "pion" label anchored to the top pion (starts next to the box, tracks as they shoot).
    const lead = items[0];
    if (lead) {
      const lp = proj(lead.ux, lead.uy - 0.16, lead.uz);
      const gx = glitchAmt > 0 && !calm && hash1(gTick * 29.3) > (0.88 - glitchAmt * 0.4) ? (hash1(gTick * 41.1) - 0.5) * 16 * glitchAmt : 0;
      const lx = lp.x + gx;
      const ly = lp.y - 10;
      ctx.save();
      ctx.globalAlpha = enter;
      ctx.strokeStyle = rgba([255, 255, 255], 0.5);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 12);
      ctx.lineTo(lead.pt.x, lead.pt.y - 14 * lead.pt.k);
      ctx.stroke();

      const text = "pion";
      ctx.font = `600 13px Manrope, system-ui, sans-serif`;
      const tw = ctx.measureText(text).width;
      const pw = tw + 20;
      const ph = 24;
      ctx.fillStyle = "rgba(8, 12, 26, 0.8)";
      ctx.strokeStyle = activeRun ? rgba(activeRun.color, 0.85) : "rgba(244, 114, 182, 0.8)";
      ctx.lineWidth = 1.25;
      roundRect(ctx, lx - pw / 2, ly - ph / 2, pw, ph, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (glitchAmt > 0.25) {
        const shift = 1.5 + glitchAmt * 2.5;
        ctx.fillStyle = `rgba(0, 245, 255, ${0.4 + 0.4 * glitchAmt})`;
        ctx.fillText(text, lx - shift, ly);
        ctx.fillStyle = `rgba(255, 50, 110, ${0.4 + 0.4 * glitchAmt})`;
        ctx.fillText(text, lx + shift, ly);
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      ctx.fillText(text, lx, ly);
      ctx.restore();
    }

    // 5. Momentum level badge on "How noisy is the data?" during the 3-shot sequence.
    if (momentumMode && activeRun) {
      const topPt = proj(0, -0.68, 0);
      const bx = w * 0.5;
      const by = Math.max(46, Math.min(topPt.y - 18, rect.top + 8));
      const text = activeRun.label;
      ctx.save();
      ctx.globalAlpha = enter;
      ctx.font = `600 13px Manrope, system-ui, sans-serif`;
      const tw = ctx.measureText(text).width;
      const pw = tw + 28;
      const ph = 28;
      ctx.fillStyle = "rgba(8, 12, 26, 0.82)";
      ctx.strokeStyle = rgba(activeRun.color, 0.88);
      ctx.lineWidth = 1.4;
      roundRect(ctx, bx - pw / 2, by - ph / 2, pw, ph, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba(activeRun.color, 0.98);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx, by);
      ctx.restore();
    }

    // 6. Floating action button anchors near the pions (left) and readout edge (right).
    if (extra?.anchors) {
      const launchPt = proj(startX, 0.36, 0.04);
      const pionBtnY = launchPt.y + 26;
      extra.anchors.pion = { x: launchPt.x, y: pionBtnY };

      if (!active) {
        const tailPt = proj(startX, 0.2, 0.04);
        ctx.save();
        ctx.globalAlpha = enter * 0.55;
        ctx.strokeStyle = rgba([244, 114, 182], 0.8);
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(tailPt.x, tailPt.y + 10);
        ctx.lineTo(launchPt.x, pionBtnY - 22);
        ctx.stroke();
        ctx.restore();
      }

      if (momentumMode) {
        const edgePt = proj(edgeX, 0.08, 0);
        const rightPt = proj(edgeX + 0.56, 0.08, 0);
        const posterX = Math.max(rightPt.x + 12, rect.right + 16);
        const posterY = rightPt.y;
        extra.anchors.poster = { x: posterX, y: posterY };

        ctx.save();
        ctx.globalAlpha = enter * 0.5;
        ctx.strokeStyle = rgba([125, 211, 252], 0.78);
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(edgePt.x + 12, edgePt.y);
        ctx.lineTo(posterX - 88, posterY);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  const FX = {
    empty: fxEmptyMark,
    "noise-map": fxNoiseMap,
    bounds: fxBounds,
    audit: fxAudit,
    progress: fxProgress,
    link: fxLink,
    "lattice-pions": (ctx, w, h, t, age, calm, extra) => fxLatticePions(ctx, w, h, t, age, calm, false, extra),
    "lattice-pions-glitch": (ctx, w, h, t, age, calm, extra) => fxLatticePions(ctx, w, h, t, age, calm, true, extra),
  };
  // 3D diorama helpers & scenes registered below.
  const DIORAMA_PALETTES = {
    gold: { primary: [251, 191, 36], bright: [253, 230, 138], accent: [129, 140, 248], hot: [248, 113, 113], ok: [74, 222, 128], white: [255, 250, 240], bg: [9, 8, 12] },
    ember: { primary: [251, 146, 60], bright: [253, 224, 71], accent: [96, 165, 250], hot: [248, 113, 113], ok: [52, 211, 153], white: [255, 242, 234], bg: [11, 6, 8] },
    emerald: { primary: [52, 211, 153], bright: [190, 242, 100], accent: [45, 212, 191], hot: [251, 191, 36], warn: [248, 113, 113], white: [236, 255, 248], bg: [5, 11, 11] },
    tropical: { primary: [45, 212, 191], bright: [163, 230, 53], accent: [251, 146, 60], hot: [244, 114, 182], gold: [251, 191, 36], white: [255, 247, 238], bg: [5, 11, 13] },
  };

  const stageMetrics = { top: 64, bottom: 160 };

  function createStage(ctx, w, h, pal, t, age, calm, opts = {}) {
    const topPad = stageMetrics.top || 64;
    const botPad = stageMetrics.bottom || Math.min(200, Math.max(115, h * 0.22));
    const availH = Math.max(160, h - topPad - botPad);
    const cx = w * 0.5;
    const cy = topPad + availH * 0.51;
    const scale = Math.min(w * 0.39, availH * 0.43, 270);
    const fov = opts.fov ?? 4.6;
    const enter = ease(age / 0.7);
    const sway = calm ? 0 : 1;
    const yaw = (opts.yaw ?? 0.42) + sway * Math.sin(t * 0.36) * (opts.yawAmp ?? 0.14);
    const pitch = (opts.pitch ?? 0.34) + sway * Math.cos(t * 0.27) * (opts.pitchAmp ?? 0.045);
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cpitch = Math.cos(pitch), spitch = Math.sin(pitch);

    const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.62);
    bgGrad.addColorStop(0, rgba(pal.primary, 0.15 * enter));
    bgGrad.addColorStop(0.42, rgba(pal.bg, 0.94));
    bgGrad.addColorStop(1, "rgba(3, 5, 11, 1)");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const accGrad = ctx.createRadialGradient(cx + scale * 0.45, cy - scale * 0.25, 0, cx + scale * 0.45, cy - scale * 0.25, scale * 1.45);
    accGrad.addColorStop(0, rgba(pal.accent, 0.08 * enter));
    accGrad.addColorStop(1, rgba(pal.accent, 0));
    ctx.fillStyle = accGrad;
    ctx.fillRect(0, 0, w, h);

    const queue = [];
    function project(x, y, z) {
      const x1 = x * cyaw + z * syaw;
      const z1 = -x * syaw + z * cyaw;
      const y2 = y * cpitch - z1 * spitch;
      const z2 = y * spitch + z1 * cpitch;
      const k = fov / Math.max(0.4, fov - z2);
      return { x: cx + x1 * scale * k, y: cy - y2 * scale * k, z: z2, k };
    }
    const push = (z, draw) => queue.push({ z, draw });

    function line(a, b, color, width = 1.5, alpha = 0.8, dash = null) {
      const pa = project(a[0], a[1], a[2]), pb = project(b[0], b[1], b[2]);
      push((pa.z + pb.z) * 0.5, () => {
        ctx.save();
        ctx.strokeStyle = rgba(color, alpha * enter);
        ctx.lineWidth = Math.max(0.6, width * ((pa.k + pb.k) * 0.5));
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.restore();
      });
    }

    function curve(pts, color, width = 2, alpha = 0.85, dash = null) {
      const proj = pts.map((p) => project(p[0], p[1], p[2]));
      const zm = proj.reduce((s, p) => s + p.z, 0) / proj.length;
      push(zm, () => {
        ctx.save();
        ctx.strokeStyle = rgba(color, alpha * enter);
        ctx.lineWidth = Math.max(0.7, width * proj[Math.floor(proj.length / 2)].k);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        proj.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      });
    }

    function poly(pts, fillCol, fillAlpha, strokeCol, strokeAlpha = 0.7, lineWidth = 1.1) {
      const proj = pts.map((p) => project(p[0], p[1], p[2]));
      const zm = proj.reduce((s, p) => s + p.z, 0) / proj.length;
      push(zm, () => {
        ctx.save();
        ctx.beginPath();
        proj.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        if (fillCol && fillAlpha > 0) { ctx.fillStyle = rgba(fillCol, fillAlpha * enter); ctx.fill(); }
        if (strokeCol && strokeAlpha > 0) {
          ctx.strokeStyle = rgba(strokeCol, strokeAlpha * enter);
          ctx.lineWidth = Math.max(0.6, lineWidth * proj[0].k);
          ctx.stroke();
        }
        ctx.restore();
      });
    }

    function box(x, y, z, sx, sy, sz, color, alpha = 0.22, edgeCol = color, edgeAlpha = 0.78) {
      const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
      const v = [
        [x - hx, y - hy, z - hz], [x + hx, y - hy, z - hz], [x + hx, y + hy, z - hz], [x - hx, y + hy, z - hz],
        [x - hx, y - hy, z + hz], [x + hx, y - hy, z + hz], [x + hx, y + hy, z + hz], [x - hx, y + hy, z + hz],
      ];
      const faces = [
        { idx: [4, 5, 6, 7], mul: 1.05 }, { idx: [0, 1, 2, 3], mul: 0.65 }, { idx: [3, 2, 6, 7], mul: 1.4 },
        { idx: [0, 1, 5, 4], mul: 0.5 }, { idx: [1, 5, 6, 2], mul: 0.85 }, { idx: [0, 4, 7, 3], mul: 1.1 },
      ];
      for (const f of faces) poly(f.idx.map((i) => v[i]), color, clamp(alpha * f.mul, 0, 0.85), edgeCol, edgeAlpha, 1.0);
    }

    function sphere(x, y, z, r, color, alpha = 0.95, glow = 1.0) {
      const p = project(x, y, z);
      const rr = Math.max(1.5, r * scale * p.k);
      push(p.z, () => {
        ctx.save();
        if (glow > 0) {
          const g = ctx.createRadialGradient(p.x, p.y, rr * 0.15, p.x, p.y, rr * (2.2 + glow));
          g.addColorStop(0, rgba(color, 0.42 * alpha * enter));
          g.addColorStop(1, rgba(color, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr * (2.2 + glow), 0, TAU);
          ctx.fill();
        }
        const sg = ctx.createRadialGradient(p.x - rr * 0.32, p.y - rr * 0.34, rr * 0.08, p.x, p.y, rr);
        sg.addColorStop(0, rgba([255, 255, 255], 0.92 * alpha * enter));
        sg.addColorStop(0.35, rgba(color, 0.95 * alpha * enter));
        sg.addColorStop(1, rgba(color, 0.18 * alpha * enter));
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
    }

    function ring(x, y, z, r, axis, color, width = 1.4, alpha = 0.55, segs = 48, dash = null) {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r;
        if (axis === "y") pts.push([x + c, y, z + s]);
        else if (axis === "x") pts.push([x, y + c, z + s]);
        else pts.push([x + c, y + s, z]);
      }
      curve(pts, color, width, alpha, dash);
    }

    function label(x, y, z, text, color = pal.white, size = 13, alpha = 0.88, weight = 600) {
      const p = project(x, y, z);
      push(p.z + 0.05, () => {
        ctx.save();
        ctx.fillStyle = rgba(color, alpha * enter);
        const px = clamp(size * p.k, 10, 22);
        ctx.font = `${weight} ${px.toFixed(1)}px Manrope, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, p.x, p.y);
        ctx.restore();
      });
    }

    function floor(y = -0.82, radius = 1.55, step = 0.31) {
      const c = project(0, y, 0);
      push(c.z - 2.0, () => {
        ctx.save();
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, scale * 1.15);
        g.addColorStop(0, rgba(pal.primary, 0.12 * enter));
        g.addColorStop(0.55, rgba(pal.primary, 0.03 * enter));
        g.addColorStop(1, rgba(pal.primary, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, scale * 1.15, scale * 0.42, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
      for (let g = -radius; g <= radius + 0.001; g += step) {
        const a = 0.14 * (1 - Math.abs(g) / (radius * 1.15));
        line([-radius, y, g], [radius, y, g], pal.primary, 0.85, a);
        line([g, y, -radius], [g, y, radius], pal.primary, 0.85, a);
      }
    }

    function render() {
      queue.sort((a, b) => a.z - b.z);
      for (const item of queue) item.draw();
    }

    function frameImage(src, cx3, cy3, cz3, w3, h3, opts = {}) {
      const rotY = opts.rotY ?? 0;
      const rotX = opts.rotX ?? 0;
      const thick = opts.thick ?? 0.045;
      const border = opts.border ?? 0.065;
      const cY = Math.cos(rotY), sY = Math.sin(rotY);
      const cX = Math.cos(rotX), sX = Math.sin(rotX);
      const to3 = (lx, ly, lz) => {
        const y1 = ly * cX - lz * sX;
        const z1 = ly * sX + lz * cX;
        const x2 = lx * cY + z1 * sY;
        const z2 = -lx * sY + z1 * cY;
        return [cx3 + x2, cy3 + y1, cz3 + z2];
      };
      const hw = w3 * 0.5, hh = h3 * 0.5, hz = thick * 0.5;
      const fTL = to3(-hw, hh, hz), fTR = to3(hw, hh, hz), fBR = to3(hw, -hh, hz), fBL = to3(-hw, -hh, hz);
      const bTL = to3(-hw, hh, -hz), bTR = to3(hw, hh, -hz), bBR = to3(hw, -hh, -hz), bBL = to3(-hw, -hh, -hz);

      // Extruded white 3D plaque sides (cool-tinted shading for crisp 3D thickness)
      poly([bTL, bTR, fTR, fTL], [242, 246, 255], 0.96, [255, 255, 255], 0.9, 1.0);
      poly([bBL, bBR, fBR, fBL], [178, 188, 206], 0.95, [225, 232, 244], 0.8, 0.9);
      poly([bTL, bBL, fBL, fTL], [218, 226, 240], 0.96, [255, 255, 255], 0.85, 0.9);
      poly([bTR, bBR, fBR, fTR], [198, 208, 224], 0.96, [240, 245, 255], 0.85, 0.9);

      // Front white frame + perspective-mapped photo/document
      const pTL = project(fTL[0], fTL[1], fTL[2]);
      const pTR = project(fTR[0], fTR[1], fTR[2]);
      const pBR = project(fBR[0], fBR[1], fBR[2]);
      const pBL = project(fBL[0], fBL[1], fBL[2]);
      const zm = (pTL.z + pTR.z + pBR.z + pBL.z) * 0.25 + 0.015;
      activeFrames.push({ src, tl: pTL, quad: [pTL, pTR, pBR, pBL], z: zm });
      const img = getWalkthroughImg(src);
      const padX = Math.min(border, w3 * 0.12);
      const padY = Math.min(border, h3 * 0.12);
      const iw = hw - padX, ih = hh - padY;

      push(zm, () => {
        ctx.save();
        ctx.globalAlpha = enter;
        // Soft palette rim glow behind the white 3D frame
        ctx.shadowColor = rgba(opts.glowColor || pal.primary, 0.42);
        ctx.shadowBlur = 22;
        ctx.fillStyle = "rgba(255,255,255,0.97)";
        ctx.beginPath();
        ctx.moveTo(pTL.x, pTL.y);
        ctx.lineTo(pTR.x, pTR.y);
        ctx.lineTo(pBR.x, pBR.y);
        ctx.lineTo(pBL.x, pBL.y);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        // Crisp white outer bevel highlight
        ctx.strokeStyle = rgba([255, 255, 255], 0.95);
        ctx.lineWidth = Math.max(1, 1.4 * pTL.k);
        ctx.stroke();

        // Inner image quadrilateral in 3D
        const iTL3 = to3(-iw, ih, hz + 0.002), iTR3 = to3(iw, ih, hz + 0.002);
        const iBR3 = to3(iw, -ih, hz + 0.002), iBL3 = to3(-iw, -ih, hz + 0.002);
        const iTL = project(iTL3[0], iTL3[1], iTL3[2]);
        const iTR = project(iTR3[0], iTR3[1], iTR3[2]);
        const iBR = project(iBR3[0], iBR3[1], iBR3[2]);
        const iBL = project(iBL3[0], iBL3[1], iBL3[2]);

        ctx.beginPath();
        ctx.moveTo(iTL.x, iTL.y);
        ctx.lineTo(iTR.x, iTR.y);
        ctx.lineTo(iBR.x, iBR.y);
        ctx.lineTo(iBL.x, iBL.y);
        ctx.closePath();
        ctx.fillStyle = "#f1f5f9";
        ctx.fill();
        ctx.clip();

        if (img && img.complete && img.naturalWidth > 0) {
          // 4x4 perspective-correct subdivided texture map (contain/cover fit)
          const N = 4;
          const imgAspect = img.naturalWidth / img.naturalHeight;
          const boxAspect = iw / ih;
          let sx0 = 0, sy0 = 0, sw = img.naturalWidth, sh = img.naturalHeight;
          if (opts.cover) {
            if (imgAspect > boxAspect) { sw = img.naturalHeight * boxAspect; sx0 = (img.naturalWidth - sw) * 0.5; }
            else { sh = img.naturalWidth / boxAspect; sy0 = (img.naturalHeight - sh) * 0.5; }
          }
          const gridP = [];
          for (let j = 0; j <= N; j++) {
            const v = j / N;
            const row = [];
            for (let i = 0; i <= N; i++) {
              const u = i / N;
              const p3 = to3(lerp(-iw, iw, u), lerp(ih, -ih, v), hz + 0.002);
              row.push(project(p3[0], p3[1], p3[2]));
            }
            gridP.push(row);
          }
          const drawTri = (d0, d1, d2, s0, s1, s2) => {
            const det = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
            if (Math.abs(det) < 1e-4) return;
            const a = ((d1.x - d0.x) * (s2[1] - s0[1]) - (d2.x - d0.x) * (s1[1] - s0[1])) / det;
            const b = ((d1.y - d0.y) * (s2[1] - s0[1]) - (d2.y - d0.y) * (s1[1] - s0[1])) / det;
            const c = ((d2.x - d0.x) * (s1[0] - s0[0]) - (d1.x - d0.x) * (s2[0] - s0[0])) / det;
            const d = ((d2.y - d0.y) * (s1[0] - s0[0]) - (d1.y - d0.y) * (s2[0] - s0[0])) / det;
            const e = d0.x - a * s0[0] - c * s0[1];
            const f = d0.y - b * s0[0] - d * s0[1];
            const mx = (d0.x + d1.x + d2.x) / 3, my = (d0.y + d1.y + d2.y) / 3;
            const pad = (pt) => {
              const dx = pt.x - mx, dy = pt.y - my, len = Math.hypot(dx, dy) || 1;
              return [pt.x + (dx / len) * 0.65, pt.y + (dy / len) * 0.65];
            };
            const q0 = pad(d0), q1 = pad(d1), q2 = pad(d2);
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(q0[0], q0[1]);
            ctx.lineTo(q1[0], q1[1]);
            ctx.lineTo(q2[0], q2[1]);
            ctx.closePath();
            ctx.clip();
            ctx.transform(a, b, c, d, e, f);
            ctx.drawImage(img, 0, 0);
            ctx.restore();
          };
          for (let j = 0; j < N; j++) {
            for (let i = 0; i < N; i++) {
              const u0 = sx0 + (i / N) * sw, u1 = sx0 + ((i + 1) / N) * sw;
              const v0 = sy0 + (j / N) * sh, v1 = sy0 + ((j + 1) / N) * sh;
              drawTri(gridP[j][i], gridP[j][i + 1], gridP[j + 1][i + 1], [u0, v0], [u1, v0], [u1, v1]);
              drawTri(gridP[j][i], gridP[j + 1][i + 1], gridP[j + 1][i], [u0, v0], [u1, v1], [u0, v1]);
            }
          }
        }
        ctx.restore();
      });
    }

    function blochSphere(opts = {}) {
      const bx = opts.x ?? 0, by = opts.y ?? 0.05, bz = opts.z ?? 0, r = opts.r ?? 0.62;
      const cMain = opts.primary || pal.primary;
      const cAccent = opts.accent || pal.accent;
      const cSweep = opts.sweepColor || pal.bright;
      const theta = opts.theta ?? 0.72;
      const phi = opts.phi ?? 0.8;

      // Soft translucent glass globe backing
      const cp = project(bx, by, bz);
      const rr = r * scale * cp.k;
      push(cp.z - r * 0.35, () => {
        ctx.save();
        const g = ctx.createRadialGradient(cp.x - rr * 0.28, cp.y - rr * 0.3, rr * 0.08, cp.x, cp.y, rr);
        g.addColorStop(0, rgba([255, 255, 255], 0.14 * enter));
        g.addColorStop(0.55, rgba(cMain, 0.07 * enter));
        g.addColorStop(0.88, rgba(cMain, 0.14 * enter));
        g.addColorStop(1, rgba(cMain, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, rr, 0, TAU);
        ctx.fill();
        ctx.restore();
      });

      // Signature unified Bloch sphere wireframes: equator, meridians, ±45° latitudes
      ring(bx, by, bz, r, "y", cMain, 1.7, 0.62);
      ring(bx, by, bz, r, "z", cMain, 1.05, 0.26);
      ring(bx, by, bz, r, "x", cAccent, 1.05, 0.26);
      const latY = r * 0.52, latR = Math.sqrt(r * r - latY * latY);
      ring(bx, by + latY, bz, latR, "y", cSweep, 0.85, 0.22);
      ring(bx, by - latY, bz, latR, "y", cSweep, 0.85, 0.22);

      // Cardinal axes + |0⟩ / |1⟩ pole labels
      line([bx, by - r - 0.1, bz], [bx, by + r + 0.1, bz], pal.white, 1.1, 0.45);
      line([bx - r - 0.06, by, bz], [bx + r + 0.06, by, bz], pal.white, 0.85, 0.24);
      line([bx, by, bz - r - 0.06], [bx, by, bz + r + 0.06], pal.white, 0.85, 0.24);
      if (opts.labels !== false) {
        label(bx, by + r + 0.17, bz, "|0⟩", cSweep, 12, 0.9);
        label(bx, by - r - 0.17, bz, "|1⟩", cSweep, 12, 0.9);
      }

      // Optional Clifford octahedron inside the Bloch sphere
      if (opts.octahedron) {
        const ov = [[bx, by + r, bz], [bx, by - r, bz], [bx + r, by, bz], [bx - r, by, bz], [bx, by, bz + r], [bx, by, bz - r]];
        [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 2, 4], [1, 4, 3], [1, 3, 5], [1, 5, 2]].forEach((tr) => {
          poly(tr.map((i) => ov[i]), cMain, 0.08, cMain, 0.48, 0.85);
        });
      }

      // Angle sweep arc & translucent wedge (azimuthal or polar)
      const ptOn = (th, ph, rad = r) => [bx + Math.sin(th) * Math.cos(ph) * rad, by + Math.cos(th) * rad, bz + Math.sin(th) * Math.sin(ph) * rad];
      if (opts.sweepPhi) {
        const arc = [], segs = 22;
        for (let i = 0; i <= segs; i++) {
          const ph = phi - opts.sweepPhi * (1 - i / segs);
          arc.push(ptOn(theta, ph, r * (opts.sweepRadius ?? 1)));
        }
        curve(arc, cSweep, 2.6, 0.85);
        if (opts.sweepWedge) {
          const mid = [bx, by + Math.cos(theta) * r, bz];
          poly([mid, ...arc], cSweep, 0.16, cSweep, 0.45, 0.8);
        }
      }
      if (opts.sweepTheta) {
        const arc = [], segs = 18;
        for (let i = 0; i <= segs; i++) {
          const th = theta - opts.sweepTheta * (1 - i / segs);
          arc.push(ptOn(th, phi, r * (opts.sweepRadius ?? 1)));
        }
        curve(arc, cAccent, 2.4, 0.82);
      }

      // State vector + glowing tip
      const tip = ptOn(theta, phi, r);
      line([bx, by, bz], tip, cSweep, 2.8, 0.96);
      sphere(bx, by, bz, 0.036, pal.white, 0.9, 0.45);
      sphere(tip[0], tip[1], tip[2], 0.075, cSweep, 1.0, 1.55);
      if (opts.tipLabel) label(tip[0], tip[1] + 0.16, tip[2], opts.tipLabel, cSweep, 13, 0.95, 700);
      return tip;
    }

    return { project, push, line, curve, poly, box, sphere, ring, label, floor, frameImage, blochSphere, render, scale, enter };
  }

  const activeFrames = [];
  const WALKTHROUGH_IMG_CACHE = new Map();
  function getWalkthroughImg(src) {
    if (!src) return null;
    let img = WALKTHROUGH_IMG_CACHE.get(src);
    if (!img) {
      img = new Image();
      img.decoding = "async";
      img.src = src;
      WALKTHROUGH_IMG_CACHE.set(src, img);
    }
    return img;
  }

  function drawCard3D(S, cx, cy, cz, w, h, tiltZ, col, edgeCol, alpha = 0.28) {
    const hw = w * 0.5, hh = h * 0.5;
    const c = Math.cos(tiltZ), s = Math.sin(tiltZ);
    const rot = (x, y) => [cx + x * c - y * s, cy + x * s + y * c, cz];
    S.poly([rot(-hw, -hh), rot(hw, -hh), rot(hw, hh), rot(-hw, hh)], col, alpha, edgeCol, 0.9, 1.3);
  }
  Object.assign(FX, {
    "quantum-multiplication:quantum-computer"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.gold;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.34, pitch: 0.22 });
      S.floor(-0.84, 1.55, 0.31);
      // Superconducting dilution-refrigerator quantum computer chandelier in the center
      const stages = [
        { y: 0.58, r: 0.44, col: P.primary, a: 0.85 },
        { y: 0.34, r: 0.36, col: P.primary, a: 0.8 },
        { y: 0.1, r: 0.29, col: P.bright, a: 0.78 },
        { y: -0.14, r: 0.22, col: P.primary, a: 0.78 },
        { y: -0.36, r: 0.16, col: P.accent, a: 0.88 },
      ];
      // Outer glass cryostat silhouette rings
      S.ring(0, 0.1, 0, 0.56, "y", P.accent, 0.9, 0.18);
      S.ring(0, -0.36, 0, 0.56, "y", P.accent, 0.9, 0.15);
      // Hanging cooling stage plates (translucent gold discs + crisp rims)
      stages.forEach((st) => {
        const pts = [];
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU;
          pts.push([Math.cos(a) * st.r, st.y, Math.sin(a) * st.r]);
        }
        S.poly(pts, st.col, 0.18, st.col, st.a, 1.5);
        S.ring(0, st.y - 0.025, 0, st.r, "y", st.col, 1.0, st.a * 0.55);
      });
      // Vertical structural rods + coaxial microwave control lines with traveling pulses
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.25;
        const c = Math.cos(a), s = Math.sin(a);
        const linePts = stages.map((st) => [c * st.r * 0.76, st.y, s * st.r * 0.76]);
        S.curve(linePts, i % 2 === 0 ? P.bright : P.primary, 1.35, 0.65);
        const u = calm ? 0.65 : (t * 0.55 + i / 6) % 1;
        const idx = Math.min(stages.length - 2, Math.floor(u * (stages.length - 1)));
        const frac = u * (stages.length - 1) - idx;
        const rCur = lerp(stages[idx].r, stages[idx + 1].r, frac) * 0.76;
        const yCur = lerp(stages[idx].y, stages[idx + 1].y, frac);
        S.sphere(c * rCur, yCur, s * rCur, 0.026, i % 2 === 0 ? P.bright : P.accent, 0.95, 0.9);
      }
      // Central mixing-chamber QPU chip at the bottom
      S.line([0, 0.58, 0], [0, -0.5, 0], P.bright, 2.0, 0.55);
      S.box(0, -0.52, 0, 0.2, 0.09, 0.2, P.accent, 0.36, P.bright, 0.95);
      S.sphere(0, -0.52, 0, 0.075, P.bright, 0.95, 1.8);
      S.ring(0, -0.62, 0, 0.34, "y", P.accent, 1.3, 0.45);
      S.label(0, -0.76, 0, "quantum computer", P.bright, 12, 0.9);
      S.render();
    },

    "quantum-multiplication:algorithms"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.gold;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.28, pitch: 0.42, yawAmp: 0.08 });
      S.floor(-0.84, 1.65, 0.33);
      // Single circuit plane with slightly raised 3D wires and gates for Grover's algorithm
      const planeY = -0.24;
      const wireY = -0.14;
      const gateY = -0.05;
      S.poly([[-1.32, planeY, -0.56], [1.32, planeY, -0.56], [1.32, planeY, 0.56], [-1.32, planeY, 0.56]], P.primary, 0.07, P.primary, 0.35, 1.1);
      const wireZs = [-0.36, -0.12, 0.12, 0.36];
      wireZs.forEach((z, qi) => {
        // Subtle shadow line on the plane + raised wire above it
        S.line([-1.18, planeY + 0.004, z], [1.18, planeY + 0.004, z], P.primary, 0.8, 0.16);
        S.line([-1.18, wireY, z], [1.18, wireY, z], P.bright, 1.7, 0.72);
        S.label(-1.28, wireY, z, "|0⟩", P.white, 10, 0.78);
        // Hadamard column
        S.box(-0.92, gateY, z, 0.17, 0.14, 0.15, P.accent, 0.32, P.white, 0.85);
        S.label(-0.92, gateY + 0.09, z, "H", P.white, 10, 0.92, 700);
        // Measurement column
        S.box(1.02, gateY, z, 0.16, 0.13, 0.15, P.accent, 0.22, P.bright, 0.75);
        S.label(1.02, gateY + 0.09, z, "M", P.bright, 9, 0.85, 700);
        // Traveling state pulse along raised wire
        const px = lerp(-1.14, 0.96, calm ? 0.45 : (t * 0.38 + qi * 0.12) % 1);
        S.sphere(px, wireY + 0.02, z, 0.032, P.bright, 0.95, 1.0);
      });
      // Grover Oracle U_f housing (raised on the plane)
      S.box(-0.22, gateY + 0.01, 0, 0.72, 0.18, 0.88, P.accent, 0.14, P.accent, 0.78);
      S.label(-0.22, planeY - 0.02, 0.64, "Oracle Uf", P.accent, 11, 0.88);
      // Inner Constant Multiplication block inside the Oracle
      S.box(-0.22, gateY + 0.05, -0.06, 0.4, 0.17, 0.46, P.primary, 0.42, P.bright, 0.96);
      S.label(-0.22, gateY + 0.15, -0.06, "× c", P.white, 13, 0.98, 700);
      // Pointer line + label pointing directly to the constant multiplication box in the oracle
      S.line([-0.22, 0.52, -0.06], [-0.22, gateY + 0.16, -0.06], P.bright, 1.8, 0.9);
      S.sphere(-0.22, gateY + 0.16, -0.06, 0.032, P.bright, 0.95, 1.0);
      S.label(-0.22, 0.62, -0.06, "constant multiplication", P.bright, 13, 0.96, 700);
      // Grover Diffuser block (raised on the plane)
      S.box(0.52, gateY + 0.01, 0, 0.42, 0.17, 0.86, P.primary, 0.2, P.bright, 0.85);
      S.label(0.52, gateY + 0.12, 0, "Diffuser", P.white, 11, 0.92, 700);
      S.label(0, -0.68, 0.56, "Grover’s algorithm", P.white, 12, 0.82);
      S.render();
    },

    "quantum-multiplication:mogensen"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.gold;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.26, pitch: 0.24 });
      S.floor(-0.84, 1.7, 0.34);
      S.frameImage("assets/constant-multiplication/mogensen-fig3-state-transition.png", -0.68, 0.3, -0.06, 1.32, 0.52, { rotY: 0.2, glowColor: P.primary });
      S.label(-0.68, -0.08, -0.06, "Fig. 3 · ×5 bit slice", P.bright, 11, 0.9);
      S.frameImage("assets/constant-multiplication/mogensen-fig5-four-bit-multiplier.png", 0.56, -0.18, 0.12, 1.48, 0.52, { rotY: -0.18, glowColor: P.accent });
      // Box only the first bit slice inside Fig. 5 (u: 0.055..0.275, v: 0.36..0.85) in bright yellow 3D lines
      // and draw the connecting line from Fig. 3 on top so painter's sort never clips them behind Fig. 5.
      const cY = Math.cos(-0.18), sY = Math.sin(-0.18);
      const toFig5 = (lx, ly, lz) => [0.56 + lx * cY + lz * sY, -0.18 + ly, 0.12 - lx * sY + lz * cY];
      const lx0 = -0.601, lx1 = -0.304, lyTop = 0.055, lyBot = -0.138, zA = 0.028, zB = 0.05;
      const slicePts = [
        toFig5(lx0, lyTop, zB), toFig5(lx1, lyTop, zB), toFig5(lx1, lyBot, zB), toFig5(lx0, lyBot, zB),
        toFig5(lx0, lyTop, zA), toFig5(lx1, lyTop, zA), toFig5(lx1, lyBot, zA), toFig5(lx0, lyBot, zA),
      ];
      const c3 = Math.cos(0.2), s3 = Math.sin(0.2);
      const fig3Anchor = [-0.68 + 0.54 * c3 + 0.025 * s3, 0.3 - 0.26, -0.06 - 0.54 * s3 + 0.025 * c3];
      const sliceTop = toFig5((lx0 + lx1) * 0.5, lyTop, zB);
      const topLine = (a, b, width = 2.2, alpha = 0.95) => {
        const pa = S.project(a[0], a[1], a[2]), pb = S.project(b[0], b[1], b[2]);
        S.push(Math.max(pa.z, pb.z) + 0.35, () => {
          ctx.save();
          ctx.strokeStyle = rgba([253, 224, 71], alpha * S.enter);
          ctx.lineWidth = Math.max(1, width * ((pa.k + pb.k) * 0.5));
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
          ctx.restore();
        });
      };
      [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => {
        topLine(slicePts[a], slicePts[b], 2.2, 0.95);
      });
      topLine(fig3Anchor, sliceTop, 2.2, 0.94);
      S.label(0.56, -0.56, 0.12, "Fig. 5 · 4-bit chained multiplier", P.white, 11, 0.88);
      S.render();
    },

    "quantum-multiplication:team-search"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.gold;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.24, pitch: 0.22, yawAmp: 0.08 });
      S.floor(-0.82, 1.65, 0.33);
      // Focus on Figure 5 in the center
      S.frameImage("assets/constant-multiplication/mogensen-fig5-four-bit-multiplier.png", 0, 0.06, 0, 1.66, 0.58, { rotY: 0, glowColor: P.primary });
      S.label(0, -0.34, 0, "Fig. 5 · 4-bit multiplier", P.white, 11, 0.85);
      // Horizontal back-and-forth sweep with a glowing yellow vertical scan line,
      // biased forward in Z so painter's sort never hides it behind Fig. 5 on the right half.
      const scanX = calm ? 0.12 : Math.sin(t * 1.2) * 0.74;
      const ribPts = [
        S.project(scanX - 0.05, -0.28, 0.07),
        S.project(scanX + 0.05, -0.28, 0.07),
        S.project(scanX + 0.05, 0.4, 0.07),
        S.project(scanX - 0.05, 0.4, 0.07),
      ];
      const lTop = S.project(scanX, 0.42, 0.08);
      const lBot = S.project(scanX, -0.3, 0.08);
      const dotP = S.project(scanX, 0.06, 0.08);
      S.push(0.55, () => {
        ctx.save();
        // Translucent yellow scan ribbon
        ctx.beginPath();
        ribPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = rgba([253, 224, 71], 0.18 * S.enter);
        ctx.fill();
        ctx.strokeStyle = rgba([253, 224, 71], 0.48 * S.enter);
        ctx.lineWidth = 0.9;
        ctx.stroke();
        // Bright yellow core scan line
        ctx.strokeStyle = rgba([253, 224, 71], 0.98 * S.enter);
        ctx.lineWidth = Math.max(1.8, 3.0 * dotP.k);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(lBot.x, lBot.y);
        ctx.lineTo(lTop.x, lTop.y);
        ctx.stroke();
        // Glowing yellow dot on the scan line
        const rr = Math.max(3, 0.042 * S.scale * dotP.k);
        const g = ctx.createRadialGradient(dotP.x, dotP.y, rr * 0.15, dotP.x, dotP.y, rr * 3.4);
        g.addColorStop(0, rgba([255, 255, 255], 0.95 * S.enter));
        g.addColorStop(0.35, rgba([253, 224, 71], 0.85 * S.enter));
        g.addColorStop(1, rgba([253, 224, 71], 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(dotP.x, dotP.y, rr * 3.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
      // Side boxes with dotted lines pointing cleanly in front of Fig. 5 to the sweeping yellow scan line
      [
        { pos: [-1.18, 0.34, 0.18], col: P.primary },
        { pos: [-1.18, -0.22, 0.18], col: P.accent },
        { pos: [1.18, 0.34, 0.18], col: P.primary },
        { pos: [1.18, -0.22, 0.18], col: P.accent },
      ].forEach((b, i) => {
        const yOff = calm ? 0 : Math.sin(t * 1.4 + i * 1.5) * 0.04;
        const pt = [b.pos[0], b.pos[1] + yOff, b.pos[2]];
        const targetY = 0.06 + (i % 2 === 0 ? 0.14 : -0.14);
        const pa = S.project(pt[0], pt[1], pt[2]);
        const pb = S.project(scanX, targetY, 0.08);
        S.push(0.5, () => {
          ctx.save();
          ctx.strokeStyle = rgba(b.col, 0.72 * S.enter);
          ctx.lineWidth = Math.max(0.8, 1.5 * ((pa.k + pb.k) * 0.5));
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
          ctx.restore();
        });
        S.box(pt[0], pt[1], pt[2], 0.28, 0.22, 0.22, b.col, 0.26, P.white, 0.85);
      });
      S.render();
    },

    "quantum-multiplication:modern-bounds"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.gold;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.34, pitch: 0.26 });
      S.floor(-0.82, 1.68, 0.33);
      S.frameImage("assets/constant-multiplication/thumbs/mogensen-resource-baseline.jpg", -0.88, 0.08, 0.06, 0.82, 1.08, { rotY: 0.26, glowColor: P.primary, cover: true });
      S.label(-0.88, -0.62, 0.06, "working memo", P.bright, 11, 0.85);
      S.line([-0.22, -0.72, 0], [1.18, -0.72, 0], P.white, 1.4, 0.5);
      S.line([-0.22, -0.72, 0], [-0.22, 0.72, 0], P.white, 1.4, 0.5);
      const grow = ease(age / 1.0), expPts = [], polyPts = [];
      for (let i = 0; i <= 24; i++) {
        const u = (i / 24) * grow, x = lerp(-0.18, 1.12, u);
        // Smooth steepening curve with no flat clamp plateau at the top
        expPts.push([x, lerp(-0.68, 0.68, Math.pow(u, 2.7)), -0.2]);
        polyPts.push([x, lerp(-0.68, 0.08, u * 0.88 + 0.05), 0.2]);
        if (i > 0) {
          S.poly([expPts[i - 1], expPts[i], [x, -0.72, -0.2], [expPts[i - 1][0], -0.72, -0.2]], P.hot, 0.16, P.hot, 0.18, 0.6);
          S.poly([polyPts[i - 1], polyPts[i], [x, -0.72, 0.2], [polyPts[i - 1][0], -0.72, 0.2]], P.ok, 0.2, P.ok, 0.22, 0.6);
        }
      }
      S.curve(expPts, P.hot, 3.0, 0.95);
      S.curve(polyPts, P.ok, 3.0, 0.95);
      // Labels positioned tightly beside their respective plotted curves
      S.label(0.68, 0.22, -0.2, "older cost model", P.hot, 11, 0.94);
      S.label(0.76, -0.02, 0.2, "modern bounds", P.ok, 11, 0.94);
      S.render();
    },

    "quantum-multiplication:in-progress"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.gold;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.42, pitch: 0.3 });
      S.floor(-0.82, 1.55, 0.31);
      // Looping animation of modular 3D boxes stacking next to and on top of each other, then fading away
      const blocks = [
        // Base layer (side by side)
        { x: -0.54, y: -0.66, z: -0.2, col: P.primary },
        { x: -0.18, y: -0.66, z: -0.2, col: P.accent },
        { x: 0.18, y: -0.66, z: -0.2, col: P.primary },
        { x: 0.54, y: -0.66, z: -0.2, col: P.primary },
        { x: -0.36, y: -0.66, z: 0.2, col: P.primary },
        { x: 0.0, y: -0.66, z: 0.2, col: P.accent },
        { x: 0.36, y: -0.66, z: 0.2, col: P.primary },
        // Second layer (stacked on top)
        { x: -0.36, y: -0.34, z: -0.2, col: P.bright },
        { x: 0.0, y: -0.34, z: -0.2, col: P.primary },
        { x: 0.36, y: -0.34, z: -0.2, col: P.accent },
        { x: -0.18, y: -0.34, z: 0.2, col: P.primary },
        { x: 0.18, y: -0.34, z: 0.2, col: P.bright },
        // Top layer
        { x: -0.18, y: -0.02, z: 0.0, col: P.primary },
        { x: 0.18, y: -0.02, z: 0.0, col: P.bright },
        { x: 0.0, y: 0.3, z: 0.0, col: P.bright },
      ];
      const CYCLE = 6.2;
      const phase = calm ? 3.8 : age % CYCLE;
      const fadeOut = phase > 4.6 ? 1 - clamp((phase - 4.6) / (CYCLE - 4.6), 0, 1) : 1;
      blocks.forEach((b, i) => {
        const appear = ease((phase - i * 0.2) / 0.45);
        const alpha = appear * fadeOut;
        if (alpha <= 0.02) return;
        const drop = (1 - appear) * 0.36 + (1 - fadeOut) * 0.18;
        S.box(b.x, b.y + drop, b.z, 0.31, 0.28, 0.31, b.col, 0.34 * alpha, P.white, 0.88 * alpha);
      });
      S.label(0, 0.72, 0, "in progress · target May 2027", P.bright, 12, 0.88);
      S.render();
    },

    "quantum-multiplication:learned"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.gold;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.24, pitch: 0.22, yawAmp: 0.08 });
      S.floor(-0.82, 1.6, 0.32);

      // Left: 2014 paper circuit being revisited
      S.frameImage("assets/constant-multiplication/mogensen-fig3-state-transition.png", -0.86, 0.06, 0.02, 0.98, 0.44, { rotY: 0.2, glowColor: P.primary });
      S.label(-0.86, -0.36, 0.02, "2014 paper", P.bright, 11, 0.88);

      // Center: clean re-evaluation ring
      const bob = calm ? 0 : Math.sin(t * 1.1) * 0.03;
      S.ring(0, 0.06 + bob * 0.5, 0, 0.24, "x", P.bright, 2.0, 0.88);
      S.label(0, -0.36, 0, "re-evaluate", P.white, 10, 0.82);

      // Single clean flow line from paper through lens to improvement
      S.line([-0.34, 0.06, 0.02], [0.56, 0.06, 0], P.bright, 2.0, 0.78);
      const u = calm ? 0.52 : (t * 0.55) % 1;
      S.sphere(lerp(-0.34, 0.56, u), 0.06, lerp(0.02, 0, u), 0.036, u > 0.4 ? P.ok : P.bright, 0.96, 1.2);

      // Right: single radiant crystal representing new improvements
      const rx = 0.86, ry = 0.08 + bob, r = 0.27;
      const v = [[rx, ry + r, 0], [rx, ry - r, 0], [rx + r, ry, 0], [rx - r, ry, 0], [rx, ry, r], [rx, ry, -r]];
      [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 2, 4], [1, 4, 3], [1, 3, 5], [1, 5, 2]].forEach((tr) => {
        S.poly(tr.map((i) => v[i]), P.ok, 0.22, P.bright, 0.9, 1.15);
      });
      S.sphere(rx, ry, 0, 0.075, P.bright, 0.98, 1.65);
      S.label(rx, -0.36, 0, "new improvements", P.ok, 11, 0.94, 700);
      S.render();
    },
  });
  Object.assign(FX, {
    "qfirenet:qml-edge"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.ember;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.34, pitch: 0.28 });
      S.floor(-0.82, 1.65, 0.33);
      S.poly([[-1.28, -0.25, -0.45], [-0.28, -0.25, -0.45], [-0.28, -0.25, 0.45], [-1.28, -0.25, 0.45]], P.accent, 0.08, P.accent, 0.45);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + (calm ? 0 : t * 0.2), r = i % 2 === 0 ? 0.18 : 0.35;
        S.sphere(-0.78 + Math.cos(a) * r, -0.22, Math.sin(a) * r, 0.042, i % 2 === 0 ? P.hot : P.accent, 0.9, 0.7);
      }
      S.label(-0.78, -0.62, 0, "flat classical features", P.accent, 11, 0.78);
      const theta = 0.78 + (calm ? 0 : 0.42 * Math.sin(t * 0.85));
      const phi = calm ? 0.9 : t * 0.65;
      S.blochSphere({ x: 0.62, y: 0.08, z: 0, r: 0.56, primary: P.primary, accent: P.accent, sweepColor: P.bright, theta, phi, sweepPhi: 1.05, sweepTheta: 0.68, sweepWedge: true, tipLabel: "RY · RZ" });
      S.label(0.62, -0.66, 0, "quantum feature encoding", P.bright, 11, 0.88);
      S.render();
    },

    "qfirenet:wildfire"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.ember;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.48, pitch: 0.36 });
      S.floor(-0.85, 1.6, 0.32);
      const grid = [];
      for (let j = 0; j < 7; j++) {
        const row = [];
        for (let i = 0; i < 7; i++) {
          const u = (i / 6) * 2 - 1, v = (j / 6) * 2 - 1;
          row.push([u * 1.05, -0.32 + 0.24 * Math.exp(-(u * u + v * v) * 2.2) + 0.08 * Math.sin(u * 3 + v * 2), v * 0.9]);
        }
        grid.push(row);
      }
      for (let j = 0; j < 6; j++) {
        for (let i = 0; i < 6; i++) {
          const hot = i >= 2 && i <= 4 && j >= 2 && j <= 4;
          const pulse = hot ? 0.22 + (calm ? 0 : 0.1 * Math.sin(t * 3 + i + j)) : 0.07;
          S.poly([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]], hot ? P.hot : P.primary, pulse, hot ? P.bright : P.primary, hot ? 0.7 : 0.3, 0.9);
        }
      }
      [[0, -0.06, 0], [0.22, -0.14, 0.15], [-0.18, -0.13, -0.12]].forEach((sp, i) => {
        S.sphere(sp[0], sp[1], sp[2], 0.06 + (calm ? 0 : 0.015 * Math.sin(t * 4 + i * 2)), i === 0 ? P.bright : P.hot, 0.95, 1.8);
      });
      const sx = calm ? 0.35 : Math.sin(t * 0.75) * 0.75, sy = 0.68, sz = calm ? 0.2 : Math.cos(t * 0.75) * 0.28;
      S.box(sx, sy, sz, 0.18, 0.1, 0.14, P.white, 0.35, P.bright, 0.9);
      S.box(sx - 0.2, sy, sz, 0.22, 0.02, 0.1, P.accent, 0.4, P.accent, 0.9);
      S.box(sx + 0.2, sy, sz, 0.22, 0.02, 0.1, P.accent, 0.4, P.accent, 0.9);
      S.poly([[sx, sy - 0.05, sz], [sx - 0.35, -0.22, sz - 0.28], [sx + 0.35, -0.22, sz + 0.28]], P.bright, 0.1, P.bright, 0.35, 0.9);
      S.render();
    },

    "qfirenet:qfirenet-goal"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.ember;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.22, pitch: 0.18, yawAmp: 0.07 });
      S.floor(-0.86, 1.75, 0.35);

      // Left: Classical U-Net (Fig. 4 ML architecture) with encoder/decoder layers, skip connections, and quantum bottleneck at the bottom
      S.frameImage("assets/qfirenet/unet-architecture.svg", -0.66, 0.06, 0.04, 1.38, 1.16, { rotY: 0.15, glowColor: P.accent });
      S.label(-0.66, -0.63, 0.04, "classical U-Net + quantum bottleneck", P.white, 10.5, 0.9);

      // Right: Original paper-grounded quantum circuits (excluding Figure 4's legacy circuits)
      S.frameImage("assets/qfirenet/original-qufex-8-qubit.png", 0.78, 0.36, 0.04, 0.78, 0.7, { rotY: -0.15, glowColor: P.primary });
      S.label(0.78, -0.05, 0.04, "original QuFeX", P.bright, 10.5, 0.92);
      S.frameImage("assets/qfirenet/original-qbnet.png", 0.78, -0.36, 0.06, 1.06, 0.5, { rotY: -0.15, glowColor: P.primary });
      S.label(0.78, -0.68, 0.06, "original QB-Net", P.bright, 10.5, 0.92);

      // Glowing amber connector from the Quantum Bottleneck at the bottom of the U-Net to both original circuits
      const cU = Math.cos(0.15), sU = Math.sin(0.15);
      const bnAnchor = [-0.66 + 0.16 * cU + 0.04 * sU, -0.41, 0.04 - 0.16 * sU + 0.04 * cU];
      const elbow = [0.14, -0.41, 0.06];
      const toQufex = [0.36, 0.34, 0.05];
      const toQbnet = [0.24, -0.36, 0.06];
      const topCurve = (pts, width = 2.1, alpha = 0.92) => {
        const projPts = pts.map((p) => S.project(p[0], p[1], p[2]));
        S.push(0.55, () => {
          ctx.save();
          ctx.strokeStyle = rgba(P.primary, alpha * S.enter);
          ctx.lineWidth = Math.max(1, width * projPts[0].k);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          projPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
          ctx.restore();
        });
      };
      topCurve([bnAnchor, elbow, [0.14, 0.34, 0.05], toQufex], 2.2, 0.9);
      topCurve([elbow, toQbnet], 2.2, 0.9);
      S.label(0.14, -0.02, 0.07, "quantum bottleneck", P.bright, 9.5, 0.88);
      S.render();
    },

    "qfirenet:rebuild"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.ember;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.26, pitch: 0.24 });
      S.floor(-0.82, 1.7, 0.34);
      S.frameImage("assets/qfirenet/previous-qbnet.png", -0.72, 0.12, -0.06, 1.24, 0.62, { rotY: 0.2, glowColor: P.accent });
      S.label(-0.72, -0.42, -0.06, "earlier adapter", P.accent, 11, 0.82);
      S.frameImage("assets/qfirenet/original-qbnet.png", 0.72, 0.12, 0.06, 1.24, 0.66, { rotY: -0.2, glowColor: P.primary });
      S.label(0.72, -0.44, 0.06, "paper-grounded", P.bright, 11, 0.92);
      const pulse = calm ? 0.5 : (t * 0.8) % 1;
      S.line([-0.1, 0.12, 0], [0.1, 0.12, 0], P.bright, 2.0, 0.75, [4, 4]);
      S.sphere(lerp(-0.1, 0.1, pulse), 0.12, 0, 0.04, P.bright, 0.95, 1.1);
      S.render();
    },

    "qfirenet:audit"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.ember;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.34, pitch: 0.3 });
      S.floor(-0.82, 1.65, 0.33);
      S.frameImage("assets/qfirenet/details/audit-heatmap.jpg", 0, 0.44, -0.48, 1.56, 0.58, { rotY: -0.06, glowColor: P.primary });
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          const idx = r * 6 + c, hidden = idx >= 20;
          const x = lerp(-0.85, 0.85, c / 5), z = lerp(-0.15, 0.65, r / 3);
          const hgt = hidden ? 0.09 : 0.24 + 0.09 * Math.sin(idx * 1.7 + (calm ? 0 : t * 1.4));
          S.box(x, -0.8 + hgt * 0.5, z, 0.17, hgt, 0.17, hidden ? P.hot : P.ok, hidden ? 0.16 : 0.34, hidden ? P.hot : P.bright, hidden ? 0.55 : 0.85);
        }
      }
      S.label(0, -0.18, 0.45, "24 stored · ≤20 visible to readout", P.white, 12, 0.92);
      S.render();
    },

    "qfirenet:next-experiments"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.ember;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.3, pitch: 0.26 });
      S.floor(-0.84, 1.68, 0.33);
      S.frameImage("assets/qfirenet/thumbs/qfirenet-progress-page1.jpg", -0.82, 0.1, 0.06, 0.84, 1.12, { rotY: 0.26, glowColor: P.primary, cover: true });
      S.label(-0.82, -0.62, 0.06, "progress report", P.bright, 11, 0.85);
      [0.24, 0.88].forEach((x, ti) => {
        const col = ti === 0 ? P.accent : P.primary;
        S.poly([[x - 0.22, -0.74, 0.85], [x + 0.22, -0.74, 0.85], [x + 0.22, -0.74, -0.95], [x - 0.22, -0.74, -0.95]], col, 0.14, col, 0.6, 1.1);
        for (let g = 0; g < 3; g++) {
          const z = 0.42 - g * 0.58;
          S.line([x - 0.2, -0.74, z], [x - 0.2, -0.24, z], col, 1.5, 0.65);
          S.line([x + 0.2, -0.74, z], [x + 0.2, -0.24, z], col, 1.5, 0.65);
          S.line([x - 0.2, -0.24, z], [x + 0.2, -0.24, z], P.bright, 1.7, 0.75);
        }
        S.sphere(x, -0.56, lerp(0.75, -0.85, calm ? 0.25 : (t * 0.45) % 1), 0.065, ti === 0 ? P.accent : P.bright, 0.95, 1.3);
      });
      S.label(0.56, 0.14, 0, "matched experiments", P.bright, 11, 0.9);
      S.render();
    },

    "qfirenet:learned"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.ember;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.4, pitch: 0.28 });
      S.floor(-0.82, 1.55, 0.31);
      S.box(0, 0.02, 0, 0.42, 0.56, 0.42, P.white, 0.14, P.bright, 0.9);
      S.line([-1.18, 0.02, 0], [-0.21, 0.02, 0], P.white, 3.0, 0.88);
      S.line([0.21, 0.08, 0], [1.18, 0.36, 0.18], P.ok, 3.0, 0.92);
      S.line([0.21, -0.04, 0], [1.18, -0.34, -0.18], P.hot, 2.0, 0.7, [6, 6]);
      const u = calm ? 0.5 : (t * 0.7) % 1;
      S.sphere(lerp(-1.18, -0.21, u), 0.02, 0, 0.042, P.white, 0.9, 1.0);
      S.sphere(lerp(0.21, 1.18, u), lerp(0.08, 0.36, u), lerp(0, 0.18, u), 0.045, P.ok, 0.95, 1.1);
      S.label(0.86, 0.52, 0.18, "implemented", P.ok, 11, 0.9);
      S.label(0.86, -0.5, -0.18, "untested claims", P.hot, 11, 0.8);
      S.render();
    },
  });
  Object.assign(FX, {
    "limdd:algorithmists"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.emerald;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.42, pitch: 0.32 });
      S.floor(-0.82, 1.55, 0.31);
      const r = 0.78;
      S.ring(0, 0.05, 0, r, "y", P.primary, 2.0, 0.65);
      S.ring(0, 0.05, 0, r * 0.58, "y", P.accent, 1.2, 0.35, 36, [4, 5]);
      ["H", "CNOT", "S", "X", "Z", "T"].forEach((g, i) => {
        const a = (i / 6) * TAU + (calm ? 0 : t * 0.35), x = Math.cos(a) * r, z = Math.sin(a) * r, isT = g === "T";
        S.box(x, 0.05, z, 0.24, 0.24, 0.24, isT ? P.hot : P.primary, 0.26, isT ? P.hot : P.bright, 0.9);
        S.label(x, 0.05, z, g, P.white, 11, 0.92, 700);
      });
      S.sphere(0, 0.05, 0, 0.14, P.accent, 0.9, 1.5);
      S.render();
    },

    "limdd:simulators"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.emerald;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.34, pitch: 0.26 });
      S.floor(-0.82, 1.65, 0.33);
      const phi = calm ? 0.9 : t * 0.85;
      const theta = 0.85 + (calm ? 0 : 0.28 * Math.sin(t * 0.55));
      S.blochSphere({ x: -0.68, y: 0.08, z: 0, r: 0.46, primary: P.primary, accent: P.accent, sweepColor: P.bright, theta, phi, sweepPhi: 1.4, sweepTheta: 0.55 });
      S.label(-0.68, -0.64, 0, "quantum state", P.primary, 11, 0.85);
      for (let i = 0; i < 4; i++) {
        const y = -0.34 + i * 0.24;
        S.box(0.75, y, 0, 0.58, 0.14, 0.44, P.accent, 0.22, P.bright, 0.78);
        S.line([-0.18, 0.08, 0], [0.44, y, 0], P.bright, 1.2, 0.45, [4, 4]);
        const u = calm ? 0.5 : (t * 0.75 + i * 0.25) % 1;
        S.sphere(lerp(-0.18, 0.44, u), lerp(0.08, y, u), 0, 0.035, P.white, 0.9, 0.9);
      }
      S.label(0.75, -0.64, 0, "classical simulator", P.accent, 11, 0.85);
      S.render();
    },

    "limdd:sim-limits"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.emerald;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.46, pitch: 0.3 });
      S.floor(-0.82, 1.65, 0.33);
      const heights = [0.1, 0.18, 0.34, 0.62, 1.08, 1.48], grow = ease(age / 0.9);
      heights.forEach((ht, i) => {
        const x = lerp(-1.02, 1.02, i / 5), hCur = ht * grow;
        const col = i === 5 ? P.warn : i >= 4 ? P.hot : P.primary;
        S.box(x, -0.8 + hCur * 0.5, 0, 0.26, hCur, 0.26, col, 0.28, col, 0.9);
      });
      S.poly([[-1.2, 0.74, -0.45], [1.2, 0.74, -0.45], [1.2, 0.74, 0.45], [-1.2, 0.74, 0.45]], P.warn, 0.08, P.warn, 0.55, 1.2);
      S.label(0.62, 0.86, 0, "2ⁿ amplitudes", P.warn, 14, 0.95, 700);
      S.render();
    },

    "limdd:limdd-compress"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.emerald;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.28, pitch: 0.26 });
      S.floor(-0.82, 1.65, 0.33);
      S.frameImage("assets/limdd/details/merge-steps.jpg", -0.7, 0.28, -0.14, 1.18, 0.56, { rotY: 0.18, glowColor: P.accent });
      S.frameImage("assets/limdd/details/compression.jpg", -0.64, -0.34, 0.1, 1.12, 0.64, { rotY: 0.18, glowColor: P.primary });
      const dag = [[0.76, 0.52, 0], [0.54, 0.12, 0.18], [0.98, 0.12, -0.18], [0.76, -0.28, 0]];
      [[0, 1], [0, 2], [1, 3], [2, 3]].forEach(([a, b], i) => {
        S.line(dag[a], dag[b], P.bright, 2.2, 0.85);
        const u = calm ? 0.5 : (t * 0.7 + i * 0.25) % 1;
        S.sphere(lerp(dag[a][0], dag[b][0], u), lerp(dag[a][1], dag[b][1], u), lerp(dag[a][2], dag[b][2], u), 0.035, P.white, 0.9, 0.9);
      });
      dag.forEach((n) => S.sphere(n[0], n[1], n[2], 0.07, P.primary, 0.98, 1.3));
      S.label(0.76, -0.6, 0, "merged LIMDD", P.bright, 11, 0.92);
      S.render();
    },

    "limdd:t-gate"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.emerald;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.34, pitch: 0.28 });
      S.floor(-0.82, 1.65, 0.33);
      const phi = (calm ? 0.4 : t * 0.5) + Math.PI * 0.25;
      S.blochSphere({
        x: -0.52,
        y: 0.08,
        z: 0.06,
        r: 0.54,
        primary: P.primary,
        accent: P.accent,
        sweepColor: P.hot,
        theta: Math.PI * 0.5,
        phi,
        sweepPhi: Math.PI * 0.25,
        sweepWedge: true,
        octahedron: true,
        tipLabel: "T (π/4)",
      });
      S.frameImage("assets/limdd/details/stabilizers.jpg", 0.74, 0.06, -0.08, 1.18, 0.52, { rotY: -0.22, glowColor: P.hot });
      S.label(0.74, -0.42, -0.08, "stabilizer search", P.hot, 11, 0.88);
      S.render();
    },

    "limdd:symposium"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.emerald;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.26, pitch: 0.22 });
      S.floor(-0.86, 1.7, 0.34);
      S.frameImage("assets/limdd/thumbs/symposium-poster.jpg", -0.66, 0.06, 0.06, 0.84, 1.24, { rotY: 0.22, glowColor: P.primary, cover: true });
      S.label(-0.66, -0.68, 0.06, "poster", P.bright, 11, 0.85);
      S.frameImage("assets/limdd/thumbs/symposium-slides.jpg", 0.6, 0.08, -0.06, 1.22, 0.72, { rotY: -0.22, glowColor: P.accent, cover: true });
      S.label(0.6, -0.68, -0.06, "slides · May 2026", P.accent, 11, 0.88);
      S.render();
    },

    "limdd:learned"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.emerald;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.4, pitch: 0.3 });
      S.floor(-0.82, 1.55, 0.31);
      const y0 = 0.12 + (calm ? 0 : Math.sin(t * 1.1) * 0.05), r = 0.42;
      S.ring(0, -0.55, 0, 0.45, "y", P.primary, 1.6, 0.65);
      S.ring(0, -0.55, 0, 0.72, "y", P.accent, 1.3, 0.45);
      S.ring(0, -0.55, 0, 1.0, "y", P.bright, 1.1, 0.3);
      const v = [[0, y0 + r, 0], [0, y0 - r, 0], [r, y0, 0], [-r, y0, 0], [0, y0, r], [0, y0, -r]];
      [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 2, 4], [1, 4, 3], [1, 3, 5], [1, 5, 2]].forEach((tr) => {
        S.poly(tr.map((i) => v[i]), P.primary, 0.22, P.bright, 0.88, 1.2);
      });
      S.sphere(0, y0, 0, 0.1, P.bright, 0.95, 1.6);
      S.render();
    },
  });
  Object.assign(FX, {
    "games:bored-friends"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.tropical;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.38, pitch: 0.36 });
      S.floor(-0.8, 1.55, 0.31);
      S.ring(0, -0.22, 0, 0.92, "y", P.primary, 1.6, 0.4);
      for (let i = 0; i < 6; i++) {
        const y = -0.2 + i * 0.045;
        S.poly([[-0.22, y, -0.3], [0.22, y, -0.3], [0.22, y, 0.3], [-0.22, y, 0.3]], P.primary, 0.16, P.white, 0.45, 1.0);
      }
      const a = calm ? 0.5 : t * 0.65;
      S.ring(0, 0.16, 0, 0.58, "y", P.white, 1.2, 0.3, 40, [6, 6]);
      S.sphere(Math.cos(a) * 0.58, 0.16, Math.sin(a) * 0.58, 0.05, P.primary, 0.75, 0.8);
      S.render();
    },

    "games:invent"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.tropical;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.26, pitch: 0.24, yawAmp: 0.09 });
      S.floor(-0.84, 1.68, 0.33);
      S.frameImage("assets/games/freaky-tiki-cart.jpg", -0.58, 0.08, 0.04, 1.32, 0.99, { rotY: 0.18, glowColor: P.accent, cover: true });
      S.label(-0.58, -0.54, 0.04, "the Freaky Tiki golf cart", P.white, 11, 0.9);
      const cx = 0.72;
      S.sphere(cx, 0.06, -0.02, 0.16, P.accent, 0.95, 1.8);
      S.ring(cx, 0.06, -0.02, 0.42, "z", P.bright, 1.5, 0.6);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + (calm ? 0 : t * 0.55);
        drawCard3D(S, cx + Math.cos(a) * 0.52, 0.06 + Math.sin(a * 2) * 0.16, -0.02 + Math.sin(a) * 0.52, 0.21, 0.31, a * 0.35, i % 2 === 0 ? P.primary : P.accent, P.bright, 0.3);
      }
      S.label(cx, 0.64, -0.02, "Freaky Tiki", P.bright, 14, 0.95, 700);
      S.render();
    },

    "games:friends-play"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.tropical;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.3, pitch: 0.34 });
      S.floor(-0.84, 1.65, 0.33);
      S.frameImage("assets/games/thumbs/freaky-tiki-call.jpg", 0, 0.32, -0.52, 1.46, 0.92, { rotY: -0.06, glowColor: P.accent, cover: true });
      S.ring(0, -0.44, 0.25, 0.78, "y", P.primary, 2.0, 0.65);
      S.box(0, -0.39, 0.25, 0.2, 0.11, 0.26, P.accent, 0.34, P.bright, 0.9);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.3, px = Math.cos(a) * 0.92, pz = 0.25 + Math.sin(a) * 0.62;
        S.sphere(px, -0.38, pz, 0.068, i % 2 === 0 ? P.primary : P.bright, 0.95, 1.1);
        const u = calm ? 0.55 : (t * 0.8 + i * 0.2) % 1;
        S.sphere(lerp(0, px, u), -0.38 + Math.sin(u * Math.PI) * 0.24, lerp(0.25, pz, u), 0.036, P.white, 0.95, 0.9);
      }
      S.render();
    },

    "games:spread"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.tropical;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.4, pitch: 0.38 });
      S.floor(-0.82, 1.65, 0.33);
      const center = [0, 0.04, 0];
      S.sphere(0, 0.04, 0, 0.11, P.bright, 0.98, 1.6);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4, p = [Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55];
        S.line(center, p, P.primary, 1.8, 0.75);
        S.sphere(p[0], p[1], p[2], 0.075, P.primary, 0.95, 1.1);
        for (let j = -1; j <= 1; j += 2) {
          const a2 = a + j * 0.38, p2 = [Math.cos(a2) * 1.12, -0.05, Math.sin(a2) * 1.12];
          S.line(p, p2, P.accent, 1.3, 0.55);
          S.sphere(p2[0], p2[1], p2[2], 0.055, P.accent, 0.9, 0.9);
        }
      }
      const ripple = calm ? 0.85 : ((t * 0.45) % 1) * 1.35;
      S.ring(0, -0.08, 0, ripple, "y", P.bright, 1.4, Math.max(0, 0.55 * (1 - ripple / 1.35)));
      S.render();
    },

    "games:digital"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.tropical;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.28, pitch: 0.24 });
      S.floor(-0.82, 1.65, 0.33);
      drawCard3D(S, -1.04, 0.02, 0.12, 0.28, 0.42, -0.22, P.accent, P.bright, 0.3);
      drawCard3D(S, -0.9, 0.05, 0.04, 0.28, 0.42, 0.02, P.primary, P.bright, 0.32);
      drawCard3D(S, -0.76, 0.01, -0.04, 0.28, 0.42, 0.24, P.bright, P.white, 0.26);
      S.label(-0.9, -0.58, 0, "table", P.accent, 11, 0.82);
      S.frameImage("assets/games/thumbs/freaky-tiki-gameplay-poster.jpg", 0.55, 0.08, 0, 1.34, 0.86, { rotY: -0.18, glowColor: P.primary, cover: true });
      S.label(0.55, -0.58, 0, "online multiplayer", P.primary, 11, 0.88);
      for (let i = 0; i < 6; i++) {
        const u = calm ? 0.5 : (t * 0.65 + i / 6) % 1;
        S.box(lerp(-0.56, -0.16, u), (i - 2.5) * 0.085 + Math.sin(u * Math.PI) * 0.07, 0.04, 0.055, 0.055, 0.055, i % 2 === 0 ? P.primary : P.bright, 0.6, P.white, 0.9);
      }
      S.render();
    },

    "games:live-link"(ctx, w, h, t, age, calm, extra) {
      const P = DIORAMA_PALETTES.tropical;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.38, pitch: 0.26 });
      S.floor(-0.82, 1.55, 0.31);
      const r = 0.66;
      S.ring(0, 0.06, 0, r, "y", P.primary, 1.5, 0.55);
      S.ring(0, 0.06, 0, r, "x", P.primary, 1.1, 0.3);
      S.ring(0, 0.06, 0, r, "z", P.accent, 1.1, 0.3);
      const nodes = [[0.45, 0.35, 0.34], [-0.48, 0.22, 0.38], [0.25, -0.18, -0.56], [-0.36, -0.25, -0.48]];
      nodes.forEach((n, i) => {
        S.sphere(n[0], n[1], n[2], 0.055, i % 2 === 0 ? P.bright : P.accent, 0.95, 1.2);
        const next = nodes[(i + 1) % nodes.length], arc = [];
        for (let s = 0; s <= 16; s++) { const k = s / 16; arc.push([lerp(n[0], next[0], k) * 1.15, lerp(n[1], next[1], k) + Math.sin(k * Math.PI) * 0.24, lerp(n[2], next[2], k) * 1.15]); }
        S.curve(arc, P.bright, 1.6, 0.65);
      });
      if (extra?.anchors) {
        const linkPt = S.project(0, -0.72, 0);
        extra.anchors.liveLink = { x: linkPt.x, y: linkPt.y };
      }
      S.render();
    },

    "games:golf"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.tropical;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.3, pitch: 0.3 });
      S.floor(-0.84, 1.65, 0.33);
      S.frameImage("assets/games/thumbs/golf-home-screen.jpg", -0.66, 0.28, -0.22, 1.16, 0.74, { rotY: 0.22, glowColor: P.gold, cover: true });
      S.frameImage("assets/games/thumbs/golf-initial-peek.jpg", 0.68, 0.18, 0.04, 1.16, 0.74, { rotY: -0.22, glowColor: P.primary, cover: true });
      S.ring(0, -0.51, 0.17, 0.86, "y", P.primary, 1.5, 0.45);
      S.sphere(0, 0.76, -0.4, 0.11, P.gold, 0.95, 1.6);
      // 2x2 Golf hand grid: back row (further from screen) = 2 stable, non-floating facedown cards
      [[-0.26, -0.08], [0.26, -0.08]].forEach(([x, z]) => {
        const y = -0.48;
        S.box(x, y, z, 0.32, 0.04, 0.4, [24, 52, 68], 0.52, P.primary, 0.92);
        // Subtle facedown card-back inset border and center diamond on top face
        const ty = y + 0.022;
        S.poly(
          [[x - 0.11, ty, z - 0.15], [x + 0.11, ty, z - 0.15], [x + 0.11, ty, z + 0.15], [x - 0.11, ty, z + 0.15]],
          P.primary, 0.14, P.primary, 0.72, 0.9
        );
        S.poly(
          [[x, ty + 0.002, z - 0.06], [x + 0.05, ty + 0.002, z], [x, ty + 0.002, z + 0.06], [x - 0.05, ty + 0.002, z]],
          P.bright, 0.32, P.white, 0.75, 0.85
        );
      });
      // Front row (closer to screen) = 2 floating peek cards
      [[-0.26, 0.42], [0.26, 0.42]].forEach(([x, z], i) => {
        const y = -0.34 + (calm ? 0 : Math.sin(t * 1.6 + i) * 0.04);
        S.box(x, y, z, 0.32, 0.04, 0.4, P.gold, 0.34, P.white, 0.9);
      });
      S.label(0, -0.72, 0.17, "Golf · in development", P.gold, 12, 0.88);
      S.render();
    },

    "games:learned"(ctx, w, h, t, age, calm) {
      const P = DIORAMA_PALETTES.tropical;
      const S = createStage(ctx, w, h, P, t, age, calm, { yaw: 0.28, pitch: 0.26, yawAmp: 0.09 });
      S.floor(-0.82, 1.65, 0.33);

      // Left: CS skills ({ } code cube)
      const cs = [-0.94, 0.08, 0.06];
      S.box(cs[0], cs[1], cs[2], 0.34, 0.34, 0.34, P.primary, 0.28, P.bright, 0.92);
      S.label(cs[0], cs[1], cs[2] + 0.22, "{ }", P.white, 14, 0.96, 700);
      S.label(cs[0], -0.44, cs[2], "CS skills", P.primary, 11, 0.9);

      // Center: pursuing passions (fanned playing cards)
      const fanTilt = calm ? 0 : Math.sin(t * 1.1) * 0.05;
      drawCard3D(S, -0.11, 0.1, 0.04, 0.26, 0.38, -0.24 + fanTilt, P.accent, P.bright, 0.32);
      drawCard3D(S, 0.0, 0.14, 0.0, 0.26, 0.38, fanTilt * 0.4, P.primary, P.white, 0.34);
      drawCard3D(S, 0.11, 0.1, -0.04, 0.26, 0.38, 0.24 + fanTilt, P.gold, P.bright, 0.3);
      S.label(0, -0.44, 0, "passions", P.bright, 11, 0.92);

      // Right: learning computer networking along the way (hub + client nodes + live packets)
      const net = [0.92, 0.08, 0.04];
      S.ring(net[0], net[1], net[2], 0.34, "y", P.accent, 1.2, 0.45);
      S.sphere(net[0], net[1], net[2], 0.1, P.bright, 0.96, 1.4);
      const clients = [
        [net[0] - 0.26, net[1] + 0.22, net[2] + 0.16],
        [net[0] + 0.28, net[1] + 0.16, net[2] - 0.14],
        [net[0] + 0.08, net[1] - 0.18, net[2] + 0.24],
      ];
      clients.forEach((c, i) => {
        S.line(net, c, P.primary, 1.5, 0.72);
        S.sphere(c[0], c[1], c[2], 0.052, i % 2 === 0 ? P.primary : P.accent, 0.95, 0.9);
        const pkt = calm ? 0.5 : (t * 0.85 + i * 0.33) % 1;
        S.sphere(lerp(net[0], c[0], pkt), lerp(net[1], c[1], pkt), lerp(net[2], c[2], pkt), 0.028, P.white, 0.95, 0.8);
      });
      S.label(net[0], -0.44, net[2], "computer networking", P.accent, 11, 0.92);

      // Clean progression flow: CS skills → passions → computer networking
      S.line([cs[0] + 0.22, 0.08, 0.05], [-0.26, 0.1, 0.03], P.primary, 2.0, 0.78);
      S.line([0.26, 0.1, -0.02], [net[0] - 0.34, 0.08, 0.04], P.bright, 2.0, 0.78);
      const u1 = calm ? 0.5 : (t * 0.65) % 1;
      S.sphere(lerp(cs[0] + 0.22, -0.26, u1), lerp(0.08, 0.1, u1), 0.04, 0.032, P.bright, 0.95, 1.0);
      S.sphere(lerp(0.26, net[0] - 0.34, u1), lerp(0.1, 0.08, u1), 0.01, 0.032, P.accent, 0.95, 1.0);
      S.render();
    },
  });

  /* -----------------------------------------------------------------
     Per-step stage direction: vacuum mood + 3D hero layout + optional FX.
     ----------------------------------------------------------------- */

  const ARTIFACT_PALETTE = {
    "lattice-qcd": "lattice",
    "quantum-multiplication": "gold",
    qfirenet: "ember",
    limdd: "emerald",
    games: "tropical",
  };

  /** Default hero: one large orb in the center. */
  const hero = (palette, size = "min(58vmin, 420px)", extras = {}) => [{ palette, size, ...extras }];

  function stageFor(artifactId, visual) {
    const pal = ARTIFACT_PALETTE[artifactId] || "lattice";
    const table = {
      "lattice-qcd": {
        // Bubbles fade completely away — empty vacuum, no glyph overlay.
        "vacuum-empty": {
          palette: "lattice",
          mood: { coverage: 0.05, intensity: 0.05, warp: 0.02, solid: 0.8 },
          vacuumOpacity: 0,
          black: true,
          heroes: [],
          vacuumBox: false,
          fx: null,
        },
        // Bubbles surge back across the full screen.
        "vacuum-fluctuate": {
          palette: "lattice",
          mood: { coverage: 0.9, intensity: 1.18, warp: 0.3, solid: 1.9 },
          vacuumOpacity: 1,
          black: false,
          heroes: [],
          vacuumBox: false,
          fx: null,
        },
        // Black field; Leinweber-style 3D bubbles inside a discrete lattice cube.
        "lattice-grid": {
          palette: "lattice",
          mood: { coverage: 0.05, intensity: 0.05, warp: 0.02, solid: 0.8 },
          vacuumOpacity: 0,
          black: true,
          heroes: [],
          vacuumBox: {
            glitch: false,
            frozen: false,
            zoom: 1,
            mood: { coverage: 0.52, intensity: 1.12, warp: 0.18, solid: 1.8 },
          },
          fx: null,
        },
        // Summer research: same lattice volume.
        mentor: {
          palette: "lattice",
          mood: { coverage: 0.05, intensity: 0.05, warp: 0.02, solid: 0.8 },
          vacuumOpacity: 0,
          black: true,
          heroes: [],
          vacuumBox: {
            glitch: false,
            frozen: false,
            zoom: 1,
            mood: { coverage: 0.5, intensity: 1.08, warp: 0.17, solid: 1.75 },
          },
          fx: null,
        },
        // Frozen quantum fields zoomed in with pion particles launching into the lattice and slowing to the edge.
        "pion-sim": {
          palette: "lattice",
          mood: { coverage: 0.05, intensity: 0.05, warp: 0.02, solid: 0.8 },
          vacuumOpacity: 0,
          black: true,
          heroes: [],
          vacuumBox: { glitch: false, frozen: true, zoom: 1.2 },
          fx: "lattice-pions",
        },
        // Same lattice cube zoomed in — glitch applies only to the pion particles across low/medium/high momentum.
        "noise-map": {
          palette: "lattice",
          mood: { coverage: 0.05, intensity: 0.05, warp: 0.02, solid: 0.8 },
          vacuumOpacity: 0,
          black: true,
          heroes: [],
          vacuumBox: { glitch: false, frozen: true, zoom: 1.2 },
          fx: "lattice-pions-glitch",
        },
        // Closing beat: a single 3D bubble on the living vacuum.
        learned: {
          palette: "lattice",
          mood: { coverage: 0.72, intensity: 1.05, warp: 0.2, solid: 1.75 },
          vacuumOpacity: 1,
          black: false,
          heroes: hero("lattice", "min(56vmin, 420px)"),
          vacuumBox: false,
          fx: null,
        },
      },
      "quantum-multiplication": {
        "quantum-computer": {
          palette: "gold",
          mood: { coverage: 0.65, intensity: 1.05, warp: 0.16, solid: 1.7 },
          heroes: hero("gold", "min(58vmin, 440px)"),
          fx: null,
        },
        algorithms: {
          palette: "gold",
          mood: { coverage: 0.55, intensity: 0.95, warp: 0.14, solid: 1.55 },
          heroes: [
            { palette: "gold", size: "min(28vmin, 220px)", x: "18%", y: "40%" },
            { palette: "gold", size: "min(34vmin, 260px)", x: "42%", y: "36%" },
            { palette: "aurora", size: "min(28vmin, 220px)", x: "68%", y: "42%" },
          ],
          fx: null,
        },
        mogensen: {
          palette: "gold",
          mood: { coverage: 0.6, intensity: 1.0, warp: 0.15, solid: 1.65 },
          heroes: hero("gold", "min(56vmin, 420px)"),
          fx: null,
        },
        "team-search": {
          palette: "gold",
          mood: { coverage: 0.5, intensity: 0.9, warp: 0.18, solid: 1.5 },
          heroes: [
            { palette: "gold", size: "min(40vmin, 300px)", x: "30%", y: "40%" },
            { palette: "ember", size: "min(34vmin, 260px)", x: "62%", y: "38%" },
          ],
          fx: null,
        },
        "modern-bounds": {
          palette: "gold",
          mood: { coverage: 0.35, intensity: 0.75, warp: 0.1, solid: 1.35 },
          heroes: [],
          fx: "bounds",
        },
        "in-progress": {
          palette: "gold",
          mood: { coverage: 0.55, intensity: 0.95, warp: 0.16, solid: 1.6 },
          heroes: hero("gold", "min(48vmin, 360px)"),
          fx: "progress",
        },
        learned: {
          palette: "gold",
          mood: { coverage: 0.7, intensity: 1.05, warp: 0.18, solid: 1.75 },
          heroes: hero("gold"),
          fx: null,
        },
      },
      qfirenet: {
        "qml-edge": {
          palette: "ember",
          mood: { coverage: 0.6, intensity: 1.0, warp: 0.17, solid: 1.65 },
          heroes: [
            { palette: "aurora", size: "min(34vmin, 260px)", x: "24%", y: "40%" },
            { palette: "ember", size: "min(42vmin, 320px)", x: "58%", y: "38%" },
          ],
          fx: null,
        },
        wildfire: {
          palette: "ember",
          mood: { coverage: 0.78, intensity: 1.2, warp: 0.26, solid: 1.9 },
          heroes: hero("ember", "min(60vmin, 450px)"),
          fx: null,
        },
        "qfirenet-goal": {
          palette: "ember",
          mood: { coverage: 0.58, intensity: 1.0, warp: 0.16, solid: 1.65 },
          heroes: [
            { palette: "ember", size: "min(36vmin, 280px)", x: "28%", y: "40%" },
            { palette: "gold", size: "min(36vmin, 280px)", x: "58%", y: "40%" },
          ],
          fx: null,
        },
        rebuild: {
          palette: "ember",
          mood: { coverage: 0.5, intensity: 0.95, warp: 0.14, solid: 1.55 },
          heroes: [
            { palette: "ember", size: "min(32vmin, 250px)", x: "22%", y: "42%" },
            { palette: "emerald", size: "min(38vmin, 290px)", x: "55%", y: "38%" },
          ],
          fx: null,
        },
        audit: {
          palette: "ember",
          mood: { coverage: 0.32, intensity: 0.7, warp: 0.1, solid: 1.3 },
          heroes: [],
          fx: "audit",
        },
        "next-experiments": {
          palette: "ember",
          mood: { coverage: 0.55, intensity: 0.95, warp: 0.15, solid: 1.55 },
          heroes: hero("ember", "min(50vmin, 380px)"),
          fx: null,
        },
        learned: {
          palette: "ember",
          mood: { coverage: 0.7, intensity: 1.05, warp: 0.18, solid: 1.75 },
          heroes: hero("ember"),
          fx: null,
        },
      },
      limdd: {
        algorithmists: {
          palette: "emerald",
          mood: { coverage: 0.55, intensity: 0.95, warp: 0.14, solid: 1.55 },
          heroes: hero("emerald", "min(54vmin, 400px)"),
          fx: null,
        },
        simulators: {
          palette: "emerald",
          mood: { coverage: 0.5, intensity: 0.9, warp: 0.13, solid: 1.5 },
          heroes: [
            { palette: "emerald", size: "min(34vmin, 260px)", x: "26%", y: "40%" },
            { palette: "lattice", size: "min(40vmin, 300px)", x: "58%", y: "38%" },
          ],
          fx: null,
        },
        "sim-limits": {
          palette: "emerald",
          mood: { coverage: 0.85, intensity: 1.15, warp: 0.22, solid: 1.85 },
          heroes: [
            { palette: "emerald", size: "min(24vmin, 180px)", x: "18%", y: "44%" },
            { palette: "emerald", size: "min(32vmin, 240px)", x: "38%", y: "40%" },
            { palette: "ember", size: "min(42vmin, 320px)", x: "62%", y: "36%" },
          ],
          fx: null,
        },
        "limdd-compress": {
          palette: "emerald",
          mood: { coverage: 0.45, intensity: 0.95, warp: 0.16, solid: 1.6 },
          heroes: [
            { palette: "emerald", size: "min(30vmin, 230px)", x: "24%", y: "40%" },
            { palette: "emerald", size: "min(30vmin, 230px)", x: "48%", y: "40%" },
            { palette: "emerald", size: "min(44vmin, 340px)", x: "68%", y: "38%" },
          ],
          fx: null,
        },
        "t-gate": {
          palette: "emerald",
          mood: { coverage: 0.55, intensity: 1.05, warp: 0.2, solid: 1.7 },
          heroes: [
            { palette: "emerald", size: "min(36vmin, 280px)", x: "28%", y: "40%" },
            { palette: "gold", size: "min(40vmin, 300px)", x: "58%", y: "38%" },
          ],
          fx: null,
        },
        symposium: {
          palette: "emerald",
          mood: { coverage: 0.6, intensity: 1.0, warp: 0.15, solid: 1.65 },
          heroes: hero("emerald", "min(56vmin, 420px)"),
          fx: null,
        },
        learned: {
          palette: "emerald",
          mood: { coverage: 0.7, intensity: 1.05, warp: 0.18, solid: 1.75 },
          heroes: hero("emerald"),
          fx: null,
        },
      },
      games: {
        "bored-friends": {
          palette: "tropical",
          mood: { coverage: 0.4, intensity: 0.75, warp: 0.1, solid: 1.35 },
          heroes: [
            { palette: "tropical", size: "min(26vmin, 200px)", x: "28%", y: "42%" },
            { palette: "tropical", size: "min(26vmin, 200px)", x: "48%", y: "42%" },
            { palette: "tropical", size: "min(26vmin, 200px)", x: "68%", y: "42%" },
          ],
          fx: null,
        },
        invent: {
          palette: "tropical",
          mood: { coverage: 0.7, intensity: 1.1, warp: 0.22, solid: 1.8 },
          heroes: hero("tropical", "min(60vmin, 450px)"),
          fx: null,
        },
        "friends-play": {
          palette: "tropical",
          mood: { coverage: 0.55, intensity: 0.95, warp: 0.15, solid: 1.55 },
          heroes: [
            { palette: "tropical", size: "min(28vmin, 220px)", x: "20%", y: "36%" },
            { palette: "tropical", size: "min(28vmin, 220px)", x: "42%", y: "48%" },
            { palette: "tropical", size: "min(28vmin, 220px)", x: "64%", y: "34%" },
            { palette: "gold", size: "min(28vmin, 220px)", x: "78%", y: "48%" },
          ],
          fx: null,
        },
        spread: {
          palette: "tropical",
          mood: { coverage: 0.65, intensity: 1.0, warp: 0.18, solid: 1.65 },
          heroes: [
            { palette: "tropical", size: "min(36vmin, 280px)", x: "42%", y: "38%" },
            { palette: "tropical", size: "min(22vmin, 170px)", x: "18%", y: "32%" },
            { palette: "tropical", size: "min(22vmin, 170px)", x: "72%", y: "30%" },
            { palette: "tropical", size: "min(20vmin, 150px)", x: "22%", y: "58%" },
            { palette: "tropical", size: "min(20vmin, 150px)", x: "70%", y: "56%" },
          ],
          fx: null,
        },
        digital: {
          palette: "tropical",
          mood: { coverage: 0.55, intensity: 0.95, warp: 0.14, solid: 1.55 },
          heroes: hero("tropical", "min(52vmin, 390px)"),
          fx: null,
        },
        "live-link": {
          palette: "tropical",
          mood: { coverage: 0.5, intensity: 0.9, warp: 0.14, solid: 1.5 },
          heroes: hero("tropical", "min(46vmin, 340px)"),
          fx: "link",
        },
        golf: {
          palette: "tropical",
          mood: { coverage: 0.55, intensity: 0.95, warp: 0.15, solid: 1.55 },
          heroes: hero("gold", "min(54vmin, 400px)"),
          fx: null,
        },
        learned: {
          palette: "tropical",
          mood: { coverage: 0.7, intensity: 1.05, warp: 0.18, solid: 1.75 },
          heroes: hero("tropical"),
          fx: null,
        },
      },
    };

    const fxKey = `${artifactId}:${visual}`;
    if (FX[fxKey]) {
      return {
        palette: pal,
        mood: { coverage: 0.05, intensity: 0.05, warp: 0.02, solid: 0.8 },
        vacuumOpacity: 0,
        black: true,
        heroes: [],
        vacuumBox: false,
        fx: fxKey,
      };
    }
    return (
      table[artifactId]?.[visual] || {
        palette: pal,
        mood: { coverage: 0.65, intensity: 1.0, warp: 0.15, solid: 1.6 },
        heroes: hero(pal),
        fx: null,
      }
    );
  }

  /**
   * Create a guided walkthrough controller for one artifact.
   * deps: { h, fill, SITE, engine, Settings, artifactOverlay, FieldVisuals, themeOrb }
   */
  function create(artifactId, deps) {
    const { h, fill, renderRich, SITE, engine, Settings, Sound, artifactOverlay, FieldVisuals, themeOrb, onNextArtifactWalkthrough } = deps;
    const arts = SITE.artifacts || [];
    const artIdx = arts.findIndex((a) => a.id === artifactId);
    const art = artIdx >= 0 ? arts[artIdx] : null;
    const steps = art?.walkthrough || [];
    const U = SITE.ui.walkthrough;
    const AU = SITE.ui.artifact;
    if (!steps.length) return null;

    // Previous & next artifacts in navigation order that have guided walkthroughs.
    let prevArt = null;
    for (let offset = 1; offset < arts.length; offset++) {
      const candidate = arts[(artIdx - offset + arts.length) % arts.length];
      if (candidate?.walkthrough?.length) {
        prevArt = candidate;
        break;
      }
    }
    let nextArt = null;
    for (let offset = 1; offset < arts.length; offset++) {
      const candidate = arts[(artIdx + offset) % arts.length];
      if (candidate?.walkthrough?.length) {
        nextArt = candidate;
        break;
      }
    }

    let index = 0;
    let open = false;
    let transitioning = false;
    let closeTimer = 0;
    let stepAge = 0;
    let raf = 0;
    let lastTs = 0;
    let previousFocus = null;
    let heroes = [];
    let vacuumBox = null;
    const pionRun = { active: false, elapsed: 0, count: 0 };

    // Pointer hover state for 3D framed documents inside guided walkthroughs
    let ptrX = -9999;
    let ptrY = -9999;
    let hoveredDocSrc = null;
    let docBtnHovered = false;
    let docBtnFocused = false;
    let sidePanelOpen = false;

    const findDocumentMeta = (src) => {
      if (!src) return null;
      if (src === "assets/qfirenet/unet-architecture.svg") {
        return {
          type: "image",
          src,
          title: "QFireNet Hybrid U-Net Architecture",
          caption: "Classical U-Net encoder/decoder with skip connections and a quantum bottleneck at the deepest 32×32 (c = 512) layer, adapted from Figure 4 of the QFireNet paper (arXiv:2607.14160v1).",
        };
      }
      if (src === "assets/games/freaky-tiki-cart.jpg") {
        return {
          type: "image",
          src,
          title: "The Freaky Tiki Golf Cart",
          caption: "The golf cart that inspired the name Freaky Tiki.",
        };
      }
      const list = [
        ...(art?.details || []),
        ...(art?.media || []).flatMap((g) => g.items || []),
      ];
      for (const it of list) {
        if (it.src === src || it.thumb === src || it.preview === src || it.poster === src) return it;
      }
      for (const a of SITE.artifacts || []) {
        const all = [...(a.details || []), ...(a.media || []).flatMap((g) => g.items || [])];
        for (const it of all) {
          if (it.src === src || it.thumb === src || it.preview === src || it.poster === src) return it;
        }
      }
      return { type: "image", src, title: "Document", caption: "" };
    };

    const pointInQuad = (x, y, q) => {
      let pos = 0, neg = 0;
      for (let i = 0; i < 4; i++) {
        const a = q[i], b = q[(i + 1) % 4];
        const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
        if (cross > 0) pos++;
        else if (cross < 0) neg++;
      }
      return pos === 0 || neg === 0;
    };

    const fxCanvas = h("canvas", { class: "walkthrough__fx", "aria-hidden": "true" });
    const heroesEl = h("div", { class: "walkthrough__heroes", "aria-hidden": "true" });
    const boxHost = h("div", { class: "walkthrough__box-host", "aria-hidden": "true" });
    const titleEl = h("h2", { class: "walkthrough__title", id: "walkthrough-title" });
    const bodyEl = h("p", { class: "walkthrough__body" });
    const progressEl = h("p", { class: "walkthrough__progress", "aria-live": "polite" });
    const dots = h("div", { class: "walkthrough__dots", role: "tablist", "aria-label": U.title });

    const docBtn = h("button", {
      type: "button",
      class: "walkthrough__doc-btn",
      "aria-label": "View document",
      title: "View document",
    });
    docBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/><line x1="12" y1="12" x2="12" y2="18"/></svg>';

    const spEyebrow = h("p", { class: "eyebrow" });
    const spTitle = h("h3", { class: "walkthrough__sidepanel-title", id: "wt-sidepanel-title" });
    const spClose = h("button", { type: "button", class: "walkthrough__sidepanel-close", "aria-label": AU.close }, "×");
    const spBody = h("div", { class: "walkthrough__sidepanel-body" });
    const sidePanel = h(
      "aside",
      {
        class: "walkthrough__sidepanel",
        role: "region",
        "aria-labelledby": "wt-sidepanel-title",
        hidden: true,
      },
      h("div", { class: "walkthrough__sidepanel-bar" }, h("div", {}, spEyebrow, spTitle), spClose),
      spBody
    );

    const closeSidePanel = () => {
      if (!sidePanelOpen) return;
      sidePanelOpen = false;
      sidePanel.classList.remove("is-open");
      const reduce = !!(Settings?.reducedMotion || document.documentElement.classList.contains("reduce-motion"));
      const finish = () => {
        if (!sidePanelOpen) {
          sidePanel.hidden = true;
          spBody.replaceChildren();
        }
      };
      if (reduce) finish();
      else setTimeout(finish, 260);
    };

    const openSidePanel = (src) => {
      const item = findDocumentMeta(src);
      if (!item) return;
      spEyebrow.textContent = item.type === "pdf" ? "Document · PDF" : item.type === "video" ? "Video" : "Figure";
      spTitle.textContent = item.title || "Document";

      const nodes = [];
      if (item.type === "pdf") {
        nodes.push(
          h(
            "div",
            { class: "walkthrough__sidepanel-media" },
            h(
              "object",
              { class: "walkthrough__sidepanel-pdf", data: item.src, type: "application/pdf", "aria-label": item.alt || item.title },
              h("p", { class: "viewer__fallback" }, AU.pdfFallback)
            )
          )
        );
      } else if (item.type === "video") {
        nodes.push(
          h(
            "div",
            { class: "walkthrough__sidepanel-media walkthrough__sidepanel-media--dark" },
            h(
              "video",
              { class: "walkthrough__sidepanel-video", controls: true, playsinline: true, poster: item.poster, "aria-label": item.alt || item.title },
              h("source", { src: item.src, type: "video/mp4" })
            )
          )
        );
      } else {
        const mediaWrap = h("div", { class: "walkthrough__sidepanel-media" });
        const img = h("img", { src: item.src, alt: item.alt || item.title || "", decoding: "async" });
        img.addEventListener("click", () => mediaWrap.classList.toggle("is-zoomed"));
        mediaWrap.append(img);
        nodes.push(mediaWrap);
      }

      if (item.caption) {
        const capContent = renderRich ? renderRich(item.caption) : [String(item.caption)];
        nodes.push(h("p", { class: "walkthrough__sidepanel-caption" }, ...capContent));
      }
      if (item.source) {
        nodes.push(h("p", { class: "walkthrough__sidepanel-source" }, item.source));
      }

      const actions = [];
      if (item.type === "pdf") {
        actions.push(h("a", { href: item.src, target: "_blank", rel: "noopener noreferrer", class: "pill-btn" }, AU.openNewTab));
        actions.push(h("a", { href: item.src, download: "", class: "pill-btn pill-btn--quiet" }, AU.downloadPdf));
      } else if (item.type === "video") {
        actions.push(h("a", { href: item.src, target: "_blank", rel: "noopener noreferrer", class: "pill-btn" }, AU.openVideo));
      } else if (item.src) {
        actions.push(h("a", { href: item.src, target: "_blank", rel: "noopener noreferrer", class: "pill-btn" }, AU.fullSize));
        if (item.vector) {
          actions.push(h("a", { href: item.vector, target: "_blank", rel: "noopener noreferrer", class: "pill-btn pill-btn--quiet" }, AU.vector));
        }
      }
      if (actions.length) nodes.push(h("div", { class: "walkthrough__sidepanel-actions" }, ...actions));

      spBody.replaceChildren(...nodes);
      sidePanelOpen = true;
      sidePanel.hidden = false;
      requestAnimationFrame(() => sidePanel.classList.add("is-open"));
      spClose.focus();
    };

    docBtn.addEventListener("pointerenter", () => (docBtnHovered = true));
    docBtn.addEventListener("pointerleave", () => (docBtnHovered = false));
    docBtn.addEventListener("focus", () => (docBtnFocused = true));
    docBtn.addEventListener("blur", () => (docBtnFocused = false));
    docBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (hoveredDocSrc) openSidePanel(hoveredDocSrc);
    });
    spClose.addEventListener("click", closeSidePanel);

    const stepActionBtn = h(
      "button",
      { type: "button", class: "pill-btn walkthrough__float-action walkthrough__step-action", hidden: true },
      "Send pions"
    );
    const posterActionBtn = h(
      "button",
      { type: "button", class: "pill-btn walkthrough__float-action walkthrough__poster-action", hidden: true },
      U.viewPoster || "View research poster"
    );
    const liveUrl = art?.cta?.url || "https://freaky-tiki.onrender.com";
    const liveHost = liveUrl.replace(/^https?:\/\//, "");
    const liveLinkBtn = h(
      "a",
      {
        href: liveUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        class: "pill-btn pill-btn--cta walkthrough__float-action walkthrough__live-link-btn",
        hidden: true,
      },
      liveHost
    );
    const prevTourBtn = prevArt && onNextArtifactWalkthrough
      ? h(
          "button",
          {
            type: "button",
            class: "pill-btn walkthrough__nav walkthrough__prev-tour",
            "aria-label": fill(U.prevTourAria || "Go to {title} guided walkthrough", { title: prevArt.title }),
            hidden: true,
          },
          h("span", { class: "walkthrough__prev-tour-arrow", "aria-hidden": "true" }, "←"),
          fill(U.prevTour || "Previous: {title}", { title: prevArt.shortTitle })
        )
      : null;
    const prevBtn = h("button", { type: "button", class: "pill-btn pill-btn--quiet walkthrough__nav" }, U.prev);
    const nextBtn = h("button", { type: "button", class: "pill-btn walkthrough__nav" }, U.next);
    const nextTourBtn = nextArt && onNextArtifactWalkthrough
      ? h(
          "button",
          {
            type: "button",
            class: "pill-btn walkthrough__nav walkthrough__next-tour",
            "aria-label": fill(U.nextTourAria || "Go to {title} guided walkthrough", { title: nextArt.title }),
            hidden: true,
          },
          fill(U.nextTour || "Next: {title}", { title: nextArt.shortTitle }),
          h("span", { class: "walkthrough__next-tour-arrow", "aria-hidden": "true" }, "→")
        )
      : null;
    const closeBtn = h("button", { type: "button", class: "walkthrough__close", "aria-label": U.close }, "×");
    const topBar = h("div", { class: "walkthrough__topbar" }, prevTourBtn, prevBtn, nextBtn, nextTourBtn);
    const metaRow = h("div", { class: "walkthrough__meta" }, progressEl, dots);
    const dockEl = h(
      "div",
      { class: "walkthrough__dock" },
      metaRow,
      titleEl,
      bodyEl,
      h("p", { class: "walkthrough__hint" }, U.skipHint)
    );

    const panel = h(
      "div",
      {
        class: "walkthrough",
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "walkthrough-title",
        "aria-hidden": "true",
        hidden: true,
      },
      topBar,
      closeBtn,
      boxHost,
      heroesEl,
      fxCanvas,
      docBtn,
      stepActionBtn,
      posterActionBtn,
      liveLinkBtn,
      sidePanel,
      dockEl
    );

    const startIcon = h("span", { class: "walkthrough__start-icon", "aria-hidden": "true" });
    startIcon.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="8 5 19 12 8 19 8 5"/></svg>';
    const startBtn = h(
      "button",
      { type: "button", class: "walkthrough__start" },
      startIcon,
      h(
        "span",
        { class: "walkthrough__start-text" },
        h(
          "span",
          { class: "walkthrough__start-top" },
          h("span", { class: "walkthrough__start-title" }, U.start),
          h("span", { class: "walkthrough__start-badge" }, fill(U.stepsLabel || "{n} steps", { n: steps.length }))
        ),
        h("span", { class: "walkthrough__start-sub" }, U.startSub || "Interactive 3D visual tour")
      ),
      h("span", { class: "walkthrough__start-arrow", "aria-hidden": "true" }, "→")
    );

    const resizeFx = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const hgt = window.innerHeight;
      fxCanvas.width = Math.floor(w * dpr);
      fxCanvas.height = Math.floor(hgt * dpr);
      fxCanvas.style.width = `${w}px`;
      fxCanvas.style.height = `${hgt}px`;
      const ctx = fxCanvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const hashSeed = (s) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);

    const clearHeroes = () => {
      for (const heroObj of heroes) heroObj.destroy();
      heroes = [];
      heroesEl.replaceChildren();
    };

    const clearVacuumBox = () => {
      vacuumBox?.destroy?.();
      vacuumBox = null;
      boxHost.replaceChildren();
    };

    const applyStage = () => {
      const visual = steps[index].visual;
      const stage = stageFor(artifactId, visual);

      closeSidePanel();
      hoveredDocSrc = null;
      docBtn.classList.remove("is-visible");

      // Full-screen vacuum: clear 2D lattice/circuit overlays so the 3D field owns the view.
      if (engine) engine.overlay = null;

      panel.classList.toggle("walkthrough--black", !!stage.black);

      if (FieldVisuals) {
        FieldVisuals.setPalette(stage.palette || themeOrb || "lattice");
        FieldVisuals.setMood(stage.mood || {});
        const op = stage.vacuumOpacity != null ? stage.vacuumOpacity : 1;
        FieldVisuals.setVacuumOpacity(op);
      }

      clearHeroes();

      // Keep the lattice cube alive across consecutive boxed steps so Next
      // only retunes mood/glitch instead of tearing the WebGL volume down.
      if (stage.vacuumBox && FieldVisuals?.createVacuumBox) {
        const boxMood =
          stage.vacuumBox.mood || { coverage: 0.8, intensity: 1.1, warp: 0.22, solid: 1.8 };
        const palette = stage.palette || "lattice";
        if (vacuumBox) {
          vacuumBox.setGlitch?.(!!stage.vacuumBox.glitch);
          vacuumBox.setFrozen?.(!!stage.vacuumBox.frozen);
          vacuumBox.setZoom?.(stage.vacuumBox.zoom ?? 1);
          vacuumBox.vacuum?.setPalette?.(palette);
          vacuumBox.vacuum?.setMood?.(boxMood);
        } else {
          vacuumBox = FieldVisuals.createVacuumBox({
            glitch: !!stage.vacuumBox.glitch,
            frozen: !!stage.vacuumBox.frozen,
            zoom: stage.vacuumBox.zoom ?? 1,
            palette,
            mood: boxMood,
          });
          boxHost.append(vacuumBox.el);
        }
      } else {
        clearVacuumBox();
      }

      const isPionStep = stage.fx === "lattice-pions" || stage.fx === "lattice-pions-glitch";
      const isPosterStep = artifactId === "lattice-qcd" && visual === "noise-map";
      const isLiveLinkStep = artifactId === "games" && visual === "live-link";
      pionRun.active = false;
      pionRun.elapsed = 0;
      pionRun.count = 0;
      stepActionBtn.hidden = !isPionStep;
      posterActionBtn.hidden = !isPosterStep;
      liveLinkBtn.hidden = !isLiveLinkStep;
      stepActionBtn.classList.remove("is-placed");
      posterActionBtn.classList.remove("is-placed");
      liveLinkBtn.classList.remove("is-placed");
      if (isPionStep) {
        stepActionBtn.textContent = stage.fx === "lattice-pions-glitch" ? "Send pions (low → high momentum)" : "Send pions";
      } else {
        vacuumBox?.setPions?.(null);
      }

      if (FieldVisuals?.createHero) {
        for (const spec of stage.heroes || []) {
          const heroObj = FieldVisuals.createHero({
            palette: spec.palette || stage.palette,
            seed: hashSeed(`${artifactId}:${visual}:${spec.x || "c"}:${spec.size || ""}`),
            sizeCss: spec.size || "min(56vmin, 420px)",
          });
          if (spec.x) heroObj.canvas.style.left = spec.x;
          if (spec.y) heroObj.canvas.style.top = spec.y;
          if (spec.x || spec.y) heroObj.canvas.classList.add("walkthrough__hero--placed");
          heroesEl.append(heroObj.canvas);
          heroes.push(heroObj);
          // Stagger formation
          setTimeout(() => heroObj.reform?.(), 40 + heroes.length * 90);
        }
      }

      fxCanvas.dataset.fx = stage.fx || "";
      fxCanvas.classList.toggle("is-active", !!stage.fx);
    };

    const renderStep = () => {
      const step = steps[index];
      titleEl.textContent = step.title;
      bodyEl.textContent = step.body;
      progressEl.textContent = fill(U.progress, { i: index + 1, n: steps.length });
      // First step: left control is Exit (not a disabled Back).
      const onFirst = index === 0;
      const onLast = index >= steps.length - 1;
      prevBtn.disabled = false;
      prevBtn.textContent = onFirst ? U.exitStep || U.close : U.prev;
      prevBtn.setAttribute("aria-label", onFirst ? U.close : U.prev);
      nextBtn.textContent = onLast ? U.done : U.next;
      if (prevTourBtn) prevTourBtn.hidden = !onFirst;
      if (nextTourBtn) nextTourBtn.hidden = !onLast;
      [...dots.children].forEach((d, i) => {
        d.setAttribute("aria-selected", String(i === index));
        d.classList.toggle("is-active", i === index);
      });
      stepAge = 0;
      applyStage();
      // Pulse heroes when a step lands
      for (const heroObj of heroes) heroObj.pulse?.();
    };

    steps.forEach((_, i) => {
      const dot = h("button", {
        type: "button",
        class: "walkthrough__dot",
        role: "tab",
        "aria-label": fill(U.progress, { i: i + 1, n: steps.length }),
      });
      dot.addEventListener("click", () => {
        index = i;
        renderStep();
      });
      dots.append(dot);
    });

    stepActionBtn.addEventListener("click", () => {
      pionRun.active = true;
      pionRun.elapsed = 0;
      pionRun.count += 1;
      const isMomentum = fxCanvas.dataset.fx === "lattice-pions-glitch";
      stepActionBtn.textContent = isMomentum ? "Replay momentum runs" : "Send pions again";
      Sound?.drop?.(1.1);
    });

    posterActionBtn.addEventListener("click", () => {
      Sound?.drop?.(1.0);
      openSidePanel("assets/lattice-qcd/qcd-poster.png");
    });

    const onPointerMove = (e) => {
      ptrX = e.clientX;
      ptrY = e.clientY;
    };

    const draw = (ts) => {
      if (!open) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const calm = !!(Settings?.reducedMotion || document.documentElement.classList.contains("reduce-motion"));
      stepAge += calm ? dt * 0.35 : dt;
      if (pionRun.active) pionRun.elapsed += calm ? dt * 0.7 : dt;

      const ctx = fxCanvas.getContext("2d");
      const w = window.innerWidth;
      const hgt = window.innerHeight;
      ctx.clearRect(0, 0, w, hgt);
      // Keep 3D stage & box clearance synced to the actual dock and top-bar heights on every resolution
      const dockRect = dockEl.getBoundingClientRect();
      const topRect = topBar.getBoundingClientRect();
      const closeRect = closeBtn.getBoundingClientRect();
      const liveTop = Math.ceil(Math.max(topRect.bottom, closeRect.bottom, 56) + 12);
      const liveBottom = Math.ceil((dockRect.height > 0 ? hgt - dockRect.top : 140) + 14);
      if (stageMetrics.top !== liveTop) {
        stageMetrics.top = liveTop;
        panel.style.setProperty("--wt-top-space", `${liveTop}px`);
      }
      if (stageMetrics.bottom !== liveBottom) {
        stageMetrics.bottom = liveBottom;
        panel.style.setProperty("--wt-dock-space", `${liveBottom}px`);
      }

      activeFrames.length = 0;
      const anchors = {};
      const fxName = fxCanvas.dataset.fx;
      const fx = fxName && FX[fxName];
      if (fx) fx(ctx, w, hgt, (engine?.t || ts / 1000), stepAge, calm, { pionRun, vacuumBox, anchors });

      // Position floating interaction buttons near what they reference in the animation
      const maxY = (dockRect.height > 0 ? dockRect.top : hgt - 160) - 28;
      const minY = Math.max(66, liveTop + 14);
      const placeFloat = (el, pt) => {
        if (el.hidden || !pt || sidePanelOpen) {
          el.classList.remove("is-placed");
          return null;
        }
        const bw = el.offsetWidth || 160;
        const bh = el.offsetHeight || 44;
        const x = clamp(pt.x, bw * 0.5 + 14, w - bw * 0.5 - 14);
        const y = clamp(pt.y, Math.max(minY, bh * 0.5 + 14), Math.max(minY, maxY - bh * 0.5));
        el.style.left = `${x.toFixed(1)}px`;
        el.style.top = `${y.toFixed(1)}px`;
        el.classList.add("is-placed");
        return { x, y, w: bw, h: bh };
      };
      const pionBox = placeFloat(stepActionBtn, anchors.pion);
      const posterBox = placeFloat(posterActionBtn, anchors.poster);
      if (pionBox && posterBox) {
        const overlapX = Math.abs(pionBox.x - posterBox.x) < (pionBox.w + posterBox.w) * 0.5 + 12;
        const overlapY = Math.abs(pionBox.y - posterBox.y) < (pionBox.h + posterBox.h) * 0.5 + 10;
        if (overlapX && overlapY) {
          const altY = clamp(pionBox.y - (pionBox.h + posterBox.h) * 0.5 - 12, minY, maxY);
          posterActionBtn.style.top = `${altY.toFixed(1)}px`;
        }
      }
      placeFloat(liveLinkBtn, anchors.liveLink);

      // Update top-left hover icon button over 3D framed documents
      let hit = null;
      if (activeFrames.length && !sidePanelOpen) {
        const sorted = activeFrames.slice().sort((a, b) => b.z - a.z);
        for (const f of sorted) {
          const nearTL = Math.hypot(ptrX - (f.tl.x + 18), ptrY - (f.tl.y + 18)) <= 32;
          if (pointInQuad(ptrX, ptrY, f.quad) || nearTL) {
            hit = f;
            break;
          }
        }
        if (!hit && (docBtnHovered || docBtnFocused) && hoveredDocSrc) {
          hit = sorted.find((f) => f.src === hoveredDocSrc) || null;
        }
      }
      if (hit) {
        hoveredDocSrc = hit.src;
        const meta = findDocumentMeta(hit.src);
        const bx = clamp(hit.tl.x + 8, 8, w - 48);
        const by = clamp(hit.tl.y + 8, 8, hgt - 48);
        docBtn.style.left = `${bx.toFixed(1)}px`;
        docBtn.style.top = `${by.toFixed(1)}px`;
        docBtn.setAttribute("aria-label", `View ${meta?.title || "document"}`);
        docBtn.title = `View ${meta?.title || "document"}`;
        docBtn.classList.add("is-visible");
      } else {
        hoveredDocSrc = null;
        docBtn.classList.remove("is-visible");
      }

      // Gentle bob for placed heroes
      if (!calm) {
        heroes.forEach((heroObj, i) => {
          const bob = Math.sin(ts / 900 + i * 1.3) * 6;
          heroObj.canvas.style.setProperty("--hero-bob", `${bob}px`);
        });
      }

      raf = requestAnimationFrame(draw);
    };

    const onKey = (e) => {
      if (!open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (sidePanelOpen) closeSidePanel();
        else close();
      } else if (sidePanelOpen) {
        return;
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        if (index === 0) close();
        else go(-1);
      }
    };

    const focusables = () =>
      [...panel.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hidden);

    const onFocusTrap = (e) => {
      if (!open || e.key !== "Tab") return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    function go(delta) {
      const next = index + delta;
      if (next < 0) return;
      if (next >= steps.length) {
        close();
        return;
      }
      index = next;
      renderStep();
    }

    function openTour() {
      if (open) return;
      clearTimeout(closeTimer);
      closeTimer = 0;
      open = true;
      transitioning = false;
      index = 0;
      previousFocus = document.activeElement;
      panel.hidden = false;
      panel.setAttribute("aria-hidden", "false");
      panel.classList.remove("is-open");
      panel.classList.add("is-entering");
      document.body.classList.add("is-walkthrough");
      const root = document.getElementById("scene-root");
      if (root) root.inert = true;
      resizeFx();
      renderStep();
      lastTs = 0;
      raf = requestAnimationFrame(draw);
      window.addEventListener("keydown", onKey);
      window.addEventListener("keydown", onFocusTrap);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("resize", resizeFx);
      Sound?.drop?.(0.95);
      const reduce = !!(Settings?.reducedMotion || document.documentElement.classList.contains("reduce-motion"));
      const finishEnter = () => {
        panel.classList.remove("is-entering");
        panel.classList.add("is-open");
        nextBtn.focus();
      };
      if (reduce) finishEnter();
      else {
        // Double rAF so the entering styles paint before we open.
        requestAnimationFrame(() => requestAnimationFrame(finishEnter));
      }
    }

    function close(opts = {}) {
      if (!open) return;
      clearTimeout(closeTimer);
      closeTimer = 0;
      closeSidePanel();
      const reduce = !!(opts.immediate || Settings?.reducedMotion || document.documentElement.classList.contains("reduce-motion"));
      const finishClose = () => {
        closeTimer = 0;
        open = false;
        transitioning = false;
        panel.hidden = true;
        panel.setAttribute("aria-hidden", "true");
        panel.classList.remove("is-open", "is-entering", "walkthrough--black");
        if (!opts.keepBodyClass) {
          document.body.classList.remove("is-walkthrough");
          const root = document.getElementById("scene-root");
          if (root) root.inert = false;
        }
        cancelAnimationFrame(raf);
        raf = 0;
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("keydown", onFocusTrap);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("resize", resizeFx);
        docBtn.classList.remove("is-visible");
        clearHeroes();
        clearVacuumBox();
        if (engine) engine.overlay = artifactOverlay || null;
        if (FieldVisuals && !opts.keepBodyClass) {
          FieldVisuals.resetMood?.();
          FieldVisuals.setPalette?.(themeOrb || ARTIFACT_PALETTE[artifactId] || "lattice");
          FieldVisuals.setVacuumOpacity?.(1);
        }
        if (!opts.skipFocus) (previousFocus || startBtn).focus?.();
        opts.onDone?.();
      };
      panel.classList.remove("is-open");
      panel.classList.add("is-entering");
      if (reduce) finishClose();
      else closeTimer = setTimeout(finishClose, 320);
    }

    startBtn.addEventListener("click", openTour);
    prevBtn.addEventListener("click", () => {
      if (index === 0) close();
      else go(-1);
    });
    if (prevTourBtn) {
      prevTourBtn.addEventListener("click", () => {
        if (!open || transitioning || !prevArt) return;
        transitioning = true;
        Sound?.drop?.(0.94);
        close({
          skipFocus: true,
          keepBodyClass: true,
          onDone: () => onNextArtifactWalkthrough(prevArt.id),
        });
      });
    }
    nextBtn.addEventListener("click", () => go(1));
    if (nextTourBtn) {
      nextTourBtn.addEventListener("click", () => {
        if (!open || transitioning || !nextArt) return;
        transitioning = true;
        Sound?.drop?.(1.06);
        close({
          skipFocus: true,
          keepBodyClass: true,
          onDone: () => onNextArtifactWalkthrough(nextArt.id),
        });
      });
    }
    closeBtn.addEventListener("click", () => close());

    document.body.append(panel);

    return {
      startButton: startBtn,
      open: openTour,
      close,
      isOpen: () => open,
      destroy() {
        close({ immediate: true, skipFocus: true });
        panel.remove();
      },
    };
  }

  return { create };
})();
