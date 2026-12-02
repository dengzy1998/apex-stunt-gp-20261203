// audio.js — every sound is synthesised in WebAudio: no audio files, no
// network. An engine hum that follows speed, and short blips/chimes/thuds
// for coins, rings, landings, barriers, the countdown and the finish.
// The context is created lazily on the first user gesture; everything is
// guarded so a blocked context can never break the game.
export function makeAudio() {
  return {
    context: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    muted: false,
    engineOn: false,
  };
}

function ensureContext(audio) {
  if (audio.context) return true;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    audio.context = new Ctor();
    audio.master = audio.context.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.context.destination);
    return true;
  } catch {
    return false;
  }
}

export function resumeAudio(audio) {
  if (!ensureContext(audio)) return;
  try {
    if (audio.context.state === 'suspended') audio.context.resume();
  } catch {
    // Audio stays silent; the game plays on.
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) {
    try {
      audio.master.gain.value = muted ? 0 : 0.5;
    } catch {
      // Ignore.
    }
  }
}

/** A short oscillator blip with an exponential decay envelope. */
function blip(audio, freqStart, freqEnd, duration, type, volume) {
  if (!ensureContext(audio) || audio.muted) return;
  try {
    const now = audio.context.currentTime;
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Ignore.
  }
}

/** A filtered-noise whoosh (boost, wind). */
function noiseBurst(audio, duration, volume, filterFreq) {
  if (!ensureContext(audio) || audio.muted) return;
  try {
    const now = audio.context.currentTime;
    const length = Math.floor(audio.context.sampleRate * duration);
    const buffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = audio.context.createBufferSource();
    source.buffer = buffer;
    const filter = audio.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = audio.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start(now);
  } catch {
    // Ignore.
  }
}

export function playCoin(audio) {
  blip(audio, 880, 1320, 0.12, 'sine', 0.25);
}

export function playRing(audio) {
  blip(audio, 660, 660, 0.1, 'sine', 0.22);
  setTimeout(() => blip(audio, 990, 990, 0.12, 'sine', 0.22), 70);
  setTimeout(() => blip(audio, 1320, 1320, 0.18, 'sine', 0.22), 140);
}

export function playLanding(audio, quality) {
  if (quality === 'clean') blip(audio, 320, 480, 0.12, 'triangle', 0.2);
  else if (quality === 'rough') blip(audio, 220, 140, 0.18, 'sawtooth', 0.2);
  else {
    blip(audio, 140, 60, 0.3, 'sawtooth', 0.3);
    noiseBurst(audio, 0.25, 0.25, 300);
  }
}

export function playBarrier(audio) {
  blip(audio, 180, 70, 0.22, 'square', 0.25);
  noiseBurst(audio, 0.2, 0.2, 500);
}

export function playBoost(audio) {
  noiseBurst(audio, 0.5, 0.3, 1200);
}

export function playCountdownBeep(audio, isGo) {
  blip(audio, isGo ? 880 : 440, isGo ? 880 : 440, isGo ? 0.4 : 0.15, 'square', 0.2);
}

export function playFinish(audio) {
  const notes = [523, 659, 784, 1046];
  notes.forEach((freq, i) => setTimeout(() => blip(audio, freq, freq, 0.25, 'triangle', 0.25), i * 130));
}

// ---- engine hum: two detuned saws through a lowpass, pitch follows speed ----

export function startEngine(audio) {
  if (!ensureContext(audio) || audio.engineOn) return;
  try {
    const ctx = audio.context;
    audio.engineOsc = ctx.createOscillator();
    audio.engineOsc2 = ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc2.type = 'square';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.engineGain = ctx.createGain();
    audio.engineGain.gain.value = 0.0;
    audio.engineOsc.connect(filter);
    audio.engineOsc2.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    audio.engineOsc2.start();
    audio.engineOn = true;
  } catch {
    // Engine stays silent.
  }
}

export function updateEngine(audio, speed01, boosting, running) {
  if (!audio.engineOn || !audio.context) return;
  try {
    const now = audio.context.currentTime;
    const target = running && !audio.muted ? 0.05 + speed01 * 0.05 + (boosting ? 0.03 : 0) : 0.0;
    audio.engineGain.gain.setTargetAtTime(target, now, 0.1);
    const freq = 55 + speed01 * 170 + (boosting ? 40 : 0);
    audio.engineOsc.frequency.setTargetAtTime(freq, now, 0.08);
    audio.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, now, 0.08);
  } catch {
    // Ignore.
  }
}

export function stopEngine(audio) {
  if (!audio.engineOn) return;
  try {
    audio.engineGain.gain.setTargetAtTime(0, audio.context.currentTime, 0.05);
  } catch {
    // Ignore.
  }
}
