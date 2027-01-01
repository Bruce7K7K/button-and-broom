// Tiny WebAudio rink sounds: granite click, brush hiss, crowd murmur.
// Everything is synthesised; no audio files, works offline.
let ctx = null;
let sweepGain = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
}

export function stoneClick(strength) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  gain.gain.setValueAtTime(0.05 + strength * 0.22, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.13);
}

export function releaseWhoosh() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const buffer = noiseBuffer(0.5);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.exponentialRampToValueAtTime(1600, t + 0.35);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.08, t + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

// Looping brush hiss whose volume follows how hard the player sweeps.
export function setSweepSound(level) {
  if (!ctx) return;
  if (!sweepGain) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(2);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400;
    sweepGain = ctx.createGain();
    sweepGain.gain.value = 0;
    source.connect(filter).connect(sweepGain).connect(ctx.destination);
    source.start();
  }
  sweepGain.gain.setTargetAtTime(level * 0.11, ctx.currentTime, 0.05);
}

export function scoreChime(good) {
  if (!ctx) return;
  const notes = good ? [523, 659, 784] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  });
}

// Short UI tick for menu buttons.
export function uiClick() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, t);
  osc.frequency.exponentialRampToValueAtTime(1320, t + 0.05);
  gain.gain.setValueAtTime(0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.1);
}

// Crowd cheer: filtered noise swelling up, a few random whistles on top.
// Bigger for a match win than for a single end.
export function crowdCheer(big = false) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const dur = big ? 2.4 : 1.3;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(dur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(700, t);
  filter.frequency.linearRampToValueAtTime(1100, t + dur * 0.4);
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(big ? 0.16 : 0.09, t + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
  for (let i = 0; i < (big ? 7 : 3); i++) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const start = t + 0.15 + Math.random() * dur * 0.5;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400 + Math.random() * 900, start);
    osc.frequency.linearRampToValueAtTime(1900 + Math.random() * 900, start + 0.18);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.025, start + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
    osc.connect(g).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  }
}

// Low granite rumble while a stone slides; volume follows its speed.
let rumbleGain = null;
export function setSlideSound(level) {
  if (!ctx) return;
  if (!rumbleGain) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(2);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0;
    source.connect(filter).connect(rumbleGain).connect(ctx.destination);
    source.start();
  }
  rumbleGain.gain.setTargetAtTime(Math.min(1, level) * 0.07, ctx.currentTime, 0.08);
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}
