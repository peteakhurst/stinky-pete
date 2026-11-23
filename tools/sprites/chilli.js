// Collectible chilli (12x12). Frame 0 = normal, frame 1 = HUD icon (same art; kept for future shine anim).
const art = [
  '........gg..',
  '.......gG...',
  '.....kkGk...',
  '....krrrrk..',
  '...krwwrrdk.',
  '...krwrrrdk.',
  '..krrrrrdk..',
  '..krrrrddk..',
  '.krrrrddk...',
  '.krrrddk....',
  'krrddkk.....',
  'kkkk........',
];
export default {
  out: 'public/assets/sprites/chilli.png',
  palette: { k: '#4a1020', r: '#e43b44', d: '#a22633', w: '#ffccaa', g: '#63c74d', G: '#265c42' },
  frames: [art],
};
