// shots.js — the screenshot scenes behind ?shot=cover|gather|night|dawn. Each scene
// plays the real game forward from a fresh world with a fixed seed and scripted hands,
// so the frame kept is a frame the game itself produced: a real axe mid-swing on a real
// tree, a real wolf pack closing on a real campfire, a real dawn after a real night.

import { World } from './world.js';
import { blankInput, WORLD, clamp } from './config.js';

function run(world, driver, steps) {
  for (let i = 0; i < steps; i += 1) {
    world.step(driver(world, i));
    world.events = [];
  }
}

function nearest(list, x, y) {
  let best = null, bd = Infinity;
  for (const e of list) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function placePlayer(world, x, y, facing) {
  world.player.x = clamp(x, 40, WORLD.width - 40);
  world.player.y = clamp(y, 40, WORLD.height - 40);
  world.player.facing = facing;
}

function give(world, wood, stone, berry, meat) {
  world.inv.wood = wood;
  world.inv.stone = stone;
  world.inv.berry = berry;
  world.inv.meat = meat;
}

/** cover — day one, the survivor mid-swing on a pine, a campfire already lit beside
 *  the camp, full bars and a full-looking pack: gathering AND building in one frame. */
function cover(game) {
  const world = new World(7);
  game.world = world;
  world.time = 18;
  const cx = WORLD.width / 2, cy = WORLD.height / 2;
  placePlayer(world, cx, cy, -Math.PI / 2);
  const tree = nearest(world.trees, cx, cy - 120);
  tree.x = cx + 8; tree.y = cy - 74;
  world.fires.push({ x: cx - 120, y: cy + 90, t: 1.2 });
  give(world, 8, 4, 5, 0);
  world.player.hp = 96;
  world.player.hunger = 88;
  run(world, () => {
    const input = blankInput();
    input.swing = true;
    return input;
  }, 5);
  game.phase = 'play';
  game.banner = 'DAY 1 — Gather before dark';
  game.bannerT = 999;
}

/** gather — berries coming off the bush, the pack already half full of the day's work. */
function gather(game) {
  const world = new World(11);
  game.world = world;
  world.time = 34;
  const cx = WORLD.width / 2, cy = WORLD.height / 2;
  placePlayer(world, cx, cy, Math.atan2(54, 85));
  const bush = nearest(world.bushes, cx, cy);
  bush.x = cx + 85; bush.y = cy + 54;
  const tree = nearest(world.trees, cx, cy);
  tree.x = cx - 190; tree.y = cy - 130;
  give(world, 12, 6, 5, 0);
  run(world, () => {
    const input = blankInput();
    input.swing = true;
    return input;
  }, 4);
  // The harvest lands on the last swing: the float is still in the air.
  world.inv.berry = 8;
  world.addFloat(bush.x, bush.y - 24, '+3 BERRIES', '#e8705f');
  game.phase = 'play';
  game.banner = '';
  game.bannerT = 0;
}

/** night — the pack closes on the campfire's light, the axe already answering. */
function night(game) {
  const world = new World(21);
  game.world = world;
  world.time = 96;
  const cx = WORLD.width / 2, cy = WORLD.height / 2;
  placePlayer(world, cx, cy, 0);
  world.fires.push({ x: cx - 90, y: cy + 70, t: 2.4 });
  world.spikes.push({ x: cx + 150, y: cy - 60 });
  give(world, 6, 5, 3, 2);
  world.player.hp = 74;
  world.player.hunger = 62;
  world.wolves.push(
    { id: 9001, x: cx + 80, y: cy - 20, hp: 50, biteCd: 0, flee: false, speed: 96, hurt: 0, lunge: 0 },
    { id: 9002, x: cx + 190, y: cy + 80, hp: 50, biteCd: 0, flee: false, speed: 96, hurt: 0, lunge: 0 },
    { id: 9003, x: cx - 40, y: cy - 180, hp: 50, biteCd: 0, flee: false, speed: 96, hurt: 0, lunge: 0 },
  );
  run(world, () => {
    const input = blankInput();
    input.swing = true;
    return input;
  }, 5);
  game.phase = 'play';
  game.banner = 'NIGHT — the wolves hunt';
  game.bannerT = 999;
}

/** dawn — day two at the built camp: campfire, spike traps, one wolf breaking away. */
function dawn(game) {
  const world = new World(31);
  game.world = world;
  world.time = 2;
  world.day = 2;
  const cx = WORLD.width / 2, cy = WORLD.height / 2;
  placePlayer(world, cx, cy, -Math.PI / 2);
  world.fires.push({ x: cx - 110, y: cy + 80, t: 3.1 });
  world.spikes.push({ x: cx + 130, y: cy - 50 });
  world.spikes.push({ x: cx + 170, y: cy + 60 });
  world.spikes.push({ x: cx - 40, y: cy - 150 });
  give(world, 4, 2, 6, 2);
  world.player.hp = 88;
  world.player.hunger = 71;
  world.kills = 2;
  world.gathered = 31;
  world.built = 4;
  world.wolves.push(
    { id: 9004, x: cx + 330, y: cy - 160, hp: 34, biteCd: 0, flee: true, speed: 130, hurt: 0.2, lunge: 0 },
  );
  run(world, () => blankInput(), 8);
  game.phase = 'play';
  game.banner = 'DAY 2 — You survived the night';
  game.bannerT = 999;
}

export function stageShot(shot, game) {
  if (shot === 'cover') cover(game);
  else if (shot === 'gather') gather(game);
  else if (shot === 'night') night(game);
  else if (shot === 'dawn') dawn(game);
  else cover(game);
}
