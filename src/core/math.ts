// Alap geometria – platformfüggetlen (Kotlin/Java alá 1:1-ben portolható).

export interface Vec { x: number; y: number; }
export interface Rect { x: number; y: number; w: number; h: number; }
export interface Segment { ax: number; ay: number; bx: number; by: number; }

export const TAU = Math.PI * 2;

export const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function pointInRect(px: number, py: number, r: Rect, pad = 0): boolean {
  return px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
}

export function rectSegments(r: Rect): Segment[] {
  const { x, y, w, h } = r;
  return [
    { ax: x, ay: y, bx: x + w, by: y },
    { ax: x + w, ay: y, bx: x + w, by: y + h },
    { ax: x + w, ay: y + h, bx: x, by: y + h },
    { ax: x, ay: y + h, bx: x, by: y },
  ];
}

/** Sugár (o + t*d) és szakasz metszése. Visszaadja t-t, vagy Infinity-t ha nincs metszés. */
export function raySegment(ox: number, oy: number, dx: number, dy: number, s: Segment): number {
  const sx = s.bx - s.ax;
  const sy = s.by - s.ay;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-9) return Infinity;
  const qx = s.ax - ox;
  const qy = s.ay - oy;
  const t = (qx * sy - qy * sx) / denom;
  const u = (qx * dy - qy * dx) / denom;
  if (t >= 0 && u >= 0 && u <= 1) return t;
  return Infinity;
}

/** Igaz, ha az A→B szakaszt bármelyik takaró szakasz elvágja. */
export function lineBlocked(ax: number, ay: number, bx: number, by: number, segs: Segment[]): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  for (const s of segs) {
    if (raySegment(ax, ay, dx, dy, s) < 0.999) return true;
  }
  return false;
}

export function normAngle(a: number): number {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

/** Determinisztikus véletlen (pályagenerálás, háttér) – azonos seed azonos eredmény minden platformon. */
export function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
