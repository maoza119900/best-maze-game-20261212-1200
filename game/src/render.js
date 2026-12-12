// Canvas rendering: hedge maze, lantern fog, landmarks, keeper, minimap.
import { PALETTE } from './config.js';
import { sightRadius, gateOpen } from './state.js';
import { cellNoise } from './random.js';

export function cellGeometry(canvas, run) {
  const pad = 26;
  const size = Math.min((canvas.width - pad * 2) / run.level.cols,
                        (canvas.height - pad * 2) / run.level.rows);
  const ox = (canvas.width - size * run.level.cols) / 2;
  const oy = (canvas.height - size * run.level.rows) / 2;
  return { size, ox, oy };
}

export function drawMaze(ctx, canvas, run, now, particles) {
  const { size, ox, oy } = cellGeometry(canvas, run);
  const { cols, rows } = run.level;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const bg = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 80,
                                      canvas.width / 2, canvas.height / 2, 620);
  bg.addColorStop(0, '#16303c'); bg.addColorStop(1, '#0a1c26');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Floor stones; explored cells read brighter than the gloaming.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const seen = run.explored[y * cols + x];
    ctx.fillStyle = seen ? PALETTE.floorSeen : ((x + y) % 2 ? PALETTE.floorA : PALETTE.floorB);
    ctx.fillRect(ox + x * size, oy + y * size, size + 0.5, size + 0.5);
    if (seen && cellNoise(x, y, 7) > 0.72) {
      ctx.fillStyle = 'rgba(255,240,200,0.10)';
      ctx.beginPath();
      ctx.arc(ox + (x + 0.3 + cellNoise(x, y, 8) * 0.4) * size,
              oy + (y + 0.3 + cellNoise(x, y, 9) * 0.4) * size, size * 0.07, 0, 7);
      ctx.fill();
    }
  }

  drawTrail(ctx, run, size, ox, oy);
  if (run.hintPath && now < run.hintUntil) drawHint(ctx, run, size, ox, oy, now);
  for (const f of run.flasks) if (!f.got) drawFlask(ctx, f, size, ox, oy, now);
  for (const portal of run.portals) {
    drawPortal(ctx, portal.a, size, ox, oy, now);
    drawPortal(ctx, portal.b, size, ox, oy, now + 900);
  }
  for (const s of run.shards) if (!s.got) drawShard(ctx, s, size, ox, oy, now);
  drawExit(ctx, run, size, ox, oy, now);
  drawHedges(ctx, run, size, ox, oy);
  drawFog(ctx, run, size, ox, oy);
  drawKeeper(ctx, run, size, ox, oy, now);
  drawParticles(ctx, particles);
}

function centre(c, size, ox, oy) { return [ox + (c.x + 0.5) * size, oy + (c.y + 0.5) * size]; }

function drawTrail(ctx, run, size, ox, oy) {
  ctx.fillStyle = PALETTE.trail;
  for (let y = 0; y < run.level.rows; y++) for (let x = 0; x < run.level.cols; x++) {
    if (!run.explored[y * run.level.cols + x]) continue;
    const [cx, cy] = centre({ x, y }, size, ox, oy);
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.13, 0, 7); ctx.fill();
  }
}

function drawHint(ctx, run, size, ox, oy, now) {
  const fade = Math.min(1, (run.hintUntil - now) / 700);
  run.hintPath.forEach((c, i) => {
    const pulse = 0.55 + 0.45 * Math.sin(now / 160 - i * 0.7);
    const [cx, cy] = centre(c, size, ox, oy);
    ctx.fillStyle = `rgba(127,227,195,${0.75 * fade * pulse})`;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.16, 0, 7); ctx.fill();
  });
}

function drawShard(ctx, s, size, ox, oy, now) {
  const [cx, cy] = centre(s, size, ox, oy);
  const bob = Math.sin(now / 420 + s.x) * size * 0.05;
  const r = size * 0.30;
  const glow = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, size * 0.85);
  glow.addColorStop(0, 'rgba(255,150,70,0.55)'); glow.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - size, cy - size, size * 2, size * 2);
  ctx.save();
  ctx.translate(cx, cy + bob); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PALETTE.ember;
  ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.43, r * 1.43);
  ctx.fillStyle = '#ffd0a0';
  ctx.fillRect(-r / 2.6, -r / 2.6, r / 1.3, r / 1.3);
  ctx.restore();
}

function drawFlask(ctx, f, size, ox, oy, now) {
  const [cx, cy] = centre(f, size, ox, oy);
  const bob = Math.sin(now / 500 + f.y * 2) * size * 0.04;
  ctx.fillStyle = PALETTE.oilBlue;
  ctx.beginPath();
  ctx.arc(cx, cy + bob + size * 0.08, size * 0.20, 0, 7); ctx.fill();
  ctx.fillRect(cx - size * 0.07, cy + bob - size * 0.28, size * 0.14, size * 0.22);
  ctx.fillStyle = '#e8f7ff';
  ctx.beginPath(); ctx.arc(cx - size * 0.06, cy + bob, size * 0.06, 0, 7); ctx.fill();
}

function drawPortal(ctx, c, size, ox, oy, now) {
  const [cx, cy] = centre(c, size, ox, oy);
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(now / 900);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(199,146,255,${0.85 - i * 0.22})`;
    ctx.lineWidth = Math.max(2, size * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.34 - i * 0.09), i * 2.1, i * 2.1 + 4.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawExit(ctx, run, size, ox, oy, now) {
  const [cx, cy] = centre(run.exit, size, ox, oy);
  const open = gateOpen(run);
  // Beacon: the way out is always findable, even through fog.
  const beam = ctx.createLinearGradient(cx, cy - size * 3.2, cx, cy);
  beam.addColorStop(0, 'rgba(255,217,138,0)');
  beam.addColorStop(1, open ? 'rgba(255,217,138,0.50)' : 'rgba(255,217,138,0.22)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.16, cy); ctx.lineTo(cx, cy - size * 3.2); ctx.lineTo(cx + size * 0.16, cy);
  ctx.closePath(); ctx.fill();
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 1.15);
  glow.addColorStop(0, open ? 'rgba(255,220,140,0.85)' : 'rgba(255,220,140,0.40)');
  glow.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - size * 1.2, cy - size * 1.2, size * 2.4, size * 2.4);
  // Gate arch with a door that swings open once the shards are gathered.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(3, size * 0.11);
  ctx.beginPath();
  ctx.arc(cx, cy + size * 0.34, size * 0.36, Math.PI, 0);
  ctx.moveTo(cx - size * 0.36, cy + size * 0.34); ctx.lineTo(cx - size * 0.36, cy - size * 0.02);
  ctx.moveTo(cx + size * 0.36, cy + size * 0.34); ctx.lineTo(cx + size * 0.36, cy - size * 0.02);
  ctx.stroke();
  ctx.fillStyle = open ? '#fff3cf' : '#8a6a34';
  const doorW = size * (open ? 0.10 : 0.34);
  ctx.fillRect(cx - doorW, cy - size * 0.30, doorW * 2, size * 0.64);
  if (!open) { // padlock while sealed
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(cx - size * 0.11, cy - size * 0.02, size * 0.22, size * 0.20);
  }
  ctx.font = `bold ${Math.max(11, size * 0.34)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0a1c26';
  const label = open ? 'EXIT ★' : 'EXIT 🔒';
  const w = ctx.measureText(label).width + 12;
  ctx.fillRect(cx - w / 2, cy - size * 0.86, w, size * 0.42);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(label, cx, cy - size * 0.86 + size * 0.33);
}

function drawHedges(ctx, run, size, ox, oy) {
  const { cols, rows, walls } = run.maze;
  const t = Math.max(5, size * 0.30);
  ctx.lineCap = 'round';
  const segments = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const w = walls[y * cols + x];
    const x0 = ox + x * size, y0 = oy + y * size;
    if (w & 1) segments.push([x0, y0, x0 + size, y0]);
    if (w & 8) segments.push([x0, y0, x0, y0 + size]);
    if (y === rows - 1 && (w & 4)) segments.push([x0, y0 + size, x0 + size, y0 + size]);
    if (x === cols - 1 && (w & 2)) segments.push([x0 + size, y0, x0 + size, y0 + size]);
  }
  for (const [style, width] of [[PALETTE.hedgeDark, t + 3], [PALETTE.hedge, t]]) {
    ctx.strokeStyle = style; ctx.lineWidth = width;
    ctx.beginPath();
    for (const [a, b, c, d] of segments) { ctx.moveTo(a, b); ctx.lineTo(c, d); }
    ctx.stroke();
  }
  // Leaf speckle along the hedges.
  ctx.fillStyle = PALETTE.hedgeLeaf;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const w = walls[y * cols + x];
    if (!(w & 1) && !(w & 8)) continue;
    const n = cellNoise(x, y, 3);
    if (n < 0.45) continue;
    ctx.beginPath();
    ctx.arc(ox + (x + n) * size, oy + (y + (w & 1 ? 0 : n)) * size, Math.max(1.6, size * 0.055), 0, 7);
    ctx.fill();
  }
}

function drawFog(ctx, run, size, ox, oy) {
  const { cols, rows } = run.level;
  const p = run.player;
  const sight = sightRadius(run);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const d = Math.hypot(x - p.px, y - p.py);
    // Continuous falloff: bright inside the lantern, dim memory beyond it,
    // deep gloaming where the keeper has never been.
    const beyond = Math.min(1, Math.max(0, (d - sight + 1.4) / 3.2));
    const ceiling = run.explored[y * cols + x] ? 0.34 : 0.66;
    const alpha = ceiling * beyond * beyond * (3 - 2 * beyond);
    if (alpha > 0.01) {
      ctx.fillStyle = `${PALETTE.fog}${alpha})`;
      ctx.fillRect(ox + x * size, oy + y * size, size + 0.5, size + 0.5);
    }
  }
  // The exit beacon and label stay visible above the fog.
  const [ex, ey] = centre(run.exit, size, ox, oy);
  ctx.font = `bold ${Math.max(11, size * 0.34)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(gateOpen(run) ? 'EXIT ★' : 'EXIT 🔒', ex, ey - size * 0.53);
}

function drawKeeper(ctx, run, size, ox, oy, now) {
  const p = run.player;
  const cx = ox + (p.px + 0.5) * size;
  const cy = oy + (p.py + 0.5) * size;
  const flicker = 0.92 + 0.08 * Math.sin(now / 90);
  const glowR = size * sightRadius(run) * 0.95 * flicker;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, glowR);
  glow.addColorStop(0, 'rgba(255,205,110,0.34)');
  glow.addColorStop(0.55, 'rgba(255,190,90,0.13)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - glowR, cy - glowR, glowR * 2, glowR * 2);
  // Cloaked keeper with a hood, facing the way they walk.
  const bob = Math.sin(now / 180) * size * 0.02;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + size * 0.34, size * 0.26, size * 0.09, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a7f8f';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.42 + bob);
  ctx.quadraticCurveTo(cx + size * 0.34, cy - size * 0.05, cx + size * 0.28, cy + size * 0.34);
  ctx.lineTo(cx - size * 0.28, cy + size * 0.34);
  ctx.quadraticCurveTo(cx - size * 0.34, cy - size * 0.05, cx, cy - size * 0.42 + bob);
  ctx.fill();
  ctx.fillStyle = '#ffe3b8';
  ctx.beginPath(); ctx.arc(cx, cy - size * 0.16 + bob, size * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = '#17303c';
  const look = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[p.face] || [1, 0];
  ctx.beginPath();
  ctx.arc(cx + look[0] * size * 0.07 - size * 0.06, cy - size * 0.16 + bob + look[1] * size * 0.05, size * 0.028, 0, 7);
  ctx.arc(cx + look[0] * size * 0.07 + size * 0.06, cy - size * 0.16 + bob + look[1] * size * 0.05, size * 0.028, 0, 7);
  ctx.fill();
  // The lantern itself, swung out to one side.
  const lx = cx + size * 0.36, ly = cy + size * 0.10 + bob;
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = Math.max(2, size * 0.05);
  ctx.beginPath(); ctx.moveTo(cx + size * 0.16, cy + size * 0.02); ctx.lineTo(lx, ly - size * 0.14); ctx.stroke();
  ctx.fillStyle = '#3a2c14';
  ctx.fillRect(lx - size * 0.11, ly - size * 0.14, size * 0.22, size * 0.30);
  ctx.fillStyle = '#ffdf94';
  ctx.fillRect(lx - size * 0.07, ly - size * 0.09, size * 0.14, size * 0.20);
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Minimap: only explored ground is inked in — it fills as you walk.
export function drawMinimap(ctx, canvas, run, now) {
  const { cols, rows } = run.level;
  const size = Math.min((canvas.width - 16) / cols, (canvas.height - 16) / rows);
  const ox = (canvas.width - size * cols) / 2;
  const oy = (canvas.height - size * rows) / 2;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#08161d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!run.explored[y * cols + x]) continue;
    ctx.fillStyle = '#24566b';
    ctx.fillRect(ox + x * size, oy + y * size, size, size);
    ctx.strokeStyle = '#3fae72';
    ctx.lineWidth = Math.max(1, size * 0.22);
    const w = run.maze.walls[y * cols + x];
    ctx.beginPath();
    if (w & 1) { ctx.moveTo(ox + x * size, oy + y * size); ctx.lineTo(ox + (x + 1) * size, oy + y * size); }
    if (w & 8) { ctx.moveTo(ox + x * size, oy + y * size); ctx.lineTo(ox + x * size, oy + (y + 1) * size); }
    if (w & 4) { ctx.moveTo(ox + x * size, oy + (y + 1) * size); ctx.lineTo(ox + (x + 1) * size, oy + (y + 1) * size); }
    if (w & 2) { ctx.moveTo(ox + (x + 1) * size, oy + y * size); ctx.lineTo(ox + (x + 1) * size, oy + (y + 1) * size); }
    ctx.stroke();
  }
  const dot = (c, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (c.x + 0.5) * size, oy + (c.y + 0.5) * size, Math.max(2.4, size * r), 0, 7);
    ctx.fill();
  };
  for (const s of run.shards) if (!s.got && run.explored[s.y * cols + s.x]) dot(s, PALETTE.ember, 0.30);
  for (const portal of run.portals) {
    if (run.explored[portal.a.y * cols + portal.a.x]) dot(portal.a, PALETTE.moon, 0.28);
    if (run.explored[portal.b.y * cols + portal.b.x]) dot(portal.b, PALETTE.moon, 0.28);
  }
  // Exit star is inked once its ground is explored; a faint ? marks it before.
  const exitSeen = run.explored[run.exit.y * cols + run.exit.x];
  ctx.font = `bold ${Math.max(11, size * 0.95)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = exitSeen ? PALETTE.gold : 'rgba(255,217,138,0.45)';
  ctx.fillText(exitSeen ? '★' : '?', ox + (run.exit.x + 0.5) * size, oy + (run.exit.y + 0.85) * size);
  const pulse = 0.34 + 0.08 * Math.sin(now / 220);
  dot(run.player, '#ffffff', pulse + 0.14);
  dot(run.player, PALETTE.gold, pulse);
}
