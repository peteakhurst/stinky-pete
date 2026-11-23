import Phaser from 'phaser';
import LEVELS from '../data/levels.js';
import Bandit from '../objects/Bandit.js';
import fitBody from '../objects/fitBody.js';

const TILE = 16;
// Movement feel. Tweak these and refresh!
const PHYS = {
  speed: 140,        // top run speed
  accel: 1200,       // how fast Pete gets up to speed on the ground
  airAccel: 800,     // ...and in the air
  friction: 1400,    // how fast he stops on the ground when you let go
  airDrag: 300,      // ...and in the air
  jump: -360,        // jump strength
  jumpCut: -140,     // releasing jump early clamps upward speed to this (short hop)
  fallGravity: 450,  // extra gravity while falling
  maxFall: 480,      // terminal velocity
  coyote: 100,       // ms you can still jump after running off a ledge
  jumpBuffer: 100,   // ms a jump press is remembered before landing
  stompBounce: -260, // bounce off a bandit's head
};
const DECOR = { c: 'cactus', b: 'barrel', k: 'skull', m: 'minecart', l: 'lantern', x: 'crate' };


export default class Game extends Phaser.Scene {
  constructor() { super('Game'); }

  init(data) {
    this.levelIndex = data.level ?? 0;
    this.config = LEVELS[this.levelIndex];
    this.levelDone = false;
    this.dying = false;
    this.checkpoint = data.checkpoint ?? null;          // {x, y} once the flag has been reached
    this.chilliTaken = new Set(data.chilliTaken ?? []); // chillies already eaten (kept after dying)
  }

  create() {
    this.physics.world.resume();     // in case a restart happened mid hit-stop / death freeze
    this.cameras.main.resetFX();
    this.makeFxTextures();
    this.buildBackground();
    this.buildLevel();
    this.createHud();

    this.keys = this.input.keyboard.addKeys({
      left: 'LEFT', right: 'RIGHT', up: 'UP', jump: 'SPACE', shoot: 'X', lasso: 'Z',
    });

    // Groups
    this.bullets = this.physics.add.group({ allowGravity: false, maxSize: 6 });

    // Collisions
    this.physics.add.collider(this.pete, this.groundLayer);
    this.physics.add.collider(this.bandits, this.groundLayer);
    this.physics.add.collider(this.bullets, this.groundLayer, (b) => { this.sparks.explode(5, b.x, b.y); b.destroy(); });
    this.physics.add.overlap(this.bullets, this.bandits, (b, bandit) => {
      this.sparks.explode(4, b.x, b.y);
      const fromX = b.x - b.body.velocity.x; // the side the bullet came from
      b.destroy();
      bandit.hit(1, fromX);
    });
    this.physics.add.overlap(this.pete, this.chillies, (pete, chilli) => this.eatChilli(chilli));
    if (this.flag) this.physics.add.overlap(this.pete, this.flag, () => this.reachCheckpoint());
    this.physics.add.collider(this.bandits, this.bandits, (a, b) => { a.turn(); b.turn(); });
    this.physics.add.overlap(this.pete, this.bandits, (pete, bandit) => this.touchBandit(pete, bandit));
    this.physics.add.overlap(this.pete, this.page, () => this.collectPage());

    // Camera
    this.cameras.main.setBounds(0, 0, this.levelWidth, this.levelHeight);
    this.physics.world.setBounds(0, 0, this.levelWidth, this.levelHeight + 100);
    this.cameras.main.startFollow(this.pete, true, 0.12, 0.12);
    this.cameras.main.setBackgroundColor(this.config.sky);
    if (this.config.dark) this.addDarkness();

    this.playMusic();
    if (!this.checkpoint) this.showTitleCard();
    else this.cameras.main.fadeIn(250);
  }

  // ---------- sound ----------
  sfx(key, config = {}) {
    // A little random detune stops repeated sounds getting annoying.
    this.sound.play(key, { volume: 0.5, detune: Phaser.Math.Between(-60, 60), ...config });
  }

  playMusic() {
    // Music lives in the registry so it keeps playing (not restarting) when Pete respawns.
    const key = this.config.music, current = this.registry.get('music');
    if (current?.key === key && current.isPlaying) { current.setVolume(0.35); return; }
    current?.stop();
    const music = this.sound.add(key, { loop: true, volume: 0.35 });
    music.play();
    this.registry.set('music', music);
  }

  // ---------- juice (particles) ----------
  makeFxTextures() {
    const make = (key, w, h, draw) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    make('dust', 4, 4, (g) => g.fillStyle(0xffffff).fillRect(1, 0, 2, 4).fillRect(0, 1, 4, 2));
    make('spark', 2, 2, (g) => g.fillStyle(0xffffff).fillRect(0, 0, 2, 2));
    make('flash', 9, 9, (g) => {
      g.fillStyle(0xffec27).fillRect(3, 0, 3, 9).fillRect(0, 3, 9, 3);
      g.fillStyle(0xffffff).fillRect(3, 3, 3, 3);
    });

    this.dust = this.add.particles(0, 0, 'dust', {
      emitting: false, lifespan: { min: 250, max: 450 }, speed: { min: 10, max: 45 }, angle: { min: 200, max: 340 },
      scale: { start: 1, end: 0 }, alpha: { start: 0.9, end: 0 }, gravityY: -30, tint: this.config.dust ?? 0xd9a066,
    }).setDepth(4);
    this.sparks = this.add.particles(0, 0, 'spark', {
      emitting: false, lifespan: 220, speed: { min: 40, max: 120 }, scale: { start: 1, end: 0 },
      tint: [0xffec27, 0xffa300, 0xffffff], gravityY: 300,
    }).setDepth(6);
  }

  // ---------- background (parallax) ----------
  buildBackground() {
    const { width, height } = this.scale;
    const horizon = this.config.horizon ?? 214; // where the mid layer's feet sit (just behind the ground)
    // Each layer is a repeating strip fixed to the screen; update() slides it at its own speed.
    this.parallax = [];
    const addLayer = (key, factor, bottom, tint) => {
      if (!this.textures.exists(key)) return;
      const h = this.textures.get(key).getSourceImage().height;
      const layer = this.add.tileSprite(0, bottom - h, width, h, key)
        .setOrigin(0, 0).setScrollFactor(0).setDepth(-10 + factor * 10);
      if (tint) layer.setTint(tint); // knock the background back so the action pops
      this.parallax.push({ layer, factor });
    };
    if (this.config.moon) this.add.image(width - 90, 60, this.config.moon).setScrollFactor(0).setDepth(-8.4);
    addLayer(this.config.far, 0.15, height, 0xd8d0d0);
    if (this.config.mid === 'train-mid') this.makeTelegraphPoles();
    addLayer(this.config.mid, 0.45, horizon, 0xeeeeee);
  }

  // Free, code-drawn mid layer for the train: poles + sagging wires whizzing past.
  makeTelegraphPoles() {
    if (this.textures.exists('train-mid')) return;
    const w = 240, h = 120, g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x1a1230); // dark silhouette against the night
    g.fillRect(118, 10, 5, h - 10);         // pole
    g.fillRect(104, 18, 33, 4);             // crossbar
    g.fillRect(108, 30, 25, 3);             // lower crossbar
    g.lineStyle(1, 0x1a1230);
    for (const y of [20, 31]) {             // wires that sag between poles
      for (const [x0, x1] of [[0, 120], [120, 240]]) {
        new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(x0, y),
          new Phaser.Math.Vector2((x0 + x1) / 2, y + 10), new Phaser.Math.Vector2(x1, y)).draw(g);
      }
    }
    g.generateTexture('train-mid', w, h);
    g.destroy();
  }

  // Dark edges for underground levels: a radial gradient drawn once onto a canvas texture.
  addDarkness() {
    const { width, height } = this.scale;
    if (!this.textures.exists('darkness')) {
      const tex = this.textures.createCanvas('darkness', width, height);
      const ctx = tex.getContext();
      const grad = ctx.createRadialGradient(width / 2, height / 2, 60, width / 2, height / 2, width * 0.62);
      grad.addColorStop(0, 'rgba(10,5,5,0)');
      grad.addColorStop(1, 'rgba(10,5,5,0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      tex.refresh();
    }
    this.add.image(0, 0, 'darkness').setOrigin(0).setScrollFactor(0).setDepth(15);
  }

  updateBackground(time) {
    const auto = (this.config.autoScroll ?? 0) * time * 0.06;
    for (const { layer, factor } of this.parallax) {
      layer.tilePositionX = this.cameras.main.scrollX * factor + auto * factor;
    }
  }

  showTitleCard() {
    const { width } = this.scale;
    const text = this.add.text(width / 2, 60, `LEVEL ${this.levelIndex + 1}\n${this.config.name.toUpperCase()}`, {
      fontFamily: 'monospace', fontSize: '20px', color: '#fff1e8', align: 'center',
      stroke: '#2b1810', strokeThickness: 4,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(20);
    this.tweens.add({ targets: text, alpha: 0, delay: 1800, duration: 600, onComplete: () => text.destroy() });
  }

  // Call this when Pete grabs the recipe page.
  nextLevel() {
    const stats = this.registry.get('chillies') ?? [];
    stats[this.levelIndex] = { got: this.chilliTaken.size, total: this.chilliTotal };
    this.registry.set('chillies', stats);
    if (this.levelIndex + 1 < LEVELS.length) this.scene.restart({ level: this.levelIndex + 1 });
    else this.scene.start('Win');
  }

  // Pete died or fell: fade out, then respawn at the checkpoint (if reached). Eaten chillies stay eaten.
  restartLevel() {
    if (this.dying || this.levelDone) return;
    this.dying = true;
    this.sfx('hurt', { detune: -300 });
    this.physics.world.pause();
    this.cameras.main.fadeOut(300, 20, 5, 5);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({
      level: this.levelIndex, checkpoint: this.checkpoint, chilliTaken: [...this.chilliTaken],
    }));
  }

  // ---------- level ----------
  buildLevel() {
    const level = this.config.map;
    const rows = level.length, cols = level[0].length;
    this.levelWidth = cols * TILE;
    this.levelHeight = rows * TILE;

    const map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: cols, height: rows });
    const tiles = map.addTilesetImage('ground', 'ground', TILE, TILE, 0, 0);
    this.groundLayer = map.createBlankLayer('ground', tiles);
    this.bandits = this.physics.add.group({ runChildUpdate: false });
    this.chillies = this.physics.add.staticGroup();
    this.chilliTotal = 0;
    let start;

    level.forEach((row, y) => [...row].forEach((ch, x) => {
      const wx = x * TILE + TILE / 2, wy = y * TILE + TILE / 2;
      if (ch === '#' || ch === '=') {
        const above = level[y - 1]?.[x];
        const isTop = !(above === '#' || above === '=');
        this.groundLayer.putTileAt(isTop ? this.config.tiles.top : this.config.tiles.fill, x, y);
      }
      if (ch === 'P') start = { x: wx, y: wy };
      if (ch === '*') {
        this.chilliTotal++;
        const id = `${x},${y}`;
        if (!this.chilliTaken.has(id)) {
          const c = this.chillies.create(wx, wy, 'chilli');
          c.chilliId = id;
          c.body.setSize(10, 10);
          this.tweens.add({ targets: c, y: wy - 2, yoyo: true, repeat: -1, duration: 500 + (x % 5) * 60, ease: 'Sine.inOut' });
        }
      }
      if (ch === '!') {
        this.flag = this.physics.add.staticSprite(wx, (y + 1) * TILE + 1, 'flag', this.checkpoint ? 1 : 0).setOrigin(0.5, 1).setDepth(-1);
        this.flag.refreshBody();
        this.flagSpawn = { x: wx, y: wy };
      }
      if (ch === 'B') this.bandits.add(new Bandit(this, wx, wy - 16));
      if (ch === 'R') {
        this.page = this.physics.add.staticSprite(wx, wy, 'page');
        this.tweens.add({ targets: this.page, y: wy - 4, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.inOut' });
      }
      if (DECOR[ch] && this.textures.exists(DECOR[ch])) {
        // Decorations stand on the tile below them and don't collide.
        this.add.image(wx, (y + 1) * TILE + 1, DECOR[ch]).setOrigin(0.5, 1).setDepth(-1);
      }
      // TODO(later): 'T' tumbleweeds once we have the art
    }));
    this.groundLayer.setCollision([0, 1, 2, 3, 4, 5]);
    const spawn = this.checkpoint ?? start;
    this.spawnPete(spawn.x, spawn.y);
  }

  spawnPete(x, y) {
    this.pete = this.physics.add.sprite(x, y - 16, 'pete-stand');
    fitBody(this.pete, 16, 34); // tune with debug: true in main.js
    this.pete.hp = 3;
    this.pete.invincibleUntil = 0;
    this.pete.facing = 1;
    this.pete.knockedUntil = 0;
    this.pete.body.setMaxVelocity(PHYS.speed, PHYS.maxFall);
  }

  // ---------- HUD ----------
  createHud() {
    this.hearts = [0, 1, 2].map((i) =>
      this.add.image(10 + i * 11, 10, 'heart', 0).setScrollFactor(0).setDepth(30));
    this.chilliIcon = this.add.image(10, 23, 'chilli').setScrollFactor(0).setDepth(30);
    this.chilliText = this.add.text(19, 23, '', {
      fontFamily: 'monospace', fontSize: '10px', color: '#fff1e8', stroke: '#2b1810', strokeThickness: 3,
    }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(30).setResolution(3);
    this.updateChilliHud();
  }

  updateChilliHud() {
    this.chilliText.setText(`${this.chilliTaken.size}/${this.chilliTotal}`);
  }

  eatChilli(chilli) {
    this.chilliTaken.add(chilli.chilliId);
    chilli.body.enable = false;
    this.tweens.killTweensOf(chilli);
    this.tweens.add({ targets: chilli, y: chilli.y - 12, alpha: 0, scale: 1.6, duration: 250, onComplete: () => chilli.destroy() });
    // Quick pickups in a row climb in pitch — very satisfying.
    const now = this.time.now;
    this.chilliCombo = now - (this.lastChilliAt ?? 0) < 700 ? Math.min((this.chilliCombo ?? 0) + 1, 8) : 0;
    this.lastChilliAt = now;
    this.sfx('chilli', { detune: this.chilliCombo * 100, volume: 0.4 });
    this.updateChilliHud();
    this.tweens.add({ targets: this.chilliIcon, scale: 1.5, yoyo: true, duration: 80 });
    if (this.chilliTaken.size === this.chilliTotal) this.popText(this.pete.x, this.pete.y - 30, 'ALL CHILLIES!', '#e43b44');
  }

  reachCheckpoint() {
    if (this.checkpoint) return;
    this.checkpoint = this.flagSpawn;
    this.flag.setFrame(1);
    this.tweens.add({ targets: this.flag, scaleY: 1.15, yoyo: true, duration: 120 });
    this.sparks.explode(12, this.flag.x + 4, this.flag.y - 26);
    this.sfx('checkpoint', { detune: 0 });
    this.popText(this.flag.x, this.flag.y - 40, 'CHECKPOINT!', '#ffec27');
  }

  popText(x, y, msg, color) {
    const t = this.add.text(x, y, msg, { fontFamily: 'monospace', fontSize: '10px', color, stroke: '#2b1810', strokeThickness: 3 })
      .setOrigin(0.5).setDepth(20).setResolution(3);
    this.tweens.add({ targets: t, y: y - 16, alpha: 0, delay: 500, duration: 700, onComplete: () => t.destroy() });
  }

  updateHud() {
    this.hearts.forEach((h, i) => h.setFrame(i < this.pete.hp ? 0 : 1));
  }

  // ---------- loop ----------
  update(time) {
    this.updateBackground(time);
    if (this.dying) return;
    this.bandits.getChildren().forEach((b) => b.update(time));
    this.movePete(time);

    if (Phaser.Input.Keyboard.JustDown(this.keys.shoot)) this.shoot();
    if (Phaser.Input.Keyboard.JustDown(this.keys.lasso)) this.throwLasso();

    if (this.pete.y > this.levelHeight + 40) this.restartLevel(); // fell in a pit
  }

  movePete(time) {
    // Platformer feel: acceleration instead of instant speed, coyote time, jump buffering,
    // variable jump height, heavier fall and a capped fall speed. Numbers live in PHYS at the top.
    const p = this.pete, k = this.keys, body = p.body;
    const onGround = body.blocked.down;
    if (onGround) { p.lastGrounded = time; p.jumping = false; }
    // Landing thump + dust.
    if (onGround && !p.wasOnGround && (p.prevVy ?? 0) > 220) {
      this.dust.explode(6, p.body.center.x, p.body.bottom);
      this.sfx('land', { volume: 0.35 });
    }
    p.wasOnGround = onGround;
    p.prevVy = body.velocity.y;
    // Little dust kicks while running.
    if (onGround && Math.abs(body.velocity.x) > 110 && time > (p.nextDustAt ?? 0)) {
      this.dust.explode(1, p.body.center.x - p.facing * 6, p.body.bottom);
      p.nextDustAt = time + 140;
    }

    const hurt = time < p.knockedUntil; // no steering while knocked back
    const dir = hurt ? 0 : (k.left.isDown ? -1 : 0) + (k.right.isDown ? 1 : 0);
    if (dir) {
      p.facing = dir;
      const turning = Math.sign(body.velocity.x) === -dir; // reversing = snappier
      body.setAccelerationX(dir * (onGround ? PHYS.accel : PHYS.airAccel) * (turning ? 2 : 1));
      body.setDragX(0);
    } else {
      body.setAccelerationX(0);
      body.setDragX(onGround ? PHYS.friction : PHYS.airDrag);
    }
    p.setFlipX(p.facing < 0);

    // Jump: remember the press for a moment (buffer), and allow it just after leaving a ledge (coyote).
    const jumpKeyDown = k.up.isDown || k.jump.isDown;
    if (!hurt && (Phaser.Input.Keyboard.JustDown(k.up) || Phaser.Input.Keyboard.JustDown(k.jump))) p.jumpPressedAt = time;
    const buffered = time - (p.jumpPressedAt ?? -1e9) < PHYS.jumpBuffer;
    const coyote = time - (p.lastGrounded ?? -1e9) < PHYS.coyote;
    if (buffered && coyote && !p.jumping) {
      body.setVelocityY(PHYS.jump);
      p.jumping = true;
      this.dust.explode(4, p.body.center.x, p.body.bottom);
      this.sfx('jump', { volume: 0.3 });
      p.jumpPressedAt = -1e9;
      p.lastGrounded = -1e9;
    }
    // Let go early = short hop.
    if (p.jumping && !jumpKeyDown && body.velocity.y < PHYS.jumpCut) body.setVelocityY(PHYS.jumpCut);
    // Fall faster than you rise (feels less floaty).
    body.setGravityY(body.velocity.y > 0 ? PHYS.fallGravity : 0);

    // Pick an animation (don't interrupt shoot/lasso while they play)
    const busy = p.anims.isPlaying && /shoot|lasso/.test(p.anims.currentAnim?.key);
    if (busy) return;
    if (!onGround) p.play('pete-jump', true);
    else if (Math.abs(body.velocity.x) > 15) p.play('pete-run', true);
    else p.play('pete-idle', true);
  }

  // ---------- your gameplay code ----------
  shoot() {
    const p = this.pete;
    const now = this.time.now;
    if (now < (p.reloadUntil ?? 0) || this.lassoBusy) return;

    const bullet = this.bullets.get(p.x + p.facing * 16, p.y - 4, 'bullet');
    if (!bullet) return; // 6 already in the air
    bullet.setActive(true).setVisible(true).setDepth(5);
    bullet.body.setAllowGravity(false).setSize(6, 4);
    bullet.setVelocityX(400 * p.facing).setFlipX(p.facing < 0);
    this.sfx('shoot', { volume: 0.4 });
    const flash = this.add.image(p.x + p.facing * 18, p.y - 4, 'flash').setDepth(6);
    this.time.delayedCall(50, () => flash.destroy());
    this.time.delayedCall(600, () => bullet.active && bullet.destroy());
    p.play('pete-shoot');

    // 6-shooter: after 6 shots, a 1-second reload.
    p.shots = (p.shots ?? 6) - 1;
    if (p.shots <= 0) {
      p.shots = 6;
      p.reloadUntil = now + 1000;
      this.time.delayedCall(550, () => this.sfx('reload', { volume: 0.4 }));
      const txt = this.add.text(p.x, p.y - 30, 'RELOAD', { fontFamily: 'monospace', fontSize: '8px', color: '#ffec27' })
        .setOrigin(0.5).setDepth(20).setResolution(3);
      this.tweens.add({ targets: txt, y: txt.y - 10, alpha: 0, duration: 1000, onComplete: () => txt.destroy() });
    }
  }

  throwLasso() {
    if (this.lassoBusy) return;
    this.lassoBusy = true;
    const p = this.pete;
    const dir = p.facing;
    const REACH = 80;
    p.play('pete-lasso');
    this.sfx('lasso', { volume: 0.4 });

    // The rope is just a line + loop redrawn every frame while a tween grows and shrinks its length.
    const rope = this.add.graphics().setDepth(6);
    const state = { len: 0 };
    let caught = null;
    const draw = () => {
      const hx = p.x + dir * 6, hy = p.y - 8;           // Pete's hand
      const ex = hx + dir * state.len, ey = hy - 2;      // end of the rope
      rope.clear().lineStyle(1, 0xc8a060).lineBetween(hx, hy, ex, ey);
      if (state.len > 6) rope.strokeCircle(ex + dir * 4, ey, 4);
      return { ex: ex + dir * 4, ey };
    };
    const tryCatch = () => {
      if (caught) return;
      const { ex, ey } = draw();
      caught = this.bandits.getChildren().find(
        (b) => b.active && !b.dead && Math.abs(ex - b.body.center.x) < 12 && Math.abs(ey - b.body.center.y) < 20,
      );
      if (caught) this.stunBandit(caught);
    };

    this.tweens.add({
      targets: state, len: REACH, duration: 160, ease: 'Quad.easeOut',
      yoyo: true, hold: 60,
      onUpdate: () => { draw(); tryCatch(); },
      onComplete: () => { rope.destroy(); this.lassoBusy = false; },
    });
  }

  stunBandit(bandit) {
    this.sfx('catch', { volume: 0.45 });
    bandit.stunnedUntil = this.time.now + 2000;
    bandit.anims.pause();
    bandit.setTint(0xc8a060); // roped up!
    this.time.delayedCall(2000, () => {
      if (!bandit.active || bandit.dead) return;
      bandit.clearTint();
      bandit.anims.resume();
    });
  }

  // Pete touches a bandit: stomp it if he lands on its head, otherwise he gets hurt.
  touchBandit(pete, bandit) {
    if (!bandit.active || bandit.dead || bandit.isStunned(this.time.now)) return; // roped bandits are harmless
    const falling = pete.body.velocity.y > 0;
    const fromAbove = pete.body.bottom - bandit.body.top < 10;
    if (falling && fromAbove) {
      this.sfx('stomp');
      this.dust.explode(5, bandit.x, bandit.body.top);
      bandit.hit(1, pete.x);
      pete.body.setVelocityY(PHYS.stompBounce);
      pete.jumping = false; // so the short-hop cut doesn't shrink the bounce
      return;
    }
    this.hurtPete(bandit);
  }

  hurtPete(bandit) {
    const p = this.pete, now = this.time.now;
    if (now < p.invincibleUntil) return;
    p.hp -= 1;
    this.updateHud();
    this.sfx('hurt');
    if (p.hp <= 0) { this.restartLevel(); return; }

    // Knock him away from the bandit, and take away control briefly so the knockback reads.
    const away = Math.sign(p.x - bandit.x) || -p.facing;
    p.body.setAcceleration(0).setVelocity(away * 180, -220);
    p.knockedUntil = now + 250;
    p.invincibleUntil = now + 1200;
    this.cameras.main.shake(120, 0.006);
    this.tweens.add({ targets: p, alpha: 0.3, yoyo: true, repeat: 6, duration: 80, onComplete: () => p.setAlpha(1) });
  }

  collectPage() {
    if (this.levelDone) return; // overlap fires every frame — only collect once
    this.levelDone = true;

    // The page flies up and spins away.
    const page = this.page;
    this.tweens.killTweensOf(page);
    page.body.enable = false;
    this.tweens.add({
      targets: page, y: page.y - 30, angle: 360, scale: 2, alpha: 0, duration: 700, ease: 'Quad.easeOut',
      onComplete: () => page.destroy(),
    });

    // Pete is safe while celebrating.
    this.pete.invincibleUntil = Infinity;
    this.registry.get('music')?.setVolume(0.1);
    this.sfx('page', { detune: 0, volume: 0.6 });

    const { width } = this.scale;
    const text = this.add.text(width / 2, 70,
      `PAGE ${this.levelIndex + 1} OF ${LEVELS.length}\n${this.config.page.toUpperCase()}!\n`
      + `chillies ${this.chilliTaken.size}/${this.chilliTotal}`, {
        fontFamily: 'monospace', fontSize: '20px', color: '#ffec27', align: 'center',
        stroke: '#2b1810', strokeThickness: 4,
      }).setOrigin(0.5).setScrollFactor(0).setDepth(20).setScale(0);
    this.tweens.add({ targets: text, scale: 1, duration: 300, ease: 'Back.easeOut' });

    this.time.delayedCall(1800, () => {
      this.cameras.main.fadeOut(300);
      this.cameras.main.once('camerafadeoutcomplete', () => this.nextLevel());
    });
  }
}
