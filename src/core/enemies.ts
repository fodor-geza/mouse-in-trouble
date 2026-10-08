// Ellenfelek mesterséges intelligenciája: macska (látás + hallás), kutya (alvás, zajra ébred, láncon).
import { clamp, dist, lineBlocked, normAngle, rectsOverlap } from './math';
import type { EnemyDef } from './types';
import type { World } from './world';


export type CatState = 'patrol' | 'idle' | 'suspicious' | 'chase' | 'investigate';

export class Cat {
  readonly kind = 'cat';
  w = 90;
  h = 56;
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
  /** Visszanézés járőrözés közben (kiszámíthatatlanabb macska). */
  glanceTimer = 5;
  glancing = false;
  /** Alacsony akadály (pl. pad) alatt lelapulva bújik át. */
  duck = false;
  /** Földön álló tárgy állja útját. */
  blocked = false;

  constructor(def: EnemyDef, groundY: number) {
    this.minX = def.minX ?? def.x - 200;
    this.maxX = def.maxX ?? def.x + 200;
    this.x = def.x - this.w / 2;
    this.y = groundY - this.h;
  }

  get cx(): number { return this.x + this.w / 2; }
  get eyeX(): number { return this.cx + this.facing * 43; }
  get eyeY(): number { return this.y + 3; }

  /** Látja-e az egeret (kúp + takarás). Távolságot ad vissza, vagy -1-et. */
  canSee(w: World): number {
    const p = w.player;
    if (p.hidden || p.dead) return -1;
    const dx = p.cx - this.eyeX;
    const dy = p.cy - this.eyeY;
    const d = Math.hypot(dx, dy);
    if (d > w.diff.catRange) return -1;
    if (d > 40) {
      const fwd = this.facing > 0 ? 0 : Math.PI;
      if (Math.abs(normAngle(Math.atan2(dy, dx) - fwd)) > w.diff.catHalfAngle) return -1;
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
    // Közelről "megérzi" (szag, mozgás) – kivéve, ha az egér mozdulatlanul lapul a sötétben.
    const stillInShadow = Math.abs(p.vx) < 10 && w.visibility <= w.diff.catVisThreshold;
    this.sees = d >= 0 && (w.visibility > w.diff.catVisThreshold || (d < 45 && !stillInShadow));
    if (this.sees) {
      const gain = (d < 45 ? 3.5 : w.visibility * 2.6 * (1.3 - d / w.diff.catRange)) * w.diff.catDetect;
      this.suspicion = Math.min(1.2, this.suspicion + gain * dt);
      this.lastSeenX = p.cx;
      this.unseen = 0;
    } else {
      this.unseen += dt;
      if (this.state !== 'chase') this.suspicion = Math.max(0, this.suspicion - 0.22 * dt);
    }

    // --- Érzékelés: hallás ---
    for (const n of w.noises) {
      const nd = dist(n.x, n.y, this.cx, this.y + 20);
      if (nd > n.r || this.state === 'chase') continue;
      if (n.impulse) {
        this.startInvestigate(n.x);
        w.emit({ type: 'meow', x: this.cx });
      } else {
        this.suspicion += n.amount * 1.5 * (1 - nd / n.r);
        this.lastSeenX = n.x;
      }
    }

    if (this.state !== 'chase' && this.suspicion >= 1) {
      this.state = 'chase';
      this.unseen = 0;
      this.elevated = 0;
      w.emit({ type: 'hiss', x: this.cx });
    } else if ((this.state === 'patrol' || this.state === 'idle' || this.state === 'investigate') && this.suspicion > 0.3) {
      this.state = 'suspicious';
      this.timer = 0;
    }

    // --- Viselkedés ---
    let speed = 0;
    let goal = this.cx;
    switch (this.state) {
      case 'patrol':
        speed = w.diff.catPatrolSpeed;
        goal = this.patrolDir > 0 ? this.maxX : this.minX;
        if (w.diff.catGlance) this.glanceTimer -= dt;
        if (this.glanceTimer <= 0 && w.diff.catGlance) {
          // hirtelen hátranéz egy pillanatra
          const [g0, g1] = w.diff.catGlance;
          this.glanceTimer = g0 + w.rand() * (g1 - g0);
          this.glancing = true;
          this.state = 'idle';
          this.timer = 1.1 + w.rand() * 0.6;
          this.facing = this.facing > 0 ? -1 : 1;
          break;
        }
        if (Math.abs(goal - this.cx) < 4 || this.blocked) {
          this.state = 'idle';
          this.timer = 1.5 + w.rand() * 2;
        }
        break;
      case 'idle':
        this.timer -= dt;
        if (this.timer <= 0) {
          if (this.glancing) this.glancing = false;
          else this.patrolDir = this.patrolDir > 0 ? -1 : 1;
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
        speed = w.diff.catChaseSpeed;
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
        if (this.unseen > 2.5 || this.elevated > 4 || (p.hidden && this.unseen > 0.6)) {
          this.startInvestigate(this.lastSeenX);
          this.suspicion = 0.3;
          this.elevated = 0;
        }
        break;
      }
      case 'investigate':
        speed = 125;
        goal = this.targetX;
        if (Math.abs(goal - this.cx) < 6 || this.blocked) {
          speed = 0;
          this.timer += dt;
          if (this.timer > 3.5) {
            this.state = 'patrol';
            this.suspicion = 0;
            this.patrolDir = Math.abs(this.cx - this.minX) > Math.abs(this.cx - this.maxX) ? -1 : 1;
          }
        }
        break;
    }

    // Alacsony átjáró (pl. pad ülőlapja) – lelapulva, lassabban bújik át alatta.
    const g = w.level.groundY;
    this.duck = w.solids.some(
      (s) => s.kind !== 'ground' && s.y + s.h < g - 5 && s.y + s.h > g - this.h - 6 && s.x < this.x + this.w - 2 && s.x + s.w > this.x + 2,
    );
    if (this.duck) speed *= 0.6;

    const dx = goal - this.cx;
    if (speed > 0 && Math.abs(dx) > 3) {
      this.vx = Math.sign(dx) * speed;
      this.facing = dx < 0 ? -1 : 1;
    } else {
      this.vx = 0;
    }
    // Földön álló tárgyon (láda, kuka) nem megy át: megáll előtte.
    const blockedAt = (x: number) =>
      w.solids.some((s) => s.kind !== 'ground' && !s.oneWay && s.y + s.h >= g - 1 && s.x < x + this.w - 14 && s.x + s.w > x + 14);
    const nx = this.x + this.vx * dt;
    this.blocked = this.vx !== 0 && blockedAt(nx) && !blockedAt(this.x);
    if (this.blocked) this.vx = 0;
    else this.x = nx;
    const lo = this.minX - 220;
    const hi = this.maxX + 220;
    if (this.cx < lo) this.x = lo - this.w / 2;
    if (this.cx > hi) this.x = hi - this.w / 2;

    // Csak az üldöző macska kap el; a gyanútlan, járőröző macska átléphet a sötétben lapuló egéren.
    if (this.state === 'chase' && !p.hidden && !p.dead && rectsOverlap({ x: this.x + 12, y: this.y + this.h - 40, w: this.w - 24, h: 40 }, p)) {
      w.kill('cat');
    }
  }
}

export type DogState = 'sleep' | 'waking' | 'investigate' | 'chase' | 'bark' | 'return';

export class Dog {
  readonly kind = 'dog';
  w = 120;
  h = 72;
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
  growlCd = 0;
  barkCount = 0;
  anim = 0;
  /** Szimatolás célpontja (pl. leesett cserép). */
  targetX = 0;
  noiseX = 0;
  /** Háta mögötti zaj gyűlik – ha sok, megfordul. */
  alert = 0;

  constructor(def: EnemyDef, groundY: number) {
    this.anchor = def.x;
    this.chain = def.chain ?? 230;
    this.x = def.x - this.w / 2;
    this.y = groundY - this.h;
  }

  get cx(): number { return this.x + this.w / 2; }

  private growl(w: World): void {
    if (this.growlCd > 0) return;
    this.growlCd = 3.5;
    w.emit({ type: 'growl', x: this.cx });
  }

  private bark(w: World): void {
    if (this.barkCd > 0) return;
    this.barkCd = 0.7;
    // minden harmadik "ugatás" helyett mély morgás – élethűbb ritmus
    if (++this.barkCount % 3 === 0) {
      this.barkCd = 1.2;
      this.growlCd = 0;
      this.growl(w);
      return;
    }
    w.emit({ type: 'bark', x: this.cx });
    // amount 0: a saját ugatása nem ébreszti/vonja el önmagát, de a macskák meghallják
    w.addNoise(this.cx, this.y + 20, 320, 0, true);
  }

  update(dt: number, w: World): void {
    this.anim += dt;
    this.barkCd -= dt;
    this.growlCd -= dt;
    this.alert = Math.max(0, this.alert - 0.5 * dt);
    const p = w.player;
    const lo = this.anchor - this.chain;
    const hi = this.anchor + this.chain;

    for (const n of w.noises) {
      const nd = dist(n.x, n.y, this.cx, this.y + 30);
      if (nd >= n.r || n.amount <= 0) continue;
      const k = 1 - (0.5 * nd) / n.r;
      if (this.state === 'sleep') this.wake += n.amount * w.diff.dogWake * k;
      if (n.impulse && this.state !== 'chase') {
        // hirtelen zaj (leeső cserép, nagy esés): odarohan megnézni
        this.state = 'investigate';
        this.targetX = clamp(n.x, lo, hi);
        this.noiseX = n.x;
        this.timer = 4.5;
        this.wake = 1;
        this.bark(w);
      } else if (!n.impulse && this.state !== 'sleep') {
        this.alert += n.amount * w.diff.dogWake * k;
        if (this.alert > 1.1) {
          this.alert = 0;
          this.facing = n.x < this.cx ? -1 : 1;
          this.growl(w);
        }
      }
    }

    // Látás: csak arra lát, amerre néz – közvetlen közelről viszont mindenképp kiszimatolja.
    const dxp = p.cx - this.cx;
    const dd = Math.abs(dxp);
    const ahead = Math.sign(dxp) === this.facing;
    // A kutya a földre figyel: a magasban (kerítés tetején) lévő egeret csak üldözés közben követi.
    const elevated = p.y + p.h < w.level.groundY - 60;
    const detect =
      !p.hidden && !p.dead && dd < this.chain + 200 && (!elevated || this.state === 'chase') &&
      (dd < 80 || (ahead && (w.visibility > 0.12 || dd < 130)));

    let goal = this.cx;
    let speed = 0;

    switch (this.state) {
      case 'sleep':
        this.wake = Math.max(0, this.wake - 0.06 * dt);
        // félálomban felmorog – figyelmeztetés a játékosnak
        if (this.wake > 0.55) this.growl(w);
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
      case 'investigate':
        goal = this.targetX;
        speed = w.diff.dogSpeed;
        if (Math.abs(this.cx - this.targetX) < 6) {
          speed = 0;
          this.timer -= dt;
          if (this.timer > 0.5 && Math.sin(this.anim * 2.3) > 0.6) this.bark(w);
        }
        if (detect) this.state = 'chase';
        else if (this.timer <= 0) this.state = 'return';
        break;
      case 'chase':
        if (detect) {
          this.lost = 0;
          goal = clamp(p.cx, lo, hi);
          speed = w.diff.dogSpeed;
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
      if (this.state === 'chase') this.facing = p.cx < this.cx ? -1 : 1;
      else if (this.state === 'investigate') this.facing = this.noiseX < this.cx ? -1 : this.noiseX > this.cx ? 1 : this.facing;
    }
    this.x += this.vx * dt;

    const awake = this.state === 'chase' || this.state === 'bark' || this.state === 'investigate';
    if (awake && !p.hidden && !p.dead && rectsOverlap({ x: this.x + 14, y: this.y + this.h - 48, w: this.w - 28, h: 48 }, p)) {
      w.kill('dog');
    }
  }
}
