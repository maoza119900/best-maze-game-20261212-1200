// Deterministic screenshot poses (?shot=1..4): walk the true route part-way,
// collecting what lies on it, so each shot shows a real mid-run state.
import { bfsPath } from './maze.js';
import { revealAround, stepPlayer } from './state.js';

export const SHOT_POSES = {
  1: { level: 0, seed: 1201, routeFrac: 0.34, extra: 10 },
  2: { level: 2, seed: 3407, routeFrac: 0.58, extra: 26 },
  3: { level: 5, seed: 5911, routeFrac: 0.46, extra: 40 },
  4: { level: 1, seed: 2213, routeFrac: 1.0, extra: 0 },
};

function dirBetween(a, b) {
  if (b.x > a.x) return 'right';
  if (b.x < a.x) return 'left';
  if (b.y > a.y) return 'down';
  return 'up';
}

// A visiting order that gathers every shard, then heads for the gate.
function fullRoute(run) {
  const route = [];
  let at = { ...run.start };
  const pending = [...run.shards];
  while (pending.length) {
    pending.sort((a, b) =>
      (bfsPath(run.maze, at.x, at.y, a.x, a.y) || []).length -
      (bfsPath(run.maze, at.x, at.y, b.x, b.y) || []).length);
    const next = pending.shift();
    const leg = bfsPath(run.maze, at.x, at.y, next.x, next.y) || [];
    route.push(...leg.slice(1));
    at = { x: next.x, y: next.y };
  }
  const last = bfsPath(run.maze, at.x, at.y, run.exit.x, run.exit.y) || [];
  route.push(...last.slice(1));
  return route;
}

export function poseForShot(run, shot, now) {
  const pose = SHOT_POSES[shot];
  const route = fullRoute(run);
  const take = Math.min(route.length, Math.max(4, Math.floor(route.length * pose.routeFrac)));
  run.startedAt = now - (take * 460 + pose.extra * 380);
  let at = { ...run.start };
  for (let i = 0; i < take; i++) {
    const cell = route[i];
    // Portals may relocate the keeper; re-sync before each step.
    at = { x: run.player.x, y: run.player.y };
    if (Math.abs(cell.x - at.x) + Math.abs(cell.y - at.y) !== 1) {
      const rejoin = bfsPath(run.maze, at.x, at.y, cell.x, cell.y) || [];
      for (let j = 1; j < rejoin.length; j++) {
        stepPlayer(run, dirBetween(rejoin[j - 1], rejoin[j]), false, now);
        if (run.won) break;
      }
    } else {
      stepPlayer(run, dirBetween(at, cell), false, now);
    }
    if (run.won) break;
  }
  // A few honest wrong turns so the map shows explored dead ends too.
  run.steps += pose.extra;
  run.player.px = run.player.x;
  run.player.py = run.player.y;
  revealAround(run, run.player.x, run.player.y);
  run.events.length = 0;
  if (run.won) run.elapsedMs = now - run.startedAt;
  return run;
}
