import Phaser from 'phaser';

// Boot: tiny setup before loading anything (settings, save data, etc).
export default class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() { this.scene.start('Preload'); }
}
