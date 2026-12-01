// config.js — the constants and the seeded dice behind EMBERFALL. One clear job:
// every number the world tunes in lives here, so the sim and the screenshots agree.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const WORLD = { width: 2600, height: 1800 };

// A full day is 120 seconds: 70 of daylight, 50 of night. Dawn breaks at t = 0.
export const DAY_LENGTH = 120;
export const DAY_PART = 70;

export const PLAYER = {
  radius: 16,
  speed: 178,
  maxHp: 100,
  maxHunger: 100,
  swingRange: 78,
  swingArc: 1.5,
  swingTime: 0.32,
  swingCooldown: 0.38,
  axeDamage: 30,
  chopHits: 3,
};

export const COSTS = {
  campfire: { wood: 5 },
  spikes: { wood: 3, stone: 2 },
};

export const YIELD = { treeWood: 4, rockStone: 3, bushBerry: 3, wolfMeat: 2 };
export const FOOD = {
  berry: { hunger: 30, hp: 6 },
  meat: { hunger: 20, hp: -4 },
};

// Hunger drains 100 points over HUNGER_SECONDS; at zero, health drains instead.
export const HUNGER_SECONDS = 260;
export const STARVE_DPS = 2;
export const CAMPFIRE_REGEN = 2.5;
export const CAMPFIRE_LIGHT = 230;
export const CAMPFIRE_SAFE = 250;

export const WOLF = {
  radius: 15,
  hp: 50,
  speed: 96,
  biteDamage: 8,
  biteCooldown: 1.1,
  senseRange: 520,
};

export const COLORS = {
  grassA: '#4d7a3a',
  grassB: '#557f3e',
  dirt: '#6b5433',
  pine: '#2c5a2e',
  pineDark: '#22461f',
  trunk: '#5a4126',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c0392b',
  fire: '#ff9d2e',
  fireCore: '#ffd23e',
  hudBg: 'rgba(12, 18, 12, 0.72)',
  hudLine: 'rgba(255, 255, 255, 0.16)',
};

/** mulberry32 — a tiny seeded RNG, so a seed always grows the same wilds. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function blankInput() {
  return { x: 0, y: 0, swing: false, eatBerry: false, eatMeat: false, buildFire: false, buildSpikes: false, mouseX: 0, mouseY: 0, hasMouse: false };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
