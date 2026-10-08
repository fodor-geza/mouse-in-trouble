// Kijelző: életek, sajtok, láthatóság (szem) és zajmérő, tippek.
import type { I18n } from '../../../core/i18n';
import { VIEW_H, VIEW_W, type World } from '../../../core/world';

type Ctx = CanvasRenderingContext2D;
const FONT = 'Fredoka, system-ui, sans-serif';

export interface Toast { text: string; x: number; y: number; t: number; life: number; }

function panel(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(10,12,28,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function heart(ctx: Ctx, x: number, y: number, s: number, full: boolean): void {
  ctx.fillStyle = full ? '#ff5a6e' : 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y, x - s * 0.6, y, x - s * 0.6, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.6, y + s * 0.7, x, y + s * 0.85, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.85, x + s * 0.6, y + s * 0.7, x + s * 0.6, y + s * 0.35);
  ctx.bezierCurveTo(x + s * 0.6, y, x, y, x, y + s * 0.35);
  ctx.fill();
}

function eye(ctx: Ctx, x: number, y: number, open: number, hidden: boolean): void {
  const w = 18;
  const h = Math.max(1.5, 10 * open);
  ctx.fillStyle = hidden ? 'rgba(255,255,255,0.25)' : '#f4f1e8';
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x, y - h * 1.6, x + w, y);
  ctx.quadraticCurveTo(x, y + h * 1.6, x - w, y);
  ctx.fill();
  if (open > 0.15 && !hidden) {
    ctx.fillStyle = '#2b6cb0';
    ctx.beginPath();
    ctx.arc(x, y, Math.min(7, h * 0.9), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(x, y, Math.min(3.5, h * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  if (hidden) {
    ctx.strokeStyle = '#f4f1e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - w, y + 8);
    ctx.lineTo(x + w, y - 8);
    ctx.stroke();
  }
}

export function drawHud(ctx: Ctx, world: World, i18n: I18n, t: number, showHints: boolean): void {
  ctx.save();
  ctx.textBaseline = 'middle';

  // életek + sajt
  panel(ctx, 12, 12, 190, 40);
  for (let i = 0; i < 3; i++) heart(ctx, 34 + i * 26, 22, 18, i < world.lives);
  ctx.fillStyle = '#f7c843';
  ctx.beginPath();
  ctx.moveTo(118, 42); ctx.lineTo(140, 42); ctx.lineTo(140, 30); ctx.lineTo(118, 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `700 18px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`${world.cheese}/${world.totalCheese}`, 147, 33);

  // láthatóság + zaj
  const p = world.player;
  const vis = world.visibility;
  const px = VIEW_W / 2 - 150;
  panel(ctx, px, 12, 300, 40);
  eye(ctx, px + 30, 32, p.hidden ? 0 : 0.25 + vis * 0.75, p.hidden);
  const barX = px + 58;
  const barW = 140;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(barX, 26, barW, 12);
  const col = vis < 0.25 ? '#4cd17a' : vis < 0.55 ? '#ffd23f' : '#ff5a40';
  ctx.fillStyle = col;
  ctx.fillRect(barX, 26, barW * vis, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `600 10px ${FONT}`;
  ctx.fillText(p.hidden ? i18n.t('hud.hidden') : i18n.t('hud.visible'), barX, 19);
  // zaj: hanghullámok
  const nx = px + 222;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.moveTo(nx, 28); ctx.lineTo(nx + 6, 28); ctx.lineTo(nx + 12, 22); ctx.lineTo(nx + 12, 42); ctx.lineTo(nx + 6, 36); ctx.lineTo(nx, 36);
  ctx.closePath();
  ctx.fill();
  const waves = Math.round(p.noise * 3);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = i < waves ? (p.noise > 0.7 ? '#ff7a50' : '#ffd23f') : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nx + 12, 32, 6 + i * 6, -0.7, 0.7);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `600 10px ${FONT}`;
  ctx.fillText(i18n.t('hud.noise'), nx + 40, 32);

  // pályacím a kezdéskor
  if (world.time < 3.2) {
    const a = Math.min(1, world.time * 2, (3.2 - world.time) * 1.5);
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = `700 28px ${FONT}`;
    ctx.textAlign = 'center';
    const title = i18n.t(world.level.nameKey);
    const tw = ctx.measureText(title).width + 48;
    panel(ctx, (VIEW_W - tw) / 2, 84, tw, 52);
    ctx.fillStyle = '#f7c843';
    ctx.fillText(title, VIEW_W / 2, 111);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  // tipp
  if (showHints && world.hint && world.status === 'playing') {
    const text = i18n.t(world.hint);
    ctx.font = `600 16px ${FONT}`;
    const lines = wrap(ctx, text, 620);
    const h = lines.length * 22 + 16;
    const w = Math.min(660, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 36);
    const x = (VIEW_W - w) / 2;
    const y = VIEW_H - h - 14;
    ctx.globalAlpha = 0.9 + 0.1 * Math.sin(t * 2);
    panel(ctx, x, y, w, h);
    ctx.fillStyle = '#fff6d8';
    ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, y + 19 + i * 22));
  }
  ctx.restore();
}

function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
