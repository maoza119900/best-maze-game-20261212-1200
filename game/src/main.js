// Emberwick entry point: run lifecycle, movement tween, HUD, particles.
import { LEVELS, MOVE_MS, DASH_MS } from './config.js';
import { createRun, stepPlayer, useHint, elapsed, formatTime, exploredPercent,
         shardsGot, gateOpen, starRating } from './state.js';
import { drawMaze, drawMinimap, cellGeometry } from './render.js';
import { createInput, wantedDirection, consumeClickStep } from './input.js';
import { bfsPath } from './maze.js';
import { playEvent, setMuted, isMuted } from './audio.js';
import { SHOT_POSES, poseForShot } from './shots.js';

const $ = (id) => document.getElementById(id);
const mazeCanvas = $('maze');
const mazeCtx = mazeCanvas.getContext('2d');
const mapCanvas = $('minimap');
const mapCtx = mapCanvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
const frozen = shot >= 1 && shot <= 4;

let levelIndex = frozen ? SHOT_POSES[shot].level : 0;
let seedBase = frozen ? SHOT_POSES[shot].seed : (Date.now() % 100000);
let run = null;
let tween = null;         // {fromX, fromY, toX, toY, t0, dur}
let particles = [];
let toastUntil = 0;

function startRun() {
  run = createRun(levelIndex, seedBase + levelIndex * 131);
  tween = null;
  particles = [];
  if (frozen) poseForShot(run, shot, performance.now());
  $('banner').classList.toggle('show', run.won);
  if (run.won) fillBanner();
  say(gateOpen(run) ? 'The gate stands open — run for the EXIT!'
                    : `Gather ${run.shards.length} ember shards to unseal the EXIT gate.`);
  syncHud(performance.now());
}

function say(text) {
  $('toast').textContent = text;
  toastUntil = performance.now() + 4200;
}

function burst(cell, color, count = 16) {
  const { size, ox, oy } = cellGeometry(mazeCanvas, run);
  const cx = ox + (cell.x + 0.5) * size;
  const cy = oy + (cell.y + 0.5) * size;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const sp = 0.6 + Math.random() * 1.8;
    particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.5,
                     r: 2 + Math.random() * 3, life: 1, color });
  }
}

function drainEvents() {
  for (const ev of run.events.splice(0)) {
    playEvent(ev.type);
    if (ev.type === 'shard') {
      burst(ev, '#ffab5e');
      say(ev.left === 0 ? 'Last shard! The EXIT gate swings open ★'
                        : `Ember shard gathered — ${ev.left} to go.`);
    } else if (ev.type === 'flask') { burst(ev, '#6ec6ff', 10); say('Lantern oil refilled.'); }
    else if (ev.type === 'portal') { burst(ev, '#c792ff', 22); say('The moon gate folds the hedge…'); }
    else if (ev.type === 'sealed') say('Sealed! The gate needs every ember shard first ◆');
    else if (ev.type === 'hint') say('A sparkle traces the way (+5s).');
    else if (ev.type === 'won') { burst(ev, '#ffd98a', 42); fillBanner(); $('banner').classList.add('show'); }
  }
}

function fillBanner() {
  const stars = starRating(run);
  $('bannerTitle').textContent = levelIndex >= LEVELS.length - 1
    ? 'The Last Wick is lit!' : `${run.level.name} — gate reached!`;
  $('bannerStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  $('bannerStats').textContent =
    `Time ${formatTime(elapsed(run, performance.now()))} · ${run.steps} steps (par ${run.par}) · ${exploredPercent(run)}% explored`;
  $('bannerNote').textContent = stars === 3 ? 'A flawless lantern run.'
    : stars === 2 ? 'Swift work — par is within reach.' : 'Out of the gloaming, wick still burning.';
  $('nextBtn').textContent = levelIndex >= LEVELS.length - 1 ? 'Play again ↺' : 'Next maze →';
}

function syncHud(now) {
  $('levelName').textContent = `LEVEL ${levelIndex + 1} / ${LEVELS.length} · ${run.level.name.toUpperCase()}`;
  $('hudTime').textContent = formatTime(elapsed(run, now));
  $('hudSteps').innerHTML = `${run.steps} <small>/ par ${run.par}</small>`;
  $('hudShards').textContent = `${shardsGot(run)} / ${run.shards.length}${gateOpen(run) ? ' ★ open' : ''}`;
  $('hudExplored').textContent = `${exploredPercent(run)}%`;
  $('oilFill').style.width = `${Math.max(0, (100 * run.oil) / run.oilMax)}%`;
  $('mapFill').style.width = `${exploredPercent(run)}%`;
  if (now > toastUntil && $('toast').textContent) $('toast').textContent = '';
}

function tryMove(now) {
  if (tween || run.won || frozen) return;
  const dir = wantedDirection(input);
  if (!dir) return;
  const from = { x: run.player.x, y: run.player.y };
  const result = stepPlayer(run, dir, input.dashing, now);
  consumeClickStep(input);
  if (result === 'moved' || result === 'won') {
    const teleported = Math.abs(run.player.x - from.x) + Math.abs(run.player.y - from.y) > 1;
    tween = teleported ? null : {
      fromX: from.x, fromY: from.y, toX: run.player.x, toY: run.player.y,
      t0: now, dur: input.dashing ? DASH_MS : MOVE_MS,
    };
    if (!tween) { run.player.px = run.player.x; run.player.py = run.player.y; }
  }
  drainEvents();
}

const input = createInput(mazeCanvas, {
  onHint() { if (!frozen && useHint(run, performance.now())) drainEvents(); },
  onRestart() { if (!frozen) { seedBase += 17; startRun(); } },
  onNext() {
    if (frozen || !run.won) return;
    levelIndex = levelIndex >= LEVELS.length - 1 ? 0 : levelIndex + 1;
    startRun();
  },
  onMute() { toggleSound(); },
  onClickCell(px, py, inp) {
    if (frozen || run.won) return;
    const { size, ox, oy } = cellGeometry(mazeCanvas, run);
    const gx = Math.floor((px - ox) / size);
    const gy = Math.floor((py - oy) / size);
    if (gx < 0 || gy < 0 || gx >= run.level.cols || gy >= run.level.rows) return;
    const path = bfsPath(run.maze, run.player.x, run.player.y, gx, gy);
    if (!path || path.length < 2) return;
    inp.clickQueue.length = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      inp.clickQueue.push(b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'down' : 'up');
    }
    say('Walking the clicked route…');
  },
});

function toggleSound() {
  setMuted(!isMuted());
  $('soundBtn').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
}
$('hintBtn').addEventListener('click', () => { if (!frozen && useHint(run, performance.now())) drainEvents(); });
$('restartBtn').addEventListener('click', () => { if (!frozen) { seedBase += 17; startRun(); } });
$('levelBtn').addEventListener('click', () => {
  if (frozen) return;
  levelIndex = (levelIndex + 1) % LEVELS.length;
  startRun();
});
$('soundBtn').addEventListener('click', toggleSound);
$('nextBtn').addEventListener('click', () => {
  if (frozen) return;
  levelIndex = levelIndex >= LEVELS.length - 1 ? 0 : levelIndex + 1;
  startRun();
});

function frame(now) {
  tryMove(now);
  if (tween) {
    const t = Math.min(1, (now - tween.t0) / tween.dur);
    const ease = t * t * (3 - 2 * t);
    run.player.px = tween.fromX + (tween.toX - tween.fromX) * ease;
    run.player.py = tween.fromY + (tween.toY - tween.fromY) * ease;
    if (t >= 1) tween = null;
  }
  particles = particles.filter((pt) => (pt.life -= 0.022) > 0);
  for (const pt of particles) { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.03; }
  drawMaze(mazeCtx, mazeCanvas, run, frozen ? 2400 : now, particles);
  drawMinimap(mapCtx, mapCanvas, run, frozen ? 2400 : now);
  syncHud(now);
  requestAnimationFrame(frame);
}

startRun();
requestAnimationFrame(frame);
