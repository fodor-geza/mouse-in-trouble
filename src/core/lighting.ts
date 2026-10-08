// Fény és árnyék: látótér-poligon (2D raycast) és fényerő-mintavétel.
// A renderer a poligont rajzolja, a játéklogika a fényerőt használja a rejtőzködéshez.
import { clamp, lineBlocked, normAngle, raySegment, TAU, type Segment, type Vec } from './math';
import type { LightDef, LightKind } from './types';

export interface Light {
  id: string;
  kind: LightKind;
  x: number;
  y: number;
  radius: number;
  /** radián */
  dir: number;
  /** radián, teljes kúpszög */
  spread: number;
  intensity: number;
  color: string;
  on: boolean;
  flicker: boolean;
  /** Aktuális erősség (villogással, ki/be kapcsolással együtt). */
  power: number;
}

export function lightFromDef(d: LightDef): Light {
  return {
    id: d.id,
    kind: d.kind,
    x: d.x,
    y: d.y,
    radius: d.radius,
    dir: (d.dir * Math.PI) / 180,
    spread: (d.spread * Math.PI) / 180,
    intensity: d.intensity,
    color: d.color,
    on: d.on ?? true,
    flicker: d.flicker ?? false,
    power: d.on === false ? 0 : d.intensity,
  };
}

const isFull = (l: Light) => l.spread >= TAU - 1e-3;

/** Hibás neonlámpa-szerű villogás: néha rövid időre szinte kialszik. */
export function flickerFactor(t: number): number {
  const f = Math.sin(t * 13.1) + Math.sin(t * 7.3 + 1) + Math.sin(t * 2.1);
  if (f > 2.2) return 0.12;
  return 0.94 + 0.06 * Math.sin(t * 40);
}

/**
 * Megvilágított terület poligonja: sugarak a takarók sarkaira (+ kúp mintavétel).
 * A fényforrás körüli négyzet a határ; a radiális színátmenet úgyis elhalványul r-nél.
 */
export function computeLightPolygon(light: Light, segments: Segment[]): Vec[] {
  const r = light.radius;
  const lx = light.x;
  const ly = light.y;
  const segs: Segment[] = [];
  for (const s of segments) {
    if (Math.max(s.ax, s.bx) < lx - r || Math.min(s.ax, s.bx) > lx + r) continue;
    if (Math.max(s.ay, s.by) < ly - r || Math.min(s.ay, s.by) > ly + r) continue;
    segs.push(s);
  }
  const x0 = lx - r, y0 = ly - r, x1 = lx + r, y1 = ly + r;
  segs.push(
    { ax: x0, ay: y0, bx: x1, by: y0 },
    { ax: x1, ay: y0, bx: x1, by: y1 },
    { ax: x1, ay: y1, bx: x0, by: y1 },
    { ax: x0, ay: y1, bx: x0, by: y0 },
  );

  const full = isFull(light);
  const half = light.spread / 2;
  const angles: number[] = [];
  const add = (a: number) => {
    if (!full) {
      const d = normAngle(a - light.dir);
      if (d < -half || d > half) return;
    }
    angles.push(a);
  };
  for (const s of segs) {
    const a1 = Math.atan2(s.ay - ly, s.ax - lx);
    const a2 = Math.atan2(s.by - ly, s.bx - lx);
    add(a1 - 0.0004); add(a1); add(a1 + 0.0004);
    add(a2 - 0.0004); add(a2); add(a2 + 0.0004);
  }
  const steps = full ? 64 : 28;
  for (let i = 0; i <= steps; i++) {
    angles.push(full ? (i / steps) * TAU : light.dir - half + (light.spread * i) / steps);
  }
  const rel = (a: number) => normAngle(full ? a : a - light.dir);
  angles.sort((a, b) => rel(a) - rel(b));

  const pts: Vec[] = [];
  if (!full) pts.push({ x: lx, y: ly });
  for (const a of angles) {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let best = Infinity;
    for (const s of segs) {
      const t = raySegment(lx, ly, dx, dy, s);
      if (t < best) best = t;
    }
    if (best === Infinity) best = r;
    // A takaró tárgy fény felőli peremét is megvilágítjuk (pár pixel "rim light").
    const len = best < r * 0.999 ? Math.min(best + 5, r) : best;
    pts.push({ x: lx + dx * len, y: ly + dy * len });
  }
  return pts;
}

/** Egy pont megvilágítottsága 0..1 (ambient + minden látható fényforrás). */
export function lightAt(px: number, py: number, lights: Light[], segs: Segment[], ambient: number): number {
  let sum = ambient;
  for (const l of lights) {
    if (l.power <= 0.01) continue;
    const dx = px - l.x;
    const dy = py - l.y;
    const d = Math.hypot(dx, dy);
    if (d > l.radius) continue;
    let cone = 1;
    if (!isFull(l)) {
      const off = Math.abs(normAngle(Math.atan2(dy, dx) - l.dir));
      const half = l.spread / 2;
      if (off > half) continue;
      cone = clamp((half - off) / (half * 0.25), 0, 1);
    }
    if (lineBlocked(l.x, l.y, px, py, segs)) continue;
    sum += l.power * Math.pow(1 - d / l.radius, 0.7) * cone * 1.3;
  }
  return clamp(sum, 0, 1);
}
