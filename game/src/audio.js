// Ember Isle — synthesized sound. No audio files: every effect is built
// from WebAudio oscillators and filtered noise, so the game loads nothing
// over the network and plays the same on any machine.
let ctx = null;
let muted = false;
let fireNoise = null;

// ensureAudio(): create the context on the first user gesture.
export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (fireNoise) fireNoise.gain.value = muted ? 0 : 0.05;
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol || 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 900;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.15, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

// playSound(name): the one call the game makes for every effect.
export function playSound(name) {
  ensureAudio();
  if (!ctx || muted) return;
  switch (name) {
    case 'gather':
      tone(220, 0.08, 'triangle', 0.14, 160);
      noiseBurst(0.06, 0.08, 1400);
      break;
    case 'pickup':
      tone(660, 0.09, 'sine', 0.12, 990);
      break;
    case 'eat':
      tone(330, 0.1, 'sine', 0.12, 440);
      tone(440, 0.12, 'sine', 0.1, 550);
      break;
    case 'craft':
      tone(523, 0.12, 'triangle', 0.12);
      setTimeout(() => tone(659, 0.12, 'triangle', 0.12), 90);
      setTimeout(() => tone(784, 0.18, 'triangle', 0.12), 180);
      break;
    case 'deny':
      tone(160, 0.16, 'square', 0.07, 110);
      break;
    case 'swing':
      noiseBurst(0.14, 0.1, 2400);
      break;
    case 'punch':
      noiseBurst(0.1, 0.12, 700);
      break;
    case 'hit':
      tone(180, 0.12, 'square', 0.12, 90);
      noiseBurst(0.1, 0.14, 800);
      break;
    case 'bite':
      tone(110, 0.22, 'sawtooth', 0.14, 60);
      break;
    case 'wolfDown':
      tone(392, 0.14, 'triangle', 0.12, 523);
      setTimeout(() => tone(523, 0.2, 'triangle', 0.12), 110);
      break;
    case 'howl':
      tone(620, 0.7, 'sine', 0.06, 880);
      setTimeout(() => tone(880, 0.5, 'sine', 0.05, 700), 500);
      break;
    case 'dusk':
      tone(392, 0.4, 'sine', 0.08, 311);
      setTimeout(() => tone(311, 0.5, 'sine', 0.08, 262), 300);
      break;
    case 'dawn':
      tone(262, 0.3, 'sine', 0.08, 330);
      setTimeout(() => tone(330, 0.4, 'sine', 0.08, 392), 250);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.13), i * 130));
      break;
    case 'lose':
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.1), i * 160));
      break;
    case 'thunder':
      noiseBurst(0.9, 0.2, 220);
      break;
    default:
      break;
  }
}

// startFireCrackle(): a soft looping crackle while a campfire is near.
export function startFireCrackle() {
  if (!ctx || fireNoise) return;
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.25;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.value = muted ? 0 : 0.05;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  fireNoise = { src, gain };
}

export function stopFireCrackle() {
  if (!fireNoise) return;
  try {
    fireNoise.src.stop();
  } catch {
    // Already stopped.
  }
  fireNoise = null;
}
