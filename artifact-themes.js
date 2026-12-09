/* =====================================================================
   artifact-themes.js — themed field overlays for artifact pages.
   Loaded before main.js; main.js calls ArtifactThemes.createOverlay.
   ===================================================================== */

window.ArtifactThemes = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rgba = (c, a) => `rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;

  /* -----------------------------------------------------------------
     Background overlays drawn on the field canvas above the vacuum.
     ----------------------------------------------------------------- */

  function latticeOverlay(ctx, w, h, t, calm) {
    const cols = w < 700 ? 7 : 11;
    const rows = h < 700 ? 5 : 7;
    const padX = w * 0.08;
    const padY = h * 0.12;
    const colors = [
      [248, 113, 113],
      [74, 222, 128],
      [96, 165, 250],
    ];
    const nodes = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const v = j / (rows - 1);
        const sway = calm ? 0 : Math.sin(t * 0.7 + i * 0.6 + j * 0.4) * 4;
        nodes.push({
          x: padX + u * (w - 2 * padX) + sway,
          y: padY + v * (h - 2 * padY) + Math.sin(t * 0.5 + i + j) * (calm ? 0 : 3),
          c: colors[(i + j) % 3],
        });
      }
    }
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.6;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = nodes[j * cols + i];
        const right = i + 1 < cols ? nodes[j * cols + i + 1] : null;
        const down = j + 1 < rows ? nodes[(j + 1) * cols + i] : null;
        for (const b of [right, down]) {
          if (!b) continue;
          const pulse = calm ? 0.35 : 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 0.8 + j));
          const snap = !calm && (Math.sin(t * 0.9 + i * 1.7 + j * 2.1) > 0.92);
          ctx.strokeStyle = rgba([180, 140, 220], snap ? 0.08 : pulse);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          if (snap) {
            const mx = (a.x + b.x) / 2 + Math.sin(t + i) * 10;
            const my = (a.y + b.y) / 2 + Math.cos(t + j) * 8;
            ctx.quadraticCurveTo(mx, my, b.x, b.y);
          } else ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
    for (const n of nodes) {
      ctx.fillStyle = rgba(n.c, 0.55);
      ctx.beginPath();
      ctx.arc(n.x, n.y, 3.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(n.c, 0.18);
      ctx.beginPath();
      ctx.arc(n.x, n.y, 8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function circuitOverlay(ctx, w, h, t, calm) {
    const wires = 5;
    const y0 = h * 0.22;
    const y1 = h * 0.78;
    ctx.save();
    ctx.globalAlpha = 0.65;
    for (let i = 0; i < wires; i++) {
      const y = lerp(y0, y1, i / (wires - 1));
      ctx.strokeStyle = rgba([251, 191, 36], 0.35);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, y);
      ctx.lineTo(w * 0.92, y);
      ctx.stroke();
      if (!calm) {
        const px = ((t * 80 + i * 90) % (w * 0.84)) + w * 0.08;
        ctx.fillStyle = rgba([253, 230, 138], 0.85);
        ctx.beginPath();
        ctx.arc(px, y, 3.5, 0, TAU);
        ctx.fill();
      }
    }
    // A few Toffoli / CNOT glyphs
    const gates = [
      { x: 0.28, c: [1, 2, 3] },
      { x: 0.48, c: [0, 2] },
      { x: 0.68, c: [2, 3, 4] },
    ];
    for (const g of gates) {
      const x = w * g.x;
      const ys = g.c.map((i) => lerp(y0, y1, i / (wires - 1)));
      ctx.strokeStyle = rgba([251, 191, 36], 0.55);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, ys[0]);
      ctx.lineTo(x, ys[ys.length - 1]);
      ctx.stroke();
      ys.forEach((y, k) => {
        if (k < ys.length - 1) {
          ctx.fillStyle = rgba([251, 191, 36], 0.8);
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, TAU);
          ctx.fill();
        } else {
          ctx.strokeStyle = rgba([253, 230, 138], 0.9);
          ctx.beginPath();
          ctx.arc(x, y, 7, 0, TAU);
          ctx.moveTo(x - 7, y);
          ctx.lineTo(x + 7, y);
          ctx.moveTo(x, y - 7);
          ctx.lineTo(x, y + 7);
          ctx.stroke();
        }
      });
    }
    ctx.restore();
  }

  function fireOverlay(ctx, w, h, t, calm) {
    ctx.save();
    // Terrain bands
    for (let i = 0; i < 6; i++) {
      const y = h * (0.35 + i * 0.08);
      ctx.fillStyle = rgba([60, 40, 28], 0.18 - i * 0.02);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 24) {
        const n = Math.sin(x * 0.01 + i) * 12 + Math.sin(x * 0.03 + t * 0.2 + i) * (calm ? 2 : 6);
        ctx.lineTo(x, y + n);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.fill();
    }
    // Satellite scan line
    const sx = ((t * (calm ? 20 : 55)) % (w + 80)) - 40;
    const grad = ctx.createLinearGradient(sx - 40, 0, sx + 40, 0);
    grad.addColorStop(0, "rgba(251,146,60,0)");
    grad.addColorStop(0.5, "rgba(251,146,60,0.28)");
    grad.addColorStop(1, "rgba(251,146,60,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(sx - 40, 0, 80, h);
    // Hot pixels
    const fires = [
      [0.22, 0.62],
      [0.41, 0.55],
      [0.63, 0.68],
      [0.78, 0.58],
      [0.35, 0.72],
    ];
    for (let i = 0; i < fires.length; i++) {
      const [u, v] = fires[i];
      const flare = calm ? 0.5 : 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
      const near = Math.abs(sx / w - u) < 0.08 ? 1.4 : 1;
      const x = u * w;
      const y = v * h;
      ctx.fillStyle = rgba([251, 146, 60], 0.55 * flare * near);
      ctx.beginPath();
      ctx.arc(x, y, 4 * near, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba([248, 113, 113], 0.25 * flare * near);
      ctx.beginPath();
      ctx.arc(x, y, 12 * near, 0, TAU);
      ctx.fill();
    }
    // Tiny circuit badge
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = rgba([253, 224, 71], 0.7);
    ctx.lineWidth = 1.2;
    const cx = w * 0.85;
    const cy = h * 0.18;
    for (let i = 0; i < 3; i++) {
      const y = cy + i * 14;
      ctx.beginPath();
      ctx.moveTo(cx - 28, y);
      ctx.lineTo(cx + 28, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + 28);
    ctx.stroke();
    ctx.restore();
  }

  function limddOverlay(ctx, w, h, t, calm) {
    const levels = [
      [{ x: 0.5, y: 0.18 }],
      [
        { x: 0.32, y: 0.38 },
        { x: 0.68, y: 0.38 },
      ],
      [
        { x: 0.2, y: 0.58 },
        { x: 0.4, y: 0.58 },
        { x: 0.6, y: 0.58 },
        { x: 0.8, y: 0.58 },
      ],
      [
        { x: 0.15, y: 0.78 },
        { x: 0.35, y: 0.78 },
        { x: 0.55, y: 0.78 },
        { x: 0.75, y: 0.78 },
      ],
    ];
    const mergePulse = calm ? 0 : 0.5 + 0.5 * Math.sin(t * 1.3);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = rgba([52, 211, 153], 0.45);
    ctx.lineWidth = 1.4;
    for (let L = 0; L < levels.length - 1; L++) {
      for (let i = 0; i < levels[L].length; i++) {
        const a = levels[L][i];
        const left = levels[L + 1][i * 2];
        const right = levels[L + 1][i * 2 + 1];
        for (const b of [left, right]) {
          if (!b) continue;
          ctx.beginPath();
          ctx.moveTo(a.x * w, a.y * h);
          ctx.lineTo(b.x * w, b.y * h);
          ctx.stroke();
        }
      }
    }
    // Occasional merge highlight between sibling leaves
    if (mergePulse > 0.7) {
      ctx.strokeStyle = rgba([190, 242, 100], 0.55);
      ctx.beginPath();
      ctx.moveTo(0.35 * w, 0.78 * h);
      ctx.lineTo(0.55 * w, 0.78 * h);
      ctx.stroke();
    }
    for (const level of levels) {
      for (const n of level) {
        ctx.fillStyle = rgba([52, 211, 153], 0.7);
        ctx.beginPath();
        ctx.arc(n.x * w, n.y * h, 5, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function cardsOverlay(ctx, w, h, t, calm) {
    const cards = [
      { x: 0.18, y: 0.35, rot: -0.25, kind: "tiki" },
      { x: 0.38, y: 0.55, rot: 0.15, kind: "golf" },
      { x: 0.62, y: 0.4, rot: -0.1, kind: "tiki" },
      { x: 0.8, y: 0.58, rot: 0.28, kind: "golf" },
      { x: 0.5, y: 0.28, rot: 0.05, kind: "tiki" },
    ];
    ctx.save();
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const bob = calm ? 0 : Math.sin(t * 1.1 + i) * 8;
      const flip = calm ? 1 : 0.85 + 0.15 * Math.sin(t * 0.8 + i * 1.3);
      const cw = 54 * flip;
      const ch = 76;
      ctx.save();
      ctx.translate(c.x * w, c.y * h + bob);
      ctx.rotate(c.rot + (calm ? 0 : Math.sin(t * 0.4 + i) * 0.05));
      ctx.fillStyle = rgba(c.kind === "tiki" ? [45, 212, 191] : [251, 146, 60], 0.22);
      ctx.strokeStyle = rgba(c.kind === "tiki" ? [45, 212, 191] : [251, 146, 60], 0.55);
      ctx.lineWidth = 1.5;
      roundRect(ctx, -cw / 2, -ch / 2, cw, ch, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba([255, 245, 235], 0.55);
      ctx.font = "16px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.kind === "tiki" ? "◈" : "⛳", 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  const OVERLAYS = {
    "lattice-qcd": latticeOverlay,
    "quantum-multiplication": circuitOverlay,
    qfirenet: fireOverlay,
    limdd: limddOverlay,
    games: cardsOverlay,
  };

  function createOverlay(id) {
    const draw = OVERLAYS[id];
    if (!draw) return null;
    return (ctx, w, h, t) => {
      const calm = !!(window.SITE && document.documentElement.classList.contains("reduce-motion"));
      // Settings live in main.js; fall back to the class the toggle sets.
      draw(ctx, w, h, t, calm);
    };
  }

  return { createOverlay };
})();
