import Phaser from 'phaser';

// Loads everything. Character animations come from each folder's manifest.json
// (written by `npm run import-art`), so new PixelLab animations load automatically.
const CHARACTERS = ['pete', 'bandit'];
const SOUNDS = ['shoot', 'reload', 'lasso', 'catch', 'jump', 'land', 'stomp', 'hurt', 'bandit-hit', 'bandit-die',
  'chilli', 'checkpoint', 'page', 'music-desert', 'music-mines', 'music-train'];

// Per-animation tweaks: frame range, speed, looping.
const OVERRIDES = {
  'pete-shoot': { start: 4, frameRate: 16 },   // skip the slow draw, keep the bang
  'pete-jump': { start: 3, end: 5, frameRate: 8, repeat: -1 }, // airborne frames only
};

export default class Preload extends Phaser.Scene {
  constructor() { super('Preload'); }

  preload() {
    this.load.spritesheet('ground', 'assets/tiles/ground.png', { frameWidth: 16, frameHeight: 16 });
    this.load.image('bullet', 'assets/sprites/bullet.png');
    this.load.spritesheet('page', 'assets/sprites/page.png', { frameWidth: 12, frameHeight: 12 });
    this.load.spritesheet('heart', 'assets/ui/heart.png', { frameWidth: 8, frameHeight: 8 });
    this.load.image('chilli', 'assets/sprites/chilli.png');
    this.load.spritesheet('flag', 'assets/sprites/flag.png', { frameWidth: 16, frameHeight: 32 });

    // Sound effects + music (made by `npm run sfx`).
    for (const key of SOUNDS) this.load.audio(key, `assets/audio/${key}.wav`);

    // Parallax backgrounds + decorations. Missing files are just skipped in-game.
    for (const bg of ['gulch', 'canyon', 'mines', 'train']) {
      this.load.image(`${bg}-far`, `assets/bg/${bg}-far.png`);
      if (bg === 'gulch' || bg === 'canyon') this.load.image(`${bg}-mid`, `assets/bg/${bg}-mid.png`);
    }
    this.load.image('train-moon', 'assets/bg/train-moon.png');
    for (const prop of ['cactus', 'barrel', 'skull', 'minecart', 'lantern', 'crate']) {
      this.load.image(prop, `assets/props/${prop}.png`);
    }

    for (const name of CHARACTERS) {
      this.load.json(`${name}-manifest`, `assets/sprites/${name}/manifest.json`);
      this.load.once(`filecomplete-json-${name}-manifest`, (key, type, manifest) => {
        for (const [anim, m] of Object.entries(manifest)) {
          this.load.spritesheet(`${name}-${anim}`, `assets/sprites/${name}/${anim}.png`, {
            frameWidth: m.frameWidth, frameHeight: m.frameHeight,
          });
        }
      });
    }
  }

  create() {
    // Turn every loaded strip into an animation called e.g. "pete-run".
    for (const name of CHARACTERS) {
      const manifest = this.cache.json.get(`${name}-manifest`) ?? {};
      for (const anim of Object.keys(manifest)) {
        const key = `${name}-${anim}`;
        const looping = /run|walk|idle|breath/i.test(anim);
        const o = OVERRIDES[key] ?? {};
        this.anims.create({
          key,
          frames: this.anims.generateFrameNumbers(key, { start: o.start ?? 0, end: o.end ?? -1 }),
          frameRate: o.frameRate ?? (looping ? 10 : 14),
          repeat: o.repeat ?? (looping ? -1 : 0),
        });
      }
    }
    this.scene.start('Game');
  }
}
