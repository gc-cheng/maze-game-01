// Labyrinth generation for The Cartographer's Descent.
//
// A maze is a grid of cells. Each cell knows which of its four walls stand.
// Generation is a recursive backtracker (deep, winding corridors) followed by
// "braiding": a few dead-end walls are knocked through so the chart has loops
// and route choices instead of one forced path. On top of the carved maze we
// hang the furniture of an expedition: brass keys behind locked gates on the
// true route, ink-trap tiles in the side passages, and surveyor's relics
// tucked into far dead ends for cartographers who chart the whole sheet.

import { Random, hashSeed } from './rng.js';

export const DIR = {
  N: { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  E: { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  S: { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  W: { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
};
export const DIRS = [DIR.N, DIR.E, DIR.S, DIR.W];

export const SIZES = [
  { id: 'survey', name: 'Survey', cols: 17, rows: 13, gates: 1, par: 75 },
  { id: 'expedition', name: 'Expedition', cols: 25, rows: 17, gates: 2, par: 150 },
  { id: 'descent', name: 'The Descent', cols: 35, rows: 23, gates: 3, par: 300 },
];

export function sizeById(id) {
  return SIZES.find((s) => s.id === id) ?? SIZES[1];
}

const key = (x, y) => `${x},${y}`;
const edgeKey = (x, y, dir) => {
  // One canonical name per shared edge, whichever side asks.
  if (dir === DIR.E) return `v${x + 1},${y}`;
  if (dir === DIR.W) return `v${x},${y}`;
  if (dir === DIR.S) return `h${x},${y + 1}`;
  return `h${x},${y}`;
};

export class Maze {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.cells = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        this.cells.push({ x, y, walls: { n: true, e: true, s: true, w: true } });
      }
    }
    this.start = { x: 0, y: 0 };
    this.exit = { x: cols - 1, y: rows - 1 };
    this.gates = new Map(); // edgeKey -> {x, y, dir, open}
    this.keys = new Map(); // cellKey -> {x, y, taken}
    this.traps = new Map(); // cellKey -> {x, y, sprung}
    this.relics = new Map(); // cellKey -> {x, y, taken}
    this.solution = [];
  }

  cell(x, y) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return null;
    return this.cells[y * this.cols + x];
  }

  /** Is there a standing wall (or a shut gate) between (x,y) and its neighbour?
   *  `withKey` says the walker carries a brass key, so a shut gate counts as
   *  passable (it will be unlocked on the way through). */
  blocked(x, y, dir, withKey = false) {
    const c = this.cell(x, y);
    if (!c || c.walls[dir.wall]) return true;
    const gate = this.gates.get(edgeKey(x, y, dir));
    if (gate && !gate.open && !withKey) return true;
    return false;
  }

  gateAt(x, y, dir) {
    return this.gates.get(edgeKey(x, y, dir)) ?? null;
  }

  /** Breadth-first distances from (sx, sy). Locked gates block unless withKey. */
  distances(sx, sy, withKey = false) {
    const dist = new Map([[key(sx, sy), 0]]);
    const queue = [{ x: sx, y: sy }];
    for (let head = 0; head < queue.length; head++) {
      const { x, y } = queue[head];
      const d = dist.get(key(x, y));
      for (const dir of DIRS) {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (!this.cell(nx, ny) || dist.has(key(nx, ny))) continue;
        if (this.blocked(x, y, dir, withKey)) continue;
        dist.set(key(nx, ny), d + 1);
        queue.push({ x: nx, y: ny });
      }
    }
    return dist;
  }

  /** Shortest path from (sx, sy) to (tx, ty) as a list of cells, or null. */
  path(sx, sy, tx, ty, withKey = false) {
    if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
    const prev = new Map([[key(sx, sy), null]]);
    const queue = [{ x: sx, y: sy }];
    for (let head = 0; head < queue.length; head++) {
      const { x, y } = queue[head];
      for (const dir of DIRS) {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (!this.cell(nx, ny) || prev.has(key(nx, ny))) continue;
        if (this.blocked(x, y, dir, withKey)) continue;
        prev.set(key(nx, ny), { x, y });
        if (nx === tx && ny === ty) {
          const out = [{ x: nx, y: ny }];
          let cur = prev.get(key(nx, ny));
          while (cur) {
            out.push(cur);
            cur = prev.get(key(cur.x, cur.y));
          }
          return out.reverse();
        }
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  /** Cells reachable within `radius` steps through open passages — the
   *  lantern's throw. Walls stop the light, so sight bends around corners
   *  exactly as far as the passages carry it. */
  litCells(x, y, radius) {
    const seen = new Map([[key(x, y), 0]]);
    const queue = [{ x, y }];
    for (let head = 0; head < queue.length; head++) {
      const cur = queue[head];
      const d = seen.get(key(cur.x, cur.y));
      if (d >= radius) continue;
      for (const dir of DIRS) {
        const nx = cur.x + dir.dx;
        const ny = cur.y + dir.dy;
        if (!this.cell(nx, ny) || seen.has(key(nx, ny))) continue;
        if (this.blocked(cur.x, cur.y, dir, true)) continue; // light slips under gates
        seen.set(key(nx, ny), d + 1);
        queue.push({ x: nx, y: ny });
      }
    }
    return seen;
  }

  deadEnds() {
    return this.cells.filter((c) => {
      const open = DIRS.filter((d) => !c.walls[d.wall]).length;
      return open === 1;
    });
  }
}

/** Carve the maze itself: recursive backtracker, then braiding. */
function carve(maze, rng) {
  const visited = new Set([key(maze.start.x, maze.start.y)]);
  const stack = [{ ...maze.start }];
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      return maze.cell(nx, ny) && !visited.has(key(nx, ny));
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    // Bias toward continuing straight: long corridors read better on a chart
    // and make the lantern view feel like real passages.
    const dir = rng.pick(options);
    const nx = cur.x + dir.dx;
    const ny = cur.y + dir.dy;
    maze.cell(cur.x, cur.y).walls[dir.wall] = false;
    maze.cell(nx, ny).walls[dir.opposite] = false;
    visited.add(key(nx, ny));
    stack.push({ x: nx, y: ny });
  }

  // Braiding: knock through a wall at some dead ends to create loops.
  for (const c of maze.deadEnds()) {
    if (!rng.chance(0.35)) continue;
    const options = DIRS.filter((dir) => {
      const n = maze.cell(c.x + dir.dx, c.y + dir.dy);
      return n && c.walls[dir.wall];
    });
    if (options.length === 0) continue;
    const dir = rng.pick(options);
    c.walls[dir.wall] = false;
    maze.cell(c.x + dir.dx, c.y + dir.dy).walls[dir.opposite] = false;
  }
}

/** Hang gates on the true route and hide each key where it can be reached
 *  before its gate: key i lives in the region reachable from the start with
 *  gates i..end shut (earlier gates may be opened on the way). */
function placeGatesAndKeys(maze, rng, gateCount) {
  const solution = maze.path(maze.start.x, maze.start.y, maze.exit.x, maze.exit.y, true);
  maze.solution = solution;
  if (gateCount <= 0 || solution.length < 12) return;

  const gateEdges = [];
  for (let i = 0; i < gateCount; i++) {
    const frac = (i + 1) / (gateCount + 1);
    let idx = Math.floor(solution.length * frac);
    // Nudge to a spot not already gated and not beside start/exit.
    while (idx < solution.length - 3 && gateEdges.some((g) => Math.abs(g.idx - idx) < 4)) idx++;
    if (idx >= solution.length - 2) continue;
    const a = solution[idx];
    const b = solution[idx + 1];
    const dir = DIRS.find((d) => a.x + d.dx === b.x && a.y + d.dy === b.y);
    const ek = edgeKey(a.x, a.y, dir);
    maze.gates.set(ek, { x: a.x, y: a.y, dir, open: false, edge: ek });
    gateEdges.push({ idx, edge: ek });
  }

  // Keys, last gate first so each region computation sees the later gates shut.
  const deadEnds = maze.deadEnds().filter(
    (c) => !(c.x === maze.start.x && c.y === maze.start.y) && !(c.x === maze.exit.x && c.y === maze.exit.y),
  );
  const onSolution = new Set(solution.map((c) => key(c.x, c.y)));
  for (let gi = gateEdges.length - 1; gi >= 0; gi--) {
    // Region reachable with gates gi..end shut, earlier gates open.
    const saved = [...maze.gates.values()].map((g) => g.open);
    [...maze.gates.values()].forEach((g, i) => { g.open = i < gi; });
    const reach = maze.distances(maze.start.x, maze.start.y, false);
    [...maze.gates.values()].forEach((g, i) => { g.open = saved[i]; });

    const candidates = deadEnds.filter(
      (c) => reach.has(key(c.x, c.y)) && !maze.keys.has(key(c.x, c.y)) && !onSolution.has(key(c.x, c.y)),
    );
    const pool = candidates.length > 0
      ? candidates
      : maze.cells.filter(
          (c) => reach.has(key(c.x, c.y)) && !maze.keys.has(key(c.x, c.y)) &&
            !onSolution.has(key(c.x, c.y)) && !(c.x === maze.start.x && c.y === maze.start.y),
        );
    if (pool.length === 0) continue;
    // Prefer a key a decent walk from the start, so finding it is a detour.
    pool.sort((a, b) => (reach.get(key(b.x, b.y)) ?? 0) - (reach.get(key(a.x, a.y)) ?? 0));
    const choice = rng.pick(pool.slice(0, Math.max(1, Math.floor(pool.length / 3))));
    maze.keys.set(key(choice.x, choice.y), { x: choice.x, y: choice.y, taken: false });
  }

  // A gate whose key could not be placed would soft-lock the chart: open it.
  if (maze.keys.size < maze.gates.size) {
    let spare = maze.gates.size - maze.keys.size;
    for (const gate of maze.gates.values()) {
      if (spare <= 0) break;
      gate.open = true;
      spare--;
    }
  }
}

/** Ink traps in the side passages and relics in the far dead ends. Neither
 *  sits on the true route: the careful cartographer is never forced onto a
 *  trap, and relics reward charting beyond the way out. */
function placeTrapsAndRelics(maze, rng) {
  const onSolution = new Set(maze.solution.map((c) => key(c.x, c.y)));
  const dist = maze.distances(maze.start.x, maze.start.y, true);
  const free = (c) =>
    !onSolution.has(key(c.x, c.y)) &&
    !maze.keys.has(key(c.x, c.y)) &&
    !(c.x === maze.start.x && c.y === maze.start.y) &&
    !(c.x === maze.exit.x && c.y === maze.exit.y);

  const trapTarget = Math.round(maze.cols * maze.rows * 0.016);
  const trapPool = rng.shuffle(maze.cells.filter((c) => free(c) && (dist.get(key(c.x, c.y)) ?? 0) > 4));
  for (const c of trapPool.slice(0, trapTarget)) {
    maze.traps.set(key(c.x, c.y), { x: c.x, y: c.y, sprung: false });
  }

  const relicTarget = Math.max(3, Math.round(maze.cols / 6));
  const relicPool = maze.deadEnds()
    .filter((c) => free(c) && !maze.traps.has(key(c.x, c.y)))
    .sort((a, b) => (dist.get(key(b.x, b.y)) ?? 0) - (dist.get(key(a.x, a.y)) ?? 0));
  for (const c of relicPool.slice(0, relicTarget)) {
    maze.relics.set(key(c.x, c.y), { x: c.x, y: c.y, taken: false });
  }
}

/** Grow a complete chart: maze + gates + keys + traps + relics. */
export function generateMaze(sizeId, seedWord) {
  const size = sizeById(sizeId);
  const rng = new Random(hashSeed(`${sizeId}:${seedWord}`));
  const maze = new Maze(size.cols, size.rows);
  carve(maze, rng);
  placeGatesAndKeys(maze, rng, size.gates);
  placeTrapsAndRelics(maze, rng);
  maze.size = size;
  maze.seedWord = seedWord;
  return maze;
}
