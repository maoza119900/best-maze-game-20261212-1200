// Tiny WebAudio chimes, synthesized — no audio files, no network.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = ctx.currentTime + at;
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

export function playEvent(type) {
  if (type === 'shard') { tone(880, 0, 0.18); tone(1318, 0.09, 0.24); }
  else if (type === 'flask') { tone(520, 0, 0.15, 'triangle'); tone(780, 0.08, 0.2, 'triangle'); }
  else if (type === 'portal') { tone(392, 0, 0.3, 'sine', 0.1); tone(784, 0.12, 0.35, 'sine', 0.1); }
  else if (type === 'bump') tone(120, 0, 0.08, 'square', 0.04);
  else if (type === 'sealed') { tone(196, 0, 0.2, 'triangle'); tone(185, 0.16, 0.28, 'triangle'); }
  else if (type === 'hint') tone(1568, 0, 0.3, 'sine', 0.07);
  else if (type === 'won') [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.4, 'triangle', 0.14));
}
