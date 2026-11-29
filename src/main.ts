import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import './ui/hud.css';

const parent = document.getElementById('app');

new Phaser.Game({
  type: Phaser.AUTO,
  parent: parent ?? undefined,
  backgroundColor: '#1a1a1a',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [GameScene],
  // Simulation is driven from scene.update delta — not Phaser physics
  fps: {
    target: 60,
    forceSetTimeOut: false,
  },
});
