// Új lények: galamb (megriad és felreppen – a zaj odacsalja a ragadozókat) és bagoly (fáról lecsap).
import { clamp, dist, lineBlocked, normAngle, rectsOverlap } from './math';
import type { OwlDef, PigeonDef } from './types';
import type { World } from './world';

export type PigeonState = 'idle' | 'fly' | 'gone';

export class Pigeon {
  readonly kind = 'pigeon';
  w = 22;
  h = 16;
  x: number;
  y: number;
  readonly homeX: number;
  readonly homeY: number;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  state: PigeonState = 'idle';
  anim: number;
  walkTimer = 1;
  targetX: number;
  respawn = 0;
  pecking = false;

  constructor(def: PigeonDef, seed: number) {
    this.homeX = def.x;
    this.homeY = def.y;
    this.x = def.x - this.w / 2;
    this.y = def.y - this.h;
    this.targetX = def.x;
    this.anim = seed * 1.7;
    this.facing = seed % 2 ? 1 : -1;
  }

  get cx(): number { return this.x + this.w / 2; }

  /** Felreppen: hangos szárnycsapkodás – a közeli ragadozók meghallják. */
  startle(w: World, fromX: number): void {
    if (this.state !== 'idle') return;
    this.state = 'fly';
    const dir = this.cx >= fromX ? 1 : -1;
    this.facing = dir;
    this.vx = dir * (120 + w.rand() * 60);
    this.vy = -200 - w.rand() * 60;
    w.emit({ type: 'flutter', x: this.cx });
    w.addNoise(this.cx, this.y, 430, 0.9, true);
    // láncreakció: a közeli galambok is felrebbennek
    for (const o of w.pigeons) {
      if (o !== this && o.state === 'idle' && Math.abs(o.cx - this.cx) < 140) o.startleSoon = 0.12 + w.rand() * 0.2;
    }
  }

  startleSoon = -1;

  update(dt: number, w: World): void {
    this.anim += dt;
    const p = w.player;
    switch (this.state) {
      case 'idle': {
        if (this.startleSoon > 0) {
          this.startleSoon -= dt;
          if (this.startleSoon <= 0) this.startle(w, p.cx);
          break;
        }
        // csipeget, néha odébb totyog
        this.walkTimer -= dt;
        if (this.walkTimer <= 0) {
          this.walkTimer = 1.5 + w.rand() * 2.5;
          this.targetX = this.homeX + (w.rand() - 0.5) * 40;
        }
        const dx = this.targetX - this.cx;
        this.vx = Math.abs(dx) > 2 ? Math.sign(dx) * 22 : 0;
        if (this.vx !== 0) this.facing = this.vx > 0 ? 1 : -1;
        this.x += this.vx * dt;
        this.pecking = this.vx === 0 && Math.sin(this.anim * 3) > 0.2;
        // megriad: túl közel jön az egér (lopakodva közelebb engedi)
        if (!p.hidden && !p.dead) {
          const r = (p.sneaking ? 42 : 105) * w.diff.pigeonSkittish;
          if (dist(p.cx, p.cy, this.cx, this.y + this.h / 2) < r) this.startle(w, p.cx);
        }
        // hirtelen zajra is felrebben
        for (const n of w.noises) {
          if (n.impulse && n.amount >= 0.8 && dist(n.x, n.y, this.cx, this.y) < Math.min(n.r, 220)) this.startle(w, n.x);
        }
        break;
      }
      case 'fly':
        this.vy += 60 * dt;
        this.vy = Math.max(this.vy, -260);
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.y < -60) {
          this.state = 'gone';
          this.respawn = 20 + w.rand() * 10;
        }
        break;
      case 'gone':
        this.respawn -= dt;
        // csak akkor tér vissza, ha az egér már messze jár
        if (this.respawn <= 0 && Math.abs(p.cx - this.homeX) > 500) {
          this.state = 'idle';
          this.x = this.homeX - this.w / 2;
          this.y = this.homeY - this.h;
          this.vx = this.vy = 0;
        }
        break;
    }
  }
}

export type OwlState = 'perch' | 'swoop' | 'return';

/**
 * Bagoly: magasról figyel, a fejét jobbra-balra forgatja (lefelé néző látókúp).
 * A sötétben is lát, de a mozdulatlan vagy lopakodó egeret az árnyékban nem veszi észre.
 * Ha meglátja, lecsap; búvóhely vagy fedezék (ami eltakarja) megment.
 */
export class Owl {
  readonly kind = 'owl';
  w = 34;
  h = 40;
  x: number;
  y: number;
  readonly perchX: number;
  readonly perchY: number;
  vx = 0;
  vy = 0;
  head: 1 | -1 = -1;
  turnTimer = 3;
  state: OwlState = 'perch';
  suspicion = 0;
  cooldown = 0;
  anim = 0;
  hootTimer = 6;
  sees = false;
  swoopTime = 0;

  constructor(def: OwlDef) {
    this.perchX = def.x;
    this.perchY = def.y;
    this.x = def.x;
    this.y = def.y;
    this.head = def.dir === 1 ? 1 : -1;
  }

  /** A látókúp iránya: lefelé-oldalra, amerre a fejét fordítja. */
  get viewDir(): number { return this.head > 0 ? 0.95 : Math.PI - 0.95; }
  get eyeX(): number { return this.x + this.head * 4; }
  get eyeY(): number { return this.y - 22; }

  private canSee(w: World): boolean {
    const p = w.player;
    if (p.hidden || p.dead) return false;
    const dx = p.cx - this.eyeX;
    const dy = p.cy - this.eyeY;
    const d = Math.hypot(dx, dy);
    if (d > w.diff.owlRange) return false;
    if (Math.abs(normAngle(Math.atan2(dy, dx) - this.viewDir)) > 0.75) return false;
    if (lineBlocked(this.eyeX, this.eyeY, p.cx, p.cy, w.segs)) return false;
    // éjjeli ragadozó: sötétben is lát, ha az egér fut vagy fényben van
    const moving = Math.abs(p.vx) > 120 || !p.onGround;
    return w.visibility > 0.1 || moving;
  }

  update(dt: number, w: World): void {
    this.anim += dt;
    this.cooldown -= dt;
    const p = w.player;
    switch (this.state) {
      case 'perch': {
        this.x = this.perchX;
        this.y = this.perchY;
        this.turnTimer -= dt;
        if (this.turnTimer <= 0) {
          this.head = this.head > 0 ? -1 : 1;
          this.turnTimer = 2.5 + w.rand() * 2.5;
        }
        this.hootTimer -= dt;
        if (this.hootTimer <= 0) {
          this.hootTimer = 7 + w.rand() * 6;
          if (Math.abs(p.cx - this.x) < 900) w.emit({ type: 'hoot', x: this.x });
        }
        // zajra odafordítja a fejét
        for (const n of w.noises) {
          if (dist(n.x, n.y, this.x, this.y) < n.r * 1.2 && (n.impulse || n.amount > 0.01)) {
            const toward: 1 | -1 = n.x < this.x ? -1 : 1;
            if (toward !== this.head && n.impulse) {
              this.head = toward;
              this.turnTimer = 3;
            }
          }
        }
        this.sees = this.cooldown <= 0 && this.canSee(w);
        if (this.sees) this.suspicion += dt * 1.6 * w.diff.owlDetect;
        else this.suspicion = Math.max(0, this.suspicion - dt * 0.5);
        if (this.suspicion >= 1) {
          this.state = 'swoop';
          this.suspicion = 0;
          this.swoopTime = 0;
          w.emit({ type: 'screech', x: this.x });
          const dx = p.cx - this.x;
          const dy = p.cy - this.y;
          const d = Math.hypot(dx, dy) || 1;
          this.vx = (dx / d) * w.diff.owlSpeed;
          this.vy = (dy / d) * w.diff.owlSpeed;
        }
        break;
      }
      case 'swoop': {
        this.swoopTime += dt;
        // a látott egér felé kanyarodik (korlátozott fordulással)
        const visible = !p.hidden && !p.dead && !lineBlocked(this.x, this.y, p.cx, p.cy, w.segs);
        if (visible) {
          // oda céloz, ahová az egér tart (elébe vág)
          const d0 = Math.hypot(p.cx - this.x, p.cy - this.y);
          const lead = Math.min(0.6, d0 / w.diff.owlSpeed) * 0.8;
          const dx = p.cx + p.vx * lead - this.x;
          const dy = p.cy - this.y;
          const d = Math.hypot(dx, dy) || 1;
          const k = Math.min(1, dt * 3.2);
          this.vx += ((dx / d) * w.diff.owlSpeed - this.vx) * k;
          this.vy += ((dy / d) * w.diff.owlSpeed - this.vy) * k;
        }
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        // talajközelben vízszintesen siklik tovább (nem csapódik a földbe)
        const floor = w.level.groundY - 12;
        if (this.y > floor) {
          this.y = floor;
          this.vy = Math.min(this.vy, 0);
        }
        if (visible && rectsOverlap({ x: this.x - 14, y: this.y - 10, w: 28, h: 18 }, p)) {
          w.kill('owl');
          this.state = 'return';
        }
        // földet ér, vagy elvesztette az egeret → vissza a fára
        if (this.swoopTime > 2.2 || (!visible && this.swoopTime > 0.4)) {
          this.state = 'return';
          this.cooldown = 3;
        }
        break;
      }
      case 'return': {
        const dx = this.perchX - this.x;
        const dy = this.perchY - this.y;
        const d = Math.hypot(dx, dy);
        if (d < 6) {
          this.state = 'perch';
          this.vx = this.vy = 0;
          this.cooldown = Math.max(this.cooldown, 1.5);
          break;
        }
        const sp = 170;
        this.vx = (dx / d) * sp;
        this.vy = (dy / d) * sp;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.head = this.vx < 0 ? -1 : 1;
        break;
      }
    }
    this.y = clamp(this.y, -50, w.level.groundY - 6);
  }
}
