// Ellenfelek mesterséges intelligenciája: macska (látás + hallás), kutya (alvás, zajra ébred, láncon).
import { clamp, dist, lineBlocked, normAngle, rectsOverlap } from './math';
import type { EnemyDef } from './types';
import type { World } from './world';

export const CAT_VIEW = { range: 330, halfAngle: 0.7 };

export type CatState = 'patrol' | 'idle' | 'suspicious' | 'chase' | 'investigate';

export class Cat {
  readonly kind = 'cat';
  w = 72;
  h = 44;
  x: number;
  y: number;
  vx = 0;
  facing: 1 | -1 = 1;
  state: CatState = 'patrol';
  minX: number;
  maxX: number;
  patrolDir: 1 | -1 = 1;
  targetX = 0;
  lastSeenX = 0;
  suspicion = 0;
  timer = 0;
  unseen = 0;
  elevated = 0;
  hissCd = 0;
  anim = 0;
  sees = false;

  constructor(def: EnemyDef, groundY: number) {
    this.minX = def.minX ?? def.x - 200;
    this.maxX = def.maxX ?? def.x + 200;
    this.x = def.x - this.w / 2;
    this.y = groundY - this.h;
  }

  get cx(): number { return this.x + this.w / 2; }
  get eyeX(): number { return this.cx + this.facing * 30; }
  get eyeY(): number { return this.y + 6; }

  /** Látja-e az egeret (kúp + takarás). Távolságot ad vissza, vagy -1-et. */
  canSee(w: World): number {
    const p = w.player;
    if (p.hidden || p.dead) return -1;
    const dx = p.cx - this.eyeX;
    const dy = p.cy - this.eyeY;
    const d = Math.hypot(dx, dy);
    if (d > CAT_VIEW.range) return -1;
    if (d > 40) {
      const fwd = this.facing > 0 ? 0 : Math.PI;
      if (Math.abs(normAngle(Math.atan2(dy, dx) - fwd)) > CAT_VIEW.halfAngle) return -1;
    }
    if (lineBlocked(this.eyeX, this.eyeY, p.cx, p.cy, w.segs)) return -1;
    return d;
  }

  private startInvestigate(x: number): void {
    this.state = 'investigate';
    this.targetX = clamp(x, this.minX - 160, this.maxX + 160);
    this.timer = 0;
  }

  update(dt: number, w: World): void {
    this.anim += dt;
    this.hissCd -= dt;
    const p = w.player;

    // --- Érzékelés: látás ---
    const d = this.canSee(w);
    this.sees = d >= 0 && (w.visibility > 0.18 || d < 60);
    if (this.sees) {
      const gain = d < 60 ? 3 : w.visibility * 2.4 * (1.25 - d / CAT_VIEW.range);
      this.suspicion = Math.min(1.2, this.suspicion + gain * dt);
      this.lastSeenX = p.cx;
      this.unseen = 0;
    } else {
      this.unseen += dt;
      if (this.state !== 'chase') this.suspicion = Math.max(0, this.suspicion - 0.3 * dt);
    }

    // --- Érzékelés: hallás ---
    for (const n of w.noises) {
      const nd = dist(n.x, n.y, this.cx, this.y + 20);
      if (nd > n.r || this.state === 'chase') continue;
      if (n.impulse) {
        this.startInvestigate(n.x);
        w.emit({ type: 'meow', x: this.cx });
      } else {
        this.suspicion += n.amount * 1.1 * (1 - nd / n.r);
        this.lastSeenX = n.x;
      }
    }

    if (this.state !== 'chase' && this.suspicion >= 1) {
      this.state = 'chase';
      this.unseen = 0;
      this.elevated = 0;
      w.emit({ type: 'hiss', x: this.cx });
    } else if ((this.state === 'patrol' || this.state === 'idle' || this.state === 'investigate') && this.suspicion > 0.35) {
      this.state = 'suspicious';
      this.timer = 0;
    }

    // --- Viselkedés ---
    let speed = 0;
    let goal = this.cx;
    switch (this.state) {
      case 'patrol':
        speed = 55;
        goal = this.patrolDir > 0 ? this.maxX : this.minX;
        if (Math.abs(goal - this.cx) < 4) {
          this.state = 'idle';
          this.timer = 1.5 + w.rand() * 2;
        }
        break;
      case 'idle':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.patrolDir = this.patrolDir > 0 ? -1 : 1;
          this.state = 'patrol';
        }
        break;
      case 'suspicious':
        this.facing = this.lastSeenX < this.cx ? -1 : 1;
        this.timer += dt;
        if (this.suspicion <= 0.05) this.state = 'patrol';
        else if (this.timer > 4 && !this.sees) this.startInvestigate(this.lastSeenX);
        break;
      case 'chase': {
        speed = 215;
        goal = this.lastSeenX;
        if (!this.sees && !p.hidden && Math.abs(p.cx - this.cx) < 120 && !p.dead) this.lastSeenX = p.cx;
        const elevated = p.y + p.h < w.level.groundY - 30;
        if (elevated && Math.abs(p.cx - this.cx) < 70) {
          // Az egér magasan van – a macska alatta fújtat, aztán feladja.
          speed = 0;
          this.elevated += dt;
          if (this.hissCd <= 0) {
            w.emit({ type: 'hiss', x: this.cx });
            this.hissCd = 1.5;
          }
        }
        if (this.unseen > 1.8 || this.elevated > 3 || (p.hidden && this.unseen > 0.4)) {
          this.startInvestigate(this.lastSeenX);
          this.suspicion = 0.3;
          this.elevated = 0;
        }
        break;
      }
      case 'investigate':
        speed = 110;
        goal = this.targetX;
        if (Math.abs(goal - this.cx) < 6) {
          speed = 0;
          this.timer += dt;
          if (this.timer > 2.5) {
            this.state = 'patrol';
            this.suspicion = 0;
            this.patrolDir = Math.abs(this.cx - this.minX) > Math.abs(this.cx - this.maxX) ? -1 : 1;
          }
        }
        break;
    }

    const dx = goal - this.cx;
    if (speed > 0 && Math.abs(dx) > 3) {
      this.vx = Math.sign(dx) * speed;
      this.facing = dx < 0 ? -1 : 1;
    } else {
      this.vx = 0;
    }
    this.x += this.vx * dt;
    const lo = this.minX - 220;
    const hi = this.maxX + 220;
    if (this.cx < lo) this.x = lo - this.w / 2;
    if (this.cx > hi) this.x = hi - this.w / 2;

    if (!p.hidden && !p.dead && rectsOverlap({ x: this.x + 10, y: this.y + 8, w: this.w - 20, h: this.h - 8 }, p)) {
      w.kill('cat');
    }
  }
}

export type DogState = 'sleep' | 'waking' | 'chase' | 'bark' | 'return';

export class Dog {
  readonly kind = 'dog';
  w = 110;
  h = 62;
  x: number;
  y: number;
  vx = 0;
  facing: 1 | -1 = 1;
  state: DogState = 'sleep';
  anchor: number;
  chain: number;
  wake = 0;
  timer = 0;
  lost = 0;
  barkCd = 0;
  anim = 0;

  constructor(def: EnemyDef, groundY: number) {
    this.anchor = def.x;
    this.chain = def.chain ?? 220;
    this.x = def.x - this.w / 2;
    this.y = groundY - this.h;
  }

  get cx(): number { return this.x + this.w / 2; }

  private bark(w: World): void {
    if (this.barkCd > 0) return;
    this.barkCd = 0.7;
    w.emit({ type: 'bark', x: this.cx });
    w.addNoise(this.cx, this.y + 20, 320, 0, true);
  }

  update(dt: number, w: World): void {
    this.anim += dt;
    this.barkCd -= dt;
    const p = w.player;

    for (const n of w.noises) {
      const nd = dist(n.x, n.y, this.cx, this.y + 30);
      if (nd < n.r) this.wake += n.amount * (1 - (0.5 * nd) / n.r);
    }

    const dd = Math.abs(p.cx - this.cx);
    const detect =
      !p.hidden && !p.dead && dd < this.chain + 160 && Math.abs(p.cy - (this.y + 30)) < 140 && (w.visibility > 0.15 || dd < 90);

    const lo = this.anchor - this.chain;
    const hi = this.anchor + this.chain;
    let goal = this.cx;
    let speed = 0;

    switch (this.state) {
      case 'sleep':
        this.wake = Math.max(0, this.wake - 0.1 * dt);
        if (this.wake >= 1) {
          this.state = 'waking';
          this.timer = 0.6;
          this.bark(w);
        }
        break;
      case 'waking':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = detect ? 'chase' : 'bark';
          this.timer = 3;
        }
        break;
      case 'chase':
        if (detect) {
          this.lost = 0;
          goal = clamp(p.cx, lo, hi);
          speed = 250;
          if (Math.abs(goal - p.cx) > 20 && Math.abs(this.cx - goal) < 8) this.bark(w);
        } else {
          this.lost += dt;
          if (this.lost > 2) {
            this.state = 'bark';
            this.timer = 2.5;
          }
        }
        break;
      case 'bark':
        this.bark(w);
        this.timer -= dt;
        if (detect) this.state = 'chase';
        else if (this.timer <= 0) this.state = 'return';
        break;
      case 'return':
        goal = this.anchor;
        speed = 70;
        if (detect) this.state = 'chase';
        else if (Math.abs(this.cx - this.anchor) < 5) {
          this.state = 'sleep';
          this.wake = 0.45;
        }
        break;
    }

    const dx = goal - this.cx;
    if (speed > 0 && Math.abs(dx) > 3) {
      this.vx = Math.sign(dx) * speed;
      this.facing = dx < 0 ? -1 : 1;
    } else {
      this.vx = 0;
      if (this.state === 'chase' || this.state === 'bark') this.facing = p.cx < this.cx ? -1 : 1;
    }
    this.x += this.vx * dt;

    const awake = this.state === 'chase' || this.state === 'bark';
    if (awake && !p.hidden && !p.dead && rectsOverlap({ x: this.x + 12, y: this.y + 10, w: this.w - 24, h: this.h - 10 }, p)) {
      w.kill('dog');
    }
  }
}
