// Game state: one run of one hedge — player, shards, oil, fog, clock, score.
import { LEVELS, OIL_PER_STEP, OIL_PER_DASH, OIL_FLASK, HINT_PENALTY_SEC } from './config.js';
import { generateMaze, bfsDistances, bfsPath, pickLandmarks, DIRS } from './maze.js';
import { makeRng } from './random.js';

export function createRun(levelIndex, seed) {
  const level = LEVELS[levelIndex % LEVELS.length];
  const maze = generateMaze(level, seed);
  const start = { x: 0, y: level.rows - 1 };
  const dist = bfsDistances(maze, start.x, start.y);
  // The exit is the farthest reachable cell from the entrance.
  let exit = start, best = -1;
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    if (dist[y * level.cols + x] > best) { best = dist[y * level.cols + x]; exit = { x, y }; }
  }
  const rng = makeRng(seed ^ 0x9e3779b9);
  const taken = new Set([start.y * level.cols + start.x, exit.y * level.cols + exit.x]);
  const shards = pickLandmarks(maze, dist, level.shards, rng, taken)
    .map((c) => ({ x: c.x, y: c.y, got: false }));
  const flasks = pickLandmarks(maze, dist, level.flasks, rng, taken)
    .map((c) => ({ x: c.x, y: c.y, got: false }));
  const portalCells = pickLandmarks(maze, dist, level.portals * 2, rng, taken);
  const portals = [];
  for (let i = 0; i + 1 < portalCells.length; i += 2) {
    portals.push({ a: portalCells[i], b: portalCells[i + 1] });
  }
  // Par is the greedy shard-gathering route to the gate, with a little slack.
  let parRoute = 0;
  let at = { ...start };
  const pending = [...shards];
  while (pending.length) {
    pending.sort((a, b) =>
      (bfsPath(maze, at.x, at.y, a.x, a.y) || []).length -
      (bfsPath(maze, at.x, at.y, b.x, b.y) || []).length);
    const next = pending.shift();
    parRoute += Math.max(0, (bfsPath(maze, at.x, at.y, next.x, next.y) || []).length - 1);
    at = { x: next.x, y: next.y };
  }
  parRoute += Math.max(0, (bfsPath(maze, at.x, at.y, exit.x, exit.y) || []).length - 1);
  const run = {
    levelIndex, level, maze, start, exit, shards, flasks, portals,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, face: 'right' },
    explored: new Uint8Array(level.cols * level.rows),
    exploredCount: 0,
    steps: 0, par: Math.max(10, Math.round(parRoute * 1.12)),
    oil: level.oil, oilMax: level.oil,
    startedAt: null, elapsedMs: 0, penaltyMs: 0,
    won: false, hintPath: null, hintUntil: 0, portalCooldown: 0,
    events: [],
  };
  revealAround(run, start.x, start.y);
  return run;
}

export function sightRadius(run) {
  // A full lantern sees far; a dying one barely lights your boots.
  const frac = Math.max(0, run.oil) / run.oilMax;
  return 1.6 + (run.level.sight - 1.6) * Math.min(1, frac * 1.6);
}

export function revealAround(run, cx, cy) {
  const r = Math.ceil(sightRadius(run));
  for (let y = Math.max(0, cy - r); y <= Math.min(run.level.rows - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(run.level.cols - 1, cx + r); x++) {
      if (Math.hypot(x - cx, y - cy) <= sightRadius(run) + 0.4) {
        const i = y * run.level.cols + x;
        if (!run.explored[i]) { run.explored[i] = 1; run.exploredCount++; }
      }
    }
  }
}

export function exploredPercent(run) {
  return Math.round((100 * run.exploredCount) / (run.level.cols * run.level.rows));
}

export function shardsGot(run) { return run.shards.filter((s) => s.got).length; }
export function gateOpen(run) { return shardsGot(run) === run.shards.length; }

// Try one step. Returns 'moved' | 'bump' | 'sealed' | 'won'.
export function stepPlayer(run, dirKey, dashing, now) {
  if (run.won) return 'bump';
  const dir = DIRS.find((d) => d.key === dirKey);
  const p = run.player;
  p.face = dirKey;
  if (run.maze.walls[p.y * run.level.cols + p.x] & dir.bit) {
    run.events.push({ type: 'bump', x: p.x, y: p.y });
    return 'bump';
  }
  const nx = p.x + dir.dx, ny = p.y + dir.dy;
  if (nx === run.exit.x && ny === run.exit.y && !gateOpen(run)) {
    run.events.push({ type: 'sealed', x: nx, y: ny });
    return 'sealed';
  }
  p.x = nx; p.y = ny;
  run.steps++;
  run.oil = Math.max(0, run.oil - (dashing ? OIL_PER_DASH : OIL_PER_STEP));
  if (run.startedAt === null) run.startedAt = now;
  revealAround(run, nx, ny);
  collectAt(run, nx, ny);
  if (nx === run.exit.x && ny === run.exit.y) {
    run.won = true;
    run.elapsedMs = elapsed(run, now);
    run.events.push({ type: 'won', x: nx, y: ny });
    return 'won';
  }
  return 'moved';
}

function collectAt(run, x, y) {
  for (const s of run.shards) {
    if (!s.got && s.x === x && s.y === y) {
      s.got = true;
      run.events.push({ type: 'shard', x, y, left: run.shards.length - shardsGot(run) });
    }
  }
  for (const f of run.flasks) {
    if (!f.got && f.x === x && f.y === y) {
      f.got = true;
      run.oil = Math.min(run.oilMax, run.oil + OIL_FLASK);
      run.events.push({ type: 'flask', x, y });
    }
  }
  if (run.portalCooldown <= 0) {
    for (const portal of run.portals) {
      const other = (portal.a.x === x && portal.a.y === y) ? portal.b
        : (portal.b.x === x && portal.b.y === y) ? portal.a : null;
      if (other) {
        run.player.x = other.x; run.player.y = other.y;
        run.player.px = other.x; run.player.py = other.y;
        run.portalCooldown = 4;
        revealAround(run, other.x, other.y);
        run.events.push({ type: 'portal', x: other.x, y: other.y });
        break;
      }
    }
  }
  if (run.portalCooldown > 0) run.portalCooldown--;
}

// Hint: sparkle the route to the nearest un-got shard, else the exit. Costs time.
export function useHint(run, now) {
  if (run.won) return null;
  const targets = run.shards.filter((s) => !s.got);
  const goal = targets.length
    ? targets.sort((a, b) =>
        (Math.abs(a.x - run.player.x) + Math.abs(a.y - run.player.y)) -
        (Math.abs(b.x - run.player.x) + Math.abs(b.y - run.player.y)))[0]
    : run.exit;
  const path = bfsPath(run.maze, run.player.x, run.player.y, goal.x, goal.y);
  if (!path) return null;
  run.hintPath = path;
  run.hintUntil = now + 2600;
  run.penaltyMs += HINT_PENALTY_SEC * 1000;
  run.events.push({ type: 'hint', x: goal.x, y: goal.y });
  return path;
}

export function elapsed(run, now) {
  if (run.won) return run.elapsedMs;
  if (run.startedAt === null) return run.penaltyMs;
  return now - run.startedAt + run.penaltyMs;
}

export function formatTime(ms) {
  const totalSec = ms / 1000;
  const m = Math.floor(totalSec / 60);
  const s = totalSec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// Stars vs par steps and a par clock derived from par.
export function starRating(run) {
  const timePar = run.par * 420;
  let stars = 1;
  if (run.steps <= run.par * 1.5) stars++;
  if (run.steps <= run.par * 1.15 && elapsed(run, 0) <= timePar * 1.3) stars++;
  return stars;
}
