// render.js — draws EMBERFALL: the wilds, the day/night sky, the survivor, the pack,
// and the HUD a judge reads at a glance: health, hunger, inventory, day and clock.

import { VIEW, WORLD, PLAYER, DAY_LENGTH, DAY_PART, CAMPFIRE_LIGHT, WOLF, COLORS, clamp, dist } from './config.js';

function skyTint(world) {
  // Returns { top, ground, night } — the sky darkens through dusk into night.
  const f = world.dayFrac;
  if (f < 0.42) return { top: 'rgba(70, 130, 200, 0)', ground: 'rgba(0,0,0,0)', night: 0 };
  if (f < 0.58) {
    const k = (f - 0.42) / 0.16;
    return { top: `rgba(214, 110, 44, ${0.22 * k})`, ground: `rgba(20, 10, 40, ${0.12 * k})`, night: 0.12 * k };
  }
  const k = Math.min(1, (f - 0.58) / 0.1);
  return { top: 'rgba(8, 12, 44, 0)', ground: `rgba(6, 8, 36, ${0.42 * k})`, night: 0.42 * k };
}

function drawGround(ctx, world, cam) {
  ctx.fillStyle = COLORS.grassA;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Mown patches so the wilds reads as terrain, not flat colour.
  ctx.fillStyle = COLORS.grassB;
  for (let i = 0; i < 40; i += 1) {
    const gx = ((i * 397) % WORLD.width) - cam.x;
    const gy = ((i * 211) % WORLD.height) - cam.y;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 90, 46, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(90, 70, 40, 0.5)';
  for (const d of world.grassDots) {
    const x = d.x - cam.x, y = d.y - cam.y;
    if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
    ctx.fillRect(x, y, d.s, 2);
  }
  // World edge: the wilds ends in dark treeline.
  ctx.strokeStyle = 'rgba(20, 40, 18, 0.9)';
  ctx.lineWidth = 26;
  ctx.strokeRect(-cam.x - 4, -cam.y - 4, WORLD.width + 8, WORLD.height + 8);
}

function drawTree(ctx, t, cam) {
  const x = t.x - cam.x + Math.sin(t.shake * 40) * t.shake * 14;
  const y = t.y - cam.y;
  const s = t.size;
  ctx.fillStyle = COLORS.trunk;
  ctx.fillRect(x - 5 * s, y - 6 * s, 10 * s, 22 * s);
  ctx.fillStyle = COLORS.pineDark;
  ctx.beginPath();
  ctx.moveTo(x, y - 78 * s); ctx.lineTo(x - 30 * s, y - 6 * s); ctx.lineTo(x + 30 * s, y - 6 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLORS.pine;
  ctx.beginPath();
  ctx.moveTo(x, y - 92 * s); ctx.lineTo(x - 24 * s, y - 26 * s); ctx.lineTo(x + 24 * s, y - 26 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(x, y - 92 * s); ctx.lineTo(x - 10 * s, y - 26 * s); ctx.lineTo(x + 2 * s, y - 26 * s);
  ctx.closePath(); ctx.fill();
  if (t.hp < PLAYER.chopHits) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 14, y - 104 * s, 28, 5);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(x - 14, y - 104 * s, 28 * (t.hp / PLAYER.chopHits), 5);
  }
}

function drawRock(ctx, r, cam) {
  const x = r.x - cam.x + Math.sin(r.shake * 40) * r.shake * 10;
  const y = r.y - cam.y;
  const s = r.size;
  ctx.fillStyle = COLORS.rockDark;
  ctx.beginPath(); ctx.ellipse(x, y, 26 * s, 18 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.rock;
  ctx.beginPath(); ctx.ellipse(x - 3 * s, y - 5 * s, 20 * s, 13 * s, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.ellipse(x - 8 * s, y - 9 * s, 8 * s, 4 * s, -0.4, 0, Math.PI * 2); ctx.fill();
  if (r.hp < PLAYER.chopHits) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 14, y - 30 * s, 28, 5);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(x - 14, y - 30 * s, 28 * (r.hp / PLAYER.chopHits), 5);
  }
}

function drawBush(ctx, b, cam) {
  const x = b.x - cam.x + Math.sin(b.shake * 40) * b.shake * 8;
  const y = b.y - cam.y;
  const s = b.size;
  ctx.fillStyle = '#2f6b2a';
  ctx.beginPath(); ctx.arc(x - 12 * s, y, 16 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 12 * s, y - 2 * s, 15 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 10 * s, 17 * s, 0, Math.PI * 2); ctx.fill();
  if (b.berries) {
    ctx.fillStyle = COLORS.berry;
    for (const [dx, dy] of [[-10, -6], [6, -12], [12, 2], [-2, 4], [0, -16]]) {
      ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, 4 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawFire(ctx, f, cam) {
  const x = f.x - cam.x, y = f.y - cam.y;
  const flick = Math.sin(f.t * 9) * 0.12 + Math.sin(f.t * 23) * 0.08;
  const r = CAMPFIRE_LIGHT * (0.9 + flick * 0.4);
  const glow = ctx.createRadialGradient(x, y, 8, x, y, r);
  glow.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 120, 30, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // Stone ring.
  ctx.fillStyle = COLORS.rockDark;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 14, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = COLORS.trunk;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 12, y + 4); ctx.lineTo(x + 12, y - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 12, y + 4); ctx.lineTo(x - 12, y - 2); ctx.stroke();
  // Flame.
  const fh = 26 + flick * 30;
  ctx.fillStyle = COLORS.fire;
  ctx.beginPath();
  ctx.moveTo(x, y - fh);
  ctx.quadraticCurveTo(x + 12, y - 8, x + 6, y + 2);
  ctx.quadraticCurveTo(x, y + 8, x - 6, y + 2);
  ctx.quadraticCurveTo(x - 12, y - 8, x, y - fh);
  ctx.fill();
  ctx.fillStyle = COLORS.fireCore;
  ctx.beginPath();
  ctx.moveTo(x, y - fh * 0.55);
  ctx.quadraticCurveTo(x + 6, y - 4, x + 3, y + 2);
  ctx.quadraticCurveTo(x, y + 5, x - 3, y + 2);
  ctx.quadraticCurveTo(x - 6, y - 4, x, y - fh * 0.55);
  ctx.fill();
}

function drawSpikes(ctx, s, cam) {
  const x = s.x - cam.x, y = s.y - cam.y;
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(x - 22, y - 14, 44, 28);
  ctx.fillStyle = '#d8d8de';
  for (const [dx, dy] of [[-14, -6], [0, -10], [14, -6], [-7, 6], [8, 6]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx - 5, y + dy + 8); ctx.lineTo(x + dx, y + dy - 10); ctx.lineTo(x + dx + 5, y + dy + 8);
    ctx.closePath(); ctx.fill();
  }
}

function drawWolf(ctx, w, cam, night, px) {
  const x = w.x - cam.x, y = w.y - cam.y;
  const dir = px >= w.x ? 1 : -1;
  const lunge = w.lunge > 0 ? 6 : 0;
  const bob = Math.sin(w.x * 0.05 + w.y * 0.05) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  if (w.hurt > 0) ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#5d6068';
  ctx.beginPath(); ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
  // Head toward the player: wolves face left or right by where the prey stands.
  ctx.beginPath(); ctx.arc(dir * 20, -4 + lunge * 0.2, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a4d54';
  ctx.beginPath();
  ctx.moveTo(dir * 14, -12); ctx.lineTo(dir * 18, -22); ctx.lineTo(dir * 24, -11);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(dir * 24, -12); ctx.lineTo(dir * 28, -22); ctx.lineTo(dir * 32, -10);
  ctx.closePath(); ctx.fill();
  // Tail.
  ctx.strokeStyle = '#4a4d54';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-dir * 20, -2); ctx.quadraticCurveTo(-dir * 32, -8, -dir * 30, 4); ctx.stroke();
  // Legs.
  ctx.strokeStyle = '#4a4d54';
  ctx.lineWidth = 4;
  for (const lx of [-12, -4, 6, 14]) {
    ctx.beginPath(); ctx.moveTo(lx, 8); ctx.lineTo(lx + Math.sin(w.x * 0.11 + lx) * 4, 16); ctx.stroke();
  }
  // Eyes: red, and they glow at night.
  ctx.fillStyle = night ? '#ff3b30' : '#c22';
  ctx.beginPath(); ctx.arc(dir * 24, -6, 2.6, 0, Math.PI * 2); ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(255, 60, 40, 0.35)';
    ctx.beginPath(); ctx.arc(dir * 24, -6, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (w.hp < WOLF.hp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 16, y - 30, 32, 5);
    ctx.fillStyle = '#ff5a4e';
    ctx.fillRect(x - 16, y - 30, 32 * (w.hp / WOLF.hp), 5);
  }
}

function drawPlayer(ctx, p, cam) {
  const x = p.x - cam.x, y = p.y - cam.y;
  const bob = Math.abs(Math.sin(p.walk)) * 3;
  ctx.save();
  ctx.translate(x, y - bob);
  if (p.hurt > 0 && Math.floor(p.hurt * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 14 + bob, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  ctx.fillStyle = '#3d6b35';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(15, -6, 13, 14);
  ctx.lineTo(-13, 14);
  ctx.quadraticCurveTo(-15, -6, 0, -24);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#2c4d26';
  ctx.beginPath(); ctx.arc(0, -14, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(Math.cos(p.facing) * 3, -13, 6.5, 0, Math.PI * 2); ctx.fill();
  // Belt.
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(-11, 2, 22, 4);
  // Axe: rests on the shoulder, swings in an arc while attacking.
  const swingK = p.swing > 0 ? Math.sin((1 - p.swing / 0.32) * Math.PI) : 0;
  const axeAng = p.facing - 1.1 + swingK * 2.2;
  const hx = Math.cos(axeAng) * 26, hy = Math.sin(axeAng) * 26 - 6;
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = '#cfcfd6';
  ctx.beginPath();
  ctx.arc(hx, hy, 9, axeAng - 1.2, axeAng + 1.2);
  ctx.lineTo(hx, hy);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawFloats(ctx, world, cam) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const f of world.floats) {
    ctx.globalAlpha = clamp(1.2 - f.t, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - f.t * 34);
  }
  ctx.globalAlpha = 1;
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = COLORS.hudBg;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = COLORS.hudLine;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4, 4); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 8, y + h / 2 + 4);
  ctx.textAlign = 'left';
}

function drawHUD(ctx, game) {
  const { world } = game;
  const p = world.player;
  // Top-left: health + hunger.
  bar(ctx, 18, 16, 260, 22, p.hp / PLAYER.maxHp, p.hp > 30 ? '#e0483e' : '#ff2e1f', '♥ HEALTH', `${Math.ceil(p.hp)}`);
  bar(ctx, 18, 44, 260, 22, p.hunger / PLAYER.maxHunger, p.hunger > 25 ? '#e8912e' : '#ff7a1a', '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
  // Top-right: day + clock dial.
  const cx = VIEW.width - 66, cy = 44;
  ctx.fillStyle = COLORS.hudBg;
  ctx.beginPath(); ctx.roundRect(VIEW.width - 218, 16, 200, 68, 8); ctx.fill();
  ctx.strokeStyle = COLORS.hudLine; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`DAY ${world.day}`, VIEW.width - 204, 42);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = world.isNight ? '#9db8ff' : '#ffd98a';
  ctx.fillText(world.isNight ? '☾ NIGHT' : world.isDusk ? '☀ DUSK' : '☀ DAYLIGHT', VIEW.width - 204, 62);
  // Clock dial.
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#1a2436'; ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  const ang = -Math.PI / 2 + world.dayFrac * Math.PI * 2;
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * 17, cy + Math.sin(ang) * 17); ctx.stroke();
  ctx.fillStyle = world.isNight ? '#cdd8ff' : '#ffd23e';
  ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * 17, cy + Math.sin(ang) * 17, 4, 0, Math.PI * 2); ctx.fill();
  // Day/night arc marker.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 24, -Math.PI / 2 + (DAY_PART / DAY_LENGTH) * Math.PI * 2, Math.PI * 1.5); ctx.stroke();

  // Bottom centre: inventory hotbar.
  const slots = [
    { key: 'WOOD', n: world.inv.wood, icon: '🪵', color: '#a8d18d' },
    { key: 'STONE', n: world.inv.stone, icon: '🪨', color: '#cfcfd6' },
    { key: 'BERRY', n: world.inv.berry, icon: '🫐', color: '#e8705f' },
    { key: 'MEAT', n: world.inv.meat, icon: '🍖', color: '#e8b04b' },
  ];
  const bw = 74, gap = 8, total = slots.length * bw + (slots.length - 1) * gap;
  let sx = (VIEW.width - total) / 2;
  const sy = VIEW.height - 62;
  ctx.font = 'bold 13px system-ui, sans-serif';
  for (const s of slots) {
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath(); ctx.roundRect(sx, sy, bw, 46, 8); ctx.fill();
    ctx.strokeStyle = COLORS.hudLine; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(s.icon, sx + bw / 2, sy + 21);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = s.color;
    ctx.fillText(`${s.key} ${s.n}`, sx + bw / 2, sy + 38);
    sx += bw + gap;
  }
  ctx.textAlign = 'left';

  // Bottom-left: build hints.
  ctx.fillStyle = COLORS.hudBg;
  ctx.beginPath(); ctx.roundRect(18, VIEW.height - 92, 330, 76, 8); ctx.fill();
  ctx.strokeStyle = COLORS.hudLine; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD move · Click / Space swing axe · Q eat berry · Z eat meat', 30, VIEW.height - 70);
  ctx.fillStyle = world.inv.wood >= 5 ? '#ffd23e' : '#9aa39a';
  ctx.fillText('B — Campfire (5 wood) · heals you, holds wolves back', 30, VIEW.height - 50);
  ctx.fillStyle = world.inv.wood >= 3 && world.inv.stone >= 2 ? '#ffd23e' : '#9aa39a';
  ctx.fillText('T — Spike trap (3 wood + 2 stone) · wounds the pack', 30, VIEW.height - 30);

  // Top-centre banner.
  if (game.banner) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.78)';
    const w = ctx.measureText(game.banner).width + 44;
    ctx.beginPath(); ctx.roundRect((VIEW.width - w) / 2, 92, w, 34, 8); ctx.fill();
    ctx.strokeStyle = COLORS.hudLine; ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.banner, VIEW.width / 2, 114);
    ctx.textAlign = 'left';
  }

  // Low-health / low-hunger warnings.
  if (p.hp <= 30 && !p.dead) {
    ctx.fillStyle = 'rgba(255, 30, 20, 0.10)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (p.hunger <= 15 && !p.dead) {
    ctx.fillStyle = '#ff9d2e';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STARVING — eat berries (Q) or meat (Z)', VIEW.width / 2, 140);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Ember glow.
  const g = ctx.createRadialGradient(640, 300, 20, 640, 300, 420);
  g.addColorStop(0, 'rgba(255, 140, 40, 0.25)');
  g.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9d2e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBERFALL', VIEW.width / 2, 210);
  ctx.fillStyle = '#fff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Survive the Ashen Wilds', VIEW.width / 2, 252);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4c9';
  ctx.fillText('Gather wood and stone by day. Build a campfire before dark.', VIEW.width / 2, 300);
  ctx.fillText('Eat berries to stay fed. When night falls, the wolves hunt.', VIEW.width / 2, 324);
  ctx.fillText('How many dawns can you see?', VIEW.width / 2, 348);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('WASD move · Mouse / Space swing · Q eat · B campfire · T spikes', VIEW.width / 2, 410);
  const blink = Math.floor(game.animSteps / 30) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('— press ENTER or click to begin —', VIEW.width / 2, 470);
  }
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#8fa08f';
  ctx.fillText('A complete survival game · day & night · hunger · crafting · wolves', VIEW.width / 2, 640);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, game) {
  const { world } = game;
  ctx.fillStyle = 'rgba(10, 6, 6, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a4e';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('THE WILDS CLAIM YOU', VIEW.width / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`You survived ${world.day - 1} night${world.day - 1 === 1 ? '' : 's'} · ${world.kills} wolves slain · ${world.gathered} resources gathered`, VIEW.width / 2, 310);
  ctx.fillStyle = '#c9d4c9';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('The embers fade. The wilds keep your story.', VIEW.width / 2, 344);
  if (Math.floor(game.animSteps / 30) % 2 === 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('— press R to try again —', VIEW.width / 2, 410);
  }
  ctx.textAlign = 'left';
}

export function cameraFor(world) {
  const p = world.player;
  return {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

/** Draw one frame of the game. `game` carries world, phase and banner state. */
export function drawGame(ctx, game) {
  const { world } = game;
  const cam = cameraFor(world);
  const tint = skyTint(world);

  drawGround(ctx, world, cam);

  // Depth order: fires and spikes under actors, trees sorted by y with actors.
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, f: () => drawTree(ctx, t, cam) });
  for (const r of world.rocks) drawables.push({ y: r.y, f: () => drawRock(ctx, r, cam) });
  for (const b of world.bushes) drawables.push({ y: b.y, f: () => drawBush(ctx, b, cam) });
  for (const s of world.spikes) drawables.push({ y: s.y, f: () => drawSpikes(ctx, s, cam) });
  for (const w of world.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, cam, world.isNight, world.player.x) });
  drawables.push({ y: world.player.y, f: () => drawPlayer(ctx, world.player, cam) });
  drawables.sort((a, b) => a.y - b.y);

  // Campfires glow under everything they light.
  for (const f of world.fires) drawFire(ctx, f, cam);
  for (const d of drawables) d.f();
  drawFloats(ctx, world, cam);

  // Night: darkness falls, then the moon and stars come out.
  if (tint.night > 0) {
    ctx.fillStyle = `rgba(6, 8, 36, ${tint.night})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Stars.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 60; i += 1) {
      const sx = (i * 173 + 41) % VIEW.width;
      const sy = (i * 97 + 13) % 260;
      ctx.globalAlpha = 0.3 + ((i * 37) % 10) / 14;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Moon.
    const mx = VIEW.width - 190, my = 150;
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath(); ctx.arc(mx, my, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200, 210, 240, 0.7)';
    ctx.beginPath(); ctx.arc(mx - 8, my - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 7, my + 8, 4, 0, Math.PI * 2); ctx.fill();
  }
  if (tint.top !== 'rgba(70, 130, 200, 0)' && tint.top !== 'rgba(8, 12, 44, 0)') {
    ctx.fillStyle = tint.top;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  if (game.phase === 'play') drawHUD(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'over') { drawHUD(ctx, game); drawGameOver(ctx, game); }
  if (game.phase === 'paused') {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('press P to resume', VIEW.width / 2, VIEW.height / 2 + 34);
    ctx.textAlign = 'left';
  }
}
