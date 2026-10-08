// Előrenderelt háttérrétegek: ég, távoli és közeli városkép (parallax), valamint a pálya fala/talaja.
// Egyszer rajzoljuk offscreen canvasra (darabolva, mert a mobilok korlátozzák a canvas méretét).
import { mulberry32 } from '../../../core/math';
import type { LevelDef, ZoneDef } from '../../../core/types';
import { VIEW_H, VIEW_W } from '../../../core/world';
import { drawDoghouse, drawFountainDecor, drawGateDecor, drawReedsDecor, drawTreeDecor } from './art';

type Ctx = CanvasRenderingContext2D;
const CHUNK = 1024;
const SCALE = 1.5;
const FAR_P = 0.12;
const MID_P = 0.35;
const FONT = 'Fredoka, system-ui, sans-serif';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * SCALE);
  c.height = Math.ceil(h * SCALE);
  const ctx = c.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  return [c, ctx];
}

export class Background {
  private far: HTMLCanvasElement;
  private mid: HTMLCanvasElement;
  private chunks: HTMLCanvasElement[] = [];
  private stars: { x: number; y: number; r: number; p: number }[] = [];

  constructor(private level: LevelDef, private t: (k: string) => string) {
    const rnd = mulberry32(7);
    for (let i = 0; i < 90; i++) {
      this.stars.push({ x: rnd() * VIEW_W, y: rnd() * 260, r: rnd() * 1.3 + 0.3, p: rnd() * 6 });
    }
    this.far = this.buildSkyline(FAR_P, 11, '#151b36', '#1a2142', 150, 300, 0.25);
    this.mid = this.buildSkyline(MID_P, 23, '#1d2340', '#232a4c', 90, 220, 0.45);
    for (let x = 0; x < level.width; x += CHUNK) {
      const [c, ctx] = makeCanvas(CHUNK, VIEW_H);
      ctx.translate(-x, 0);
      this.paintNear(ctx, x, x + CHUNK);
      this.chunks.push(c);
    }
  }

  // ---------------------------------------------------------------- ég

  drawSky(ctx: Ctx, camX: number, time: number): void {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#070a1c');
    g.addColorStop(0.55, '#1c1a3c');
    g.addColorStop(1, '#3a2848');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const s of this.stars) {
      const tw = 0.5 + 0.5 * Math.sin(time * 1.5 + s.p);
      ctx.fillStyle = `rgba(255,255,240,${0.35 + 0.5 * tw})`;
      ctx.fillRect(((s.x - camX * 0.02) % VIEW_W + VIEW_W) % VIEW_W, s.y, s.r, s.r);
    }
    // hold – egy kis "harapással", mintha valaki megkóstolta volna
    const mx = 760 - camX * 0.03;
    const my = 90;
    const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 120);
    glow.addColorStop(0, 'rgba(255,245,210,0.35)');
    glow.addColorStop(1, 'rgba(255,245,210,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 120, my - 120, 240, 240);
    ctx.fillStyle = '#f4ecd0';
    ctx.beginPath();
    ctx.arc(mx, my, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,190,160,0.5)';
    for (const [dx, dy, r] of [[-8, -6, 6], [9, 7, 4], [-4, 12, 3], [12, -10, 3]]) {
      ctx.beginPath();
      ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawParallax(ctx: Ctx, camX: number): void {
    ctx.drawImage(this.far, camX * FAR_P * SCALE, 0, VIEW_W * SCALE, VIEW_H * SCALE, 0, 0, VIEW_W, VIEW_H);
    ctx.drawImage(this.mid, camX * MID_P * SCALE, 0, VIEW_W * SCALE, VIEW_H * SCALE, 0, 0, VIEW_W, VIEW_H);
  }

  /** A pálya közeli rétege világkoordinátában (a hívó már eltolta a kamerával). */
  drawNear(ctx: Ctx, camX: number): void {
    const first = Math.max(0, Math.floor(camX / CHUNK));
    const last = Math.min(this.chunks.length - 1, Math.floor((camX + VIEW_W) / CHUNK));
    for (let i = first; i <= last; i++) {
      ctx.drawImage(this.chunks[i], i * CHUNK, 0, CHUNK, VIEW_H);
    }
  }

  // ---------------------------------------------------------------- városkép

  private buildSkyline(p: number, seed: number, c1: string, c2: string, minH: number, maxH: number, winChance: number): HTMLCanvasElement {
    const w = VIEW_W + this.level.width * p + 40;
    const [c, ctx] = makeCanvas(w, VIEW_H);
    const rnd = mulberry32(seed);
    let x = -20;
    while (x < w) {
      const bw = 50 + rnd() * 90;
      const bh = minH + rnd() * (maxH - minH);
      const top = VIEW_H - 70 - bh;
      ctx.fillStyle = rnd() > 0.5 ? c1 : c2;
      ctx.fillRect(x, top, bw, bh + 70);
      // tetőelemek: víztorony, antenna
      const r = rnd();
      if (r < 0.2) {
        ctx.fillRect(x + bw * 0.3, top - 26, 22, 18);
        ctx.fillRect(x + bw * 0.3 + 3, top - 8, 3, 8);
        ctx.fillRect(x + bw * 0.3 + 16, top - 8, 3, 8);
        ctx.beginPath();
        ctx.moveTo(x + bw * 0.3 - 2, top - 26);
        ctx.lineTo(x + bw * 0.3 + 11, top - 36);
        ctx.lineTo(x + bw * 0.3 + 24, top - 26);
        ctx.fill();
      } else if (r < 0.45) {
        ctx.fillRect(x + bw * 0.6, top - 30, 2, 30);
      }
      for (let wy = top + 12; wy < VIEW_H - 80; wy += 18) {
        for (let wx = x + 8; wx < x + bw - 10; wx += 14) {
          if (rnd() < winChance * 0.35) {
            ctx.fillStyle = rnd() > 0.3 ? 'rgba(255,214,140,0.75)' : 'rgba(170,210,255,0.6)';
            ctx.fillRect(wx, wy, 6, 8);
          }
        }
      }
      x += bw + rnd() * 6;
    }
    return c;
  }

  // ---------------------------------------------------------------- közeli réteg

  private paintNear(ctx: Ctx, x0: number, x1: number): void {
    const L = this.level;
    for (const z of L.zones) {
      if (z.x + z.w < x0 - 50 || z.x > x1 + 50) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(z.x, 0, z.w, VIEW_H);
      ctx.clip();
      this.paintZone(ctx, z);
      ctx.restore();
    }
    for (const e of L.enemies) {
      if (e.kind === 'dog') drawDoghouse(ctx, e.x, L.groundY, this.t('bg.dog'));
    }
    for (const d of L.decor ?? []) {
      if (d.x < x0 - 400 || d.x > x1 + 400) continue;
      if (d.kind === 'tree') drawTreeDecor(ctx, d.x, d.y ?? 220, d.h ?? 1, L.groundY);
      else if (d.kind === 'gate') drawGateDecor(ctx, d.x, L.groundY);
      else if (d.kind === 'fountain') drawFountainDecor(ctx, d.x, L.groundY);
      else if (d.kind === 'reeds') drawReedsDecor(ctx, d.x, L.groundY);
    }
  }

  private paintZone(ctx: Ctx, z: ZoneDef): void {
    const g = this.level.groundY;
    const rnd = mulberry32(Math.floor(z.x) + 99);
    switch (z.kind) {
      case 'alley': {
        this.brickWall(ctx, z.x, 60, z.w, g - 60, rnd);
        // ablakok rácsokkal
        for (let wx = z.x + 120; wx < z.x + z.w - 80; wx += 330) {
          ctx.fillStyle = '#1a1416';
          ctx.fillRect(wx, 120, 60, 80);
          ctx.strokeStyle = '#3a3034';
          ctx.lineWidth = 3;
          for (let i = 1; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(wx + i * 15, 120);
            ctx.lineTo(wx + i * 15, 200);
            ctx.stroke();
          }
          ctx.fillStyle = '#4a3a34';
          ctx.fillRect(wx - 5, 200, 70, 6);
        }
        // KERESIK plakát – az egér "bűnlajstroma"
        this.wantedPoster(ctx, z.x + 250, 270);
        // étterem hátsó ajtó
        const dx = z.x + 880;
        ctx.fillStyle = '#2c2a2e';
        ctx.fillRect(dx, g - 130, 70, 130);
        ctx.fillStyle = '#3c393e';
        ctx.fillRect(dx + 6, g - 124, 58, 124);
        ctx.fillStyle = '#c9a85a';
        ctx.beginPath();
        ctx.arc(dx + 54, g - 64, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5a1e2a';
        ctx.fillRect(dx - 20, g - 168, 110, 28);
        ctx.fillStyle = '#f5d78a';
        ctx.font = `italic 700 16px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.t('bg.restaurant'), dx + 35, g - 154);
        // ereszcső
        ctx.fillStyle = '#4b4f55';
        ctx.fillRect(z.x + 600, 60, 10, g - 60);
        this.ground(ctx, z.x, z.w, '#37373d', '#2a2a30', rnd);
        break;
      }
      case 'street': {
        ctx.fillStyle = '#3b3f4a';
        ctx.fillRect(z.x, 80, z.w, g - 80);
        // kirakat
        ctx.fillStyle = '#121a26';
        ctx.fillRect(z.x + 40, g - 170, 200, 130);
        ctx.fillStyle = 'rgba(160,210,255,0.08)';
        ctx.beginPath();
        ctx.moveTo(z.x + 60, g - 170); ctx.lineTo(z.x + 110, g - 170); ctx.lineTo(z.x + 60, g - 40);
        ctx.fill();
        // sajtok a kirakatban
        ctx.fillStyle = '#c9a43a';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(z.x + 60 + i * 45, g - 50);
          ctx.lineTo(z.x + 95 + i * 45, g - 50);
          ctx.lineTo(z.x + 95 + i * 45, g - 70);
          ctx.closePath();
          ctx.fill();
        }
        // napellenző
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i % 2 ? '#e9e2d0' : '#b8323a';
          ctx.fillRect(z.x + 30 + i * 22, g - 200, 22, 24);
        }
        ctx.fillStyle = '#1d2230';
        ctx.fillRect(z.x + 50, g - 236, 180, 30);
        ctx.fillStyle = '#9fd3ff';
        ctx.font = `700 18px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.t('bg.shop'), z.x + 140, g - 221);
        this.sidewalk(ctx, z.x, z.w);
        break;
      }
      case 'road': {
        // túloldali alacsony fal + óriásplakát
        ctx.fillStyle = '#41444c';
        ctx.fillRect(z.x, g - 110, z.w, 110);
        ctx.fillStyle = '#4c5058';
        for (let x = z.x; x < z.x + z.w; x += 60) ctx.fillRect(x, g - 110, 58, 6);
        const bx = z.x + 220;
        ctx.fillStyle = '#2a2c31';
        ctx.fillRect(bx + 40, g - 300, 8, 200);
        ctx.fillRect(bx + 340, g - 300, 8, 200);
        ctx.fillStyle = '#f3e2c0';
        ctx.fillRect(bx, g - 360, 390, 110);
        ctx.fillStyle = '#d8582f';
        ctx.fillRect(bx, g - 360, 390, 26);
        // plakát: elégedett macska
        ctx.fillStyle = '#e39a4c';
        ctx.beginPath();
        ctx.arc(bx + 60, g - 290, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx + 36, g - 300); ctx.lineTo(bx + 40, g - 330); ctx.lineTo(bx + 56, g - 314);
        ctx.moveTo(bx + 64, g - 314); ctx.lineTo(bx + 80, g - 330); ctx.lineTo(bx + 84, g - 300);
        ctx.fill();
        ctx.strokeStyle = '#3a2210';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx + 50, g - 292, 5, Math.PI + 0.3, -0.3);
        ctx.arc(bx + 70, g - 292, 5, Math.PI + 0.3, -0.3);
        ctx.stroke();
        ctx.fillStyle = '#2a2420';
        ctx.font = `700 15px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        this.wrapText(ctx, this.t('bg.billboard'), bx + 105, g - 305, 270, 19);
        ctx.fillStyle = '#fff';
        ctx.font = `700 13px ${FONT}`;
        ctx.fillText('★ ★ ★ ★ ★', bx + 12, g - 347);
        // úttest
        ctx.fillStyle = '#25262b';
        ctx.fillRect(z.x, g, z.w, VIEW_H - g);
        ctx.fillStyle = '#d9c35a';
        for (let x = z.x + 10; x < z.x + z.w; x += 70) ctx.fillRect(x, g + 34, 40, 4);
        ctx.fillStyle = '#5a5d64';
        ctx.fillRect(z.x, g, z.w, 3);
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = `rgba(255,255,255,${rnd() * 0.05})`;
          ctx.fillRect(z.x + rnd() * z.w, g + 6 + rnd() * 60, 2 + rnd() * 5, 2);
        }
        // zebra
        ctx.fillStyle = 'rgba(235,235,235,0.75)';
        for (let i = 0; i < 6; i++) ctx.fillRect(z.x + 30 + i * 22, g + 4, 12, 66);
        break;
      }
      case 'yard': {
        // fák a kerítés mögött
        for (let i = 0; i < 6; i++) {
          const tx = z.x + 60 + i * 170 + rnd() * 40;
          ctx.fillStyle = '#2a1e16';
          ctx.fillRect(tx - 6, g - 260, 12, 120);
          ctx.fillStyle = i % 2 ? '#132a1c' : '#173322';
          ctx.beginPath();
          ctx.arc(tx, g - 280, 60 + rnd() * 20, 0, Math.PI * 2);
          ctx.fill();
        }
        // deszkakerítés
        for (let x = z.x; x < z.x + z.w; x += 26) {
          const shade = 0.85 + rnd() * 0.3;
          ctx.fillStyle = `rgb(${Math.floor(110 * shade)},${Math.floor(80 * shade)},${Math.floor(52 * shade)})`;
          ctx.beginPath();
          ctx.moveTo(x + 1, g);
          ctx.lineTo(x + 1, g - 128);
          ctx.lineTo(x + 12.5, g - 140);
          ctx.lineTo(x + 24, g - 128);
          ctx.lineTo(x + 24, g);
          ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath();
          ctx.arc(x + 12, g - 40 - rnd() * 60, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#5c4026';
        ctx.fillRect(z.x, g - 110, z.w, 9);
        ctx.fillRect(z.x, g - 40, z.w, 9);
        // fű + föld
        ctx.fillStyle = '#3b2e22';
        ctx.fillRect(z.x, g, z.w, VIEW_H - g);
        ctx.fillStyle = '#2f5a2a';
        ctx.fillRect(z.x, g, z.w, 8);
        ctx.strokeStyle = '#3d7334';
        ctx.lineWidth = 1.5;
        for (let x = z.x; x < z.x + z.w; x += 5) {
          const h = 4 + rnd() * 7;
          ctx.beginPath();
          ctx.moveTo(x, g + 2);
          ctx.lineTo(x + rnd() * 3 - 1.5, g + 2 - h);
          ctx.stroke();
        }
        break;
      }
      case 'park':
      case 'pond': {
        // távoli fák és kovácsoltvas kerítés
        for (let i = 0; i < z.w / 140; i++) {
          const tx = z.x + 40 + i * 140 + rnd() * 50;
          ctx.fillStyle = i % 2 ? '#0f1f17' : '#12241a';
          ctx.beginPath();
          ctx.arc(tx, g - 200 - rnd() * 40, 70 + rnd() * 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1a140f';
          ctx.fillRect(tx - 5, g - 190, 10, 120);
        }
        ctx.fillStyle = '#151a18';
        ctx.fillRect(z.x, g - 120, z.w, 50);
        ctx.strokeStyle = '#1c1d22';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(z.x, g - 112);
        ctx.lineTo(z.x + z.w, g - 112);
        ctx.moveTo(z.x, g - 80);
        ctx.lineTo(z.x + z.w, g - 80);
        ctx.stroke();
        ctx.lineWidth = 2;
        for (let fx = z.x; fx < z.x + z.w; fx += 14) {
          ctx.beginPath();
          ctx.moveTo(fx, g - 70);
          ctx.lineTo(fx, g - 126);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(fx - 3, g - 124);
          ctx.lineTo(fx, g - 132);
          ctx.lineTo(fx + 3, g - 124);
          ctx.stroke();
        }
        // bokrok sávja a kerítés tövében
        for (let bx = z.x; bx < z.x + z.w; bx += 40) {
          ctx.fillStyle = '#16301d';
          ctx.beginPath();
          ctx.arc(bx + rnd() * 20, g - 60, 26 + rnd() * 10, 0, Math.PI * 2);
          ctx.fill();
        }
        // fű és kavicsos sétány
        ctx.fillStyle = '#2b3d25';
        ctx.fillRect(z.x, g, z.w, VIEW_H - g);
        ctx.fillStyle = z.kind === 'pond' ? '#2f5a2a' : '#5b5348';
        ctx.fillRect(z.x, g, z.w, 7);
        if (z.kind === 'park') {
          for (let i = 0; i < z.w / 6; i++) {
            ctx.fillStyle = `rgba(200,190,170,${rnd() * 0.25})`;
            ctx.fillRect(z.x + rnd() * z.w, g + 1 + rnd() * 6, 2, 1.5);
          }
        }
        ctx.strokeStyle = '#3d7334';
        ctx.lineWidth = 1.5;
        for (let gx = z.x; gx < z.x + z.w; gx += 7) {
          ctx.beginPath();
          ctx.moveTo(gx, g + 9);
          ctx.lineTo(gx + rnd() * 3 - 1.5, g + 9 - 3 - rnd() * 5);
          ctx.stroke();
        }
        break;
      }
      case 'market': {
        // homlokzatok lehúzott redőnyökkel
        let bx = z.x;
        const facades = ['#5b4a42', '#6a5348', '#4f4a52', '#5e5040'];
        let k = 0;
        while (bx < z.x + z.w) {
          const bw = 180 + rnd() * 80;
          ctx.fillStyle = facades[k++ % facades.length];
          ctx.fillRect(bx, 90, bw, g - 90);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(bx + bw - 6, 90, 6, g - 90);
          for (let wx = bx + 24; wx < bx + bw - 50; wx += 70) {
            ctx.fillStyle = '#1b1a20';
            ctx.fillRect(wx, 130, 40, 56);
            ctx.fillStyle = '#3a3640';
            ctx.fillRect(wx - 4, 186, 48, 5);
          }
          ctx.fillStyle = '#3f4248';
          ctx.fillRect(bx + 20, g - 150, bw - 40, 110);
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 1;
          for (let ry = g - 146; ry < g - 40; ry += 6) {
            ctx.beginPath();
            ctx.moveTo(bx + 20, ry);
            ctx.lineTo(bx + bw - 20, ry);
            ctx.stroke();
          }
          bx += bw;
        }
        // zászlófüzér
        ctx.strokeStyle = '#2a2a2e';
        ctx.lineWidth = 1;
        const flags = ['#c0392b', '#f2c230', '#2f6db8', '#3f8f4f', '#e9e2d0'];
        for (let fx = z.x; fx < z.x + z.w; fx += 260) {
          ctx.beginPath();
          ctx.moveTo(fx, 110);
          ctx.quadraticCurveTo(fx + 130, 150, fx + 260, 110);
          ctx.stroke();
          for (let i = 1; i < 12; i++) {
            const t = i / 12;
            const px = fx + 260 * t;
            const py = (1 - t) * (1 - t) * 110 + 2 * (1 - t) * t * 150 + t * t * 110; // a zsinór íve
            ctx.fillStyle = flags[i % flags.length];
            ctx.beginPath();
            ctx.moveTo(px - 5, py);
            ctx.lineTo(px + 5, py);
            ctx.lineTo(px, py + 11);
            ctx.closePath();
            ctx.fill();
          }
        }
        // PIAC felirat
        ctx.fillStyle = '#1d2230';
        ctx.fillRect(z.x + 60, 196, 140, 32);
        ctx.fillStyle = '#f2c230';
        ctx.font = `700 20px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.t('bg.market'), z.x + 130, 212);
        // macskakő
        ctx.fillStyle = '#46454a';
        ctx.fillRect(z.x, g, z.w, VIEW_H - g);
        ctx.fillStyle = '#5a5960';
        for (let cy = g + 4; cy < VIEW_H; cy += 12) {
          for (let cx = z.x + ((cy / 12) % 2) * 9; cx < z.x + z.w; cx += 18) {
            ctx.beginPath();
            ctx.ellipse(cx, cy, 7.5, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.fillStyle = '#6a6970';
        ctx.fillRect(z.x, g, z.w, 3);
        break;
      }
      case 'house': {
        // deszkaborítású ház
        ctx.fillStyle = '#7f90a6';
        ctx.fillRect(z.x, 60, z.w, g - 60);
        ctx.strokeStyle = 'rgba(30,40,60,0.35)';
        ctx.lineWidth = 1;
        for (let y = 70; y < g - 40; y += 14) {
          ctx.beginPath();
          ctx.moveTo(z.x, y);
          ctx.lineTo(z.x + z.w, y);
          ctx.stroke();
        }
        // tető eresz
        ctx.fillStyle = '#3a2f2f';
        ctx.fillRect(z.x - 10, 50, z.w + 20, 16);
        // ablakok a fényforrások fölött
        for (const l of this.level.lights) {
          if (l.kind !== 'window' || l.x < z.x || l.x > z.x + z.w) continue;
          this.houseWindow(ctx, l.x, l.y);
        }
        // bejárati ajtó lépcsővel
        const dx = z.x + 360;
        ctx.fillStyle = '#4a2c22';
        ctx.fillRect(dx, g - 160, 80, 140);
        ctx.fillStyle = '#5c372a';
        ctx.fillRect(dx + 8, g - 152, 28, 60);
        ctx.fillRect(dx + 44, g - 152, 28, 60);
        ctx.fillRect(dx + 8, g - 84, 28, 56);
        ctx.fillRect(dx + 44, g - 84, 28, 56);
        ctx.fillStyle = '#d1b25a';
        ctx.beginPath();
        ctx.arc(dx + 68, g - 90, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6a645c';
        ctx.fillRect(dx - 20, g - 20, 120, 10);
        ctx.fillRect(dx - 30, g - 10, 140, 10);
        // kőlábazat
        ctx.fillStyle = '#5d5a55';
        ctx.fillRect(z.x, g - 40, z.w, 40);
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        for (let x = z.x; x < z.x + z.w; x += 40) {
          ctx.strokeRect(x + (Math.floor((x - z.x) / 40) % 2) * 10, g - 40, 40, 20);
          ctx.strokeRect(x, g - 20, 40, 20);
        }
        // egérlyuk – otthon
        const goal = this.level.goal;
        ctx.fillStyle = '#0d0806';
        ctx.beginPath();
        ctx.moveTo(goal.x, g);
        ctx.lineTo(goal.x, goal.y + 16);
        ctx.arc(goal.x + goal.w / 2, goal.y + 16, goal.w / 2, Math.PI, 0);
        ctx.lineTo(goal.x + goal.w, g);
        ctx.fill();
        // lábtörlő felirattal
        ctx.fillStyle = '#8a3b2c';
        ctx.fillRect(goal.x - 10, g - 4, goal.w + 20, 5);
        ctx.fillStyle = '#e8d9b0';
        ctx.font = `700 9px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(this.t('bg.home'), goal.x + goal.w / 2, goal.y - 3);
        // kőút
        ctx.fillStyle = '#58534c';
        ctx.fillRect(z.x, g, z.w, VIEW_H - g);
        ctx.fillStyle = '#6a645c';
        for (let x = z.x; x < z.x + z.w; x += 46) {
          ctx.beginPath();
          ctx.ellipse(x + 20 + rnd() * 6, g + 12 + rnd() * 30, 18, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7a746b';
        ctx.fillRect(z.x, g, z.w, 3);
        break;
      }
    }
  }

  private brickWall(ctx: Ctx, x: number, y: number, w: number, h: number, rnd: () => number): void {
    ctx.fillStyle = '#2b1c19';
    ctx.fillRect(x, y, w, h);
    const bw = 34;
    const bh = 14;
    const cols = ['#6b3d33', '#74443a', '#5e352d', '#7a4a3e', '#663a31'];
    for (let row = 0; row * bh < h; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let bx = x - off; bx < x + w; bx += bw) {
        ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
        ctx.fillRect(bx + 1, y + row * bh + 1, bw - 2, bh - 2);
      }
    }
    // kosz-csíkok és mélység
    for (let i = 0; i < w / 60; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.12})`;
      ctx.fillRect(x + rnd() * w, y, 6 + rnd() * 20, h);
    }
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(0.6, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.3)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  private ground(ctx: Ctx, x: number, w: number, c1: string, c2: string, rnd: () => number): void {
    const g = this.level.groundY;
    ctx.fillStyle = c1;
    ctx.fillRect(x, g, w, VIEW_H - g);
    ctx.fillStyle = '#4a4a52';
    ctx.fillRect(x, g, w, 3);
    ctx.strokeStyle = c2;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < w / 80; i++) {
      let cx = x + rnd() * w;
      let cy = g + 8 + rnd() * 40;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let k = 0; k < 4; k++) {
        cx += 6 + rnd() * 10;
        cy += rnd() * 8 - 4;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }

  private sidewalk(ctx: Ctx, x: number, w: number): void {
    const g = this.level.groundY;
    ctx.fillStyle = '#5b5d63';
    ctx.fillRect(x, g, w, VIEW_H - g);
    ctx.strokeStyle = '#46484e';
    ctx.lineWidth = 2;
    for (let sx = x; sx < x + w; sx += 64) {
      ctx.beginPath();
      ctx.moveTo(sx, g);
      ctx.lineTo(sx - 20, VIEW_H);
      ctx.stroke();
    }
    ctx.fillStyle = '#74767c';
    ctx.fillRect(x, g, w, 4);
  }

  private wantedPoster(ctx: Ctx, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#e6d7b0';
    ctx.fillRect(0, 0, 80, 100);
    ctx.fillStyle = '#3a2a1a';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.t('bg.wanted'), 40, 14);
    // egérportré
    ctx.fillStyle = '#7d7684';
    ctx.beginPath();
    ctx.arc(40, 56, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(24, 38, 10, 0, Math.PI * 2);
    ctx.arc(56, 38, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a0b0';
    ctx.beginPath();
    ctx.arc(24, 38, 6, 0, Math.PI * 2);
    ctx.arc(56, 38, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(33, 52, 4, 4);
    ctx.fillRect(44, 52, 4, 4);
    ctx.fillStyle = '#ff7d97';
    ctx.beginPath();
    ctx.arc(40, 62, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2a1a';
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('🧀 x 1000', 40, 88);
    ctx.fillStyle = '#9a9a9a';
    ctx.beginPath();
    ctx.arc(40, 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private houseWindow(ctx: Ctx, cx: number, top: number): void {
    const w = 90;
    const h = 110;
    const x = cx - w / 2;
    const y = top - h + 20;
    ctx.fillStyle = '#e8e2d4';
    ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
    ctx.fillStyle = '#2a2018';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#e8e2d4';
    ctx.fillRect(x + w / 2 - 2, y, 4, h);
    ctx.fillRect(x, y + h / 2 - 2, w, 4);
    ctx.fillStyle = '#b8a890';
    ctx.fillRect(x - 10, y + h + 4, w + 20, 6);
  }

  private wrapText(ctx: Ctx, text: string, x: number, y: number, maxW: number, lh: number): void {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = w;
        yy += lh;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }
}
