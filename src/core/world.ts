// A játékvilág állapota és szimulációja. Nem használ DOM-ot – a renderer csak olvassa.
import { Camera } from './camera';
import { DIFFICULTIES, DIFFICULTY, type Difficulty } from './difficulty';
import { Owl, Pigeon } from './creatures';
import { Cat, Dog } from './enemies';
import type { CaughtBy, GameEvent } from './events';
import type { InputState } from './input';
import { flickerFactor, lightAt, lightFromDef, type Light } from './lighting';
import { clamp, dist, mulberry32, pointInRect, rectSegments, rectsOverlap, type Segment } from './math';
import { moveBody, type Body } from './physics';
import { Player, PLAYER } from './player';
import type { HidingSpotDef, InteractableDef, InteractKind, LevelDef, RoadDef, SolidDef } from './types';

export const VIEW_W = 960;
export const VIEW_H = 540;

export interface Noise {
  x: number;
  y: number;
  r: number;
  amount: number;
  /** Egyszeri, hirtelen zaj (pl. leeső konzerv) – a macska odamegy megnézni. */
  impulse: boolean;
}

export interface Pickup { x: number; y: number; w: number; h: number; taken: boolean; kind: string; }

export interface Interactable extends Body {
  def: InteractableDef;
  id: string;
  kind: InteractKind;
  used: boolean;
  falling: boolean;
  rot: number;
}

export interface RoadState { def: RoadDef; timer: number; stopTimer: number; stopTotal: number; warn: number; }

export interface Car {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  color: string;
  light: Light;
  wheel: number;
  honked: boolean;
  /** Ennél az x-nél tűnik el (az út bal vége). */
  endX: number;
  /** Az úttest két vége: csak ezen belül veszélyes (az oszlopok mögött nem). */
  roadX: number;
  roadEnd: number;
}

export type GameStatus = 'playing' | 'dying' | 'won' | 'gameOver';

const INTERACT_SIZE: Record<InteractKind, [number, number]> = {
  can: [14, 20],
  flowerpot: [16, 18],
  switch: [24, 34],
  crossButton: [16, 22],
};

const CAR_COLORS = ['#b8352f', '#2f6db8', '#d9a520', '#3f8f4f', '#7d4fb0', '#cfd3d8'];

export class World {
  readonly level: LevelDef;
  status: GameStatus = 'playing';
  readonly player: Player;
  cats: Cat[] = [];
  dogs: Dog[] = [];
  pigeons: Pigeon[] = [];
  owls: Owl[] = [];
  /** Egérfogók: sprung = már lecsapott (ártalmatlan). */
  traps: { x: number; y: number; w: number; h: number; sprung: boolean }[] = [];
  cars: Car[] = [];
  readonly roads: RoadState[];
  readonly lights: Light[];
  readonly interactables: Interactable[];
  readonly pickups: Pickup[];
  readonly hidingSpots: HidingSpotDef[];
  readonly solids: SolidDef[];
  /** Statikus takarók szakaszai (árnyékvetés, látás). */
  readonly segs: Segment[];
  noises: Noise[] = [];
  private nextNoises: Noise[] = [];
  events: GameEvent[] = [];

  lives: number;
  cheese = 0;
  readonly totalCheese: number;
  time = 0;
  checkpoint: number;
  readonly camera = new Camera(VIEW_W, VIEW_H);
  lightLevel = 0;
  visibility = 0;
  hint: string | null = null;
  readonly rand: () => number;
  private splashCd = 0;

  readonly diff: Difficulty;

  constructor(level: LevelDef, diff: Difficulty = DIFFICULTY.normal, seed = 1234) {
    this.level = level;
    this.diff = diff;
    this.lives = diff.lives;
    this.rand = mulberry32(seed);
    this.solids = level.solids;
    this.segs = level.solids.filter((s) => s.occluder).flatMap((s) => rectSegments(s));
    this.lights = level.lights.map(lightFromDef);
    this.hidingSpots = level.hidingSpots;
    this.pickups = level.pickups.map((p) => ({ x: p.x - 9, y: p.y - 7, w: 18, h: 14, taken: false, kind: p.kind }));
    this.totalCheese = this.pickups.length;
    this.interactables = level.interactables.map((d) => {
      const [w, h] = INTERACT_SIZE[d.kind];
      return { def: d, id: d.id, kind: d.kind, x: d.x, y: d.y, w, h, vx: 0, vy: 0, onGround: true, used: false, falling: false, rot: 0 };
    });
    this.roads = level.roads.map((def) => ({ def, timer: 1, stopTimer: 0, stopTotal: 0, warn: 0 }));
    this.checkpoint = level.spawn.x;
    this.traps = (level.traps ?? []).map((t) => ({ x: t.x, y: t.y - 9, w: 30, h: 9, sprung: false }));
    this.player = new Player(level.spawn.x, level.spawn.y);
    this.spawnEnemies();
    this.camera.snap(this.player.cx, level.width);
  }

  // ---------- segédfüggvények (az ellenfelek is használják) ----------

  emit(e: GameEvent): void {
    this.events.push(e);
  }

  addNoise(x: number, y: number, r: number, amount: number, impulse: boolean): void {
    this.nextNoises.push({ x, y, r, amount, impulse });
    if (impulse) this.emit({ type: 'noise', x, y, r });
  }

  kill(by: CaughtBy): void {
    const p = this.player;
    if (p.dead || this.status !== 'playing') return;
    p.dead = true;
    p.deathCause = by;
    p.deathTimer = 1.6;
    p.vx = 0;
    p.autoTarget = null;
    this.status = 'dying';
    this.emit({ type: 'caught', by });
  }

  allLights(): Light[] {
    return this.cars.length ? [...this.lights, ...this.cars.map((c) => c.light)] : this.lights;
  }

  /** Pop: a platformréteg minden képkocka után kiveszi az eseményeket. */
  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  inReach(it: Interactable): boolean {
    const p = this.player;
    return dist(p.cx, p.cy, it.x + it.w / 2, it.y + it.h / 2) <= PLAYER.reach;
  }

  isUsable(it: Interactable): boolean {
    if (it.kind === 'can' || it.kind === 'flowerpot') return !it.used;
    if (it.kind === 'crossButton') {
      const road = this.roads.find((r) => r.def.id === it.def.target);
      return !!road && road.stopTimer <= 0;
    }
    return true;
  }

  roadStopped(id: string | undefined): boolean {
    const r = this.roads.find((x) => x.def.id === id);
    return !!r && r.stopTimer > 0;
  }

  // ---------- életciklus ----------

  private spawnEnemies(): void {
    const g = this.level.groundY;
    const rank = DIFFICULTIES.indexOf(this.diff.id);
    const active = this.level.enemies.filter((e) => !e.minDifficulty || DIFFICULTIES.indexOf(e.minDifficulty) <= rank);
    this.cats = active.filter((e) => e.kind === 'cat').map((e) => new Cat(e, g));
    this.dogs = active.filter((e) => e.kind === 'dog').map((e) => new Dog(e, g));
    this.pigeons = (this.level.pigeons ?? []).map((d, i) => new Pigeon(d, i));
    this.owls = (this.level.owls ?? []).map((d) => new Owl(d));
  }

  private respawn(): void {
    const p = this.player;
    p.x = this.checkpoint;
    p.y = this.level.groundY - p.h - 2;
    p.vx = p.vy = 0;
    p.dead = false;
    p.deathCause = null;
    p.hidden = false;
    p.hiddenIn = null;
    p.autoTarget = null;
    this.spawnEnemies();
    for (const tr of this.traps) tr.sprung = false;
    this.cars = [];
    for (const r of this.roads) {
      r.timer = 1.5;
      r.stopTimer = 0;
    }
    this.noises = [];
    this.nextNoises = [];
    this.status = 'playing';
    this.camera.snap(p.cx, this.level.width);
    this.emit({ type: 'respawn' });
  }

  // ---------- fő frissítés ----------

  update(dt: number, input: InputState): void {
    this.time += dt;
    this.noises = this.nextNoises;
    this.nextNoises = [];

    for (const l of this.lights) l.power = l.on ? l.intensity * (l.flicker ? flickerFactor(this.time) : 1) : 0;

    if (this.status === 'won' || this.status === 'gameOver') return;

    if (this.status === 'dying') {
      const p = this.player;
      p.deathTimer -= dt;
      this.updateRoads(dt);
      if (p.deathTimer <= 0) {
        this.lives--;
        if (this.lives <= 0) {
          this.status = 'gameOver';
          this.emit({ type: 'gameOver' });
        } else {
          this.respawn();
        }
      }
      return;
    }

    this.updatePlayer(dt, input);
    const p = this.player;
    this.lightLevel = lightAt(p.cx, p.cy, this.allLights(), this.segs, this.level.ambient);
    this.visibility = p.hidden ? 0 : this.lightLevel * (p.sneaking ? 0.7 : 1);

    this.updateInteractables(dt);
    this.updateRoads(dt);
    for (const c of this.cats) c.update(dt, this);
    for (const d of this.dogs) d.update(dt, this);
    for (const pg of this.pigeons) pg.update(dt, this);
    for (const o of this.owls) o.update(dt, this);
    this.updateHazards();

    this.hint = null;
    for (const h of this.level.hints) {
      if (p.cx >= h.x && p.cx <= h.x + h.w) {
        this.hint = h.key;
        break;
      }
    }

    this.camera.follow(p.cx + p.facing * 60, this.level.width, dt);
  }

  // ---------- játékos ----------

  private handleClick(x: number, y: number): void {
    const p = this.player;
    for (const it of this.interactables) {
      if (this.isUsable(it) && pointInRect(x, y, it, 22)) {
        p.autoTarget = { x: it.x + it.w / 2, interactId: it.id };
        return;
      }
    }
    for (let i = 0; i < this.hidingSpots.length; i++) {
      const s = this.hidingSpots[i];
      if (pointInRect(x, y, s, 14)) {
        p.autoTarget = { x: s.x + s.w / 2, hideIndex: i };
        return;
      }
    }
    p.autoTarget = { x };
  }

  /** Billentyűs használat: a legközelebbi, elérhető tárgy. */
  private useNearest(): void {
    const p = this.player;
    let best: Interactable | null = null;
    let bestD = Infinity;
    for (const it of this.interactables) {
      if (!this.isUsable(it) || !this.inReach(it)) continue;
      const d = dist(p.cx, p.cy, it.x + it.w / 2, it.y + it.h / 2);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    if (best) {
      p.autoTarget = null;
      this.interact(best);
    } else this.emit({ type: 'nothingToUse' });
  }

  private tryHide(): boolean {
    const p = this.player;
    if (!p.onGround) return false;
    for (const s of this.hidingSpots) {
      if (p.cx >= s.x - 6 && p.cx <= s.x + s.w + 6 && p.y + p.h >= s.y + s.h - 14) {
        p.hidden = true;
        p.hiddenIn = s;
        p.x = s.x + s.w / 2 - p.w / 2;
        p.vx = 0;
        p.autoTarget = null;
        this.emit({ type: 'hide' });
        return true;
      }
    }
    this.emit({ type: 'noHide' });
    return false;
  }

  private unhide(): void {
    const p = this.player;
    if (!p.hidden) return;
    p.hidden = false;
    p.hiddenIn = null;
    this.emit({ type: 'unhide' });
  }

  private interact(it: Interactable): void {
    switch (it.kind) {
      case 'can':
      case 'flowerpot':
        it.used = true;
        it.falling = true;
        it.onGround = false;
        it.vx = (it.def.dir ?? 1) * 140;
        it.vy = -150;
        this.emit({ type: 'push' });
        break;
      case 'switch': {
        const l = this.lights.find((x) => x.id === it.def.target);
        if (l) {
          l.on = !l.on;
          it.used = !l.on;
          this.emit({ type: 'switch', on: l.on, x: it.x + it.w / 2, y: it.y + it.h / 2 });
        }
        break;
      }
      case 'crossButton': {
        const road = this.roads.find((r) => r.def.id === it.def.target);
        if (road) {
          road.stopTimer = this.diff.crossTime;
          road.stopTotal = this.diff.crossTime;
          this.emit({ type: 'button' });
        }
        break;
      }
    }
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    const g = this.level.groundY;

    if (input.click) this.handleClick(input.click.x, input.click.y);
    if (input.usePressed && !p.hidden) this.useNearest();
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0 || input.jumpPressed) p.autoTarget = null;

    if (input.hidePressed) {
      if (p.hidden) this.unhide();
      else this.tryHide();
    }
    if (p.hidden) {
      const sameSpot = p.autoTarget?.hideIndex !== undefined && this.hidingSpots[p.autoTarget.hideIndex] === p.hiddenIn;
      if (sameSpot) p.autoTarget = null;
      if (dir !== 0 || input.jumpPressed || p.autoTarget) {
        this.unhide();
      } else {
        p.vx = 0;
        p.noise = 0;
        return;
      }
    }

    // Point & click: odasétál, majd interakció / elbújás.
    if (p.autoTarget && dir === 0) {
      const t = p.autoTarget;
      if (t.interactId) {
        const it = this.interactables.find((i) => i.id === t.interactId);
        if (!it || !this.isUsable(it)) p.autoTarget = null;
        else if (this.inReach(it)) {
          this.interact(it);
          p.autoTarget = null;
        } else {
          const dx = it.x + it.w / 2 - p.cx;
          if (Math.abs(dx) < 14) {
            this.emit({ type: 'tooFar' });
            p.autoTarget = null;
          } else dir = Math.sign(dx);
        }
      } else {
        const dx = t.x - p.cx;
        if (Math.abs(dx) < 6) {
          if (t.hideIndex !== undefined) this.tryHide();
          p.autoTarget = null;
        } else dir = Math.sign(dx);
      }
    }

    p.sneaking = input.sneak;
    const inPuddle = p.onGround && this.level.puddles.some((u) => p.cx > u.x && p.cx < u.x + u.w);
    let target = dir * (p.sneaking ? PLAYER.sneak : PLAYER.run);
    if (inPuddle) target *= 0.75;
    const accel = p.onGround ? PLAYER.accelGround : PLAYER.accelAir;
    if (p.vx < target) p.vx = Math.min(target, p.vx + accel * dt);
    else if (p.vx > target) p.vx = Math.max(target, p.vx - accel * dt);
    if (dir !== 0) p.facing = dir > 0 ? 1 : -1;

    // Ugrás (coyote time + input buffer + változó magasság)
    p.coyote = p.onGround ? PLAYER.coyote : p.coyote - dt;
    p.jumpBuffer = input.jumpPressed ? PLAYER.buffer : p.jumpBuffer - dt;
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      p.vy = -PLAYER.jumpV;
      p.jumpBuffer = 0;
      p.coyote = 0;
      p.onGround = false;
      this.emit({ type: 'jump' });
    }
    const gMul = p.vy < 0 && !input.jump && !p.autoTarget ? 2.4 : 1;
    p.vy = Math.min(p.vy + PLAYER.gravity * gMul * dt, 1100);

    const prevX = p.x;
    const landed = moveBody(p, this.solids, dt);
    p.x = clamp(p.x, 0, this.level.width - p.w);
    if (p.y > this.level.height) p.y = this.level.height;

    // Automatikus séta közben akadály (pl. láda): felugrik rá, ha nem megy, feladja.
    if (p.autoTarget && Math.abs(p.x - prevX) < 0.2) {
      p.stuckTime += dt;
      if (p.stuckTime > 0.08 && p.onGround) {
        p.vy = -PLAYER.jumpV;
        p.onGround = false;
        this.emit({ type: 'jump' });
      }
      if (p.stuckTime > 0.9) {
        p.autoTarget = null;
        p.stuckTime = 0;
      }
    } else if (p.onGround) p.stuckTime = 0;

    if (!p.onGround) p.airTime += dt;
    if (landed) {
      if (p.airTime > 0.3) {
        this.addNoise(p.cx, p.y + p.h, (p.sneaking ? 90 : 240) * this.diff.noise, 0.7, true);
        this.emit({ type: 'land' });
      }
      p.airTime = 0;
    }

    // Lépészaj
    const moving = p.onGround && Math.abs(p.vx) > 30;
    if (moving) {
      p.walkPhase += dt * Math.abs(p.vx) * 0.09;
      const nm = this.diff.noise;
      if (p.sneaking) this.addNoise(p.cx, p.cy, 65 * nm, 0.26 * nm * dt, false);
      else this.addNoise(p.cx, p.cy, 250 * nm, 1.2 * nm * dt, false);
    }
    p.noise = moving ? (p.sneaking ? 0.2 : 0.75) : 0;

    // Pocsolya: futva csobban, lopakodva csendes.
    this.splashCd -= dt;
    if (inPuddle && Math.abs(p.vx) > 100 && this.splashCd <= 0) {
      this.splashCd = 0.35;
      this.addNoise(p.cx, p.y + p.h, 380, 0.8, true);
      this.emit({ type: 'splash', x: p.cx, y: p.y + p.h });
    }
    if (inPuddle && Math.abs(p.vx) > 100) p.noise = 1;

    for (const pk of this.pickups) {
      if (!pk.taken && rectsOverlap(pk, p)) {
        pk.taken = true;
        this.cheese++;
        this.emit({ type: 'collect', x: pk.x + pk.w / 2, y: pk.y });
      }
    }

    let reached = this.checkpoint;
    for (const cp of this.level.checkpoints) if (p.cx > cp && cp > reached) reached = cp;
    if (reached > this.checkpoint) {
      this.checkpoint = reached;
      this.emit({ type: 'checkpoint' });
    }

    if (rectsOverlap(p, this.level.goal)) {
      this.status = 'won';
      this.emit({ type: 'win' });
    }
  }

  // ---------- csapdák, víz ----------

  private updateHazards(): void {
    const p = this.player;
    if (p.dead || p.hidden) return;
    for (const tr of this.traps) {
      // rálépni halálos – de csak ha ráérkezik/rajta áll (átugorva nem)
      if (!tr.sprung && p.onGround && rectsOverlap({ x: tr.x + 4, y: tr.y - 2, w: tr.w - 8, h: tr.h + 2 }, p)) {
        tr.sprung = true;
        this.emit({ type: 'trapSnap', x: tr.x + tr.w / 2, y: tr.y });
        this.kill('trap');
        return;
      }
    }
    for (const wa of this.level.water ?? []) {
      if (p.cx > wa.x && p.cx < wa.x + wa.w && p.y + p.h > this.level.groundY + 10) {
        this.emit({ type: 'splash', x: p.cx, y: this.level.groundY + 10 });
        this.kill('water');
        return;
      }
    }
  }

  // ---------- tárgyak, utak ----------

  private updateInteractables(dt: number): void {
    for (const it of this.interactables) {
      if (!it.falling) continue;
      it.vy += PLAYER.gravity * dt;
      it.rot += it.vx * dt * 0.05;
      const landed = moveBody(it, this.solids, dt);
      // keskeny párkányon / kerítés tetején tovább gurul, csak a végén esik le
      const support = landed ? this.solids.find((s) => rectsOverlap({ x: it.x, y: it.y + 1, w: it.w, h: it.h }, s)) : undefined;
      if (landed && support?.oneWay) continue;
      if (landed) {
        it.falling = false;
        it.vx = 0;
        it.rot = it.kind === 'flowerpot' ? 0 : Math.PI / 2;
        this.addNoise(it.x + it.w / 2, it.y + it.h, 480, 1.2, true);
        for (const tr of this.traps) {
          if (!tr.sprung && rectsOverlap({ x: it.x - 6, y: it.y, w: it.w + 12, h: it.h + 4 }, tr)) {
            tr.sprung = true;
            this.emit({ type: 'trapSnap', x: tr.x + tr.w / 2, y: tr.y });
          }
        }
        this.emit({ type: 'canDrop', x: it.x + it.w / 2, y: it.y + it.h, material: it.kind === 'flowerpot' ? 'clay' : 'metal' });
      }
    }
  }

  private updateRoads(dt: number): void {
    const g = this.level.groundY;
    for (const r of this.roads) {
      if (r.stopTimer > 0) {
        r.stopTimer -= dt;
        // zöld után türelmi idő, mielőtt az első autó elindul (a figyelmeztető fénnyel együtt)
        if (r.stopTimer <= 0) r.timer = Math.max(r.timer, this.diff.crossGrace + 0.9);
      }
      r.timer -= dt;
      r.warn = r.stopTimer <= 0 && r.timer < 0.9 ? 1 - r.timer / 0.9 : 0;
      if (r.timer <= 0) {
        if (r.stopTimer > 0) r.timer = 0.5;
        else {
          const x = r.def.x + r.def.w;
          const car: Car = {
            x,
            y: g - 60,
            w: 170,
            h: 60,
            vx: -r.def.speed * this.diff.carSpeed,
            color: CAR_COLORS[Math.floor(this.rand() * CAR_COLORS.length)],
            wheel: 0,
            honked: false,
            endX: r.def.x - 175,
            roadX: r.def.x,
            roadEnd: r.def.x + r.def.w,
            light: {
              id: 'car', kind: 'car', x, y: g - 30, radius: 380, dir: Math.PI, spread: 0.55,
              intensity: 0.9, color: '#fff3c8', on: true, flicker: false, power: 0.9,
            },
          };
          this.cars.push(car);
          r.timer = r.def.interval * this.diff.carInterval * (0.75 + this.rand() * 0.5);
          this.emit({ type: 'carSpawn' });
        }
      }
    }

    const p = this.player;
    for (const c of this.cars) {
      c.x += c.vx * dt;
      c.wheel += (c.vx * dt) / 12;
      c.light.x = c.x + 2;
      if (!c.honked && !p.hidden && !p.dead && p.cx < c.x && c.x - p.cx < 320 && p.y + p.h > g - 10) {
        c.honked = true;
        this.emit({ type: 'horn' });
      }
      const hx0 = Math.max(c.x + 8, c.roadX);
      const hx1 = Math.min(c.x + c.w - 8, c.roadEnd);
      if (hx1 > hx0 && !p.hidden && !p.dead && rectsOverlap({ x: hx0, y: c.y + 10, w: hx1 - hx0, h: c.h - 10 }, p)) {
        this.kill('car');
      }
    }
    this.cars = this.cars.filter((c) => c.x > c.endX);
  }
}
