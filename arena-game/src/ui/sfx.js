// Studio Web Audio synthesizer: Reverb bus, elemental foley SFX, calm Menu/Battle BGM & character voices.
let sfxCtx = null;
let sfxMaster = null;
let sfxReverbSend = null;
let sfxVoiceMap = {};
let sfxCurrentVoice = null;

const sfxReadFlag = k => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
let sfxMutedState = sfxReadFlag('sfxMuted');
let sfxMusicMutedState = sfxReadFlag('bgmMuted');

let sfxBgmMode = 'menu';
let sfxBgmTimer = null;
let sfxBgmStep = 0;
let sfxGestureBound = false;

export const sfxMuted = () => sfxMutedState;
export const sfxMusicMuted = () => sfxMusicMutedState;

export function sfxToggle() {
  sfxMutedState = !sfxMutedState;
  if (sfxMutedState && sfxCurrentVoice) { sfxCurrentVoice.pause(); sfxCurrentVoice = null; }
  if (sfxMutedState) sfxStopBgmLoop();
  else sfxStartBgmLoop();
  try { localStorage.setItem('sfxMuted', sfxMutedState ? '1' : '0'); } catch {}
  return sfxMutedState;
}

export function sfxMusicToggle() {
  sfxMusicMutedState = !sfxMusicMutedState;
  if (sfxMusicMutedState) sfxStopBgmLoop();
  else sfxStartBgmLoop();
  try { localStorage.setItem('bgmMuted', sfxMusicMutedState ? '1' : '0'); } catch {}
  return sfxMusicMutedState;
}

export function sfxMusicMode(mode = 'menu') {
  if (sfxBgmMode === mode) return;
  sfxBgmMode = mode === 'battle' ? 'battle' : 'menu';
  sfxBgmStep = 0;
  if (!sfxMutedState && !sfxMusicMutedState && sfxCtx) {
    sfxStopBgmLoop();
    sfxStartBgmLoop();
  }
}

export async function sfxLoadVoiceMap() {
  if (typeof fetch === 'undefined') return sfxVoiceMap;
  try {
    const r = await fetch('/api/audio-map');
    if (r.ok) sfxVoiceMap = await r.json();
  } catch { /* single-file offline build */ }
  return sfxVoiceMap;
}

export function sfxPlayVoice(charId, action) {
  if (sfxMutedState || !charId || typeof Audio === 'undefined') return false;
  const url = sfxVoiceMap[charId]?.[action];
  if (!url) return false;
  try {
    if (sfxCurrentVoice) { sfxCurrentVoice.pause(); sfxCurrentVoice.currentTime = 0; }
    const a = new Audio(url);
    a.volume = 0.85;
    sfxCurrentVoice = a;
    a.play().catch(() => {});
    return true;
  } catch { return false; }
}

function sfxBuildReverb(ctx) {
  const rate = ctx.sampleRate, len = Math.floor(rate * 1.45);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.6);
      d[i] = (Math.random() * 2 - 1) * env;
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = buf;
  return conv;
}

function sfxEnsureCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sfxCtx) {
    sfxCtx = new Ctx();
    const comp = sfxCtx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.connect(sfxCtx.destination);

    sfxMaster = sfxCtx.createGain();
    sfxMaster.gain.value = 0.85;
    sfxMaster.connect(comp);

    const rev = sfxBuildReverb(sfxCtx);
    const revFilt = sfxCtx.createBiquadFilter();
    revFilt.type = 'lowpass';
    revFilt.frequency.value = 2600;
    sfxReverbSend = sfxCtx.createGain();
    sfxReverbSend.gain.value = 0.28;
    sfxReverbSend.connect(rev);
    rev.connect(revFilt);
    revFilt.connect(comp);
  }
  if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
  return sfxCtx;
}

function sfxBindUnlock() {
  if (sfxGestureBound || typeof window === 'undefined') return;
  sfxGestureBound = true;
  const unlock = (e) => {
    const ctx = sfxEnsureCtx();
    if (ctx && !sfxMutedState && !sfxMusicMutedState && !sfxBgmTimer) sfxStartBgmLoop();
    const btn = e?.target?.closest?.('button, .menu a, nav a, .rail-btn, .lobby-banner, .lobby-tile, .dock-btn, .stage');
    if (btn && !btn.disabled && !sfxMutedState) sfxPlay('ui');
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
}
sfxBindUnlock();

/* Soft ambient music engine (D minor 9 / Japanese Pentatonic) */
const sfxMenuChords = [
  [146.83, 220.00, 261.63, 329.63, 349.23],
  [116.54, 174.61, 220.00, 293.66, 349.23],
  [196.00, 293.66, 349.23, 440.00, 523.25],
  [110.00, 164.81, 220.00, 293.66, 329.63],
];
const sfxMenuArp = [587.33, 659.25, 880.00, 698.46, 523.25, 659.25, 440.00, 587.33];
const sfxBattleBass = [73.42, 73.42, 87.31, 82.41, 65.41, 65.41, 73.42, 110.00];
const sfxBattlePluck = [293.66, 349.23, 440.00, 329.63, 293.66, 523.25, 440.00, 349.23];

function sfxMusicNote(freq, dur, gain = 0.025, type = 'sine', cutoff = 1100, wet = true) {
  if (sfxMutedState || sfxMusicMutedState) return;
  const ctx = sfxEnsureCtx();
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), filt = ctx.createBiquadFilter(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(cutoff, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(filt); filt.connect(g);
  g.connect(sfxMaster);
  if (wet && sfxReverbSend) g.connect(sfxReverbSend);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function sfxTickBgm() {
  if (sfxMutedState || sfxMusicMutedState || !sfxCtx || sfxCtx.state !== 'running') return;
  const step = sfxBgmStep++;
  if (sfxBgmMode === 'menu') {
    if (step % 8 === 0) {
      const ch = sfxMenuChords[Math.floor(step / 8) % sfxMenuChords.length];
      ch.forEach((f, idx) => sfxMusicNote(f, 3.8, idx === 0 ? 0.022 : 0.014, 'sine', 850, true));
    }
    const arp = sfxMenuArp[step % sfxMenuArp.length];
    if (step % 2 === 0 || step % 7 === 0) sfxMusicNote(arp, 1.35, 0.02, 'triangle', 1400, true);
  } else {
    const b = sfxBattleBass[step % sfxBattleBass.length];
    sfxMusicNote(b, 0.65, 0.028, 'triangle', 380, false);
    if (step % 2 === 0) {
      const p = sfxBattlePluck[(step / 2) % sfxBattlePluck.length];
      sfxMusicNote(p, 0.75, 0.018, 'sine', 1250, true);
    }
    if (step % 4 === 2) sfxNoise(0.045, 0.008, 0, 2400, 'highpass', false);
  }
}

function sfxStopBgmLoop() {
  if (sfxBgmTimer) { clearInterval(sfxBgmTimer); sfxBgmTimer = null; }
}

function sfxStartBgmLoop() {
  sfxStopBgmLoop();
  if (sfxMutedState || sfxMusicMutedState) return;
  const ms = sfxBgmMode === 'menu' ? 520 : 340;
  sfxBgmTimer = setInterval(sfxTickBgm, ms);
}

function sfxTone(freq, dur, type = 'triangle', gain = 0.08, delay = 0, endFreq = null, cutoff = 4200, wet = true) {
  const ctx = sfxEnsureCtx();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), filt = ctx.createBiquadFilter(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), t + dur);
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(cutoff, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.014);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(filt); filt.connect(g);
  g.connect(sfxMaster);
  if (wet && sfxReverbSend) g.connect(sfxReverbSend);
  osc.start(t); osc.stop(t + dur + 0.03);
}

function sfxNoise(dur, gain = 0.07, delay = 0, freq = 800, filterType = 'bandpass', wet = true) {
  const ctx = sfxEnsureCtx();
  if (!ctx) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = filterType;
  filt.frequency.value = freq;
  filt.Q.value = 1.2;
  const g = ctx.createGain();
  const t = ctx.currentTime + delay;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt); filt.connect(g);
  g.connect(sfxMaster);
  if (wet && sfxReverbSend) g.connect(sfxReverbSend);
  src.start(t);
}

export function sfxPlay(kind, elem = null) {
  if (sfxMutedState) return;
  try {
    if (kind === 'attack' && elem) {
      if (elem === 'Aqua') {
        sfxNoise(0.22, 0.09, 0, 1400, 'bandpass');
        sfxTone(680, 0.16, 'sine', 0.07, 0.02, 240, 2600);
        sfxTone(980, 0.12, 'sine', 0.04, 0.06, 1320, 3200);
        return;
      }
      if (elem === 'Inferno') {
        sfxNoise(0.28, 0.12, 0, 520, 'lowpass');
        sfxTone(140, 0.22, 'sawtooth', 0.09, 0, 42, 750);
        sfxNoise(0.14, 0.06, 0.06, 2200, 'highpass');
        return;
      }
      if (elem === 'Terra') {
        sfxTone(105, 0.26, 'triangle', 0.14, 0, 34, 480);
        sfxNoise(0.2, 0.11, 0, 380, 'lowpass');
        return;
      }
      if (elem === 'Volt') {
        sfxNoise(0.09, 0.09, 0, 2800, 'highpass');
        sfxTone(1480, 0.09, 'triangle', 0.07, 0, 420, 4800);
        sfxTone(1860, 0.1, 'sine', 0.06, 0.05, 520, 5000);
        return;
      }
    }
    ({
      ui: () => { sfxNoise(0.035, 0.025, 0, 1800, 'bandpass', false); sfxTone(540, 0.055, 'sine', 0.035, 0, 420, 1800, false); },
      play: () => { sfxNoise(0.09, 0.05, 0, 1500, 'bandpass'); sfxTone(293.66, 0.18, 'triangle', 0.07, 0, 440, 2400); sfxTone(587.33, 0.24, 'sine', 0.06, 0.06, 880, 3000); },
      move: () => { sfxNoise(0.18, 0.065, 0, 1100, 'bandpass'); sfxTone(320, 0.16, 'sine', 0.055, 0, 620, 2200); },
      defend: () => { sfxTone(440, 0.22, 'sine', 0.07, 0, null, 2800); sfxTone(659.25, 0.28, 'triangle', 0.06, 0.04, null, 3200); sfxTone(1318.5, 0.34, 'sine', 0.045, 0.08, null, 3800); },
      attack: () => { sfxNoise(0.14, 0.1, 0, 950, 'bandpass'); sfxTone(260, 0.14, 'triangle', 0.09, 0, 65, 1400); sfxTone(740, 0.09, 'sine', 0.05, 0.01, 220, 2600); },
      transform: () => { sfxNoise(0.24, 0.05, 0, 1600, 'bandpass'); [293.66, 440, 587.33, 880].forEach((f, i) => sfxTone(f, 0.32, 'sine', 0.06, i * 0.055, f * 1.03, 3600)); },
      heal: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => sfxTone(f, 0.24, 'sine', 0.05, i * 0.05, null, 3200)); },
      debuff: () => { sfxTone(311.13, 0.24, 'triangle', 0.07, 0, 207.65, 1100); sfxNoise(0.14, 0.04, 0.02, 700, 'bandpass'); },
      ko: () => { sfxNoise(0.32, 0.12, 0, 320, 'lowpass'); sfxTone(150, 0.42, 'triangle', 0.12, 0, 36, 650); sfxTone(440, 0.38, 'sine', 0.04, 0.06, 220, 1600); },
      core: () => { sfxNoise(0.34, 0.13, 0, 280, 'lowpass'); sfxTone(92, 0.5, 'triangle', 0.15, 0, 30, 520); sfxTone(220, 0.36, 'sine', 0.08, 0.03, 82, 1200); },
      charge: () => { sfxTone(220, 0.42, 'sine', 0.06, 0, 660, 2600); sfxTone(330, 0.42, 'triangle', 0.05, 0.08, 880, 3000); },
      pull: () => { sfxTone(392, 0.16, 'triangle', 0.07, 0, null, 2400); sfxTone(587.33, 0.24, 'sine', 0.07, 0.07, null, 3000); },
      sr: () => { [440, 554.37, 659.25, 880].forEach((f, i) => sfxTone(f, 0.26, 'triangle', 0.07, i * 0.06, null, 3400)); },
      ssr: () => { sfxNoise(0.24, 0.06, 0, 2000, 'highpass'); [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { sfxTone(f, 0.36, 'triangle', 0.085, i * 0.075, null, 4000); sfxTone(f * 0.5, 0.36, 'sine', 0.055, i * 0.075, null, 2000); }); },
      tick: () => { sfxTone(880, 0.08, 'sine', 0.05, 0, 660, 2200, false); },
      win: () => { [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => sfxTone(f, 0.34, 'triangle', 0.08, i * 0.09, null, 3600)); },
      lose: () => { [329.63, 293.66, 246.94, 196].forEach((f, i) => sfxTone(f, 0.3, 'sine', 0.075, i * 0.11, null, 1400)); },
    }[kind])?.();
  } catch { /* audio blocked before gesture */ }
}