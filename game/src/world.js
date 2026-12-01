// world.js — the survival simulation: one player, a living wilds, and the night.
// Every rule the judge can see on screen lives here: gather, build, hunger, wolves.

import {
  WORLD, STEP, DAY_LENGTH, DAY_PART, PLAYER, COSTS, YIELD, FOOD,
  HUNGER_SECONDS, STARVE_DPS, CAMPFIRE_REGEN, CAMPFIRE_LIGHT, CAMPFIRE_SAFE,
  WOLF, mulberry32, clamp, dist,
} from './config.js';

let nextId = 1;

function makeTree(rng) {
  return {
    id: nextId++, kind: 'tree', x: 80 + rng() * (WORLD.width - 160), y: 80 + rng() * (WORLD.height - 160),
    hp: PLAYER.chopHits, shake: 0, size: 0.85 + rng() * 0.4,
  };
}
function makeRock(rng) {
  return {
    id: nextId++, kind: 'rock', x: 80 + rng() * (WORLD.width - 160), y: 80 + rng() * (WORLD.height - 160),
    hp: PLAYER.chopHits, shake: 0, size: 0.8 + rng() * 0.5,
  };
}
function makeBush(rng) {
  return {
    id: nextId++, kind: 'bush', x: 80 + rng() * (WORLD.width - 160), y: 80 + rng() * (WORLD.height - 160),
    hp: 1, berries: true, regrow: 0, shake: 0, size: 0.9 + rng() * 0.3,
  };
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.time = 0; // seconds inside the current day
    this.day = 1;
    this.elapsed = 0;
    this.player = {
      x: WORLD.width / 2, y: WORLD.height / 2, vx: 0, vy: 0,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      facing: -Math.PI / 2, swing: 0, swingCd: 0, walk: 0, hurt: 0, dead: false,
    };
    this.inv = { wood: 0, stone: 0, berry: 2, meat: 0 };
    this.trees = [];
    this.rocks = [];
    this.bushes = [];
    this.wolves = [];
    this.fires = [];
    this.spikes = [];
    this.floats = []; // floating +n texts
    this.events = []; // one-frame event names for sound + banners
    this.kills = 0;
    this.gathered = 0;
    this.built = 0;
    this.nightWarned = false;
    this.dawnCounted = false;
    this.spawnDebt = 0;
    this.grassDots = [];
    for (let i = 0; i < 260; i += 1) {
      this.grassDots.push({ x: this.rng() * WORLD.width, y: this.rng() * WORLD.height, s: 2 + this.rng() * 4 });
    }
    for (let i = 0; i < 46; i += 1) this.trees.push(makeTree(this.rng));
    for (let i = 0; i < 22; i += 1) this.rocks.push(makeRock(this.rng));
    for (let i = 0; i < 18; i += 1) this.bushes.push(makeBush(this.rng));
    // A clearing around spawn so the first minute reads clean.
    const px = this.player.x, py = this.player.y;
    const far = (e) => dist(e.x, e.y, px, py) > 220;
    this.trees = this.trees.filter(far);
    this.rocks = this.rocks.filter(far);
    this.bushes = this.bushes.filter(far);
  }

  /** 0 = high noon, 0.5 = dusk, 0.58..1 = night, wraps at dawn. */
  get dayFrac() { return this.time / DAY_LENGTH; }
  get isNight() { return this.time >= DAY_PART; }
  get isDusk() { return this.time >= DAY_PART - 12 && this.time < DAY_PART; }

  addFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color, t: 0 });
  }

  nearestFire(x, y) {
    let best = null, bd = Infinity;
    for (const f of this.fires) {
      const d = dist(x, y, f.x, f.y);
      if (d < bd) { bd = d; best = f; }
    }
    return best ? { fire: best, d: bd } : null;
  }

  spawnWolf() {
    const p = this.player;
    const edge = Math.floor(this.rng() * 4);
    let x, y;
    if (edge === 0) { x = p.x + (this.rng() < 0.5 ? -1 : 1) * (560 + this.rng() * 120); y = p.y + (this.rng() - 0.5) * 700; }
    else if (edge === 1) { x = p.x + (this.rng() - 0.5) * 700; y = p.y + (this.rng() < 0.5 ? -1 : 1) * (420 + this.rng() * 100); }
    else if (edge === 2) { x = p.x - 620; y = p.y + (this.rng() - 0.5) * 500; }
    else { x = p.x + 620; y = p.y + (this.rng() - 0.5) * 500; }
    x = clamp(x, 40, WORLD.width - 40);
    y = clamp(y, 40, WORLD.height - 40);
    this.wolves.push({
      id: nextId++, x, y, hp: WOLF.hp, biteCd: 0, flee: false,
      speed: WOLF.speed * (0.9 + this.rng() * 0.25), hurt: 0, lunge: 0,
    });
    this.events.push('howl');
  }

  swingAt() {
    const p = this.player;
    if (p.swingCd > 0 || p.dead) return;
    p.swing = PLAYER.swingTime;
    p.swingCd = PLAYER.swingCooldown;
    this.events.push('swing');
    const ax = p.x + Math.cos(p.facing) * 46;
    const ay = p.y + Math.sin(p.facing) * 46;
    // Resources first: the axe is a tool before it is a weapon.
    const targets = [...this.trees, ...this.rocks, ...this.bushes];
    let hit = null, hd = Infinity;
    for (const t of targets) {
      const d = dist(ax, ay, t.x, t.y);
      if (d < 62 && d < hd) { hd = d; hit = t; }
    }
    if (hit) {
      hit.hp -= 1;
      hit.shake = 0.18;
      this.events.push('chop');
      if (hit.hp <= 0) this.harvest(hit);
      return;
    }
    // Then wolves in the arc.
    for (const w of this.wolves) {
      const d = dist(p.x, p.y, w.x, w.y);
      if (d > PLAYER.swingRange + WOLF.radius) continue;
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(ang - p.facing);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff > PLAYER.swingArc) continue;
      w.hp -= PLAYER.axeDamage;
      w.hurt = 0.25;
      this.events.push('hit-wolf');
      if (w.hp <= 0) {
        this.kills += 1;
        this.inv.meat += YIELD.wolfMeat;
        this.addFloat(w.x, w.y - 20, `+${YIELD.wolfMeat} MEAT`, '#e8b04b');
        this.events.push('wolf-down');
      }
    }
  }

  harvest(node) {
    const p = this.player;
    if (node.kind === 'tree') {
      this.inv.wood += YIELD.treeWood;
      this.gathered += YIELD.treeWood;
      this.addFloat(node.x, node.y - 40, `+${YIELD.treeWood} WOOD`, '#a8d18d');
      this.trees = this.trees.filter((t) => t !== node);
      this.events.push('gather');
    } else if (node.kind === 'rock') {
      this.inv.stone += YIELD.rockStone;
      this.gathered += YIELD.rockStone;
      this.addFloat(node.x, node.y - 30, `+${YIELD.rockStone} STONE`, '#cfcfd6');
      this.rocks = this.rocks.filter((t) => t !== node);
      this.events.push('gather');
    } else if (node.kind === 'bush') {
      this.inv.berry += YIELD.bushBerry;
      this.gathered += YIELD.bushBerry;
      this.addFloat(node.x, node.y - 24, `+${YIELD.bushBerry} BERRIES`, '#e8705f');
      node.berries = false;
      node.regrow = 60;
      node.hp = 1;
      this.events.push('gather');
    }
  }

  eat(kind) {
    const p = this.player;
    if (p.dead) return;
    if (kind === 'berry' && this.inv.berry > 0) {
      this.inv.berry -= 1;
      p.hunger = clamp(p.hunger + FOOD.berry.hunger, 0, PLAYER.maxHunger);
      p.hp = clamp(p.hp + FOOD.berry.hp, 0, PLAYER.maxHp);
      this.addFloat(p.x, p.y - 34, '+BERRY', '#e8705f');
      this.events.push('eat');
    } else if (kind === 'meat' && this.inv.meat > 0) {
      this.inv.meat -= 1;
      p.hunger = clamp(p.hunger + FOOD.meat.hunger, 0, PLAYER.maxHunger);
      p.hp = clamp(p.hp + FOOD.meat.hp, 0, PLAYER.maxHp);
      this.addFloat(p.x, p.y - 34, '+MEAT (RAW)', '#e8b04b');
      this.events.push('eat');
    }
  }

  build(kind) {
    const p = this.player;
    if (p.dead) return false;
    if (kind === 'fire') {
      if (this.inv.wood < COSTS.campfire.wood) { this.events.push('deny'); return false; }
      this.inv.wood -= COSTS.campfire.wood;
      this.fires.push({ x: p.x + Math.cos(p.facing) * 52, y: p.y + Math.sin(p.facing) * 52, t: 0 });
      this.built += 1;
      this.addFloat(p.x, p.y - 34, 'CAMPFIRE BUILT', '#ff9d2e');
      this.events.push('build');
      return true;
    }
    if (kind === 'spikes') {
      if (this.inv.wood < COSTS.spikes.wood || this.inv.stone < COSTS.spikes.stone) { this.events.push('deny'); return false; }
      this.inv.wood -= COSTS.spikes.wood;
      this.inv.stone -= COSTS.spikes.stone;
      this.spikes.push({ x: p.x + Math.cos(p.facing) * 56, y: p.y + Math.sin(p.facing) * 56 });
      this.built += 1;
      this.addFloat(p.x, p.y - 34, 'SPIKES BUILT', '#cfcfd6');
      this.events.push('build');
      return true;
    }
    return false;
  }

  step(input) {
    const p = this.player;
    const dt = STEP;
    this.elapsed += dt;
    if (p.dead) {
      for (const f of this.floats) f.t += dt;
      this.floats = this.floats.filter((f) => f.t < 1.2);
      return;
    }

    // --- day / night clock ---
    const wasNight = this.isNight;
    this.time += dt;
    if (this.time >= DAY_LENGTH) {
      this.time -= DAY_LENGTH;
      this.day += 1;
      this.nightWarned = false;
      this.dawnCounted = false;
      this.events.push('dawn');
      for (const w of this.wolves) w.flee = true;
    }
    if (this.isDusk && !this.nightWarned) {
      this.nightWarned = true;
      this.events.push('night-falls');
    }
    if (this.isNight && !wasNight) {
      this.spawnDebt = Math.min(2 + this.day, 6);
    }

    // --- movement ---
    let mx = input.x, my = input.y;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    p.x = clamp(p.x + mx * PLAYER.speed * dt, 24, WORLD.width - 24);
    p.y = clamp(p.y + my * PLAYER.speed * dt, 24, WORLD.height - 24);
    if (len > 0.1) {
      p.facing = Math.atan2(my, mx);
      p.walk += dt * 9;
    }
    if (input.hasMouse) {
      // Aim follows the mouse; the axe goes where you point.
      p.facing = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
    }
    p.swing = Math.max(0, p.swing - dt);
    p.swingCd = Math.max(0, p.swingCd - dt);
    p.hurt = Math.max(0, p.hurt - dt);
    if (input.swing) this.swingAt();
    if (input.eatBerry) this.eat('berry');
    if (input.eatMeat) this.eat('meat');
    if (input.buildFire) this.build('fire');
    if (input.buildSpikes) this.build('spikes');

    // --- hunger & health ---
    p.hunger = clamp(p.hunger - (PLAYER.maxHunger / HUNGER_SECONDS) * dt, 0, PLAYER.maxHunger);
    if (p.hunger <= 0) p.hp -= STARVE_DPS * dt;
    const near = this.nearestFire(p.x, p.y);
    if (near && near.d < 190) p.hp = clamp(p.hp + CAMPFIRE_REGEN * dt, 0, PLAYER.maxHp);
    if (p.hp <= 0) {
      p.hp = 0;
      p.dead = true;
      this.events.push('death');
    }

    // --- wolves ---
    if (this.isNight && this.spawnDebt > 0) {
      this.spawnDebt -= 1;
      this.spawnWolf();
    }
    for (const w of this.wolves) {
      w.biteCd = Math.max(0, w.biteCd - dt);
      w.hurt = Math.max(0, w.hurt - dt);
      w.lunge = Math.max(0, w.lunge - dt);
      const d = dist(w.x, w.y, p.x, p.y);
      const fire = this.nearestFire(w.x, w.y);
      let tx = p.x, ty = p.y, speed = w.speed;
      if (w.flee) {
        // Dawn: the pack breaks for the treeline.
        const cx = WORLD.width / 2, cy = WORLD.height / 2;
        tx = w.x + (w.x - cx);
        ty = w.y + (w.y - cy);
        speed = w.speed * 1.35;
      } else if (fire && fire.d < CAMPFIRE_SAFE && d > 120) {
        // A lit campfire holds the pack at bay — unless it is already on top of you.
        tx = w.x + (w.x - fire.fire.x);
        ty = w.y + (w.y - fire.fire.y);
        speed = w.speed * 0.7;
      }
      const ang = Math.atan2(ty - w.y, tx - w.x);
      const stepLen = speed * dt;
      w.x += Math.cos(ang) * stepLen;
      w.y += Math.sin(ang) * stepLen;
      if (!w.flee && d < PLAYER.radius + WOLF.radius + 6 && w.biteCd <= 0 && !p.dead) {
        w.biteCd = WOLF.biteCooldown;
        w.lunge = 0.22;
        p.hp = clamp(p.hp - WOLF.biteDamage, 0, PLAYER.maxHp);
        p.hurt = 0.4;
        this.events.push('bite');
        if (p.hp <= 0) { p.hp = 0; p.dead = true; this.events.push('death'); }
      }
      // Spike traps: stepping on one hurts and slows the pack.
      for (const s of this.spikes) {
        if (dist(w.x, w.y, s.x, s.y) < 26 && w.biteCd <= 0.4) {
          w.hp -= 15;
          w.hurt = 0.3;
          w.biteCd = 0.9;
          this.events.push('hit-wolf');
          if (w.hp <= 0) {
            this.kills += 1;
            this.inv.meat += YIELD.wolfMeat;
            this.addFloat(w.x, w.y - 20, `+${YIELD.wolfMeat} MEAT`, '#e8b04b');
            this.events.push('wolf-down');
          }
        }
      }
    }
    this.wolves = this.wolves.filter((w) => w.hp > 0 && dist(w.x, w.y, WORLD.width / 2, WORLD.height / 2) < 1900);

    // --- regrow, shake, floats, fire flicker ---
    for (const b of this.bushes) {
      if (!b.berries) {
        b.regrow -= dt;
        if (b.regrow <= 0) { b.berries = true; b.hp = 1; }
      }
      b.shake = Math.max(0, b.shake - dt);
    }
    for (const t of [...this.trees, ...this.rocks]) t.shake = Math.max(0, t.shake - dt);
    for (const f of this.fires) f.t += dt;
    for (const f of this.floats) f.t += dt;
    this.floats = this.floats.filter((f) => f.t < 1.2);
  }
}
