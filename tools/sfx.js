// Writes every sound effect + the music loops as WAV files into public/assets/audio/.
//   npm run sfx
// The synth itself lives in tools/synth.js. Compose tunes visually in the Music Lab:
//   npm run dev, then open http://localhost:5180/music-lab.html — it copies out a MELODY/BASS you paste below.
import fs from 'node:fs';
import { hz, tone, noise, normalize, wavBytes, renderSong, SR } from './synth.js';

const OUT = 'public/assets/audio';
fs.mkdirSync(OUT, { recursive: true });

function writeWav(name, buf) {
  fs.writeFileSync(`${OUT}/${name}.wav`, wavBytes(buf));
  console.log(`${name}.wav  ${(buf.length / SR).toFixed(2)}s`);
}
const sfx = (name, dur, build) => { const b = new Float32Array(Math.round(dur * SR)); build(b); writeWav(name, normalize(b)); };

// ---------- sound effects ----------
sfx('shoot', 0.25, (b) => {
  noise(b, { dur: 0.22, vol: 0.9, lp0: 7000, lp1: 500 });
  tone(b, { dur: 0.12, f0: 240, f1: 50, vol: 0.45, duty: 0.3 });
});
sfx('reload', 0.3, (b) => {
  for (const at of [0, 0.14]) {
    noise(b, { at, dur: 0.035, vol: 0.6, lp0: 9000, curve: 3 });
    tone(b, { at, dur: 0.03, f0: 1400, vol: 0.15 });
  }
});
sfx('lasso', 0.32, (b) => {
  noise(b, { dur: 0.3, vol: 0.5, lp0: 500, lp1: 3500, attack: 0.12, curve: 1.2 });
  tone(b, { dur: 0.3, f0: 280, f1: 700, wave: 'triangle', vol: 0.12, attack: 0.1 });
});
sfx('catch', 0.2, (b) => {
  noise(b, { dur: 0.05, vol: 0.6, lp0: 5000 });
  tone(b, { dur: 0.06, f0: 600, f1: 900, vol: 0.3 });
  tone(b, { at: 0.07, dur: 0.1, f0: 900, vol: 0.3 });
});
sfx('jump', 0.16, (b) => tone(b, { dur: 0.15, f0: 180, f1: 460, duty: 0.25, vol: 0.3, curve: 1 }));
sfx('land', 0.1, (b) => noise(b, { dur: 0.09, vol: 0.45, lp0: 900, lp1: 150 }));
sfx('stomp', 0.18, (b) => {
  tone(b, { dur: 0.14, f0: 520, f1: 110, vol: 0.45 });
  noise(b, { dur: 0.07, vol: 0.5, lp0: 2500 });
});
sfx('hurt', 0.35, (b) => tone(b, { dur: 0.33, f0: 440, f1: 100, wave: 'saw', vol: 0.45, vibrato: 0.08, vibRate: 25 }));
sfx('bandit-hit', 0.1, (b) => {
  noise(b, { dur: 0.07, vol: 0.6, lp0: 4500 });
  tone(b, { dur: 0.05, f0: 320, f1: 260, vol: 0.25 });
});
sfx('bandit-die', 0.35, (b) => {
  ['C5', 'G4', 'C4', 'G3'].forEach((n, i) => tone(b, { at: i * 0.07, dur: 0.08, f0: hz(n), vol: 0.3, duty: 0.25 }));
  noise(b, { dur: 0.12, vol: 0.4, lp0: 3000 });
});
sfx('chilli', 0.2, (b) => {
  tone(b, { dur: 0.05, f0: hz('B5'), vol: 0.25, curve: 0.5 });
  tone(b, { at: 0.05, dur: 0.14, f0: hz('E6'), vol: 0.25 });
});
sfx('checkpoint', 0.6, (b) => {
  ['C5', 'E5', 'G5'].forEach((n, i) => tone(b, { at: i * 0.08, dur: 0.09, f0: hz(n), vol: 0.25, duty: 0.25 }));
  tone(b, { at: 0.24, dur: 0.34, f0: hz('C6'), vol: 0.25, duty: 0.25, vibrato: 0.01 });
  tone(b, { at: 0.24, dur: 0.34, f0: hz('C4'), wave: 'triangle', vol: 0.35 });
});
sfx('page', 1.1, (b) => {
  ['G4', 'C5', 'E5', 'G5'].forEach((n, i) => tone(b, { at: i * 0.09, dur: 0.1, f0: hz(n), vol: 0.25, duty: 0.25 }));
  tone(b, { at: 0.36, dur: 0.7, f0: hz('C6'), vol: 0.25, duty: 0.25, vibrato: 0.012, curve: 1 });
  tone(b, { at: 0.36, dur: 0.7, f0: hz('E5'), vol: 0.12, duty: 0.5, curve: 1 });
  tone(b, { at: 0.36, dur: 0.7, f0: hz('C3'), wave: 'triangle', vol: 0.4, curve: 1 });
});

// ---------- music ----------
// An original little western tune in A minor. 8 eighth-notes per bar: note, '-' = hold, '.' = rest.
const MELODY = [
  'A4 - . E4 A4 - B4 C5', 'B4 - A4 - . . E4 -', 'G4 - . D4 G4 - A4 B4', 'A4 - - - . . . .',
  'C5 - A4 - F4 - A4 C5', 'D5 - B4 - G4 - B4 D5', 'E5 - D5 C5 B4 - A4 -', 'G#4 - B4 - E5 - - .',
  'E5 - E5 D5 C5 - D5 E5', 'F5 - E5 D5 A4 - - .', 'D5 - D5 C5 B4 - C5 D5', 'E5 - C5 - G4 - - .',
  'A4 - C5 - F5 - E5 D5', 'E5 - - B4 G#4 - B4 -', 'A4 - C5 E5 A5 - G5 E5', 'A4 - - - - - . .',
];
// Bass: 'boom chick' notes for beats 1 and 3 of each bar.
const BASS = [
  'A2 E3', 'A2 E3', 'G2 D3', 'A2 E3', 'F2 C3', 'G2 D3', 'A2 E3', 'E2 B2',
  'A2 E3', 'D3 A2', 'G2 D3', 'C3 G2', 'F2 C3', 'E2 B2', 'A2 E3', 'A2 E3',
];

// Same tune, three moods. Options: bpm, lead ('square'|'triangle'|'saw'), duty, octave,
// hats ('off'|'all'|'none'), chug, echoAmt, leadVol, bassVol, drums.
writeWav('music-desert', renderSong(MELODY, BASS, { bpm: 116 }));
writeWav('music-mines', renderSong(MELODY, BASS, { bpm: 92, lead: 'triangle', octave: -1, hats: 'none', echoAmt: 0.35, leadVol: 0.35 }));
writeWav('music-train', renderSong(MELODY, BASS, { bpm: 150, duty: 0.5, hats: 'all', chug: true, leadVol: 0.18 }));
