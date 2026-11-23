// Checkpoint flag (16x32). Frame 0 = not reached (grey, drooping), frame 1 = reached (red with a chilli).
const W = 16;
const pad = (s) => s.padEnd(W, '.');
const pole = (cloth = '') => pad('...pP' + cloth);
const base = [pad('..bbbbb'), pad('.bbbbbbb')];

const down = [pad('...oo'), pad('...oo')];
for (let y = 2; y < 22; y++) down.push(pole());
['gggg', 'ggggg', 'gGgg', 'ggg', 'gg'].forEach((c) => down.push(pole(c)));
while (down.length < 30) down.push(pole());
down.push(...base);

const up = [pad('...yy'), pad('...yy')];
['rrrrrrrrr', 'rrrrrrrrrr', 'rrrrrkyrrr', 'rrrrkyrrrr', 'rrrkyrrrr', 'rrrrrrrr', 'Rrrrrrr'].forEach((c) => up.push(pole(c)));
while (up.length < 30) up.push(pole());
up.push(...base);

export default {
  out: 'public/assets/sprites/flag.png',
  palette: { p: '#8b5a2b', P: '#4a342a', o: '#9a9a9a', y: '#ffec27', r: '#e43b44', R: '#a22633', k: '#63c74d',
    g: '#8a8a8a', G: '#5f574f', b: '#4a342a' },
  frames: [down, up],
};
