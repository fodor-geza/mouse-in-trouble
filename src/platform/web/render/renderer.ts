// Canvas renderer: jelenet → sötétség-réteg fényekkel kivágva → világító (emissive) réteg → HUD.
import type { GameEvent } from '../../../core/events';
import type { I18n } from '../../../core/i18n';
import { computeLightPolygon, type Light } from '../../../core/lighting';
import type { Vec } from '../../../core/math';
import { VIEW_H, VIEW_W, type World } from '../../../core/world';
import {
  drawBulb, drawCar, drawCheese, drawHidingBack, drawHidingFront, drawInteractable,
  drawLampPost, drawPuddle, drawSolid, drawTrafficLight, drawTrap, drawWater,
} from './art';
import { drawCat, drawDog, drawMouse, drawOwl, drawPigeon } from './characters';
import { Background } from './background';
import { drawHud, type Toast } from './hud';

type Ctx = CanvasRenderingContext2D;

interface Fx {
  kind: 'ring' | 'particle' | 'spark';
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  r: number;
  color: string;
}

const DARKNESS_RGB = '4,6,20';

export class Renderer {
  private ctx: Ctx;
  private dark = document.createElement('canvas');
  private dctx: Ctx;
  private k = 1;
  private bg: Background | null = null;
  private bgKey = '';
  private polyCache = new Map<string, Vec[]>();
  private fx: Fx[] = [];
  /** Az éjszakai sötétítés erőssége (0..1); mobilon világosabbra állítjuk, mert kis kijelzőn nehezen látszik. */
  darkness = 0.70;
  private toasts: Toast[] = [];
  private shake = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.dctx = this.dark.getContext('2d')!;
    this.resize();
  }

  /** @param reserveBottom alul szabadon hagyandó magasság (px), pl. érintős gombsáv */
  resize(reserveBottom = 0): void {
    const s = Math.min(window.innerWidth / VIEW_W, Math.max(1, window.innerHeight - reserveBottom) / VIEW_H);
    const cssW = Math.floor(VIEW_W * s);
    const cssH = Math.floor(VIEW_H * s);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    const dpr = window.devicePixelRatio || 1;
    this.k = Math.min(s * dpr, 2);
    this.canvas.width = this.dark.width = Math.round(VIEW_W * this.k);
    this.canvas.height = this.dark.height = Math.round(VIEW_H * this.k);
  }

  /** Képernyő (kliens) koordináta → logikai 960×540 koordináta. */
  toLogical(clientX: number, clientY: number): Vec {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * VIEW_W, y: ((clientY - r.top) / r.height) * VIEW_H };
  }

  /** Új pálya vagy nyelvváltás esetén újraépíti a hátteret (feliratok miatt). */
  prepare(world: World, i18n: I18n): void {
    const key = `${world.level.id}:${i18n.lang}`;
    if (key === this.bgKey) return;
    this.bgKey = key;
    this.bg = new Background(world.level, (k) => i18n.t(k));
    this.polyCache.clear();
  }

  reset(): void {
    this.fx = [];
    this.toasts = [];
    this.shake = 0;
  }

  // ------------------------------------------------------------ események → effektek

  onEvents(events: GameEvent[], world: World, i18n: I18n): void {
    const p = world.player;
    for (const e of events) {
      switch (e.type) {
        case 'noise':
          this.fx.push({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, t: 0, life: 0.7, r: e.r, color: '255,255,255' });
          break;
        case 'flutter':
          for (let i = 0; i < 8; i++) {
            this.fx.push({ kind: 'particle', x: e.x, y: world.level.groundY - 12, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 120, t: 0, life: 1.1, r: 1.6, color: '200,205,215' });
          }
          break;
        case 'trapSnap':
          this.shake = Math.max(this.shake, 5);
          this.fx.push({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, t: 0, life: 0.4, r: 60, color: '255,240,200' });
          break;
        case 'splash':
          for (let i = 0; i < 14; i++) {
            this.fx.push({ kind: 'particle', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 160, vy: -80 - Math.random() * 160, t: 0, life: 0.6, r: 2, color: '170,200,240' });
          }
          break;
        case 'collect':
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            this.fx.push({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, t: 0, life: 0.5, r: 2, color: '255,220,90' });
          }
          break;
        case 'switch':
          for (let i = 0; i < 16; i++) {
            this.fx.push({ kind: 'spark', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.8) * 200, t: 0, life: 0.45, r: 1.5, color: '180,220,255' });
          }
          this.toast(i18n.t(e.on ? 'toast.lightOn' : 'toast.lightOff'), p.cx, p.y - 20);
          break;
        case 'growl': {
          const d = world.dogs.find((k) => Math.abs(k.cx - e.x) < 1);
          const hx = d ? d.cx + d.facing * 50 : e.x;
          const hy = d && (d.state === 'sleep' || d.state === 'waking') ? d.y + 30 : (d?.y ?? 400) - 10;
          this.toast('Grrr…', hx, hy, 1.2);
          break;
        }
        case 'canDrop':
          this.shake = Math.max(this.shake, 4);
          break;
        case 'caught':
          this.shake = 10;
          this.toast(i18n.t(`caught.${e.by}`), p.cx, p.y - 30, 1.6);
          break;
        case 'tooFar':
          this.toast(i18n.t('toast.tooFar'), p.cx, p.y - 20);
          break;
        case 'nothingToUse':
          this.toast(i18n.t('toast.nothingToUse'), p.cx, p.y - 20);
          break;
        case 'noHide':
          this.toast(i18n.t('toast.noHide'), p.cx, p.y - 20);
          break;
        case 'checkpoint':
          this.toast(i18n.t('toast.checkpoint'), p.cx, p.y - 30);
          break;
        case 'button':
          this.toast(i18n.t('toast.button'), p.cx, p.y - 30);
          break;
        case 'respawn':
          this.fx = [];
          break;
        default:
          break;
      }
    }
  }

  private toast(text: string, x: number, y: number, life = 1.4): void {
    // egyszerre látható feliratok egymás fölé kerülnek, nem fedik egymást
    const stacked = this.toasts.filter((t) => Math.abs(t.x - x) < 200 && t.t < t.life * 0.8).length;
    this.toasts.push({ text, x, y: y - stacked * 24, t: 0, life });
  }

  // ------------------------------------------------------------ fő rajzolás

  render(world: World, i18n: I18n, dt: number, showHud: boolean, showHints = true): void {
    if (!this.bg) return;
    const ctx = this.ctx;
    const L = world.level;
    const g = L.groundY;
    const t = world.time;
    this.shake = Math.max(0, this.shake - dt * 25);
    const camX = Math.round(world.camera.x + (Math.random() - 0.5) * this.shake);
    const camY = (Math.random() - 0.5) * this.shake * 0.6;

    ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    this.bg.drawSky(ctx, camX, t);
    this.bg.drawParallax(ctx, camX);

    ctx.save();
    ctx.translate(-camX, camY);
    this.bg.drawNear(ctx, camX);

    const visible = (x: number, w: number) => x + w > camX - 100 && x < camX + VIEW_W + 100;

    for (const wa of L.water ?? []) if (visible(wa.x, wa.w)) drawWater(ctx, wa.x, wa.w, g, t);
    for (const pd of L.puddles) {
      const inIt = world.player.cx > pd.x && world.player.cx < pd.x + pd.w && Math.abs(world.player.vx) > 20;
      drawPuddle(ctx, pd.x, pd.w, g, t, inIt ? 1 : 0);
    }
    for (const l of world.lights) {
      if (visible(l.x - 60, 120)) drawLampPost(ctx, l.x, l.y, g, l.kind);
    }
    for (const r of world.roads) {
      drawTrafficLight(ctx, r.def.x + r.def.w + 30, g, r.stopTimer > 0, false);
    }
    for (const s of world.hidingSpots) if (visible(s.x, s.w)) drawHidingBack(ctx, s);
    for (const d of world.dogs) drawDog(ctx, d, g);
    for (const c of world.cats) if (visible(c.x, c.w)) drawCat(ctx, c);
    for (const s of world.solids) if (s.kind !== 'ground' && visible(s.x, s.w)) drawSolid(ctx, s);
    for (const it of world.interactables) {
      if (visible(it.x, it.w)) drawInteractable(ctx, it, it.kind === 'crossButton' && world.roadStopped(it.def.target), g);
    }
    for (const pk of world.pickups) if (!pk.taken && visible(pk.x, pk.w)) drawCheese(ctx, pk.x + pk.w / 2, pk.y + pk.h / 2, t);
    for (const tr of world.traps) if (visible(tr.x, tr.w)) drawTrap(ctx, tr, t);
    for (const pg of world.pigeons) if (visible(pg.x, pg.w)) drawPigeon(ctx, pg);
    drawMouse(ctx, world.player, t);
    for (const s of world.hidingSpots) if (visible(s.x, s.w)) drawHidingFront(ctx, s, t);
    this.withRoadClip(world, () => {
      for (const c of world.cars) drawCar(ctx, c);
    });
    this.drawRoadPillars(world, g);
    for (const o of world.owls) if (visible(o.x - 50, 100)) drawOwl(ctx, o);
    ctx.restore();

    // --- fény és árnyék ---
    this.drawLighting(world, camX, camY);

    // --- világító réteg (sötétben is látszik) ---
    ctx.save();
    ctx.translate(-camX, camY);
    this.drawVisionCones(world);
    for (const l of world.lights) if (l.kind !== 'window' && visible(l.x - 20, 40)) drawBulb(ctx, l.x, l.y, l.color, l.power);
    this.drawWindowsGlow(world);
    for (const r of world.roads) {
      drawTrafficLight(ctx, r.def.x + r.def.w + 30, g, r.stopTimer > 0, true);
      if (r.warn > 0) this.drawCarWarning(r.def.x + r.def.w, g, r.warn);
      if (r.stopTimer > 0) this.drawCrossCountdown(world, r.def.id, r.def.x + r.def.w + 30, g, r.stopTimer, t);
    }
    this.drawHomeGlow(world, t);
    this.withRoadClip(world, () => {
      for (const c of world.cars) drawCar(ctx, c, true);
    });
    for (const c of world.cats) if (visible(c.x, c.w)) drawCat(ctx, c, true);
    for (const o of world.owls) if (visible(o.x - 50, 100)) drawOwl(ctx, o, true);
    for (const d of world.dogs) drawDog(ctx, d, g, true);
    for (const tr of world.traps) if (visible(tr.x, tr.w)) drawTrap(ctx, tr, t, true);
    drawMouse(ctx, world.player, t, true);
    this.drawEnemyMarks(world);
    this.drawInteractMarkers(world, t);
    this.drawFx(dt);
    this.drawToasts(dt);
    ctx.restore();

    if (showHud) drawHud(ctx, world, i18n, t, showHints);
  }

  // ------------------------------------------------------------ fények

  private polygonFor(l: Light, world: World): Vec[] {
    if (l.kind === 'car') return computeLightPolygon(l, world.segs);
    let poly = this.polyCache.get(l.id);
    if (!poly) {
      poly = computeLightPolygon(l, world.segs);
      this.polyCache.set(l.id, poly);
    }
    return poly;
  }

  private drawLighting(world: World, camX: number, camY: number): void {
    const d = this.dctx;
    const lights = world.allLights();
    d.setTransform(this.k, 0, 0, this.k, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, VIEW_W, VIEW_H);
    d.fillStyle = `rgba(${DARKNESS_RGB},${this.darkness})`;
    d.fillRect(0, 0, VIEW_W, VIEW_H);

    d.globalCompositeOperation = 'destination-out';
    d.translate(-camX, camY);
    for (const l of lights) {
      if (l.power <= 0.02 || l.x + l.radius < camX || l.x - l.radius > camX + VIEW_W) continue;
      const poly = this.polygonFor(l, world);
      const grad = d.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.radius);
      const a = Math.min(1, l.power);
      grad.addColorStop(0, `rgba(0,0,0,${a})`);
      grad.addColorStop(0.45, `rgba(0,0,0,${a * 0.7})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = grad;
      tracePoly(d, poly);
      d.fill();
    }
    // a hold halvány, puha "derengése" az ég felé
    d.setTransform(this.k, 0, 0, this.k, 0, 0);
    const sky = d.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, 'rgba(0,0,0,0.55)');
    sky.addColorStop(0.35, 'rgba(0,0,0,0.0)');
    d.fillStyle = sky;
    d.fillRect(0, 0, VIEW_W, VIEW_H);
    d.globalCompositeOperation = 'source-over';

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.dark, 0, 0);
    ctx.restore();

    // színes fénypászma (additív)
    ctx.save();
    ctx.translate(-camX, camY);
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (l.power <= 0.02 || l.x + l.radius < camX || l.x - l.radius > camX + VIEW_W) continue;
      const poly = this.polygonFor(l, world);
      const grad = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.radius);
      grad.addColorStop(0, hexA(l.color, 0.22 * l.power));
      grad.addColorStop(1, hexA(l.color, 0));
      ctx.fillStyle = grad;
      tracePoly(ctx, poly);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawWindowsGlow(world: World): void {
    const ctx = this.ctx;
    const house = world.level.zones.find((z) => z.kind === 'house');
    for (const l of world.lights) {
      if (l.kind !== 'window' || l.power <= 0.02 || !house || l.x < house.x || l.x > house.x + house.w) continue;
      const w = 90;
      const h = 110;
      const x = l.x - w / 2;
      const y = l.y - h + 20;
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, hexA(l.color, 0.75));
      g.addColorStop(1, hexA(l.color, 0.45));
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w / 2 - 2, h / 2 - 2);
      ctx.fillRect(x + w / 2 + 2, y, w / 2 - 2, h / 2 - 2);
      ctx.fillRect(x, y + h / 2 + 2, w / 2 - 2, h / 2 - 2);
      ctx.fillRect(x + w / 2 + 2, y + h / 2 + 2, w / 2 - 2, h / 2 - 2);
      // függöny-sziluett: egy cserepes kaktusz az ablakpárkányon
      ctx.fillStyle = 'rgba(40,30,20,0.6)';
      ctx.fillRect(x + 12, y + h - 18, 14, 14);
      ctx.fillRect(x + 16, y + h - 34, 6, 18);
    }
  }

  private drawHomeGlow(world: World, t: number): void {
    const ctx = this.ctx;
    const gl = world.level.goal;
    const cx = gl.x + gl.w / 2;
    const cy = gl.y + gl.h - 8;
    const r = 26 + Math.sin(t * 2) * 2;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, 'rgba(255,190,90,0.9)');
    g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(gl.x + 4, gl.y + gl.h);
    ctx.lineTo(gl.x + 4, gl.y + 16);
    ctx.arc(cx, gl.y + 16, gl.w / 2 - 4, Math.PI, 0);
    ctx.lineTo(gl.x + gl.w - 4, gl.y + gl.h);
    ctx.fill();
  }

  /** Az autók csak az úttest két oszlopa között látszanak (mögülük bukkannak elő). */
  private withRoadClip(world: World, draw: () => void): void {
    const ctx = this.ctx;
    const r = world.roads[0];
    ctx.save();
    if (r) {
      ctx.beginPath();
      ctx.rect(r.def.x, 0, r.def.w, VIEW_H);
      ctx.clip();
    }
    draw();
    ctx.restore();
  }

  /** Oszlopok az úttest két végén: balra házsarok, jobbra a kert kerítésének kőoszlopa. */
  private drawRoadPillars(world: World, g: number): void {
    const ctx = this.ctx;
    for (const r of world.roads) {
      const pillars: [number, number, string, string][] = [
        [r.def.x - 26, 230, '#5b3a31', '#6e463b'],
        [r.def.x + r.def.w, 170, '#6b6660', '#7d7770'],
      ];
      for (const [x, h, dark, light] of pillars) {
        const top = g - h;
        ctx.fillStyle = dark;
        ctx.fillRect(x, top, 26, h);
        ctx.fillStyle = light;
        ctx.fillRect(x + 3, top, 9, h);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        for (let y = top + 14; y < g; y += 14) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 26, y);
          ctx.stroke();
        }
        ctx.fillStyle = '#3d3a37';
        ctx.fillRect(x - 4, top - 8, 34, 9);
      }
    }
  }

  /** Hátralévő gyalogos-zöld: szám a lámpán és a gombnál, a vége előtt villog. */
  private drawCrossCountdown(world: World, roadId: string, lightX: number, g: number, left: number, t: number): void {
    const ctx = this.ctx;
    const n = Math.ceil(left);
    const urgent = left < 2.5;
    if (urgent && Math.sin(t * 18) < 0) return;
    const spots = [{ x: lightX, y: g - 250 }];
    const btn = world.interactables.find((i) => i.kind === 'crossButton' && i.def.target === roadId);
    if (btn) spots.push({ x: btn.x + btn.w / 2, y: btn.y - 30 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 20px Fredoka, system-ui, sans-serif';
    for (const s of spots) {
      ctx.fillStyle = 'rgba(10,14,30,0.8)';
      ctx.beginPath();
      ctx.roundRect(s.x - 17, s.y - 14, 34, 28, 7);
      ctx.fill();
      ctx.fillStyle = urgent ? '#ffcc00' : '#34c759';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 8;
      ctx.fillText(String(n), s.x, s.y + 1);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  private drawCarWarning(x: number, g: number, k: number): void {
    const ctx = this.ctx;
    const grad = ctx.createRadialGradient(x + 40, g - 30, 4, x + 40, g - 30, 120);
    grad.addColorStop(0, `rgba(255,245,200,${0.5 * k})`);
    grad.addColorStop(1, 'rgba(255,245,200,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - 80, g - 150, 240, 160);
  }

  private drawVisionCones(world: World): void {
    const ctx = this.ctx;
    for (const c of world.cats) {
      const fake: Light = {
        id: 'cone', kind: 'car', x: c.eyeX, y: c.eyeY, radius: world.diff.catRange,
        dir: c.facing > 0 ? 0 : Math.PI, spread: world.diff.catHalfAngle * 2, intensity: 1, color: '#fff', on: true, flicker: false, power: 1,
      };
      const poly = computeLightPolygon(fake, world.segs);
      const alarm = Math.min(1, c.suspicion);
      const col = c.state === 'chase' ? '255,70,50' : `255,${Math.round(230 - 150 * alarm)},${Math.round(120 - 80 * alarm)}`;
      const grad = ctx.createRadialGradient(c.eyeX, c.eyeY, 0, c.eyeX, c.eyeY, world.diff.catRange);
      grad.addColorStop(0, `rgba(${col},${0.16 + alarm * 0.1})`);
      grad.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = grad;
      tracePoly(ctx, poly);
      ctx.fill();
    }
    for (const o of world.owls) {
      if (o.state !== 'perch') continue;
      const fake: Light = {
        id: 'owlcone', kind: 'car', x: o.eyeX, y: o.eyeY, radius: world.diff.owlRange,
        dir: o.viewDir, spread: 1.5, intensity: 1, color: '#fff', on: true, flicker: false, power: 1,
      };
      const poly = computeLightPolygon(fake, world.segs);
      const alarm = Math.min(1, o.suspicion);
      const col = alarm > 0.05 ? `255,${Math.round(220 - 140 * alarm)},90` : '170,190,255';
      const grad = ctx.createRadialGradient(o.eyeX, o.eyeY, 0, o.eyeX, o.eyeY, world.diff.owlRange);
      grad.addColorStop(0, `rgba(${col},${0.12 + alarm * 0.12})`);
      grad.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = grad;
      tracePoly(ctx, poly);
      ctx.fill();
    }
  }

  private drawEnemyMarks(world: World): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mark = (x: number, y: number, s: string, color: string, scale: number) => {
      ctx.font = `800 ${Math.round(22 * scale)}px Fredoka, system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(s, x, y);
      ctx.fillStyle = color;
      ctx.fillText(s, x, y);
    };
    for (const c of world.cats) {
      const x = c.cx + c.facing * 45;
      const y = c.y - 42 + Math.sin(c.anim * 6) * 2;
      if (c.state === 'chase') mark(x, y, '!', '#ff5a40', 1.2);
      else if (c.state === 'suspicious') mark(x, y, '?', '#ffd23f', 0.8 + Math.min(1, c.suspicion) * 0.5);
      else if (c.state === 'investigate') mark(x, y, '?', '#ffffff', 0.8);
      // gyanú-mérő kis ív
      if (c.suspicion > 0.05 && c.state !== 'chase') {
        ctx.strokeStyle = 'rgba(255,210,63,0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, c.suspicion));
        ctx.stroke();
      }
    }
    for (const o of world.owls) {
      if (o.state === 'swoop') mark(o.x, o.y - 60, '!', '#ff5a40', 1.1);
      else if (o.state === 'perch' && o.suspicion > 0.1) {
        mark(o.x, o.y - 60, '?', '#ffd23f', 0.8 + o.suspicion * 0.4);
        ctx.strokeStyle = 'rgba(255,210,63,0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(o.x, o.y - 60, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, o.suspicion));
        ctx.stroke();
      }
    }
    for (const d of world.dogs) {
      const x = d.cx + d.facing * 56;
      if (d.state === 'chase' || d.state === 'bark' || d.state === 'waking') mark(x, d.y - 24, '!', '#ff5a40', 1.2);
      else if (d.state === 'sleep' && d.wake > 0.15) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(d.cx - 25, d.y + 4, 50, 5);
        ctx.fillStyle = d.wake > 0.6 ? '#ff7a50' : '#ffd23f';
        ctx.fillRect(d.cx - 25, d.y + 4, 50 * Math.min(1, d.wake), 5);
      }
    }
    ctx.restore();
  }

  private drawInteractMarkers(world: World, t: number): void {
    const ctx = this.ctx;
    if (world.status !== 'playing') return;
    for (const it of world.interactables) {
      if (!world.isUsable(it)) continue;
      const cx = it.x + it.w / 2;
      const cy = it.y + it.h / 2;
      const near = world.inReach(it);
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.strokeStyle = near ? `rgba(120,255,160,${0.6 + 0.4 * pulse})` : `rgba(255,255,255,${0.25 + 0.2 * pulse})`;
      ctx.lineWidth = near ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 16 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
      if (near) {
        // billentyű-jelzés: "E" gombsapka
        const ky = cy - 34 - pulse * 3;
        ctx.fillStyle = 'rgba(10,14,30,0.85)';
        ctx.strokeStyle = 'rgba(120,255,160,0.95)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - 10, ky - 10, 20, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(120,255,160,1)';
        ctx.font = '700 13px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('E', cx, ky + 1);
      }
    }
    // közeli búvóhelyek halvány jelölése (sötétben is megtalálható legyen)
    const pl = world.player;
    if (!pl.hidden) {
      for (const s of world.hidingSpots) {
        const cx = s.x + s.w / 2;
        if (Math.abs(cx - pl.cx) > 140 || Math.abs(s.y - pl.y) > 60) continue;
        const a = 0.25 + 0.15 * Math.sin(t * 4);
        ctx.strokeStyle = `rgba(200,220,255,${a})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.roundRect(s.x - 3, s.y - 3, s.w + 6, s.h + 6, 6);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(200,220,255,${a + 0.3})`;
        ctx.font = '700 13px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('↓', cx, s.y - 12);
      }
    }
    // kattintási cél jelzése
    const tg = world.player.autoTarget;
    if (tg && !tg.interactId) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(tg.x, world.level.groundY - 1, 10, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawFx(dt: number): void {
    const ctx = this.ctx;
    for (const f of this.fx) {
      f.t += dt;
      const k = f.t / f.life;
      if (f.kind === 'ring') {
        ctx.strokeStyle = `rgba(${f.color},${0.45 * (1 - k)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (0.15 + 0.85 * k), Math.PI, Math.PI * 2);
        ctx.stroke();
      } else {
        f.vy += (f.kind === 'particle' ? 600 : 0) * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        ctx.fillStyle = `rgba(${f.color},${1 - k})`;
        ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      }
    }
    this.fx = this.fx.filter((f) => f.t < f.life);
  }

  private drawToasts(dt: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 16px Fredoka, system-ui, sans-serif';
    for (const t of this.toasts) {
      t.t += dt;
      const k = t.t / t.life;
      const y = t.y - k * 30;
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.strokeText(t.text, t.x, y);
      ctx.fillStyle = '#fff6d8';
      ctx.fillText(t.text, t.x, y);
    }
    ctx.restore();
    this.toasts = this.toasts.filter((t) => t.t < t.life);
  }
}

function tracePoly(ctx: Ctx, poly: Vec[]): void {
  ctx.beginPath();
  if (!poly.length) return;
  ctx.moveTo(poly[0].x, poly[0].y);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
  ctx.closePath();
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}
