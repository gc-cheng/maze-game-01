// Rendering for The Cartographer's Descent: an ink-and-parchment chart that
// inks itself in as the lantern moves. Explored passages are drawn in sepia
// ink on aged paper; the uncharted sheet stays near-black, hatched like the
// empty quarters of an old map. Walls are stroked with a deterministic
// hand-drawn wobble, so the chart looks penned, never printed.

import { DIRS } from './maze.js';
import { Random, hashSeed } from './rng.js';

export const PALETTE = {
  parchment: '#e9d6a7',
  parchmentDeep: '#dec28c',
  parchmentLight: '#f2e3ba',
  ink: '#2e2115',
  inkSoft: 'rgba(46,33,21,0.55)',
  uncharted: '#17120e',
  unchartedHatch: 'rgba(233,214,167,0.05)',
  gold: '#d9a441',
  brass: '#c9962e',
  cloak: '#8e3b2f',
  cloakDark: '#6e2b21',
  cream: '#f6ecd2',
  teal: '#2e7d74',
  trapRed: '#a63d2f',
  blot: '#262233',
};

/** Stable pseudo-random in [0,1) from integer coordinates — the wobble of a
 *  given wall must not swim between frames. */
function jitter(x, y, salt) {
  let h = hashSeed(`${x}:${y}:${salt}`);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export class Renderer {
  constructor(canvas, minimap) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimap;
    this.mctx = minimap.getContext('2d');
    this.cell = 24;
    this.ox = 0;
    this.oy = 0;
    this.bg = null;
    this.maze = null;
  }

  /** Fit the maze into the canvas box, honouring devicePixelRatio. */
  layout(maze) {
    this.maze = maze;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = this.canvas.getBoundingClientRect();
    const W = Math.max(320, Math.floor(box.width));
    const H = Math.max(320, Math.floor(box.height));
    this.canvas.width = W * dpr;
    this.canvas.height = H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.W = W;
    this.H = H;
    const pad = 26;
    this.cell = Math.floor(Math.min((W - pad * 2) / maze.cols, (H - pad * 2) / maze.rows));
    this.ox = Math.round((W - this.cell * maze.cols) / 2);
    this.oy = Math.round((H - this.cell * maze.rows) / 2);
    this.paintParchment();
  }

  cx(x) { return this.ox + (x + 0.5) * this.cell; }
  cy(y) { return this.oy + (y + 0.5) * this.cell; }

  /** Which cell is under a canvas pixel? Null outside the chart. */
  cellAt(px, py) {
    const x = Math.floor((px - this.ox) / this.cell);
    const y = Math.floor((py - this.oy) / this.cell);
    if (!this.maze || x < 0 || y < 0 || x >= this.maze.cols || y >= this.maze.rows) return null;
    return { x, y };
  }

  /** The aged sheet itself, painted once per maze: stains, fibres, speckles,
   *  a ruled border and a faded compass rose in the margin. */
  paintParchment() {
    const rng = new Random(hashSeed(`sheet:${this.maze.seedWord}:${this.maze.cols}x${this.maze.rows}`));
    const bg = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    bg.width = this.W * dpr;
    bg.height = this.H * dpr;
    const g = bg.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const grad = g.createRadialGradient(this.W / 2, this.H / 2, 80, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.75);
    grad.addColorStop(0, PALETTE.parchmentLight);
    grad.addColorStop(0.55, PALETTE.parchment);
    grad.addColorStop(1, PALETTE.parchmentDeep);
    g.fillStyle = grad;
    g.fillRect(0, 0, this.W, this.H);

    // Tea-stain blotches.
    for (let i = 0; i < 26; i++) {
      const x = rng.range(0, this.W);
      const y = rng.range(0, this.H);
      const r = rng.range(30, 150);
      const stain = g.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, `rgba(160,116,52,${rng.range(0.03, 0.1)})`);
      stain.addColorStop(1, 'rgba(160,116,52,0)');
      g.fillStyle = stain;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // Fibres and speckle.
    for (let i = 0; i < 2600; i++) {
      const x = rng.range(0, this.W);
      const y = rng.range(0, this.H);
      g.fillStyle = rng.chance(0.5) ? 'rgba(120,86,40,0.10)' : 'rgba(255,248,224,0.12)';
      g.fillRect(x, y, rng.range(0.6, 2.2), rng.range(0.6, 1.4));
    }
    // Faint ruled grid under the chart area.
    g.strokeStyle = 'rgba(120,86,40,0.10)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= this.maze.cols; x++) {
      g.moveTo(this.ox + x * this.cell, this.oy);
      g.lineTo(this.ox + x * this.cell, this.oy + this.maze.rows * this.cell);
    }
    for (let y = 0; y <= this.maze.rows; y++) {
      g.moveTo(this.ox, this.oy + y * this.cell);
      g.lineTo(this.ox + this.maze.cols * this.cell, this.oy + y * this.cell);
    }
    g.stroke();

    // Double-ruled border around the chart, with corner ticks.
    const bx = this.ox - 12;
    const by = this.oy - 12;
    const bw = this.maze.cols * this.cell + 24;
    const bh = this.maze.rows * this.cell + 24;
    g.strokeStyle = PALETTE.inkSoft;
    g.lineWidth = 2;
    g.strokeRect(bx, by, bw, bh);
    g.lineWidth = 0.8;
    g.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);

    this.compassRose(g, this.W - 44, 44, 30, 0.5);
    this.bg = bg;
  }

  compassRose(g, x, y, r, alpha) {
    g.save();
    g.translate(x, y);
    g.globalAlpha = alpha;
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0;
      const len = long ? r : r * 0.55;
      g.save();
      g.rotate((i * Math.PI) / 4);
      g.fillStyle = long ? PALETTE.ink : PALETTE.brass;
      g.beginPath();
      g.moveTo(0, -len);
      g.lineTo(len * 0.14, 0);
      g.lineTo(-len * 0.14, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.fillStyle = PALETTE.gold;
    g.beginPath();
    g.arc(0, 0, r * 0.13, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** One hand-penned wall segment between two grid points. */
  inkLine(g, x1, y1, x2, y2, salt, width) {
    const steps = 4;
    const wob = Math.max(0.7, this.cell * 0.035);
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t + (i > 0 && i < steps ? (jitter(x1 + i, y1, salt) - 0.5) * 2 * wob : 0);
      const py = y1 + (y2 - y1) * t + (i > 0 && i < steps ? (jitter(x1, y1 + i, salt + 7) - 0.5) * 2 * wob : 0);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.lineWidth = width;
    g.stroke();
  }

  draw(state) {
    const { maze, explored, lit, player, trail, hoverPath, now, revealAll, trapFlash } = state;
    const g = this.ctx;
    const cell = this.cell;
    g.clearRect(0, 0, this.W, this.H);
    g.drawImage(this.bg, 0, 0, this.W, this.H);

    const isSeen = (x, y) => revealAll || explored.has(`${x},${y}`);

    // --- Floors: charted parchment vs the black uncharted sheet. ---
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const px = this.ox + x * cell;
        const py = this.oy + y * cell;
        if (!isSeen(x, y)) {
          g.fillStyle = PALETTE.uncharted;
          g.fillRect(px, py, cell + 0.5, cell + 0.5);
          if ((x + y) % 2 === 0) {
            g.strokeStyle = PALETTE.unchartedHatch;
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(px + 2, py + cell - 2);
            g.lineTo(px + cell - 2, py + 2);
            g.stroke();
          }
          continue;
        }
        // Checker tint, warmed by lantern distance.
        const d = lit.get(`${x},${y}`);
        const warm = d === undefined ? 0 : Math.max(0, 1 - d / 6);
        const base = (x + y) % 2 === 0 ? [238, 219, 170] : [230, 207, 152];
        const r = Math.round(base[0] + warm * 17);
        const gg = Math.round(base[1] + warm * 8);
        const b = Math.round(base[2] - warm * 26);
        g.fillStyle = revealAll ? `rgb(${base[0]},${base[1]},${base[2]})` : `rgb(${r},${gg},${b})`;
        g.fillRect(px, py, cell + 0.5, cell + 0.5);
        if (!revealAll && d === undefined) {
          // Charted but out of lantern light: cool shadow over the ink.
          g.fillStyle = 'rgba(38,30,44,0.34)';
          g.fillRect(px, py, cell + 0.5, cell + 0.5);
        }
      }
    }

    // --- The way out: a golden arch. Its glow is marked on every chart,
    //     even through the uncharted dark; the door itself inks in on sight. ---
    this.drawExit(g, maze, isSeen(maze.exit.x, maze.exit.y), now);

    // --- Furniture of the expedition. ---
    for (const trap of maze.traps.values()) {
      if (isSeen(trap.x, trap.y)) this.drawTrap(g, trap);
    }
    for (const relic of maze.relics.values()) {
      if (!relic.taken && isSeen(relic.x, relic.y)) this.drawRelic(g, relic, now);
    }
    for (const k of maze.keys.values()) {
      if (!k.taken && isSeen(k.x, k.y)) this.drawKey(g, k, now);
    }

    // --- Walls, penned where charted. ---
    g.strokeStyle = PALETTE.ink;
    g.lineCap = 'round';
    const wallW = Math.max(2, cell * 0.11);
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (!isSeen(x, y)) continue;
        const c = maze.cell(x, y);
        const px = this.ox + x * cell;
        const py = this.oy + y * cell;
        const dim = !revealAll && !lit.has(`${x},${y}`);
        g.globalAlpha = dim ? 0.72 : 1;
        if (c.walls.n) this.inkLine(g, px, py, px + cell, py, 11, wallW);
        if (c.walls.w) this.inkLine(g, px, py, px, py + cell, 23, wallW);
        if (x === maze.cols - 1 && c.walls.e) this.inkLine(g, px + cell, py, px + cell, py + cell, 37, wallW);
        if (y === maze.rows - 1 && c.walls.s) this.inkLine(g, px, py + cell, px + cell, py + cell, 41, wallW);
      }
    }
    g.globalAlpha = 1;

    // --- Gates across their passages. ---
    for (const gate of maze.gates.values()) {
      const nx = gate.x + gate.dir.dx;
      const ny = gate.y + gate.dir.dy;
      if (isSeen(gate.x, gate.y) || isSeen(nx, ny)) this.drawGate(g, gate);
    }

    // --- The route so far, dotted in red ink; bold on the finished chart. ---
    if (trail.length > 1) {
      g.save();
      g.strokeStyle = revealAll ? 'rgba(142,59,47,0.9)' : 'rgba(142,59,47,0.4)';
      g.lineWidth = revealAll ? Math.max(2.4, cell * 0.13) : Math.max(1.6, cell * 0.08);
      g.setLineDash(revealAll ? [] : [cell * 0.16, cell * 0.14]);
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      trail.forEach((p, i) => {
        const px = this.cx(p.x);
        const py = this.cy(p.y);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.stroke();
      g.restore();
    }

    // --- Click-to-walk preview. ---
    if (hoverPath && hoverPath.length > 1) {
      g.save();
      g.strokeStyle = 'rgba(46,125,116,0.75)';
      g.lineWidth = Math.max(2, cell * 0.1);
      g.setLineDash([cell * 0.22, cell * 0.16]);
      g.lineJoin = 'round';
      g.beginPath();
      hoverPath.forEach((p, i) => {
        const px = this.cx(p.x);
        const py = this.cy(p.y);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.stroke();
      const end = hoverPath[hoverPath.length - 1];
      g.setLineDash([]);
      g.fillStyle = 'rgba(46,125,116,0.9)';
      g.beginPath();
      g.arc(this.cx(end.x), this.cy(end.y), cell * 0.13, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // --- Start mark. ---
    if (isSeen(maze.start.x, maze.start.y)) {
      g.save();
      g.fillStyle = PALETTE.inkSoft;
      g.font = `600 ${Math.max(9, cell * 0.34)}px Georgia, serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('✦', this.cx(maze.start.x), this.cy(maze.start.y) + cell * 0.3);
      g.restore();
    }

    // --- The cartographer, lantern first. ---
    this.drawPlayer(g, player, now);

    // Trap flash: a red ink wash over the whole sheet.
    if (trapFlash > 0) {
      g.fillStyle = `rgba(166,61,47,${0.22 * trapFlash})`;
      g.fillRect(0, 0, this.W, this.H);
    }

    // Soft vignette to seat the chart on the desk.
    const vg = g.createRadialGradient(this.W / 2, this.H / 2, Math.min(this.W, this.H) * 0.42, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.78);
    vg.addColorStop(0, 'rgba(30,20,10,0)');
    vg.addColorStop(1, 'rgba(30,20,10,0.28)');
    g.fillStyle = vg;
    g.fillRect(0, 0, this.W, this.H);
  }

  drawExit(g, maze, seen, now) {
    const cell = this.cell;
    const px = this.ox + maze.exit.x * cell;
    const py = this.oy + maze.exit.y * cell;
    const cx = px + cell / 2;
    const cy = py + cell / 2;
    const pulse = 0.75 + 0.25 * Math.sin(now / 420);
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, cell * 1.5);
    glow.addColorStop(0, `rgba(255,196,84,${(seen ? 0.55 : 0.3) * pulse})`);
    glow.addColorStop(1, 'rgba(255,196,84,0)');
    g.fillStyle = glow;
    g.fillRect(px - cell, py - cell, cell * 3, cell * 3);
    if (!seen) {
      // Only the promise of light in the dark.
      g.save();
      g.fillStyle = `rgba(255,214,120,${0.65 * pulse})`;
      g.font = `${Math.max(11, cell * 0.5)}px Georgia, serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('✧', cx, cy);
      g.restore();
      return;
    }
    // Arched golden door.
    const w = cell * 0.58;
    const h = cell * 0.8;
    g.save();
    g.translate(cx, py + cell * 0.92);
    g.fillStyle = '#8a5a1d';
    g.beginPath();
    g.moveTo(-w / 2 - 2, 0);
    g.lineTo(-w / 2 - 2, -h * 0.62);
    g.arc(0, -h * 0.62, w / 2 + 2, Math.PI, 0);
    g.lineTo(w / 2 + 2, 0);
    g.closePath();
    g.fill();
    const doorGrad = g.createLinearGradient(0, -h, 0, 0);
    doorGrad.addColorStop(0, '#f4c95d');
    doorGrad.addColorStop(1, '#c07f24');
    g.fillStyle = doorGrad;
    g.beginPath();
    g.moveTo(-w / 2, 0);
    g.lineTo(-w / 2, -h * 0.62);
    g.arc(0, -h * 0.62, w / 2, Math.PI, 0);
    g.lineTo(w / 2, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(90,55,10,0.8)';
    g.lineWidth = Math.max(1, cell * 0.045);
    g.beginPath();
    g.moveTo(0, -h * 0.98);
    g.lineTo(0, 0);
    g.stroke();
    g.fillStyle = '#5e3c0e';
    g.beginPath();
    g.arc(-w * 0.14, -h * 0.38, Math.max(1.6, cell * 0.06), 0, Math.PI * 2);
    g.arc(w * 0.14, -h * 0.38, Math.max(1.6, cell * 0.06), 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  drawKey(g, k, now) {
    const cell = this.cell;
    const cx = this.cx(k.x);
    const cy = this.cy(k.y) + Math.sin(now / 380 + k.x) * cell * 0.04;
    const s = cell * 0.3;
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.6);
    g.strokeStyle = PALETTE.brass;
    g.fillStyle = PALETTE.gold;
    g.lineWidth = Math.max(2, cell * 0.09);
    g.beginPath();
    g.arc(-s * 0.55, 0, s * 0.42, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(-s * 0.15, 0);
    g.lineTo(s * 0.85, 0);
    g.stroke();
    g.beginPath();
    g.moveTo(s * 0.55, 0);
    g.lineTo(s * 0.55, s * 0.34);
    g.moveTo(s * 0.85, 0);
    g.lineTo(s * 0.85, s * 0.42);
    g.stroke();
    g.restore();
  }

  drawRelic(g, relic, now) {
    const cell = this.cell;
    const cx = this.cx(relic.x);
    const cy = this.cy(relic.y);
    const r = cell * (0.3 + 0.03 * Math.sin(now / 500 + relic.y));
    g.save();
    g.translate(cx, cy);
    g.rotate(now / 4000);
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * Math.PI) / 2);
      g.fillStyle = i % 2 === 0 ? PALETTE.teal : '#57a89d';
      g.beginPath();
      g.moveTo(0, -r);
      g.lineTo(r * 0.2, 0);
      g.lineTo(-r * 0.2, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.fillStyle = PALETTE.gold;
    g.beginPath();
    g.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  drawTrap(g, trap) {
    const cell = this.cell;
    const cx = this.cx(trap.x);
    const cy = this.cy(trap.y);
    g.save();
    g.translate(cx, cy);
    if (trap.sprung) {
      // The spent blot: a permanent ink stain with drips.
      g.fillStyle = 'rgba(38,34,51,0.75)';
      for (let i = 0; i < 7; i++) {
        const a = jitter(trap.x, trap.y, 60 + i) * Math.PI * 2;
        const d = cell * 0.16 * jitter(trap.x, trap.y, 80 + i);
        g.beginPath();
        g.arc(Math.cos(a) * d, Math.sin(a) * d, cell * (0.1 + 0.12 * jitter(trap.x, trap.y, 90 + i)), 0, Math.PI * 2);
        g.fill();
      }
    } else {
      // A glistening ink pool with three warning spikes.
      g.fillStyle = PALETTE.blot;
      g.beginPath();
      g.ellipse(0, cell * 0.08, cell * 0.34, cell * 0.24, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(190,200,255,0.35)';
      g.beginPath();
      g.ellipse(-cell * 0.1, 0, cell * 0.12, cell * 0.06, -0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = PALETTE.trapRed;
      for (const dx of [-0.16, 0, 0.16]) {
        g.beginPath();
        g.moveTo(cell * dx - cell * 0.06, cell * 0.06);
        g.lineTo(cell * dx, -cell * 0.24);
        g.lineTo(cell * dx + cell * 0.06, cell * 0.06);
        g.closePath();
        g.fill();
      }
    }
    g.restore();
  }

  drawGate(g, gate) {
    const cell = this.cell;
    const x1 = this.ox + gate.x * cell;
    const y1 = this.oy + gate.y * cell;
    const vertical = gate.dir.dx !== 0;
    const ex = vertical ? x1 + (gate.dir.dx > 0 ? cell : 0) : x1;
    const ey = vertical ? y1 : y1 + (gate.dir.dy > 0 ? cell : 0);
    g.save();
    g.translate(ex, ey);
    if (!vertical) g.rotate(Math.PI / 2);
    // Now the gate runs down the local +y axis, thickness along x.
    const bars = 5;
    g.strokeStyle = gate.open ? 'rgba(70,58,44,0.35)' : '#463a2c';
    g.lineWidth = Math.max(1.8, cell * 0.07);
    g.lineCap = 'round';
    for (let i = 0; i < bars; i++) {
      const by = (i / (bars - 1)) * cell;
      g.beginPath();
      g.moveTo(-cell * 0.09, by);
      g.lineTo(cell * 0.09, by);
      g.stroke();
    }
    g.strokeStyle = gate.open ? 'rgba(70,58,44,0.3)' : '#2e2115';
    g.lineWidth = Math.max(2.2, cell * 0.09);
    g.beginPath();
    g.moveTo(0, -2);
    g.lineTo(0, cell + 2);
    g.stroke();
    if (!gate.open) {
      // The brass lock at the centre of the bars.
      g.fillStyle = PALETTE.brass;
      const lw = cell * 0.3;
      const lh = cell * 0.34;
      g.beginPath();
      g.roundRect(-lw / 2, cell / 2 - lh / 2, lw, lh, cell * 0.06);
      g.fill();
      g.strokeStyle = '#7a5514';
      g.lineWidth = Math.max(1.4, cell * 0.05);
      g.beginPath();
      g.arc(0, cell / 2 - lh / 2, lw * 0.3, Math.PI, 0);
      g.stroke();
      g.fillStyle = '#3a2a08';
      g.beginPath();
      g.arc(0, cell / 2 + lh * 0.05, Math.max(1.6, cell * 0.055), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  drawPlayer(g, player, now) {
    const cell = this.cell;
    const px = this.ox + (player.px + 0.5) * cell;
    const py = this.oy + (player.py + 0.5) * cell;
    // Lantern light spilling over the chart.
    const flicker = 1 + 0.05 * Math.sin(now / 130) + 0.03 * Math.sin(now / 47);
    const glow = g.createRadialGradient(px, py, 0, px, py, cell * 3.4 * flicker);
    glow.addColorStop(0, 'rgba(255,205,110,0.34)');
    glow.addColorStop(0.55, 'rgba(255,180,80,0.14)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(px, py, cell * 3.4 * flicker, 0, Math.PI * 2);
    g.fill();

    const bob = player.moving ? Math.abs(Math.sin(now / 90)) * cell * 0.045 : 0;
    g.save();
    g.translate(px, py - bob);
    // Shadow.
    g.fillStyle = 'rgba(30,20,10,0.3)';
    g.beginPath();
    g.ellipse(0, cell * 0.3 + bob, cell * 0.26, cell * 0.1, 0, 0, Math.PI * 2);
    g.fill();
    // Cloak.
    const r = cell * 0.31;
    const cloakGrad = g.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.2, 0, 0, r * 1.25);
    cloakGrad.addColorStop(0, '#a84a3a');
    cloakGrad.addColorStop(1, PALETTE.cloakDark);
    g.fillStyle = cloakGrad;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(60,25,18,0.85)';
    g.lineWidth = Math.max(1.2, cell * 0.04);
    g.stroke();
    // Hood and face, turned toward the facing direction.
    const fx = player.facing.dx * r * 0.34;
    const fy = player.facing.dy * r * 0.34;
    g.fillStyle = PALETTE.cream;
    g.beginPath();
    g.arc(fx, fy - r * 0.08, r * 0.52, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PALETTE.cloakDark;
    g.beginPath();
    g.arc(fx, fy - r * 0.3, r * 0.52, Math.PI * 1.05, Math.PI * 1.95);
    g.fill();
    // Satchel strap.
    g.strokeStyle = 'rgba(246,236,210,0.75)';
    g.lineWidth = Math.max(1.4, cell * 0.055);
    g.beginPath();
    g.moveTo(-r * 0.7, r * 0.55);
    g.lineTo(r * 0.55, -r * 0.35);
    g.stroke();
    // The lantern itself, swung to the side.
    const lx = r * 0.95;
    const ly = r * 0.35 + Math.sin(now / 300) * r * 0.08;
    g.fillStyle = '#3a2c1e';
    g.beginPath();
    g.roundRect(lx - r * 0.22, ly - r * 0.3, r * 0.44, r * 0.6, r * 0.1);
    g.fill();
    g.fillStyle = `rgba(255,214,120,${0.85 + 0.15 * Math.sin(now / 110)})`;
    g.beginPath();
    g.roundRect(lx - r * 0.13, ly - r * 0.18, r * 0.26, r * 0.36, r * 0.06);
    g.fill();
    g.restore();
  }

  /** The pocket chart in the sidebar: only what has been inked in. */
  drawMinimap(state) {
    const { maze, explored, player, now, revealAll } = state;
    const g = this.mctx;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = this.minimap.getBoundingClientRect();
    const W = Math.max(80, Math.floor(box.width));
    const H = Math.max(80, Math.floor(box.height));
    if (this.minimap.width !== W * dpr || this.minimap.height !== H * dpr) {
      this.minimap.width = W * dpr;
      this.minimap.height = H * dpr;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#201913';
    g.fillRect(0, 0, W, H);
    const pad = 8;
    const cs = Math.min((W - pad * 2) / maze.cols, (H - pad * 2) / maze.rows);
    const ox = (W - cs * maze.cols) / 2;
    const oy = (H - cs * maze.rows) / 2;
    const seen = (x, y) => revealAll || explored.has(`${x},${y}`);

    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (!seen(x, y)) continue;
        g.fillStyle = 'rgba(233,214,167,0.16)';
        g.fillRect(ox + x * cs, oy + y * cs, cs + 0.5, cs + 0.5);
      }
    }
    g.strokeStyle = 'rgba(233,214,167,0.85)';
    g.lineWidth = Math.max(1, cs * 0.16);
    g.lineCap = 'round';
    g.beginPath();
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (!seen(x, y)) continue;
        const c = maze.cell(x, y);
        const px = ox + x * cs;
        const py = oy + y * cs;
        if (c.walls.n) { g.moveTo(px, py); g.lineTo(px + cs, py); }
        if (c.walls.w) { g.moveTo(px, py); g.lineTo(px, py + cs); }
        if (x === maze.cols - 1 && c.walls.e) { g.moveTo(px + cs, py); g.lineTo(px + cs, py + cs); }
        if (y === maze.rows - 1 && c.walls.s) { g.moveTo(px, py + cs); g.lineTo(px + cs, py + cs); }
      }
    }
    g.stroke();

    // Marks: keys as brass dots, the way out in gold, relics in teal.
    const dot = (x, y, color, r) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(ox + (x + 0.5) * cs, oy + (y + 0.5) * cs, r, 0, Math.PI * 2);
      g.fill();
    };
    for (const k of maze.keys.values()) if (!k.taken && seen(k.x, k.y)) dot(k.x, k.y, PALETTE.gold, Math.max(2, cs * 0.28));
    for (const r of maze.relics.values()) if (!r.taken && seen(r.x, r.y)) dot(r.x, r.y, '#57a89d', Math.max(1.6, cs * 0.22));
    if (seen(maze.exit.x, maze.exit.y)) {
      const pulse = 0.7 + 0.3 * Math.sin(now / 350);
      dot(maze.exit.x, maze.exit.y, `rgba(255,196,84,${pulse})`, Math.max(2.6, cs * 0.4));
    }
    // The cartographer, breathing.
    const pr = Math.max(2.6, cs * 0.36) * (1 + 0.12 * Math.sin(now / 300));
    dot(player.x, player.y, '#e0654f', pr);
    g.strokeStyle = PALETTE.cream;
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(ox + (player.x + 0.5) * cs, oy + (player.y + 0.5) * cs, pr, 0, Math.PI * 2);
    g.stroke();
  }
}

export { DIRS };
