// The synth engine. Shared by `npm run sfx` (tools/sfx.js) and the Music Lab page (music-lab.html),
// so what you hear in the lab is exactly what ends up in the game.
export const SR = 22050; // samples per second

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export const NOTE_NAMES = Object.keys(NOTE);

// 'A4' -> 440
export function hz(n) {
  const m = /^([A-G]#?)(-?\d)$/.exec(n);
  if (!m) throw new Error(`bad note "${n}"`);
  return 440 * 2 ** ((NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
}

// Move a note up/down by whole octaves: shiftOctave('A4', -1) -> 'A3'
export const shiftOctave = (n, by) => n.replace(/-?\d$/, (d) => +d + by);

export const waves = {
  square: (ph, duty = 0.5) => (ph % 1 < duty ? 1 : -1),
  triangle: (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5),
  saw: (ph) => 2 * (ph % 1) - 1,
};

// Add one tone into buf. f0 -> f1 is a pitch slide. curve = how fast it fades (bigger = shorter).
export function tone(buf, { at = 0, dur, f0, f1 = f0, wave = 'square', duty = 0.5, vol = 0.3, attack = 0.005,
  curve = 1.5, vibrato = 0, vibRate = 6, loop = false }) {
  const start = Math.round(at * SR), n = Math.round(dur * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = i / n;
    const f = f0 * (f1 / f0) ** k * (1 + vibrato * Math.sin(2 * Math.PI * vibRate * t));
    ph += f / SR;
    const env = Math.min(1, t / attack) * (1 - k) ** curve;
    const idx = loop ? (start + i) % buf.length : start + i;
    if (idx < buf.length) buf[idx] += waves[wave](ph, duty) * env * vol;
  }
}

// Filtered noise (hiss). lp0 -> lp1 sweeps the low-pass cutoff in Hz: high = bright, low = muffled.
export function noise(buf, { at = 0, dur, vol = 0.3, lp0 = 8000, lp1 = lp0, attack = 0.002, curve = 2, loop = false }) {
  const start = Math.round(at * SR), n = Math.round(dur * SR);
  let y = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n, fc = lp0 * (lp1 / lp0) ** k;
    const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
    y += a * (Math.random() * 2 - 1 - y);
    const env = Math.min(1, i / SR / attack) * (1 - k) ** curve;
    const idx = loop ? (start + i) % buf.length : start + i;
    if (idx < buf.length) buf[idx] += y * env * vol;
  }
}

// A plucked-string "guitar" using the Karplus-Strong trick.
// Pick "guitar" as the Lead in the Music Lab to hear it — the lab reloads every time you save this file.
export function pluck(buf, { at = 0, dur, f0, vol = 0.3, decay = 0.996, loop = false }) {
  const start = Math.round(at * SR), n = Math.round(dur * SR);
  // write(i, v) adds value v at sample i of this note (handles looping + volume for you).
  const write = (i, v) => {
    const idx = loop ? (start + i) % buf.length : start + i;
    if (idx < buf.length) buf[idx] += v * vol;
  };

  // TODO(you): make the string twang!
  //  Step 1: make the "string": an array called `string`, length Math.round(SR / f0),
  //          filled with random numbers between -1 and 1.
  //  Step 2: loop i from 0 up to n. Each time, read the slot string[i % string.length]
  //          and write(i, thatValue). Save + listen: you should hear a buzzy note at the right pitch!
  //  Step 3: the twang. After reading a slot, replace it with the AVERAGE of it and the next slot
  //          (wrap around at the end), multiplied by `decay`. Save + listen again.
}

export function echo(buf, delay, fb) {
  const d = Math.round(delay * SR);
  for (let i = d; i < buf.length; i++) buf[i] += buf[i - d] * fb;
}

// Scale so the loudest sample is at `peak` (stops clipping), then apply gain.
export function normalize(buf, gain = 1, peak = 0.95) {
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  const k = (max > peak ? peak / max : 1) * gain;
  for (let i = 0; i < buf.length; i++) buf[i] = Math.max(-1, Math.min(1, buf[i] * k));
  return buf;
}

// Float samples -> bytes of a 16-bit mono .wav file.
export function wavBytes(buf) {
  const out = new DataView(new ArrayBuffer(44 + buf.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + buf.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, SR, true); out.setUint32(28, SR * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, buf.length * 2, true);
  buf.forEach((v, i) => out.setInt16(44 + i * 2, Math.round(v * 32767), true));
  return new Uint8Array(out.buffer);
}

// ---------- songs ----------
// melody: one string per bar, 8 eighth-note slots: a note ('A4'), '-' = keep holding, '.' = rest.
//         Holds can run over the bar line.
// bass:   one string per bar: 'boom chick' notes for beats 1 and 3.
export const SONG_DEFAULTS = {
  bpm: 120, lead: 'square', duty: 0.25, octave: 0, hats: 'off', chug: false, echoAmt: 0, leadVol: 0.22, bassVol: 0.45, drums: true,
};

export function renderSong(melody, bass, options = {}) {
  const o = { ...SONG_DEFAULTS, ...options };
  const eighth = 60 / o.bpm / 2, bar = eighth * 8;
  const buf = new Float32Array(Math.round(bar * melody.length * SR));
  const steps = melody.flatMap((line) => line.trim().split(/\s+/));

  steps.forEach((s, i) => {
    if (s === '-' || s === '.') return;
    let len = 1;
    while (steps[i + len] === '-') len++;
    const f0 = hz(shiftOctave(s, o.octave)), dur = len * eighth * 0.95;
    if (o.lead === 'guitar') pluck(buf, { at: i * eighth, dur, f0, vol: o.leadVol * 1.5, decay: o.decay ?? 0.996, loop: true });
    else tone(buf, { at: i * eighth, dur, f0, wave: o.lead, duty: o.duty, vol: o.leadVol, curve: 0.6,
      vibrato: len > 2 ? 0.006 : 0, loop: true });
  });

  melody.forEach((_, bi) => {
    // boom-chick: bass on beats 1 & 3, snare on 2 & 4
    (bass[bi] ?? '').trim().split(/\s+/).filter((n) => n && n !== '.').forEach((n, k) => tone(buf, {
      at: bi * bar + k * 4 * eighth, dur: eighth * 1.8, f0: hz(n), wave: 'triangle', vol: o.bassVol, curve: 1.2, loop: true,
    }));
    if (o.drums) for (const beat of [2, 6]) noise(buf, { at: bi * bar + beat * eighth, dur: 0.09, vol: 0.22, lp0: 4000, lp1: 1500, loop: true });
    for (let e = 0; e < 8; e++) {
      if (o.hats === 'none' || (o.hats === 'off' && e % 2 === 0)) continue;
      noise(buf, { at: bi * bar + e * eighth, dur: 0.025, vol: e % 2 ? 0.08 : 0.05, lp0: 10000, curve: 3, loop: true });
    }
    if (o.chug) for (let e = 0; e < 8; e++) // train wheels: chugga-chugga
      noise(buf, { at: bi * bar + e * eighth, dur: eighth * 0.8, vol: e % 2 ? 0.05 : 0.12, lp0: 1200, lp1: 300, loop: true });
  });
  if (o.echoAmt) echo(buf, eighth * 3, o.echoAmt);
  return normalize(buf, 0.8);
}
