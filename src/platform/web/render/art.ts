// Procedurális karakter- és tárgyrajzok (Canvas 2D).
// Később sprite-atlaszra cserélhető: a renderer csak ezeket a függvényeket hívja.
import type { Cat, Dog } from '../../../core/enemies';
import type { Player } from '../../../core/player';
import type { HidingSpotDef, SolidDef } from '../../../core/types';
import type { Car, Interactable } from '../../../core/world';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ------------------------------------------------------------------ EGÉR

export function drawMouse(ctx: Ctx, p: Player, t: number, emissive = false): void {
  if (p.hidden) {
    if (emissive) drawPeekingEyes(ctx, p, t);
    return;
  }
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h);
  if (p.dead && p.deathCause === 'car') ctx.scale(1.6, 0.25);
  ctx.scale(p.facing, 1);
  const moving = p.onGround && Math.abs(p.vx) > 15;
  const ph = p.walkPhase;
  const bob = moving ? -Math.abs(Math.sin(ph)) * 2 : Math.sin(t * 2) * 0.4;
  const crouch = p.sneaking ? 2.5 : 0;
  if (!p.onGround && !p.dead) {
    const sy = p.vy < 0 ? 1.12 : 0.94;
    ctx.scale(1 / sy, sy);
  }
  const hx = 13;
  const hy = -12 + bob + crouch;

  if (emissive) {
    // Szemcsillanás – sötétben is látod, hol a kisegér.
    if (!p.dead) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ell(ctx, hx + 5, hy - 3.6, 1.1, 1.1);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // talajárnyék
  if (p.onGround) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ell(ctx, 0, 0, 18, 2.5);
    ctx.fill();
  }

  // farok
  const sway = Math.sin(t * 3 + ph * 0.3) * 4;
  ctx.strokeStyle = '#c98f8f';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-15, -6 + crouch);
  ctx.bezierCurveTo(-28, -2, -34, -16 + sway, -47, -10 + sway * 1.4);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-47, -10 + sway * 1.4);
  ctx.lineTo(-52, -7 + sway * 1.6);
  ctx.stroke();

  // hátsó láb
  const f1 = moving ? Math.sin(ph) * 5 : 0;
  ctx.fillStyle = '#e8a3ad';
  ell(ctx, -9 + f1, -1.6, 4.2, 2);
  ctx.fill();

  // test
  const g = ctx.createLinearGradient(0, -22, 0, 0);
  g.addColorStop(0, '#a59dab');
  g.addColorStop(1, '#5d5664');
  ctx.fillStyle = g;
  ell(ctx, -2, -9 + bob + crouch * 0.6, 17, 9.5 - crouch * 0.4);
  ctx.fill();
  // has
  ctx.fillStyle = '#d4cbd0';
  ell(ctx, 3, -4.5 + bob + crouch * 0.5, 10, 4);
  ctx.fill();
  // szőr-textúra: pár finom vonás
  ctx.strokeStyle = 'rgba(60,50,70,0.35)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-12 + i * 5, -15 + bob + crouch);
    ctx.lineTo(-10 + i * 5, -13 + bob + crouch);
    ctx.stroke();
  }

  // első láb
  ctx.fillStyle = '#e8a3ad';
  ell(ctx, 9 - f1, -1.6, 4.2, 2);
  ctx.fill();

  // fej + orr
  const g2 = ctx.createLinearGradient(0, hy - 9, 0, hy + 7);
  g2.addColorStop(0, '#aea6b3');
  g2.addColorStop(1, '#6e6775');
  ctx.fillStyle = g2;
  ell(ctx, hx, hy, 9.5, 8, -0.15);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 4, hy - 5);
  ctx.quadraticCurveTo(hx + 16, hy - 1, hx + 13, hy + 3);
  ctx.quadraticCurveTo(hx + 6, hy + 6, hx + 2, hy + 5);
  ctx.closePath();
  ctx.fill();

  // nagy, vicces fül
  const earW = Math.sin(t * 2.3) * 0.08 + (p.sneaking ? -0.35 : 0);
  ctx.save();
  ctx.translate(hx - 3, hy - 8);
  ctx.rotate(-0.25 + earW);
  ctx.fillStyle = '#aaa1af';
  ell(ctx, 0, 0, 7.5, 8.5);
  ctx.fill();
  ctx.fillStyle = '#f0a1b2';
  ell(ctx, 0.5, 0.6, 5, 6);
  ctx.fill();
  ctx.restore();

  // szem
  if (p.dead && p.deathCause !== 'car') {
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(hx + 2, hy - 5);
    ctx.lineTo(hx + 6, hy - 1);
    ctx.moveTo(hx + 6, hy - 5);
    ctx.lineTo(hx + 2, hy - 1);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    ell(ctx, hx + 4, hy - 2.6, 3.4, 3.8);
    ctx.fill();
    ctx.fillStyle = '#111';
    ell(ctx, hx + 4.8, hy - 2.4, 2.3, 2.8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ell(ctx, hx + 5.4, hy - 3.6, 0.9, 0.9);
    ctx.fill();
    if (p.sneaking) {
      // aggódó szemöldök
      ctx.strokeStyle = '#3d3742';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx + 1, hy - 7.5);
      ctx.lineTo(hx + 7, hy - 6);
      ctx.stroke();
    }
  }

  // orr + bajusz
  ctx.fillStyle = '#ff7d97';
  ell(ctx, hx + 13.5, hy + 1, 2, 1.8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235,235,235,0.75)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  const wx = hx + 11;
  const wy = hy + 2;
  const wig = Math.sin(t * 9) * 0.8;
  ctx.moveTo(wx, wy); ctx.lineTo(wx + 11, wy - 4 + wig);
  ctx.moveTo(wx, wy); ctx.lineTo(wx + 12, wy + wig);
  ctx.moveTo(wx, wy); ctx.lineTo(wx + 10, wy + 4 + wig);
  ctx.stroke();

  ctx.restore();

  if (p.dead && p.deathCause !== 'car') drawDizzyStars(ctx, p.cx, p.y - 6, t);
}

function drawDizzyStars(ctx: Ctx, x: number, y: number, t: number): void {
  ctx.fillStyle = '#ffe066';
  for (let i = 0; i < 3; i++) {
    const a = t * 5 + (i * TAU) / 3;
    star(ctx, x + Math.cos(a) * 14, y + Math.sin(a) * 4, 3.5);
  }
}

function star(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPeekingEyes(ctx: Ctx, p: Player, t: number): void {
  const s = p.hiddenIn;
  if (!s) return;
  const blink = Math.sin(t * 1.7) > 0.97 ? 0.2 : 1;
  const x = s.x + s.w / 2 + (s.kind === 'pipe' ? 0 : 2);
  const y = s.kind === 'drain' ? s.y + 4 : s.kind === 'bush' ? s.y + s.h * 0.55 : s.y + s.h * 0.55;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const dx of [-4, 4]) {
    ell(ctx, x + dx, y, 2.4, 2.6 * blink);
    ctx.fill();
  }
  ctx.fillStyle = '#111';
  for (const dx of [-4, 4]) {
    ell(ctx, x + dx + 0.6, y + 0.3, 1.3, 1.6 * blink);
    ctx.fill();
  }
}

// ------------------------------------------------------------------ MACSKA

export function drawCat(ctx: Ctx, c: Cat, emissive = false): void {
  ctx.save();
  ctx.translate(c.cx, c.y + c.h);
  ctx.scale(c.facing, 1);
  const run = Math.abs(c.vx) > 150;
  const moving = Math.abs(c.vx) > 1;
  const ph = c.anim * (run ? 16 : 8);
  const crouch = c.state === 'suspicious' ? 4 : c.state === 'chase' ? 3 : 0;
  const hx = 30;
  const hy = -34 + crouch * 1.5 + (c.state === 'investigate' && !moving ? 6 + Math.sin(c.anim * 8) : 0);

  if (emissive) {
    // világító macskaszemek a sötétben
    const glow = c.state === 'chase' ? '#ffdd44' : '#b7f05a';
    ctx.shadowColor = glow;
    ctx.shadowBlur = 8;
    ctx.fillStyle = glow;
    const ry = c.state === 'chase' ? 2.2 : 3.6;
    ell(ctx, hx + 4, hy - 3, 3.4, ry);
    ctx.fill();
    ell(ctx, hx + 11, hy - 3, 2.6, ry * 0.9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#111';
    ell(ctx, hx + 4.6, hy - 3, 0.9, ry * 0.9);
    ctx.fill();
    ell(ctx, hx + 11.4, hy - 3, 0.7, ry * 0.8);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ell(ctx, 0, 0, 36, 4);
  ctx.fill();

  // farok
  const tw = Math.sin(c.anim * 2.2) * 6;
  ctx.strokeStyle = '#c56f2c';
  ctx.lineCap = 'round';
  ctx.lineWidth = c.state === 'chase' ? 11 : 7;
  ctx.beginPath();
  ctx.moveTo(-28, -24 + crouch);
  if (c.state === 'chase') ctx.bezierCurveTo(-40, -30, -42, -55, -38, -68);
  else ctx.bezierCurveTo(-44, -30, -40 + tw, -58, -52 + tw, -62);
  ctx.stroke();

  // lábak
  const leg = (x: number, phase: number, dark: boolean) => {
    const sw = moving ? Math.sin(ph + phase) * (run ? 9 : 5) : 0;
    ctx.fillStyle = dark ? '#a8592a' : '#d98a3e';
    rrect(ctx, x + sw - 3.5, -18 + crouch * 0.5, 7, 18 - crouch * 0.5, 3);
    ctx.fill();
    ctx.fillStyle = '#f3dcb5';
    ell(ctx, x + sw, -1, 4, 2);
    ctx.fill();
  };
  leg(-20, Math.PI, true);
  leg(16, 0, true);

  // test
  const g = ctx.createLinearGradient(0, -40, 0, -8);
  g.addColorStop(0, '#eca456');
  g.addColorStop(1, '#b5622a');
  ctx.fillStyle = g;
  ell(ctx, 0, -24 + crouch, 31, 14);
  ctx.fill();
  // csíkok
  ctx.strokeStyle = 'rgba(140,65,20,0.7)';
  ctx.lineWidth = 3;
  for (const sx of [-18, -8, 2, 12]) {
    ctx.beginPath();
    ctx.moveTo(sx, -37 + crouch);
    ctx.quadraticCurveTo(sx + 4, -30 + crouch, sx + 1, -24 + crouch);
    ctx.stroke();
  }
  ctx.fillStyle = '#f3d7a8';
  ell(ctx, 4, -14 + crouch, 20, 5);
  ctx.fill();

  leg(-12, 0, false);
  leg(24, Math.PI, false);

  // fej
  ctx.fillStyle = '#e39a4c';
  ell(ctx, hx, hy, 14, 12.5);
  ctx.fill();
  // fülek
  ctx.beginPath();
  ctx.moveTo(hx - 10, hy - 6); ctx.lineTo(hx - 7, hy - 22); ctx.lineTo(hx + 1, hy - 11);
  ctx.moveTo(hx + 2, hy - 11); ctx.lineTo(hx + 10, hy - 22); ctx.lineTo(hx + 13, hy - 5);
  ctx.fill();
  ctx.fillStyle = '#f2a0a8';
  ctx.beginPath();
  ctx.moveTo(hx - 7, hy - 8); ctx.lineTo(hx - 6, hy - 17); ctx.lineTo(hx - 1, hy - 11);
  ctx.moveTo(hx + 4, hy - 11); ctx.lineTo(hx + 9, hy - 18); ctx.lineTo(hx + 11, hy - 8);
  ctx.fill();
  // homlok csíkok
  ctx.strokeStyle = 'rgba(140,65,20,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx - 2, hy - 12); ctx.lineTo(hx - 1, hy - 7);
  ctx.moveTo(hx + 3, hy - 12); ctx.lineTo(hx + 3, hy - 7);
  ctx.stroke();
  // pofa
  ctx.fillStyle = '#f6dfb8';
  ell(ctx, hx + 8, hy + 5, 8, 5.5);
  ctx.fill();
  // szemek (nappali szín – sötétben az emissive réteg rajzol rá)
  ctx.fillStyle = '#9ccf45';
  const ry = c.state === 'chase' ? 2.2 : 3.6;
  ell(ctx, hx + 4, hy - 3, 3.4, ry);
  ctx.fill();
  ell(ctx, hx + 11, hy - 3, 2.6, ry * 0.9);
  ctx.fill();
  ctx.fillStyle = '#111';
  ell(ctx, hx + 4.6, hy - 3, 0.9, ry * 0.9);
  ctx.fill();
  ell(ctx, hx + 11.4, hy - 3, 0.7, ry * 0.8);
  ctx.fill();
  // orr
  ctx.fillStyle = '#e46f86';
  ctx.beginPath();
  ctx.moveTo(hx + 12, hy + 1); ctx.lineTo(hx + 16, hy + 1); ctx.lineTo(hx + 14, hy + 3.5);
  ctx.fill();
  // száj
  if (c.state === 'chase') {
    ctx.fillStyle = '#5a1a22';
    ell(ctx, hx + 11, hy + 8, 5, 3.5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(hx + 8, hy + 5.5); ctx.lineTo(hx + 9, hy + 9); ctx.lineTo(hx + 10, hy + 5.5);
    ctx.moveTo(hx + 12.5, hy + 5.5); ctx.lineTo(hx + 13.5, hy + 9); ctx.lineTo(hx + 14.5, hy + 5.5);
    ctx.fill();
  }
  // bajusz
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(hx + 12, hy + 4); ctx.lineTo(hx + 28, hy);
  ctx.moveTo(hx + 12, hy + 5); ctx.lineTo(hx + 28, hy + 6);
  ctx.moveTo(hx + 12, hy + 6); ctx.lineTo(hx + 26, hy + 11);
  ctx.stroke();

  ctx.restore();
}

// ------------------------------------------------------------------ KUTYA

export function drawDoghouse(ctx: Ctx, anchor: number, groundY: number, name: string): void {
  const x = anchor - 150;
  const y = groundY;
  ctx.save();
  ctx.fillStyle = '#7b2f24';
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x, y - 70); ctx.lineTo(x + 50, y - 110); ctx.lineTo(x + 100, y - 70); ctx.lineTo(x + 100, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y - i * 10); ctx.lineTo(x + 100, y - i * 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a3a30';
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 66); ctx.lineTo(x + 50, y - 116); ctx.lineTo(x + 108, y - 66); ctx.lineTo(x + 100, y - 62); ctx.lineTo(x + 50, y - 104); ctx.lineTo(x, y - 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#140d0b';
  ctx.beginPath();
  ctx.moveTo(x + 28, y); ctx.lineTo(x + 28, y - 40); ctx.arc(x + 50, y - 40, 22, Math.PI, 0); ctx.lineTo(x + 72, y);
  ctx.fill();
  ctx.fillStyle = '#e8d9b0';
  rrect(ctx, x + 30, y - 84, 40, 13, 2);
  ctx.fill();
  ctx.fillStyle = '#3b2a20';
  ctx.font = '700 10px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, x + 50, y - 77);
  // tál
  ctx.fillStyle = '#9aa5b1';
  ell(ctx, x + 125, y - 4, 13, 5);
  ctx.fill();
  ctx.fillStyle = '#6b4a2c';
  ell(ctx, x + 125, y - 7, 10, 2.5);
  ctx.fill();
  ctx.restore();
}

export function drawDog(ctx: Ctx, d: Dog, groundY: number, emissive = false): void {
  const sleeping = d.state === 'sleep' || d.state === 'waking';
  ctx.save();
  // lánc
  if (!emissive) {
    const ax = d.anchor - 100;
    const ay = groundY - 30;
    const collarX = d.cx + d.facing * (sleeping ? 36 : 32);
    const collarY = sleeping ? groundY - 22 : groundY - 48;
    ctx.strokeStyle = '#8d9299';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    const sag = Math.max(0, d.chain - Math.abs(collarX - ax)) * 0.25 + 10;
    ctx.quadraticCurveTo((ax + collarX) / 2, Math.min(groundY - 2, Math.max(ay, collarY) + sag), collarX, collarY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.translate(d.cx, d.y + d.h);
  ctx.scale(d.facing, 1);

  if (sleeping) {
    if (emissive) {
      // Zzz
      ctx.scale(d.facing, 1);
      ctx.fillStyle = 'rgba(220,230,255,0.85)';
      ctx.font = '700 14px Fredoka, system-ui, sans-serif';
      for (let i = 0; i < 3; i++) {
        const k = (d.anim * 0.6 + i / 3) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.fillText('z', 40 * d.facing + k * 22, -40 - k * 40 - i * 2);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      return;
    }
    const breathe = Math.sin(d.anim * 1.6) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ell(ctx, 0, 0, 58, 5);
    ctx.fill();
    const g = ctx.createLinearGradient(0, -40, 0, 0);
    g.addColorStop(0, '#a06a3c');
    g.addColorStop(1, '#5e3a20');
    ctx.fillStyle = g;
    ell(ctx, -6, -16 - breathe * 0.5, 50, 16 + breathe);
    ctx.fill();
    // mancsok előre
    ctx.fillStyle = '#7d5230';
    rrect(ctx, 20, -10, 40, 9, 4);
    ctx.fill();
    // fej a mancsokon
    ctx.fillStyle = '#93623a';
    ell(ctx, 44, -18, 18, 14);
    ctx.fill();
    ctx.fillStyle = '#c99a6a';
    ell(ctx, 56, -13, 11, 8);
    ctx.fill();
    ctx.fillStyle = '#1a1210';
    ell(ctx, 64, -16, 4, 3);
    ctx.fill();
    // csukott szem
    ctx.strokeStyle = '#2a1a10';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(46, -22, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    // lógó fül
    ctx.fillStyle = '#5a361c';
    ell(ctx, 34, -20, 7, 12, 0.5);
    ctx.fill();
    // nyakörv tüskékkel
    ctx.fillStyle = '#b3262e';
    rrect(ctx, 28, -30, 8, 22, 2);
    ctx.fill();
    // farok
    ctx.strokeStyle = '#6b4325';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-54, -12);
    ctx.quadraticCurveTo(-66, -8, -70, -2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const moving = Math.abs(d.vx) > 1;
  const ph = d.anim * 14;
  const barking = d.barkCd > 0.4;
  const hx = 46;
  const hy = -52;

  if (emissive) {
    ctx.fillStyle = '#ff6a4a';
    ctx.shadowColor = '#ff6a4a';
    ctx.shadowBlur = 6;
    ell(ctx, hx + 6, hy - 4, 2.2, 2.2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ell(ctx, 0, 0, 55, 5);
  ctx.fill();
  const leg = (x: number, phase: number, col: string) => {
    const sw = moving ? Math.sin(ph + phase) * 9 : 0;
    ctx.fillStyle = col;
    rrect(ctx, x + sw - 5, -30, 10, 30, 4);
    ctx.fill();
  };
  leg(-30, Math.PI, '#5e3a20');
  leg(26, 0, '#5e3a20');
  // farok – csóválva
  ctx.strokeStyle = '#6b4325';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-44, -44);
  ctx.lineTo(-58, -62 + Math.sin(d.anim * 20) * 6);
  ctx.stroke();
  const g = ctx.createLinearGradient(0, -60, 0, -20);
  g.addColorStop(0, '#a06a3c');
  g.addColorStop(1, '#6a4224');
  ctx.fillStyle = g;
  ell(ctx, -4, -38, 46, 17);
  ctx.fill();
  leg(-20, 0, '#7d5230');
  leg(34, Math.PI, '#7d5230');
  // nyakörv
  ctx.fillStyle = '#b3262e';
  rrect(ctx, 26, -62, 9, 26, 2);
  ctx.fill();
  ctx.fillStyle = '#d8dde3';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(26, -58 + i * 8); ctx.lineTo(21, -55 + i * 8); ctx.lineTo(26, -52 + i * 8);
    ctx.fill();
  }
  // fej
  ctx.fillStyle = '#93623a';
  ell(ctx, hx, hy, 19, 17);
  ctx.fill();
  ctx.fillStyle = '#c99a6a';
  ell(ctx, hx + 14, hy + 6, 12, 9);
  ctx.fill();
  ctx.fillStyle = '#1a1210';
  ell(ctx, hx + 24, hy + 1, 5, 4);
  ctx.fill();
  if (barking) {
    ctx.fillStyle = '#4a1418';
    ell(ctx, hx + 16, hy + 14, 9, 6);
    ctx.fill();
    ctx.fillStyle = '#f07a8a';
    ell(ctx, hx + 16, hy + 17, 5, 3);
    ctx.fill();
  }
  // szem + mérges szemöldök
  ctx.fillStyle = '#fff';
  ell(ctx, hx + 6, hy - 4, 4, 4);
  ctx.fill();
  ctx.fillStyle = '#1a1210';
  ell(ctx, hx + 7, hy - 4, 2.2, 2.2);
  ctx.fill();
  ctx.strokeStyle = '#2a1a10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx + 1, hy - 11); ctx.lineTo(hx + 11, hy - 8);
  ctx.stroke();
  // lógó fül
  ctx.fillStyle = '#5a361c';
  ell(ctx, hx - 10, hy - 2 + (moving ? Math.sin(ph) * 2 : 0), 7, 14, 0.4);
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ AUTÓ

export function drawCar(ctx: Ctx, car: Car, emissive = false): void {
  ctx.save();
  ctx.translate(car.x, car.y);
  if (emissive) {
    ctx.fillStyle = '#fff8d8';
    ctx.shadowColor = '#fff3c0';
    ctx.shadowBlur = 14;
    ell(ctx, 7, 30, 4, 5);
    ctx.fill();
    ctx.fillStyle = '#ff3a2a';
    ctx.shadowColor = '#ff3a2a';
    ell(ctx, 166, 30, 3, 5);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ell(ctx, 85, 60, 85, 5);
  ctx.fill();
  const g = ctx.createLinearGradient(0, 0, 0, 50);
  g.addColorStop(0, shade(car.color, 30));
  g.addColorStop(0.55, car.color);
  g.addColorStop(1, shade(car.color, -45));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(6, 46);
  ctx.lineTo(3, 30);
  ctx.quadraticCurveTo(5, 23, 20, 21);
  ctx.lineTo(44, 18);
  ctx.lineTo(62, 3);
  ctx.lineTo(118, 3);
  ctx.lineTo(140, 20);
  ctx.lineTo(162, 24);
  ctx.quadraticCurveTo(170, 28, 168, 42);
  ctx.lineTo(166, 48);
  ctx.closePath();
  ctx.fill();
  // ablakok
  ctx.fillStyle = '#1b2532';
  ctx.beginPath();
  ctx.moveTo(66, 7); ctx.lineTo(87, 7); ctx.lineTo(87, 20); ctx.lineTo(50, 20);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(92, 7); ctx.lineTo(115, 7); ctx.lineTo(131, 20); ctx.lineTo(92, 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, 9); ctx.lineTo(60, 18);
  ctx.moveTo(100, 9); ctx.lineTo(92, 17);
  ctx.stroke();
  // ajtóvonalak, kilincs
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(89, 21); ctx.lineTo(89, 44);
  ctx.moveTo(52, 22); ctx.lineTo(50, 44);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(74, 27, 8, 2);
  ctx.fillRect(110, 27, 8, 2);
  // lökhárító
  ctx.fillStyle = '#2a2d33';
  rrect(ctx, 1, 38, 14, 8, 3);
  ctx.fill();
  rrect(ctx, 157, 38, 13, 8, 3);
  ctx.fill();
  // fények (nappali szín)
  ctx.fillStyle = '#e8e0b8';
  ell(ctx, 7, 30, 4, 5);
  ctx.fill();
  ctx.fillStyle = '#a3241c';
  ell(ctx, 166, 30, 3, 5);
  ctx.fill();
  // kerekek
  for (const wx of [36, 136]) {
    ctx.fillStyle = '#121214';
    ell(ctx, wx, 48, 13, 13);
    ctx.fill();
    ctx.fillStyle = '#8d939b';
    ell(ctx, wx, 48, 6.5, 6.5);
    ctx.fill();
    ctx.strokeStyle = '#4b5057';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const a = car.wheel + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(wx, 48);
      ctx.lineTo(wx + Math.cos(a) * 6, 48 + Math.sin(a) * 6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// ------------------------------------------------------------------ TÁRGYAK

export function drawSolid(ctx: Ctx, s: SolidDef): void {
  switch (s.kind) {
    case 'crate': {
      const n = Math.max(1, Math.round(s.h / 52));
      const h = s.h / n;
      for (let i = 0; i < n; i++) drawCrate(ctx, s.x, s.y + i * h, s.w, h);
      break;
    }
    case 'bin': drawBin(ctx, s); break;
    case 'trashcan': drawTrashcan(ctx, s); break;
    case 'ledge': drawLedge(ctx, s); break;
    case 'bench': drawBench(ctx, s); break;
    case 'pot': drawPot(ctx, s); break;
    case 'fence': drawFenceTop(ctx, s); break;
    default: break;
  }
}

function drawCrate(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = '#9a6b3c';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#7d532b';
  ctx.fillRect(x, y, w, 5);
  ctx.fillRect(x, y + h - 5, w, 5);
  ctx.fillRect(x, y, 5, h);
  ctx.fillRect(x + w - 5, y, 5, h);
  ctx.strokeStyle = '#6a4522';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h - 4);
  ctx.lineTo(x + w - 4, y + 4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 5, y + (h * i) / 4);
    ctx.lineTo(x + w - 5, y + (h * i) / 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a3a3a';
  for (const [nx, ny] of [[x + 2.5, y + 2.5], [x + w - 2.5, y + 2.5], [x + 2.5, y + h - 2.5], [x + w - 2.5, y + h - 2.5]]) {
    ell(ctx, nx, ny, 1, 1);
    ctx.fill();
  }
}

function drawBin(ctx: Ctx, s: SolidDef): void {
  const { x, y, w, h } = s;
  // kilógó halszálka – vicces részlet
  ctx.strokeStyle = '#d9d4c7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 48, y + 2); ctx.lineTo(x + 64, y - 14);
  for (let i = 0; i < 3; i++) {
    const bx = x + 52 + i * 4;
    const by = y - 2 - i * 4;
    ctx.moveTo(bx - 4, by - 4); ctx.lineTo(bx + 4, by + 4);
  }
  ctx.stroke();
  ctx.fillStyle = '#d9d4c7';
  ctx.beginPath();
  ctx.moveTo(x + 64, y - 14); ctx.lineTo(x + 70, y - 22); ctx.lineTo(x + 72, y - 12);
  ctx.fill();

  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#2b5a40');
  g.addColorStop(0.5, '#3a7454');
  g.addColorStop(1, '#244a35');
  ctx.fillStyle = g;
  ctx.fillRect(x + 3, y + 6, w - 6, h - 12);
  ctx.fillStyle = '#1f3f2d';
  rrect(ctx, x, y, w, 9, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(x + (w * i) / 5, y + 12);
    ctx.lineTo(x + (w * i) / 5, y + h - 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#111';
  ell(ctx, x + 12, y + h - 4, 5, 5);
  ctx.fill();
  ell(ctx, x + w - 12, y + h - 4, 5, 5);
  ctx.fill();
}

function drawTrashcan(ctx: Ctx, s: SolidDef): void {
  const { x, y, w, h } = s;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#5d636b');
  g.addColorStop(0.45, '#9aa1aa');
  g.addColorStop(1, '#4c5158');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + 5); ctx.lineTo(x + w - 3, y + 5); ctx.lineTo(x + w - 6, y + h); ctx.lineTo(x + 6, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6f757d';
  rrect(ctx, x, y, w, 6, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 4, y + (h * i) / 3);
    ctx.lineTo(x + w - 4, y + (h * i) / 3);
    ctx.stroke();
  }
}

function drawLedge(ctx: Ctx, s: SolidDef): void {
  const { x, y, w, h } = s;
  // tűzlépcső-párkány korláttal
  ctx.strokeStyle = '#25282e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 34); ctx.lineTo(x + w, y - 34);
  for (let i = 0; i <= w; i += 30) {
    ctx.moveTo(x + i, y); ctx.lineTo(x + i, y - 34);
  }
  ctx.stroke();
  ctx.fillStyle = '#2f333a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#1c1f24';
  for (let i = 4; i < w; i += 8) ctx.fillRect(x + i, y + 2, 4, h - 4);
  // konzolok a falba
  ctx.strokeStyle = '#25282e';
  ctx.lineWidth = 4;
  for (const bx of [x + 30, x + w - 30]) {
    ctx.beginPath();
    ctx.moveTo(bx, y + h); ctx.lineTo(bx - 26, y + 50);
    ctx.stroke();
  }
}

function drawBench(ctx: Ctx, s: SolidDef): void {
  const { x, y, w, h } = s;
  ctx.fillStyle = '#2b2b2f';
  ctx.fillRect(x + 12, y + h, 6, 470 - (y + h));
  ctx.fillRect(x + w - 18, y + h, 6, 470 - (y + h));
  ctx.fillRect(x + 12, y - 40, 5, 40);
  ctx.fillRect(x + w - 17, y - 40, 5, 40);
  ctx.fillStyle = '#8a5a32';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#7a4e2a';
  ctx.fillRect(x, y - 38, w, 7);
  ctx.fillRect(x, y - 24, w, 7);
}

function drawPot(ctx: Ctx, s: SolidDef): void {
  const { x, y, w, h } = s;
  // vicces napraforgó
  ctx.strokeStyle = '#3f7a2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.quadraticCurveTo(x + w / 2 + 6, y - 30, x + w / 2 - 4, y - 52);
  ctx.stroke();
  ctx.fillStyle = '#4c8f37';
  ell(ctx, x + w / 2 + 7, y - 24, 8, 3.5, -0.5);
  ctx.fill();
  ctx.fillStyle = '#f2c230';
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10;
    ell(ctx, x + w / 2 - 4 + Math.cos(a) * 9, y - 52 + Math.sin(a) * 9, 5, 2.6, a);
    ctx.fill();
  }
  ctx.fillStyle = '#5a3a1c';
  ell(ctx, x + w / 2 - 4, y - 52, 6, 6);
  ctx.fill();
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#9c4a2a');
  g.addColorStop(0.5, '#c8673d');
  g.addColorStop(1, '#8a3f22');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y + 8); ctx.lineTo(x + w, y + 8); ctx.lineTo(x + w - 5, y + h); ctx.lineTo(x + 5, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b55a33';
  ctx.fillRect(x - 2, y, w + 4, 9);
}

function drawFenceTop(ctx: Ctx, s: SolidDef): void {
  ctx.fillStyle = '#6a4a2c';
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(s.x, s.y, s.w, 2);
}

// ------------------------------------------------------------------ BÚVÓHELYEK

/** A búvóhely "hátsó" része – a játékos előtt rajzoljuk. */
export function drawHidingBack(ctx: Ctx, s: HidingSpotDef): void {
  if (s.kind === 'drain') {
    ctx.fillStyle = '#0c0d10';
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#3d4249';
    for (let i = 0; i <= s.w; i += 7) ctx.fillRect(s.x + i, s.y, 3, s.h);
    ctx.fillRect(s.x, s.y, s.w, 2);
  } else if (s.kind === 'pipe') {
    ctx.fillStyle = '#5a6068';
    ctx.fillRect(s.x + 8, 120, 16, s.y - 120 + 8);
  }
}

/** A búvóhely "első" része – a játékos után rajzoljuk, hogy eltakarja. */
export function drawHidingFront(ctx: Ctx, s: HidingSpotDef, t: number): void {
  const { x, y, w, h } = s;
  switch (s.kind) {
    case 'box': {
      ctx.fillStyle = '#b48650';
      ctx.fillRect(x, y + 4, w, h - 4);
      ctx.fillStyle = '#c99a62';
      ctx.beginPath();
      ctx.moveTo(x, y + 4); ctx.lineTo(x - 10, y - 6); ctx.lineTo(x + 22, y - 2); ctx.lineTo(x + 26, y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#9c7040';
      ctx.fillRect(x + w / 2 - 3, y + 4, 6, h - 4);
      ctx.fillStyle = '#2a1d10';
      ell(ctx, x + w / 2 + 2, y + h * 0.55, 9, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(60,30,10,0.6)';
      ctx.font = '700 7px Fredoka, system-ui, sans-serif';
      ctx.fillText('↑↑', x + 6, y + h - 6);
      break;
    }
    case 'bush': {
      const sway = Math.sin(t * 1.3 + x) * 1.5;
      const blobs: [number, number, number][] = [
        [0.2, 0.7, 0.32], [0.5, 0.45, 0.42], [0.8, 0.68, 0.32], [0.35, 0.3, 0.3], [0.65, 0.28, 0.3],
      ];
      for (const [bx, by, br] of blobs) {
        const g = ctx.createRadialGradient(x + w * bx - 4, y + h * by - 6, 2, x + w * bx, y + h * by, w * br);
        g.addColorStop(0, '#4e8a3c');
        g.addColorStop(1, '#1f4a1d');
        ctx.fillStyle = g;
        ell(ctx, x + w * bx + sway * by, y + h * by, w * br, h * br * 1.2);
        ctx.fill();
      }
      ctx.fillStyle = '#c23b4b';
      for (const [bx, by] of [[0.3, 0.5], [0.6, 0.35], [0.75, 0.6]]) {
        ell(ctx, x + w * bx, y + h * by, 2, 2);
        ctx.fill();
      }
      break;
    }
    case 'pipe': {
      ctx.fillStyle = '#6b7178';
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 8);
      ctx.lineTo(x + 24, y + 8);
      ctx.quadraticCurveTo(x + 24, y + 22, x + 40, y + 22);
      ctx.lineTo(x + 40, y + h);
      ctx.lineTo(x + 18, y + h);
      ctx.quadraticCurveTo(x + 8, y + h, x + 8, y + 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#16181b';
      ell(ctx, x + 40, y + 26, 3, 4);
      ctx.fill();
      break;
    }
    default: break;
  }
}

// ------------------------------------------------------------------ INTERAKTÍV TÁRGYAK

export function drawInteractable(ctx: Ctx, it: Interactable, active: boolean, groundY: number): void {
  const { x, y, w, h } = it;
  switch (it.kind) {
    case 'can':
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(it.rot);
      ctx.fillStyle = '#b9c2cb';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(-w / 2, -h / 2 + 5, w, 10);
      ctx.fillStyle = '#f5d76e';
      ctx.fillRect(-w / 2 + 3, -h / 2 + 8, w - 6, 3);
      ctx.fillStyle = '#7e8790';
      ctx.fillRect(-w / 2, -h / 2, w, 2);
      ctx.restore();
      break;
    case 'switch':
      ctx.fillStyle = '#6d747c';
      rrect(ctx, x, y, w, h, 3);
      ctx.fill();
      ctx.fillStyle = '#f2c230';
      ctx.beginPath();
      ctx.moveTo(x + 13, y + 6); ctx.lineTo(x + 7, y + 17); ctx.lineTo(x + 12, y + 17); ctx.lineTo(x + 10, y + 27); ctx.lineTo(x + 17, y + 14); ctx.lineTo(x + 12, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2a2d31';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + w, y + h / 2);
      ctx.lineTo(x + w + 8, y + (it.used ? h / 2 + 8 : h / 2 - 8));
      ctx.stroke();
      // kábel a lámpáig
      ctx.strokeStyle = '#1a1c20';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w / 2, y - 40);
      ctx.lineTo(x + 92, y - 40);
      ctx.stroke();
      break;
    case 'crossButton':
      ctx.fillStyle = '#3b3f45';
      ctx.fillRect(x + w / 2 - 3, y - 20, 6, groundY - y + 20);
      ctx.fillStyle = '#f2c230';
      rrect(ctx, x - 4, y - 2, w + 8, h + 10, 3);
      ctx.fill();
      ctx.fillStyle = active ? '#3ad16a' : '#d23a3a';
      ell(ctx, x + w / 2, y + 6, 5, 5);
      ctx.fill();
      ctx.fillStyle = '#222';
      ctx.fillRect(x + w / 2 - 1, y + 14, 2, 8);
      ell(ctx, x + w / 2, y + 13, 1.8, 1.8);
      ctx.fill();
      break;
  }
}

export function drawCheese(ctx: Ctx, x: number, y: number, t: number): void {
  const bob = Math.sin(t * 3 + x) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#f7c843';
  ctx.beginPath();
  ctx.moveTo(-9, 6); ctx.lineTo(9, 6); ctx.lineTo(9, -2); ctx.lineTo(-9, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe17a';
  ctx.beginPath();
  ctx.moveTo(-9, -6); ctx.lineTo(9, -2); ctx.lineTo(4, -5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9a520';
  ell(ctx, -3, 1, 2, 2);
  ctx.fill();
  ell(ctx, 4, 3, 1.4, 1.4);
  ctx.fill();
  ell(ctx, 5, -0.5, 1, 1);
  ctx.fill();
  ctx.restore();
}

export function drawPuddle(ctx: Ctx, x: number, w: number, groundY: number, t: number, ripple: number): void {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(40,60,90,0.0)');
  g.addColorStop(0.15, 'rgba(60,85,120,0.85)');
  g.addColorStop(0.85, 'rgba(60,85,120,0.85)');
  g.addColorStop(1, 'rgba(40,60,90,0.0)');
  ctx.fillStyle = g;
  ell(ctx, x + w / 2, groundY + 2, w / 2, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 1;
  const r = ((t * 0.7) % 1) * w * 0.3 + ripple * 10;
  ell(ctx, x + w * 0.4, groundY + 2, r, Math.max(0.5, r * 0.12));
  ctx.stroke();
}

export function drawLampPost(ctx: Ctx, x: number, y: number, groundY: number, kind: string): void {
  ctx.fillStyle = '#23262b';
  if (kind === 'street') {
    ctx.fillRect(x - 40, y - 4, 6, groundY - y + 4);
    ctx.fillRect(x - 40, y - 8, 44, 5);
    ctx.fillStyle = '#2f343a';
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 6); ctx.lineTo(x + 14, y - 6); ctx.lineTo(x + 9, y + 3); ctx.lineTo(x - 9, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x - 46, groundY - 12, 18, 12);
  } else if (kind === 'porch') {
    ctx.fillStyle = '#2f343a';
    rrect(ctx, x - 8, y - 14, 16, 16, 3);
    ctx.fill();
    if (y > 280) ctx.fillRect(x - 2, y, 4, groundY - y);
  }
}

export function drawBulb(ctx: Ctx, x: number, y: number, color: string, power: number): void {
  if (power <= 0.05) {
    ctx.fillStyle = '#3a3d42';
    ell(ctx, x, y + 2, 6, 3);
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 18 * power;
  ctx.fillStyle = color;
  ell(ctx, x, y + 2, 7, 3.5);
  ctx.fill();
  ctx.restore();
}

export function drawTrafficLight(ctx: Ctx, x: number, groundY: number, stopped: boolean, emissive: boolean): void {
  const top = groundY - 170;
  if (!emissive) {
    ctx.fillStyle = '#26292e';
    ctx.fillRect(x - 3, top, 6, 170);
    rrect(ctx, x - 11, top - 56, 22, 58, 4);
    ctx.fill();
  }
  const lamps: [number, string, boolean][] = [
    [top - 44, '#ff3b30', stopped],
    [top - 28, '#ffcc00', false],
    [top - 12, '#34c759', !stopped],
  ];
  for (const [ly, col, on] of lamps) {
    if (emissive && !on) continue;
    ctx.save();
    if (on && emissive) {
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = on ? col : 'rgba(40,40,40,1)';
    ell(ctx, x, ly, 5.5, 5.5);
    ctx.fill();
    ctx.restore();
  }
}
