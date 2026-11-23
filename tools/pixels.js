// Code-based pixel art: draw sprites as text grids, export PNG spritesheets.
// Fallback/companion to PixelLab — great for tiles, UI, items, quick placeholders.
// Usage: npm run pixels   (renders every sprite in tools/sprites/*.js)
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const dir = path.resolve('tools/sprites');
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
  const { default: s } = await import(path.join(dir, file));
  // s = { out, palette: {char: '#rrggbb'}, frames: [ [ 'row', ... ], ... ] }
  const h = s.frames[0].length;
  const w = s.frames[0][0].length;
  const png = new PNG({ width: w * s.frames.length, height: h });
  s.frames.forEach((frame, f) => {
    frame.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const i = ((y * png.width) + f * w + x) * 4;
        const hex = s.palette[ch];
        if (!hex) { png.data[i + 3] = 0; return; } // '.' or unknown = transparent
        png.data[i] = parseInt(hex.slice(1, 3), 16);
        png.data[i + 1] = parseInt(hex.slice(3, 5), 16);
        png.data[i + 2] = parseInt(hex.slice(5, 7), 16);
        png.data[i + 3] = 255;
      });
    });
  });
  fs.mkdirSync(path.dirname(s.out), { recursive: true });
  fs.writeFileSync(s.out, PNG.sync.write(png));
  console.log(`✓ ${s.out}  (${s.frames.length} frame${s.frames.length > 1 ? 's' : ''}, ${w}x${h})`);
}
