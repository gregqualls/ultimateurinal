import Phaser from 'phaser'
import './style.css'
import { UltimateUrinalScene } from './scenes/UltimateUrinalScene'

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('Missing #app root element')
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: app,
  backgroundColor: '#e4eff5',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  scene: [UltimateUrinalScene],
})

window.addEventListener('beforeunload', () => {
  game.destroy(true)
})
