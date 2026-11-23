// Music Lab: a piano roll for the Stinky Pete synth. Uses the exact same engine as the game (tools/synth.js).
import { renderSong, tone, pluck, hz, shiftOctave, normalize, wavBytes, SR, SONG_DEFAULTS, NOTE_NAMES } from './synth.js';

// ---------- the original tune (same as tools/sfx.js) ----------
const ORIGINAL = {
  melody: [
    'A4 - . E4 A4 - B4 C5', 'B4 - A4 - . . E4 -', 'G4 - . D4 G4 - A4 B4', 'A4 - - - . . . .',
    'C5 - A4 - F4 - A4 C5', 'D5 - B4 - G4 - B4 D5', 'E5 - D5 C5 B4 - A4 -', 'G#4 - B4 - E5 - - .',
    'E5 - E5 D5 C5 - D5 E5', 'F5 - E5 D5 A4 - - .', 'D5 - D5 C5 B4 - C5 D5', 'E5 - C5 - G4 - - .',
    'A4 - C5 - F5 - E5 D5', 'E5 - - B4 G#4 - B4 -', 'A4 - C5 E5 A5 - G5 E5', 'A4 - - - - - . .',
  ],
  bass: ['A2 E3', 'A2 E3', 'G2 D3', 'A2 E3', 'F2 C3', 'G2 D3', 'A2 E3', 'E2 B2',
    'A2 E3', 'D3 A2', 'G2 D3', 'C3 G2', 'F2 C3', 'E2 B2', 'A2 E3', 'A2 E3'],
};
const PRESETS = {
  desert: { bpm: 116 },
  mines: { bpm: 92, lead: 'triangle', octave: -1, hats: 'none', echoAmt: 0.35, leadVol: 0.35 },
  train: { bpm: 150, duty: 0.5, hats: 'all', chug: true, leadVol: 0.18 },
};

// ---------- layout ----------
const CELL_W = 22, CELL_H = 16, LABEL_W = 52;
const ROWS = []; // top = highest note
for (let oct = 6; oct >= 3; oct--) for (let i = 11; i >= 0; i--) ROWS.push(NOTE_NAMES[i] + oct);
const ROW_NOTES = ROWS.slice(ROWS.indexOf('C6'), ROWS.indexOf('A3') + 1);
const IN_SCALE = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
const BASS_NOTES = ['.', ...['C2', 'C#2', 'D2', 'D#2', 'E2', 'F2', 'F#2', 'G2', 'G#2', 'A2', 'A#2', 'B2',
  'C3', 'C#3', 'D3', 'D#3', 'E3', 'F3', 'F#3', 'G3', 'G#3', 'A3']];

// ---------- state ----------
let notes = [];   // { step, len, note }
let bass = [];    // ['A2 E3', ...] one per bar
let bars = 16;
let opts = { ...SONG_DEFAULTS, ...PRESETS.desert };

const $ = (id) => document.getElementById(id);
const grid = $('grid'), labels = $('labels'), scroller = $('scroller');
const gctx = grid.getContext('2d'), lctx = labels.getContext('2d');

// ---------- text <-> notes ----------
function toMelody() {
  const steps = Array(bars * 8).fill('.');
  for (const n of notes) {
    steps[n.step] = n.note;
    for (let k = 1; k < n.len; k++) steps[n.step + k] = '-';
  }
  return Array.from({ length: bars }, (_, b) => steps.slice(b * 8, b * 8 + 8).join(' '));
}
function fromMelody(lines) {
  const steps = lines.flatMap((l) => l.trim().split(/\s+/));
  const out = [];
  steps.forEach((s, i) => {
    if (s === '-' || s === '.') return;
    let len = 1;
    while (steps[i + len] === '-') len++;
    out.push({ step: i, len, note: s });
  });
  return out;
}

function load({ melody, bass: b }) {
  bars = melody.length;
  notes = fromMelody(melody);
  bass = Array.from({ length: bars }, (_, i) => b[i] ?? 'A2 E3');
  layout();
  changed();
}

// ---------- drawing ----------
function layout() {
  const dpr = window.devicePixelRatio || 1;
  const w = bars * 8 * CELL_W, h = ROW_NOTES.length * CELL_H;
  for (const [c, cw] of [[grid, w], [labels, LABEL_W]]) {
    c.width = cw * dpr; c.height = h * dpr; c.style.width = cw + 'px'; c.style.height = h + 'px';
    c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  $('bassLabel').style.width = LABEL_W + 'px';
  buildBass();
  drawLabels();
  draw();
}

function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

function drawLabels() {
  lctx.clearRect(0, 0, LABEL_W, labels.height);
  lctx.font = '11px ui-monospace, Menlo, monospace';
  lctx.textBaseline = 'middle';
  ROW_NOTES.forEach((n, r) => {
    const sharp = n.includes('#');
    lctx.fillStyle = sharp ? '#1a110d' : IN_SCALE.has(n[0]) ? css('--scale') : css('--off');
    lctx.fillRect(0, r * CELL_H, LABEL_W, CELL_H);
    lctx.fillStyle = n.startsWith('C') && !sharp ? css('--accent-2') : sharp ? css('--muted') : css('--text');
    lctx.fillText(n, 8, r * CELL_H + CELL_H / 2 + 1);
  });
}

let playStep = -1;
function draw() {
  const W = bars * 8 * CELL_W;
  gctx.clearRect(0, 0, W, grid.height);
  ROW_NOTES.forEach((n, r) => {
    gctx.fillStyle = n.includes('#') ? '#1a110d' : IN_SCALE.has(n[0]) ? css('--scale') : css('--off');
    gctx.fillRect(0, r * CELL_H, W, CELL_H);
  });
  // grid lines: thin per step, medium per beat, thick per bar
  for (let s = 0; s <= bars * 8; s++) {
    gctx.fillStyle = s % 8 === 0 ? css('--bar') : s % 2 === 0 ? '#4a3329' : '#33241d';
    gctx.fillRect(s * CELL_W, 0, s % 8 === 0 ? 2 : 1, grid.height);
  }
  for (let r = 0; r <= ROW_NOTES.length; r++) {
    gctx.fillStyle = '#1a110d';
    gctx.fillRect(0, r * CELL_H, W, 1);
  }
  if (playStep >= 0) {
    gctx.fillStyle = 'rgba(255,236,39,0.12)';
    gctx.fillRect(playStep * CELL_W, 0, CELL_W, grid.height);
  }
  // notes
  for (const n of notes) {
    const r = ROW_NOTES.indexOf(n.note);
    if (r < 0) continue;
    const x = n.step * CELL_W + 1, y = r * CELL_H + 2, w = n.len * CELL_W - 2, h = CELL_H - 3;
    const lit = playStep >= n.step && playStep < n.step + n.len;
    gctx.fillStyle = lit ? css('--accent-2') : css('--accent');
    gctx.beginPath(); gctx.roundRect(x, y, w, h, 3); gctx.fill();
    gctx.fillStyle = 'rgba(255,255,255,0.35)';
    gctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 2);
  }
  // bar numbers
  gctx.fillStyle = css('--muted');
  gctx.font = '10px ui-monospace, Menlo, monospace';
  for (let b = 0; b < bars; b++) gctx.fillText(b + 1, b * 8 * CELL_W + 5, 11);
}

function buildBass() {
  const el = $('bass');
  el.innerHTML = '';
  for (let b = 0; b < bars; b++) {
    const cell = document.createElement('div');
    cell.className = 'bar';
    cell.style.width = 8 * CELL_W + 'px';
    const parts = (bass[b] || '. .').split(/\s+/);
    for (let k = 0; k < 2; k++) {
      const sel = document.createElement('select');
      sel.title = k ? 'chick (beat 3)' : 'boom (beat 1)';
      for (const n of BASS_NOTES) sel.add(new Option(n === '.' ? '—' : n, n));
      sel.value = BASS_NOTES.includes(parts[k]) ? parts[k] : '.';
      sel.onchange = () => {
        const p = (bass[b] || '. .').split(/\s+/);
        p[k] = sel.value;
        bass[b] = `${p[0] ?? '.'} ${p[1] ?? '.'}`;
        if (sel.value !== '.') preview(sel.value, 'triangle');
        changed();
      };
      cell.append(sel);
    }
    el.append(cell);
  }
}

// ---------- editing ----------
function cellAt(e) {
  const r = grid.getBoundingClientRect();
  return { step: Math.floor((e.clientX - r.left) / CELL_W), row: Math.floor((e.clientY - r.top) / CELL_H) };
}
let drag = null;
grid.addEventListener('pointerdown', (e) => {
  const { step, row } = cellAt(e);
  const note = ROW_NOTES[row];
  if (!note || step < 0 || step >= bars * 8) return;
  const hit = notes.find((n) => n.note === note && step >= n.step && step < n.step + n.len);
  if (hit || e.button === 2) { notes = notes.filter((n) => n !== hit); changed(); return; }
  // One note at a time: trim/remove whatever was playing at this step.
  notes = notes.filter((n) => n.step !== step).map((n) => (step > n.step && step < n.step + n.len ? { ...n, len: step - n.step } : n));
  const created = { step, len: 1, note };
  notes.push(created);
  drag = created;
  grid.setPointerCapture(e.pointerId);
  preview(note);
  changed();
});
grid.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const { step } = cellAt(e);
  const next = notes.filter((n) => n.step > drag.step).reduce((m, n) => Math.min(m, n.step), bars * 8);
  const len = Math.max(1, Math.min(step - drag.step + 1, next - drag.step));
  if (len !== drag.len) { drag.len = len; changed(); }
});
grid.addEventListener('pointerup', () => { drag = null; });
grid.addEventListener('contextmenu', (e) => e.preventDefault());
labels.addEventListener('pointerdown', (e) => {
  const r = labels.getBoundingClientRect();
  const n = ROW_NOTES[Math.floor((e.clientY - r.top) / CELL_H)];
  if (n) preview(n);
});

// ---------- audio ----------
let ctx, source, startedAt = 0, playing = false, buffer, eighth = 0;
const audio = () => (ctx ??= new AudioContext());

function render() {
  const samples = renderSong(toMelody(), bass, opts);
  eighth = 60 / opts.bpm / 2;
  buffer = audio().createBuffer(1, samples.length, SR);
  buffer.copyToChannel(samples, 0);
}

function play(fromStep = 0) {
  stop(false);
  render();
  source = audio().createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(audio().destination);
  const offset = (fromStep * eighth) % buffer.duration;
  source.start(0, offset);
  startedAt = audio().currentTime - offset;
  playing = true;
  $('play').textContent = '■ Stop';
  requestAnimationFrame(tick);
}
function stop(reset = true) {
  source?.stop();
  source = null;
  if (reset) { playing = false; playStep = -1; $('play').textContent = '▶ Play'; draw(); }
}
function currentStep() {
  if (!playing || !buffer) return 0;
  return Math.floor(((audio().currentTime - startedAt) % buffer.duration) / eighth);
}
function tick() {
  if (!playing) return;
  const s = currentStep();
  if (s !== playStep) {
    playStep = s;
    draw();
    if ($('follow').checked) {
      const x = s * CELL_W;
      if (x < scroller.scrollLeft || x > scroller.scrollLeft + scroller.clientWidth - 60) scroller.scrollLeft = x - 40;
    }
  }
  requestAnimationFrame(tick);
}
function preview(note, wave = opts.lead) {
  const b = new Float32Array(Math.round(0.3 * SR));
  const n = wave === 'triangle' && /[23]$/.test(note) ? note : shiftOctave(note, opts.octave);
  if (wave === 'guitar') pluck(b, { dur: 0.28, f0: hz(n), vol: 0.5 });
  else tone(b, { dur: 0.28, f0: hz(n), wave, duty: opts.duty, vol: 0.5, curve: 1 });
  normalize(b, 0.5);
  const ab = audio().createBuffer(1, b.length, SR);
  ab.copyToChannel(b, 0);
  const s = audio().createBufferSource();
  s.buffer = ab; s.connect(audio().destination); s.start();
}

// Re-render after edits (debounced) and keep playing from the same spot.
let timer;
function changed() {
  draw();
  writeCode();
  save();
  clearTimeout(timer);
  if (playing) timer = setTimeout(() => play(currentStep()), 150);
}

// ---------- controls ----------
const CONTROLS = ['bpm', 'lead', 'duty', 'octave', 'hats', 'drums', 'chug', 'echoAmt', 'leadVol', 'bassVol'];
function syncControls() {
  for (const k of CONTROLS) {
    const el = $(k);
    if (el.type === 'checkbox') el.checked = !!opts[k]; else el.value = opts[k];
    const out = document.querySelector(`output[for=${k}]`);
    if (out) out.textContent = opts[k];
  }
}
for (const k of CONTROLS) {
  $(k).addEventListener('input', (e) => {
    const el = e.target;
    opts[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' || k === 'octave' ? +el.value : el.value;
    syncControls();
    changed();
  });
}
$('preset').onchange = (e) => { opts = { ...SONG_DEFAULTS, ...PRESETS[e.target.value] }; syncControls(); changed(); };
$('play').onclick = () => (playing ? stop() : play());
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !/TEXTAREA|SELECT|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); $('play').click(); }
});
$('addBar').onclick = () => { bars++; bass.push(bass[bass.length - 1] ?? 'A2 E3'); layout(); changed(); };
$('removeBar').onclick = () => {
  if (bars <= 1) return;
  bars--; bass.length = bars;
  notes = notes.filter((n) => n.step < bars * 8).map((n) => ({ ...n, len: Math.min(n.len, bars * 8 - n.step) }));
  layout(); changed();
};
$('clear').onclick = () => { notes = []; changed(); };
$('reset').onclick = () => load(ORIGINAL);
$('download').onclick = () => {
  const blob = new Blob([wavBytes(renderSong(toMelody(), bass, opts))], { type: 'audio/wav' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'my-tune.wav' });
  a.click();
  URL.revokeObjectURL(a.href);
};

// ---------- code panel ----------
const q = (s) => `'${s}'`;
function arrayCode(name, items, perLine) {
  const lines = [];
  for (let i = 0; i < items.length; i += perLine) lines.push('  ' + items.slice(i, i + perLine).map(q).join(', ') + ',');
  return `const ${name} = [\n${lines.join('\n')}\n];`;
}
function optionsCode() {
  const diff = Object.entries(opts).filter(([k, v]) => SONG_DEFAULTS[k] !== v || k === 'bpm')
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? q(v) : v}`);
  return `{ ${diff.join(', ')} }`;
}
function writeCode() {
  if (document.activeElement === $('code')) return; // don't clobber while typing
  $('code').value = `${arrayCode('MELODY', toMelody(), 4)}\n${arrayCode('BASS', bass, 8)}\n\n`
    + `writeWav('music-mytune', renderSong(MELODY, BASS, ${optionsCode()}));`;
}
function parseArray(text, name) {
  const m = new RegExp(`${name}\\s*=\\s*\\[([\\s\\S]*?)\\]`).exec(text);
  return m ? [...m[1].matchAll(/'([^']*)'|"([^"]*)"/g)].map((x) => x[1] ?? x[2]) : null;
}
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('code').value); status('Copied!'); } catch { $('code').select(); }
};
$('load').onclick = () => {
  const melody = parseArray($('code').value, 'MELODY');
  if (!melody?.length) return status('Couldn\'t find a MELODY = [ ... ] in the text.');
  try { fromMelody(melody).forEach((n) => hz(n.note)); } catch (e) { return status(e.message); }
  load({ melody, bass: parseArray($('code').value, 'BASS') ?? [] });
  status('Loaded.');
};

// ---------- save to game (dev server endpoint in vite.config.js) ----------
function status(msg) { $('status').textContent = msg; }
$('save').onclick = async () => {
  status('Saving…');
  try {
    const res = await fetch('/__music-lab/save', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ melody: toMelody(), bass }),
    });
    const data = await res.json();
    status(data.ok ? 'Saved! Refresh the game to hear it.' : `Save failed: ${data.message}`);
  } catch {
    status('Save needs the dev server (npm run dev). Use Copy instead.');
  }
};

// ---------- remember your work between visits ----------
const KEY = 'stinky-pete-music-lab';
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ melody: toMelody(), bass, opts })); } catch { /* private mode etc. */ }
}
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s?.melody?.length) { opts = { ...SONG_DEFAULTS, ...s.opts }; return s; }
  } catch { /* ignore */ }
  return null;
}

const saved = restore();
syncControls();
load(saved ?? ORIGINAL);
