// main.js — boots EMBERFALL: sizes the canvas, runs the world on a fixed step, feeds
// it the keyboard and the mouse, plays the sounds the world reports, and draws every
// frame. With ?shot=<scene> in the address it instead stages that scene from shots.js,
// draws it once, and stops: the screenshots in screenshots/ are made exactly this way,
// in a real browser, from the real game.

import { STEP, VIEW } from './config.js';
import { World } from './world.js';
import { Keyboard } from './input.js';
import { Sound } from './audio.js';
import { drawGame, cameraFor } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const game = {
  world: new World(1),
  phase: 'title', // title | play | paused | over
  banner: '',
  bannerT: 0,
  animSteps: 0,
};

const sound = new Sound();

const BANNERS = {
  'night-falls': 'NIGHT FALLS — the wolves hunt',
  dawn: null, // set with the day number
  death: '',
};

function showBanner(text, seconds = 3.5) {
  game.banner = text;
  game.bannerT = seconds;
}

function handleEvents() {
  for (const e of game.world.events) {
    if (e === 'dawn') showBanner(`DAY ${game.world.day} — You survived the night`, 4);
    else if (BANNERS[e]) showBanner(BANNERS[e]);
    sound.play(e);
  }
  game.world.events = [];
}

if (shot !== null) {
  stageShot(shot, game);
  drawGame(ctx, game);
} else {
  const keyboard = new Keyboard(canvas);

  const startOnKey = (event) => {
    sound.unlock();
    if (game.phase === 'title') {
      if (event.code === 'Enter' || event.code === 'Space') {
        game.phase = 'play';
        sound.play('select');
        showBanner('DAY 1 — Gather before dark', 4);
      }
    } else if (game.phase === 'over') {
      if (event.code === 'KeyR') {
        game.world = new World(Math.floor(Math.random() * 1000000));
        game.phase = 'play';
        sound.play('select');
        showBanner('DAY 1 — Gather before dark', 4);
      }
    }
    if (event.code === 'KeyP' && (game.phase === 'play' || game.phase === 'paused')) {
      game.phase = game.phase === 'play' ? 'paused' : 'play';
    }
    if (event.code === 'KeyM') sound.toggleMute();
  };
  addEventListener('keydown', startOnKey);
  addEventListener('pointerdown', () => {
    sound.unlock();
    if (game.phase === 'title') {
      game.phase = 'play';
      sound.play('select');
      showBanner('DAY 1 — Gather before dark', 4);
    } else if (game.phase === 'over') {
      game.world = new World(Math.floor(Math.random() * 1000000));
      game.phase = 'play';
      sound.play('select');
      showBanner('DAY 1 — Gather before dark', 4);
    }
  });

  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    game.animSteps += 1;
    if (game.bannerT > 0) {
      game.bannerT -= dt;
      if (game.bannerT <= 0) game.banner = '';
    }
    if (game.phase === 'play' && !game.world.player.dead) {
      acc += dt;
      const cam = cameraFor(game.world);
      while (acc >= STEP) {
        game.world.step(keyboard.read(cam));
        acc -= STEP;
      }
      keyboard.consume();
      handleEvents();
      if (game.world.player.dead) {
        game.phase = 'over';
        sound.play('death');
      }
    } else {
      keyboard.consume();
    }
    drawGame(ctx, game);
  }
  requestAnimationFrame(frame);
}
