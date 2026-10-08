// Procedurális karakter- és tárgyrajzok (Canvas 2D).
// Később sprite-atlaszra cserélhető: a renderer csak ezeket a függvényeket hívja.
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
    case 'stone': drawStone(ctx, s); break;
    case 'stall': drawStall(ctx, s); break;
    case 'awning': drawAwning(ctx, s); break;
    case 'barrel': drawBarrel(ctx, s); break;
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
    case 'flowerpot':
      if (it.used && !it.falling) {
        // cserépdarabok és kiszóródott föld
        ctx.fillStyle = '#4a3322';
        ell(ctx, x + w / 2, y + h - 1, 12, 2.6);
        ctx.fill();
        ctx.fillStyle = '#b55a33';
        for (const [dx, dy, r] of [[-9, -2, 0.4], [-2, -3, -0.6], [6, -1.5, 0.9], [11, -1, 0.2]]) {
          ctx.save();
          ctx.translate(x + w / 2 + dx, y + h + dy);
          ctx.rotate(r);
          ctx.fillRect(-3, -1.5, 6, 3);
          ctx.restore();
        }
        ctx.strokeStyle = '#3f7a2f';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + w / 2 + 2, y + h - 1);
        ctx.quadraticCurveTo(x + w / 2 + 9, y + h - 4, x + w / 2 + 14, y + h - 2);
        ctx.stroke();
        ctx.fillStyle = '#d23a4a';
        ell(ctx, x + w / 2 + 15, y + h - 2.5, 2.6, 2);
        ctx.fill();
        break;
      }
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(it.rot);
      ctx.strokeStyle = '#3f7a2f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -h / 2 + 2);
      ctx.quadraticCurveTo(2, -h / 2 - 6, -1, -h / 2 - 12);
      ctx.stroke();
      ctx.fillStyle = '#4c8f37';
      ell(ctx, 3, -h / 2 - 5, 3.5, 1.6, -0.5);
      ctx.fill();
      ctx.fillStyle = '#d23a4a';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ell(ctx, -1 + Math.cos(a) * 2.6, -h / 2 - 12 + Math.sin(a) * 2.6, 2, 1.3, a);
        ctx.fill();
      }
      ctx.fillStyle = '#f2c230';
      ell(ctx, -1, -h / 2 - 12, 1.3, 1.3);
      ctx.fill();
      ctx.fillStyle = '#b55a33';
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2 + 4); ctx.lineTo(w / 2, -h / 2 + 4); ctx.lineTo(w / 2 - 3, h / 2); ctx.lineTo(-w / 2 + 3, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c8673d';
      ctx.fillRect(-w / 2 - 1, -h / 2, w + 2, 5);
      ctx.restore();
      break;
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

// ------------------------------------------------------------------ 2–3. PÁLYA: ÚJ TÁRGYAK

function drawStone(ctx: Ctx, s: SolidDef): void {
  const { x, y, w } = s;
  const g = ctx.createLinearGradient(0, y - 2, 0, y + 22);
  g.addColorStop(0, '#9aa0a3');
  g.addColorStop(0.5, '#6d7377');
  g.addColorStop(1, '#3f4447');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 2, y + 22);
  ctx.quadraticCurveTo(x - 4, y + 2, x + 6, y - 1);
  ctx.quadraticCurveTo(x + w / 2, y - 5, x + w - 5, y - 1);
  ctx.quadraticCurveTo(x + w + 4, y + 3, x + w + 2, y + 22);
  ctx.closePath();
  ctx.fill();
  // moha és nedves csillanás
  ctx.fillStyle = 'rgba(80,120,60,0.6)';
  ell(ctx, x + w * 0.3, y + 1, w * 0.25, 2.2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y);
  ctx.quadraticCurveTo(x + w * 0.7, y - 1.5, x + w - 6, y + 1);
  ctx.stroke();
}

function drawStall(ctx: Ctx, s: SolidDef): void {
  const { x, y, w, h } = s;
  // lábak
  ctx.fillStyle = '#4a3322';
  ctx.fillRect(x + 8, y + h, 6, 470 - (y + h));
  ctx.fillRect(x + w - 14, y + h, 6, 470 - (y + h));
  ctx.fillRect(x + 8, 470 - 30, w - 16, 4);
  // portéka az asztal hátsó szélén: alma, sajt, káposzta
  const items: [number, string, number][] = [[0.12, '#c0392b', 4], [0.2, '#d64535', 4], [0.38, '#f2c230', 5], [0.62, '#5e9e3a', 6], [0.8, '#c0392b', 4]];
  for (const [fx, col, r] of items) {
    ctx.fillStyle = col;
    ell(ctx, x + w * fx, y - r + 1, r, r);
    ctx.fill();
  }
  // asztallap
  ctx.fillStyle = '#8a5a32';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#a06a3c';
  ctx.fillRect(x, y, w, 3);
  // rövid kockás terítő elöl
  for (let i = 0; i < w; i += 10) {
    ctx.fillStyle = (i / 10) % 2 ? '#e9e2d0' : '#b8323a';
    ctx.fillRect(x + i, y + h, Math.min(10, w - i), 12);
  }
}

function drawAwning(ctx: Ctx, s: SolidDef): void {
  const { x, y, w, h } = s;
  // tartórudak az asztalig
  ctx.fillStyle = '#3a3a3e';
  ctx.fillRect(x + 12, y + h, 4, 384 - (y + h));
  ctx.fillRect(x + w - 16, y + h, 4, 384 - (y + h));
  // csíkos vászon, csipkézett alsó szél
  for (let i = 0; i < w; i += 17) {
    const red = (i / 17) % 2 === 0;
    ctx.fillStyle = red ? '#b8323a' : '#efe8d8';
    ctx.fillRect(x + i, y - 6, Math.min(17, w - i), h + 6);
    ctx.beginPath();
    ctx.arc(x + i + 8.5, y + h, 8.5, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x, y + h - 2, w, 2);
}

function drawBarrel(ctx: Ctx, s: SolidDef): void {
  const { x, y, w, h } = s;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#5a3a20');
  g.addColorStop(0.45, '#8a5a32');
  g.addColorStop(1, '#4a2f1a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + 3, y);
  ctx.quadraticCurveTo(x - 3, y + h / 2, x + 3, y + h);
  ctx.lineTo(x + w - 3, y + h);
  ctx.quadraticCurveTo(x + w + 3, y + h / 2, x + w - 3, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d3f44';
  for (const fy of [0.15, 0.5, 0.85]) ctx.fillRect(x - 1, y + h * fy - 2, w + 2, 4);
  ctx.fillStyle = '#2b1c10';
  ell(ctx, x + w / 2, y + 2, w / 2 - 3, 3);
  ctx.fill();
}

/** Egérfogó: deszkalap, rugós fémkengyel, sajtcsali. Sötétben is csillan (emissive). */
export function drawTrap(ctx: Ctx, tr: { x: number; y: number; w: number; h: number; sprung: boolean }, t: number, emissive = false): void {
  const { x, y, w } = tr;
  const base = y + 6;
  if (emissive) {
    if (tr.sprung) return;
    const a = 0.35 + 0.25 * Math.sin(t * 3 + x);
    ctx.strokeStyle = `rgba(230,240,255,${a})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 4, base - 1);
    ctx.lineTo(x + 4, base - 12);
    ctx.lineTo(x + w - 10, base - 12);
    ctx.lineTo(x + w - 10, base - 1);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,220,90,${a + 0.2})`;
    ell(ctx, x + w * 0.62, base - 3, 3, 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = '#b08a5a';
  ctx.fillRect(x, base, w, 4);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(x, base + 3, w, 1);
  ctx.strokeStyle = '#9aa3ad';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (tr.sprung) {
    ctx.moveTo(x + 4, base);
    ctx.lineTo(x + w - 4, base - 2);
  } else {
    ctx.moveTo(x + 4, base);
    ctx.lineTo(x + 4, base - 12);
    ctx.lineTo(x + w - 10, base - 12);
    ctx.lineTo(x + w - 10, base);
  }
  ctx.stroke();
  // rugó
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) ctx.arc(x + 6 + i * 2, base - 1, 1.6, 0, Math.PI * 2);
  ctx.stroke();
  if (!tr.sprung) {
    // csali: sajtdarab
    ctx.fillStyle = '#f7c843';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, base);
    ctx.lineTo(x + w * 0.75, base);
    ctx.lineTo(x + w * 0.75, base - 5);
    ctx.closePath();
    ctx.fill();
  }
}

/** Tóvíz: sötét, enyhén hullámzó felszín fénytükröződéssel. */
export function drawWater(ctx: Ctx, x: number, w: number, groundY: number, t: number): void {
  const top = groundY + 10;
  const g = ctx.createLinearGradient(0, top, 0, 540);
  g.addColorStop(0, '#1f3550');
  g.addColorStop(1, '#0a1424');
  ctx.fillStyle = '#0d1a2a';
  ctx.fillRect(x, groundY, w, 12);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, 540);
  ctx.lineTo(x, top);
  for (let i = 0; i <= w; i += 10) ctx.lineTo(x + i, top + Math.sin(t * 2 + i * 0.08) * 1.5);
  ctx.lineTo(x + w, 540);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,200,240,0.25)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 6; k++) {
    const yy = top + 8 + k * 9;
    const off = ((t * 12 + k * 37) % 60) - 30;
    ctx.beginPath();
    ctx.moveTo(x + 20 + off + k * 50, yy);
    ctx.lineTo(x + 60 + off + k * 50, yy);
    ctx.stroke();
  }
}

// ---- háttérdíszletek (a háttér előrenderelt rétegébe)

export function drawTreeDecor(ctx: Ctx, x: number, branchY: number, scale: number, groundY: number): void {
  const trunkX = x - 70 * scale;
  ctx.fillStyle = '#2a1f17';
  ctx.beginPath();
  ctx.moveTo(trunkX - 16 * scale, groundY);
  ctx.quadraticCurveTo(trunkX - 10 * scale, branchY, trunkX - 8 * scale, branchY - 90 * scale);
  ctx.lineTo(trunkX + 10 * scale, branchY - 90 * scale);
  ctx.quadraticCurveTo(trunkX + 12 * scale, branchY, trunkX + 18 * scale, groundY);
  ctx.closePath();
  ctx.fill();
  // ág a bagoly ülőhelyéig
  ctx.strokeStyle = '#2a1f17';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9 * scale;
  ctx.beginPath();
  ctx.moveTo(trunkX, branchY + 18);
  ctx.quadraticCurveTo((trunkX + x) / 2, branchY + 4, x + 30, branchY + 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 10, branchY + 4);
  ctx.lineTo(x + 44, branchY - 14);
  ctx.stroke();
  // lomb
  const blobs: [number, number, number, string][] = [
    [-60, -120, 70, '#13261a'], [20, -150, 80, '#17301f'], [-10, -200, 70, '#132a1c'],
    [70, -110, 60, '#112217'], [-110, -170, 55, '#102016'],
  ];
  for (const [dx, dy, r, col] of blobs) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(trunkX + dx * scale, branchY + dy * scale * 0.8, r * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGateDecor(ctx: Ctx, x: number, groundY: number): void {
  for (const px of [x - 20, x + 100]) {
    ctx.fillStyle = '#4e4a46';
    ctx.fillRect(px, groundY - 210, 36, 210);
    ctx.fillStyle = '#625d58';
    ctx.fillRect(px + 4, groundY - 210, 12, 210);
    ctx.fillStyle = '#3b3835';
    ctx.fillRect(px - 5, groundY - 222, 46, 14);
  }
  ctx.strokeStyle = '#1b1c20';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x + 68, groundY - 170, 70, Math.PI, 0);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = x + 20; i < x + 120; i += 12) {
    ctx.beginPath();
    ctx.moveTo(i, groundY - 205);
    ctx.lineTo(i, groundY - 150);
    ctx.stroke();
  }
}

export function drawFountainDecor(ctx: Ctx, x: number, groundY: number): void {
  ctx.fillStyle = '#5a5752';
  ell(ctx, x, groundY - 10, 70, 14);
  ctx.fill();
  ctx.fillStyle = '#6e6a64';
  ctx.fillRect(x - 70, groundY - 34, 140, 24);
  ctx.fillStyle = '#4a4744';
  ell(ctx, x, groundY - 34, 70, 10);
  ctx.fill();
  ctx.fillStyle = '#1f3550';
  ell(ctx, x, groundY - 35, 62, 7);
  ctx.fill();
  ctx.fillStyle = '#6e6a64';
  ctx.fillRect(x - 6, groundY - 90, 12, 56);
  ell(ctx, x, groundY - 90, 26, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,210,255,0.45)';
  ctx.lineWidth = 1.5;
  for (const dx of [-20, -8, 8, 20]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.6, groundY - 92);
    ctx.quadraticCurveTo(x + dx * 1.6, groundY - 80, x + dx * 2.2, groundY - 40);
    ctx.stroke();
  }
}

export function drawReedsDecor(ctx: Ctx, x: number, groundY: number): void {
  for (let i = 0; i < 9; i++) {
    const rx = x + (i - 4) * 6;
    const h = 40 + (i * 13) % 30;
    ctx.strokeStyle = '#2e4a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, groundY + 4);
    ctx.quadraticCurveTo(rx + 3, groundY - h / 2, rx + (i % 2 ? 4 : -3), groundY - h);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#5a3a22';
      ell(ctx, rx + (i % 2 ? 4 : -3), groundY - h + 6, 2.5, 7);
      ctx.fill();
    }
  }
}
