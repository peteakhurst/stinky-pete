import Phaser from 'phaser';
import Boot from './scenes/Boot.js';
import Preload from './scenes/Preload.js';
import Game from './scenes/Game.js';
import Win from './scenes/Win.js';

// Low internal resolution + integer zoom = crisp pixel art.
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 480,
  height: 270,
  zoom: 3,
  pixelArt: true,
  backgroundColor: '#1d2b53',
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 900 }, debug: false },
  },
  scene: [Boot, Preload, Game, Win],
});

// Handy for debugging in the browser console: game.scene.getScene('Game').pete
if (import.meta.env.DEV) window.game = game;
export default game;
