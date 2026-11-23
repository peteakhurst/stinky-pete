// Download a PixelLab image into the project.
// Usage: node tools/fetch-art.js <url> <public/assets/...png> [--mirror] [--crop x0,x1] [--pad px]
//   --mirror appends a flipped copy so the image tiles seamlessly (for parallax backgrounds).
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const [url, out, ...flags] = process.argv.slice(2);
const opt = (name) => { const i = flags.indexOf(name); return i < 0 ? null : (flags[i + 1] ?? true); };
// <url> can also be a local file path.
let buf;
if (/^https?:/.test(url)) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  buf = Buffer.from(await res.arrayBuffer());
} else buf = fs.readFileSync(url);
let png = PNG.sync.read(buf);

// --crop x0,x1 keeps only those columns; --pad adds transparent space on the right (gaps between repeats).
if (opt('--crop') || opt('--pad')) {
  const [x0, x1] = opt('--crop') ? opt('--crop').split(',').map(Number) : [0, png.width];
  const pad = Number(opt('--pad') || 0), w = x1 - x0;
  const next = new PNG({ width: w + pad, height: png.height });
  PNG.bitblt(png, next, x0, 0, w, png.height, 0, 0);
  png = next;
}
if (opt('--mirror')) {
  const { width: w, height: h } = png;
  const twice = new PNG({ width: w * 2, height: h });
  PNG.bitblt(png, twice, 0, 0, w, h, 0, 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = (y * w + x) * 4, d = (y * w * 2 + (w * 2 - 1 - x)) * 4;
    for (let c = 0; c < 4; c++) twice.data[d + c] = png.data[s + c];
  }
  png = twice;
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, PNG.sync.write(png));
console.log(`✓ ${out} ${png.width}x${png.height}`);
