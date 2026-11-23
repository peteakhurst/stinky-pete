import { defineConfig } from 'vite';
import fs from 'node:fs';
import { execFile } from 'node:child_process';

// Dev-only endpoint for the Music Lab's "Save tune to game" button:
// rewrites MELODY + BASS in tools/sfx.js, then runs it to rebuild the WAVs.
function musicLabSave() {
  const FILE = 'tools/sfx.js', BACKUP = 'tools/sfx.backup.js';
  const NOTE_LINE = /^[A-G#0-9 .-]*$/;
  const block = (name, items, perLine) => {
    const lines = [];
    for (let i = 0; i < items.length; i += perLine) lines.push('  ' + items.slice(i, i + perLine).map((s) => `'${s}'`).join(', ') + ',');
    return `const ${name} = [\n${lines.join('\n')}\n];`;
  };
  return {
    name: 'music-lab-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__music-lab/save', (req, res) => {
        const reply = (code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); };
        if (req.method !== 'POST') return reply(405, { ok: false, message: 'POST only' });
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
          try {
            const { melody, bass } = JSON.parse(body);
            const valid = (a) => Array.isArray(a) && a.length > 0 && a.length <= 128 && a.every((s) => typeof s === 'string' && NOTE_LINE.test(s));
            if (!valid(melody) || !valid(bass)) return reply(400, { ok: false, message: 'bad tune data' });
            let src = fs.readFileSync(FILE, 'utf8');
            if (!fs.existsSync(BACKUP)) fs.writeFileSync(BACKUP, src);
            src = src.replace(/const MELODY = \[[\s\S]*?\];/, () => block('MELODY', melody, 4))
              .replace(/const BASS = \[[\s\S]*?\];/, () => block('BASS', bass, 8));
            fs.writeFileSync(FILE, src);
            execFile('node', [FILE], (err, stdout, stderr) =>
              reply(err ? 500 : 200, { ok: !err, message: err ? String(stderr || err.message) : stdout }));
          } catch (e) {
            reply(400, { ok: false, message: e.message });
          }
        });
      });
    },
  };
}

export default defineConfig({ base: './', server: { port: 5180 }, plugins: [musicLabSave()] });
