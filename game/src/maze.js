// Maze generation (recursive backtracker + braiding) and BFS pathfinding.
// Each cell carries a wall bitmask: 1=N, 2=E, 4=S, 8=W.
import { makeRng, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4, key: 'up' },
  { dx: 1, dy: 0, bit: 2, opp: 8, key: 'right' },
  { dx: 0, dy: 1, bit: 4, opp: 1, key: 'down' },
  { dx: -1, dy: 0, bit: 8, opp: 2, key: 'left' },
];

export function generateMaze(level, seed) {
  const { cols, rows } = level;
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];
  seen[(rows - 1) * cols] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: knock extra holes so later hedges have loops, shortcuts and traps.
  const holes = Math.floor(cols * rows * level.braid);
  for (let i = 0; i < holes; i++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    const d = DIRS[Math.floor(rng() * 4)];
    walls[y * cols + x] &= ~d.bit;
    walls[(y + d.dy) * cols + x + d.dx] &= ~d.opp;
  }
  return { cols, rows, walls };
}

export function openNeighbours(maze, x, y) {
  const out = [];
  for (const d of DIRS) {
    if (maze.walls[y * maze.cols + x] & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows) out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

// Breadth-first distances from (sx,sy); -1 where unreachable.
export function bfsDistances(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const n of openNeighbours(maze, x, y)) {
      if (dist[n.y * maze.cols + n.x] === -1) {
        dist[n.y * maze.cols + n.x] = dist[y * maze.cols + x] + 1;
        queue.push([n.x, n.y]);
      }
    }
  }
  return dist;
}

// Shortest open path from start to goal as a list of cells (goal last), or null.
export function bfsPath(maze, sx, sy, gx, gy) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[sx, sy]];
  prev[sy * maze.cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === gx && y === gy) break;
    for (const n of openNeighbours(maze, x, y)) {
      if (prev[n.y * maze.cols + n.x] === -2) {
        prev[n.y * maze.cols + n.x] = y * maze.cols + x;
        queue.push([n.x, n.y]);
      }
    }
  }
  if (prev[gy * maze.cols + gx] === -2) return null;
  const path = [];
  let cur = gy * maze.cols + gx;
  while (cur !== -1) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = prev[cur];
  }
  return path.reverse();
}

// Pick spread-out landmark cells: far from start, far from each other, dead ends preferred.
export function pickLandmarks(maze, dist, count, rng, taken) {
  const cells = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const d = dist[y * maze.cols + x];
    if (d < 6 || taken.has(y * maze.cols + x)) continue;
    const degree = openNeighbours(maze, x, y).length;
    cells.push({ x, y, d, dead: degree === 1 ? 1 : 0 });
  }
  shuffle(rng, cells);
  cells.sort((a, b) => (b.dead - a.dead) || (b.d - a.d));
  const picked = [];
  for (const c of cells) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) >= 6)) {
      picked.push(c);
      taken.add(c.y * maze.cols + c.x);
    }
  }
  return picked;
}
