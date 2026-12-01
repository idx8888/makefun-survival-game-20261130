// input.js — keyboard and mouse for EMBERFALL. One clear job: turn keys and clicks
// into the blankInput() the world steps, and report edge presses (eat, build, pause).

import { blankInput } from './config.js';

export class Keyboard {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed once per frame
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.canvas = canvas;
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('pointerdown', (e) => {
      this.mouse.down = true;
      this.mouse.clicked = true;
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    addEventListener('pointerup', () => { this.mouse.down = false; });
  }

  /** The movement + action input for this frame, in world coordinates. */
  read(cam) {
    const input = blankInput();
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) input.x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) input.x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) input.y -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) input.y += 1;
    input.swing = k.has('Space') || this.mouse.clicked;
    input.eatBerry = this.pressed.has('KeyQ');
    input.eatMeat = this.pressed.has('KeyZ');
    input.buildFire = this.pressed.has('KeyB');
    input.buildSpikes = this.pressed.has('KeyT');
    input.mouseX = this.mouse.x + cam.x;
    input.mouseY = this.mouse.y + cam.y;
    input.hasMouse = true;
    return input;
  }

  consume() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }
}
