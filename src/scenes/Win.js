import Phaser from 'phaser';

// Shown after the last recipe page.
export default class Win extends Phaser.Scene {
  constructor() { super('Win'); }

  create() {
    const { width, height } = this.scale;
    this.registry.get('music')?.stop();
    this.registry.remove('music');
    this.sound.play('page', { volume: 0.6 });
    const stats = this.registry.get('chillies') ?? [];
    const got = stats.reduce((a, s) => a + (s?.got ?? 0), 0);
    const total = stats.reduce((a, s) => a + (s?.total ?? 0), 0);
    this.cameras.main.setBackgroundColor('#2b1810');
    this.add.text(width / 2, height / 2 - 30, 'ALL 4 PAGES FOUND!', {
      fontFamily: 'monospace', fontSize: '24px', color: '#ffec27', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5);
    this.add.text(width / 2, height / 2 + 14,
      "Grandma Rosa's chilli con carne is complete.\nThe Cook-Off is ON, Baron Von Bland.\n\nPress SPACE to play again", {
        fontFamily: 'monospace', fontSize: '12px', color: '#fff1e8', align: 'center',
      }).setOrigin(0.5, 0);
    this.add.image(width / 2 - 52, height / 2 - 6, 'chilli');
    this.add.text(width / 2 - 42, height / 2 - 6, `CHILLIES ${got} / ${total}${got === total ? '  PERFECT!' : ''}`, {
      fontFamily: 'monospace', fontSize: '12px', color: '#e43b44', stroke: '#000', strokeThickness: 3,
    }).setOrigin(0, 0.5);
    this.input.keyboard.once('keydown-SPACE', () => { this.registry.set('chillies', []); this.scene.start('Game', { level: 0 }); });
  }
}
