import type { Body } from './physics';
import type { CaughtBy } from './events';
import type { HidingSpotDef } from './types';

export const PLAYER = {
  w: 34,
  h: 20,
  run: 175,
  sneak: 80,
  accelGround: 1800,
  accelAir: 1000,
  gravity: 1900,
  jumpV: 640,
  coyote: 0.1,
  buffer: 0.12,
  /** Ennyi távolságból tud tárgyakkal interakcióba lépni (point & click). */
  reach: 100,
};

export interface AutoTarget {
  x: number;
  interactId?: string;
  hideIndex?: number;
}

export class Player implements Body {
  x: number;
  y: number;
  w = PLAYER.w;
  h = PLAYER.h;
  vx = 0;
  vy = 0;
  onGround = false;
  facing: 1 | -1 = 1;

  sneaking = false;
  hidden = false;
  hiddenIn: HidingSpotDef | null = null;

  coyote = 0;
  jumpBuffer = 0;
  airTime = 0;
  walkPhase = 0;
  autoTarget: AutoTarget | null = null;
  stuckTime = 0;

  /** 0..1 – mennyi zajt csap most (HUD-hoz). */
  noise = 0;
  dead = false;
  deathTimer = 0;
  deathCause: CaughtBy | null = null;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  get cx(): number { return this.x + this.w / 2; }
  get cy(): number { return this.y + this.h / 2; }
}
