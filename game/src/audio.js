// Emberfall Duels — all sound is synthesized with WebAudio; no audio files.
// A soft market-night pad loops under short card foley: deal flicks, play
// thumps, hit cracks, and win/lose stingers. M toggles mute.

let ctx = null;
let master = null;
let muted = false;
let padTimer = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startPad();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', vol = 0.2, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.15, freq = 1800, delay = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

// Gentle two-chord lantern pad, quiet enough to sit under foley.
function startPad() {
  const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 220, 329.6]];
  let i = 0;
  const play = () => {
    if (!ctx) return;
    for (const f of chords[i % chords.length]) tone(f, 3.8, { type: 'triangle', vol: 0.028 });
    i++;
  };
  play();
  padTimer = setInterval(play, 3600);
}

export const sfx = {
  deal() { noise(0.09, { vol: 0.10, freq: 2600 }); },
  play() { noise(0.12, { vol: 0.16, freq: 900 }); tone(196, 0.16, { type: 'triangle', vol: 0.16 }); },
  kindled() { tone(660, 0.14, { vol: 0.12 }); tone(990, 0.2, { vol: 0.12, delay: 0.07 }); },
  attack() { noise(0.14, { vol: 0.14, freq: 1400 }); tone(320, 0.12, { type: 'sawtooth', vol: 0.05, slide: -180 }); },
  hit() { noise(0.1, { vol: 0.2, freq: 700 }); tone(110, 0.16, { vol: 0.2, slide: -50 }); },
  death() { tone(420, 0.3, { type: 'triangle', vol: 0.14, slide: -300 }); noise(0.2, { vol: 0.08, freq: 500 }); },
  mend() { tone(523, 0.18, { vol: 0.12 }); tone(784, 0.24, { vol: 0.12, delay: 0.09 }); },
  select() { tone(880, 0.06, { vol: 0.06 }); },
  error() { tone(160, 0.14, { type: 'square', vol: 0.06 }); },
  turn() { tone(392, 0.12, { type: 'triangle', vol: 0.12 }); tone(587, 0.16, { type: 'triangle', vol: 0.12, delay: 0.08 }); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, { type: 'triangle', vol: 0.16, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, { type: 'triangle', vol: 0.15, delay: i * 0.16 })); },
};
