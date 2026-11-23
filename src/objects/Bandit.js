import Phaser from 'phaser';
import fitBody from './fitBody.js';

// A Bland Bandit. Walks back and forth on its platform, turning at walls, ledges and other bandits.
export default class Bandit extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'bandit-stand');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    fitBody(this, 18, 32); // hitbox smaller than the canvas
    this.body.setMaxVelocityY(480);

    this.hp = 2;
    this.speed = 40;
    this.direction = -1;       // -1 = left, 1 = right
    this.stunnedUntil = 0;     // timestamp; lasso sets this
    this.turnedAt = 0;
    this.dead = false;
    this.play('bandit-walk', true);
  }

  isStunned(time) { return time < this.stunnedUntil; }

  turn() {
    const now = this.scene.time.now;
    if (now - this.turnedAt < 150) return; // don't jitter back and forth
    this.turnedAt = now;
    this.direction *= -1;
  }

  update(time) {
    if (!this.active || this.dead) return;
    if (this.isStunned(time)) { this.setVelocityX(0); return; }

    const body = this.body;
    if (body.blocked.left && this.direction < 0) this.turn();
    if (body.blocked.right && this.direction > 0) this.turn();

    // Ledge check: is there ground just ahead of our front foot?
    if (body.blocked.down) {
      const aheadX = body.center.x + this.direction * (body.halfWidth + 2);
      const belowY = body.bottom + 2;
      if (!this.scene.groundLayer.getTileAtWorldXY(aheadX, belowY)) this.turn();
    }

    this.setVelocityX(this.speed * this.direction);
    this.setFlipX(this.direction < 0); // sprite faces right by default
  }

  // fromX = where the hit came from, so the bandit flies away from it
  hit(damage = 1, fromX = this.x) {
    if (this.dead) return;
    this.hp -= damage;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.active && !this.dead
      && (this.isStunned(this.scene.time.now) ? this.setTint(0xc8a060) : this.clearTint()));
    if (this.hp <= 0) this.die(fromX);
    else this.scene.sfx('bandit-hit');
  }

  // Cartoon death: pop up, spin, and fall off the bottom of the screen.
  die(fromX) {
    const scene = this.scene;
    this.dead = true;
    this.body.enable = false;
    this.anims.stop();
    this.setTint(0xffffff);
    scene.sfx('bandit-die');
    scene.cameras.main.shake(100, 0.004);
    // A tiny "hit-stop" freeze makes the kill feel punchy.
    scene.physics.world.pause();
    scene.time.delayedCall(60, () => scene.physics.world.resume());

    const away = Math.sign(this.x - fromX) || 1;
    scene.tweens.add({ targets: this, y: this.y - 24, duration: 220, ease: 'Quad.easeOut' });
    scene.tweens.add({
      targets: this, x: this.x + away * 60, angle: away * 540, duration: 900, ease: 'Linear',
    });
    scene.tweens.add({
      targets: this, y: this.y + 260, alpha: 0.6, delay: 220, duration: 680, ease: 'Quad.easeIn',
      onComplete: () => this.destroy(),
    });
  }
}
