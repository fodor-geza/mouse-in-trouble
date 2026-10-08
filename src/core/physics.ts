import { rectsOverlap } from './math';
import type { SolidDef } from './types';

export interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
}

/** Tengelyenkénti AABB mozgatás és ütközésfeloldás. Visszaadja, hogy most ért-e talajt. */
export function moveBody(b: Body, solids: SolidDef[], dt: number): boolean {
  const prevBottom = b.y + b.h;

  b.x += b.vx * dt;
  for (const s of solids) {
    if (s.oneWay || !rectsOverlap(b, s)) continue;
    if (b.vx > 0) b.x = s.x - b.w;
    else if (b.vx < 0) b.x = s.x + s.w;
    b.vx = 0;
  }

  const wasGround = b.onGround;
  b.onGround = false;
  b.y += b.vy * dt;
  for (const s of solids) {
    if (!rectsOverlap(b, s)) continue;
    if (s.oneWay) {
      if (b.vy >= 0 && prevBottom <= s.y + 0.5) {
        b.y = s.y - b.h;
        b.vy = 0;
        b.onGround = true;
      }
      continue;
    }
    if (b.vy > 0) {
      b.y = s.y - b.h;
      b.vy = 0;
      b.onGround = true;
    } else if (b.vy < 0) {
      b.y = s.y + s.h;
      b.vy = 0;
    }
  }
  // Talajon állva a gravitáció 0 sebességnél nem "nyom bele" – ellenőrizzük az alátámasztást.
  if (!b.onGround && b.vy === 0) {
    const probe = { x: b.x, y: b.y + 1, w: b.w, h: b.h };
    for (const s of solids) {
      if (rectsOverlap(probe, s) && (!s.oneWay || prevBottom <= s.y + 0.5)) {
        b.onGround = true;
        break;
      }
    }
  }
  return !wasGround && b.onGround;
}
