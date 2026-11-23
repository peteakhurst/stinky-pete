import level1 from './level1.js';
import level2 from './level2.js';
import level3 from './level3.js';
import level4 from './level4.js';

// One entry per level. tiles = frames in ground.png (top crust, fill).
// far/mid = parallax layers in public/assets/bg/. autoScroll moves the background on its own (the train!).
export default [
  {
    name: 'Dusty Gulch', page: 'Beans', map: level1,
    tiles: { top: 0, fill: 1 }, far: 'gulch-far', mid: 'gulch-mid', sky: '#5ec8d8', music: 'music-desert', dust: 0xd9a066,
  },
  {
    name: 'Rattlesnake Canyon', page: 'Onions & Garlic', map: level2,
    tiles: { top: 0, fill: 1 }, far: 'canyon-far', mid: 'canyon-mid', sky: '#f08a4b', music: 'music-desert', dust: 0xd9a066,
  },
  {
    name: 'The Pepper Mines', page: 'Chillies', map: level3,
    tiles: { top: 2, fill: 3 }, far: 'mines-far', mid: null, sky: '#1a1214', dark: true, music: 'music-mines', dust: 0x8a7f76,
  },
  {
    name: 'The Runaway Train', page: 'Beef & the Secret Spice', map: level4,
    tiles: { top: 4, fill: 5 }, far: 'train-far', mid: 'train-mid', moon: 'train-moon', sky: '#2a1d4a', autoScroll: 1.2, horizon: 196,
    music: 'music-train', dust: 0x9c7b4a,
  },
];
