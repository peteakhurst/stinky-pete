// Turn a PixelLab character ZIP into Phaser-ready horizontal strips.
// Usage: node tools/import-pixellab.js <character_id> <outName> [direction=east]
//   -> public/assets/sprites/<outName>/<animation>.png  (frames side by side)
//   -> public/assets/sprites/<outName>/manifest.json    ({ anim: { frames, frameWidth, frameHeight } })
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { PNG } from 'pngjs';

const [id, outName, dir = 'east'] = process.argv.slice(2);
if (!id || !outName) { console.error('usage: import-pixellab.js <character_id> <outName> [direction]'); process.exit(1); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pixellab-'));
const zip = path.join(tmp, 'c.zip');
execFileSync('curl', ['-fsSL', '-o', zip, `https://api.pixellab.ai/mcp/characters/${id}/download`]);
execFileSync('unzip', ['-q', zip, '-d', tmp]);

const outDir = path.resolve('public/assets/sprites', outName);
fs.mkdirSync(outDir, { recursive: true });
const manifest = {};

// Collect every animation first, then pad all frames (centred) to the largest size so
// switching animations never shifts the sprite or its hitbox.
const pending = [];
const strip = (files, name) => pending.push({ name, imgs: files.map((f) => PNG.sync.read(fs.readFileSync(f))) });

for (const state of fs.readdirSync(tmp).filter((d) => fs.statSync(path.join(tmp, d)).isDirectory())) {
  const rot = path.join(tmp, state, 'rotations', `${dir}.png`);
  if (fs.existsSync(rot)) strip([rot], 'stand');
  const animRoot = path.join(tmp, state, 'animations');
  if (!fs.existsSync(animRoot)) continue;
  for (const anim of fs.readdirSync(animRoot)) {
    const d = path.join(animRoot, anim, dir);
    if (!fs.existsSync(d)) continue;
    const frames = fs.readdirSync(d).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(d, f));
    if (frames.length) strip(frames, anim);
  }
}
const W = Math.max(...pending.flatMap((a) => a.imgs.map((i) => i.width)));
const H = Math.max(...pending.flatMap((a) => a.imgs.map((i) => i.height)));
for (const { name, imgs } of pending) {
  const out = new PNG({ width: W * imgs.length, height: H });
  imgs.forEach((img, i) => PNG.bitblt(img, out, 0, 0, img.width, img.height,
    i * W + Math.floor((W - img.width) / 2), Math.floor((H - img.height) / 2)));
  fs.writeFileSync(path.join(outDir, `${name}.png`), PNG.sync.write(out));
  manifest[name] = { frames: imgs.length, frameWidth: W, frameHeight: H };
  console.log(`✓ ${outName}/${name}.png  ${imgs.length} frames @ ${W}x${H}`);
}
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
fs.rmSync(tmp, { recursive: true, force: true });
