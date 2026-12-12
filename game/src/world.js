// Maze generation and route-finding for the three depths of the atrium.
import { makeRandom } from "./random.js";

export const DEPTHS = [
  {
    name: "Depth I — Verdigris Atrium",
    cols: 25, rows: 19, shards: 3, sentries: 1, flares: 3, braid: 0.16,
    palette: {
      floorA: "#1d3a3a", floorB: "#183231", wallTop: "#3f7d72", wallFace: "#26534c",
      wallEdge: "#79b8a4", accent: "#ffd166", glow: "rgba(255, 190, 90, 0.55)",
      decor: "#57c98b", panel: "#10262a",
    },
  },
  {
    name: "Depth II — Ember Vault",
    cols: 31, rows: 23, shards: 4, sentries: 2, flares: 3, braid: 0.12,
    palette: {
      floorA: "#3a2a26", floorB: "#31221f", wallTop: "#8a5a3b", wallFace: "#5d3a26",
      wallEdge: "#d99a5b", accent: "#ffb703", glow: "rgba(255, 150, 60, 0.55)",
      decor: "#ff7b54", panel: "#2a1a16",
    },
  },
  {
    name: "Depth III — Violet Observatory",
    cols: 37, rows: 27, shards: 5, sentries: 3, flares: 4, braid: 0.09,
    palette: {
      floorA: "#2b2745", floorB: "#241f3b", wallTop: "#5d5496", wallFace: "#3d3768",
      wallEdge: "#a79bde", accent: "#ffe08a", glow: "rgba(190, 160, 255, 0.5)",
      decor: "#7be0d3", panel: "#1d1933",
    },
  },
];

const DIRS = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
];

export function key(x, y) { return x + "," + y; }

// Recursive-backtracker maze, then a few walls knocked through ("braiding")
// so a wrong turn can loop back instead of always dead-ending.
export function generateMaze(depthIndex, seed) {
  const spec = DEPTHS[depthIndex];
  const rng = makeRandom(seed * 7919 + depthIndex * 104729 + 17);
  const { cols, rows } = spec;
  const walls = new Uint8Array(cols * rows).fill(1);
  const at = (x, y) => y * cols + x;
  const stack = [{ x: 1, y: 1 }];
  walls[at(1, 1)] = 0;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cell.x + d.x * 2, y: cell.y + d.y * 2, wx: cell.x + d.x, wy: cell.y + d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && walls[at(c.x, c.y)] === 1);
    if (!options.length) { stack.pop(); continue; }
    const next = rng.pick(options);
    walls[at(next.wx, next.wy)] = 0;
    walls[at(next.x, next.y)] = 0;
    stack.push({ x: next.x, y: next.y });
  }
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (!walls[at(x, y)]) continue;
      const horizontal = !walls[at(x - 1, y)] && !walls[at(x + 1, y)];
      const vertical = !walls[at(x, y - 1)] && !walls[at(x, y + 1)];
      if ((horizontal || vertical) && rng.chance(spec.braid)) walls[at(x, y)] = 0;
    }
  }

  const start = { x: 1, y: 1 };
  const distances = floodDistances(walls, cols, rows, start);
  // The gate stands at the far end of the longest walk from the door.
  let gate = { x: cols - 2, y: rows - 2 };
  let farthest = -1;
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (distances[at(x, y)] > farthest) { farthest = distances[at(x, y)]; gate = { x, y }; }
    }
  }
  // Shards hide in dead ends far from the start and far from each other,
  // so collecting them forces real detours off the direct route.
  const deadEnds = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (walls[at(x, y)] || (x === gate.x && y === gate.y)) continue;
      const open = DIRS.filter((d) => !walls[at(x + d.x, y + d.y)]).length;
      if (open === 1 && distances[at(x, y)] > 8) deadEnds.push({ x, y, d: distances[at(x, y)] });
    }
  }
  const shards = [];
  const candidates = rng.shuffle(deadEnds).sort((a, b) => b.d - a.d);
  for (const candidate of candidates) {
    if (shards.length >= spec.shards) break;
    if (shards.every((s) => Math.abs(s.x - candidate.x) + Math.abs(s.y - candidate.y) > 7)) {
      shards.push({ x: candidate.x, y: candidate.y, taken: false });
    }
  }
  while (shards.length < spec.shards) {
    const x = 1 + rng.int(cols - 2);
    const y = 1 + rng.int(rows - 2);
    if (!walls[at(x, y)] && !(x === gate.x && y === gate.y)
        && shards.every((s) => s.x !== x || s.y !== y)) {
      shards.push({ x, y, taken: false });
    }
  }
  const sentrySpawns = [];
  const farCells = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (!walls[at(x, y)] && distances[at(x, y)] > farthest * 0.45) farCells.push({ x, y });
    }
  }
  for (const cell of rng.shuffle(farCells)) {
    if (sentrySpawns.length >= spec.sentries) break;
    if (sentrySpawns.every((s) => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) > 8)) {
      sentrySpawns.push(cell);
    }
  }
  return { spec, cols, rows, walls, start, gate, shards, sentrySpawns, seed, depthIndex };
}

export function isWall(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return true;
  return maze.walls[y * maze.cols + x] === 1;
}

export function floodDistances(walls, cols, rows, from) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [from];
  dist[from.y * cols + from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (walls[ny * cols + nx] || dist[ny * cols + nx] !== -1) continue;
      dist[ny * cols + nx] = dist[cell.y * cols + cell.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Breadth-first route between two floor cells; powers click-to-walk and sentries.
export function findPath(maze, from, to) {
  if (isWall(maze, to.x, to.y)) return null;
  const cameFrom = new Map();
  const queue = [from];
  cameFrom.set(key(from.x, from.y), null);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === to.x && cell.y === to.y) break;
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (isWall(maze, nx, ny) || cameFrom.has(key(nx, ny))) continue;
      cameFrom.set(key(nx, ny), cell);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!cameFrom.has(key(to.x, to.y))) return null;
  const path = [];
  let cursor = to;
  while (cursor) {
    path.push(cursor);
    cursor = cameFrom.get(key(cursor.x, cursor.y));
  }
  return path.reverse();
}

export function solutionLength(maze) {
  const path = findPath(maze, maze.start, maze.gate);
  return path ? path.length - 1 : 0;
}
