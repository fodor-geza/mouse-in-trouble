// Élethű(bb) karakterek procedurálisan: anatómiai sziluett, ízületes lábak (2 csontos IK),
// járásciklus, szőrtextúra, árnyalás. Minden karakter lokális koordinátában rajzolódik:
// origó = talppont közepe, +x = előre (a facing tükröz), +y = lefelé.
import type { Cat, Dog } from '../../../core/enemies';
import { mulberry32 } from '../../../core/math';
import type { Player } from '../../../core/player';

type Ctx = CanvasRenderingContext2D;
interface P { x: number; y: number; }

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

// ------------------------------------------------------------------ segédek

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
}

/** Kúpos henger két kör között (végtagok, farok szegmensei). */
function capsule(ctx: Ctx, ax: number, ay: number, ar: number, bx: number, by: number, br: number): void {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / d;
  const ny = dx / d;
  ctx.beginPath();
  ctx.moveTo(ax + nx * ar, ay + ny * ar);
  ctx.lineTo(bx + nx * br, by + ny * br);
  ctx.lineTo(bx - nx * br, by - ny * br);
  ctx.lineTo(ax - nx * ar, ay - ny * ar);
  ctx.closePath();
  ctx.moveTo(ax + ar, ay);
  ctx.arc(ax, ay, ar, 0, TAU);
  ctx.moveTo(bx + br, by);
  ctx.arc(bx, by, br, 0, TAU);
  ctx.fill();
}

/** Két csontos inverz kinematika: a középső ízület helye (bendBack: hátrafelé hajlik). */
function ik(h: P, f: P, l1: number, l2: number, bendBack: boolean): P {
  const dx = f.x - h.x;
  const dy = f.y - h.y;
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const k1 = { x: h.x + Math.cos(base + a) * l1, y: h.y + Math.sin(base + a) * l1 };
  const k2 = { x: h.x + Math.cos(base - a) * l1, y: h.y + Math.sin(base - a) * l1 };
  return bendBack ? (k1.x < k2.x ? k1 : k2) : (k1.x > k2.x ? k1 : k2);
}

/** Lépésciklus: a talp előre-hátra mozog, lendítéskor felemelkedik. */
function gait(phase: number, stride: number, lift: number, moving: boolean): P {
  if (!moving) return { x: 0, y: 0 };
  return { x: Math.sin(phase) * stride, y: -Math.max(0, Math.cos(phase)) * lift };
}

// előre generált szőrszálak (determinisztikus, nem villódzik)
const FUR = (() => {
  const r = mulberry32(42);
  return Array.from({ length: 140 }, () => ({ x: r(), y: r(), l: 0.6 + r() * 0.8, a: (r() - 0.5) * 0.5, dark: r() < 0.55 }));
})();

function furStrokes(ctx: Ctx, x0: number, y0: number, w: number, h: number, len: number, angle: number, dark: string, light: string, count = FUR.length): void {
  ctx.lineWidth = 0.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const f = FUR[i];
    const x = x0 + f.x * w;
    const y = y0 + f.y * h;
    const a = angle + f.a;
    ctx.strokeStyle = f.dark ? dark : light;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len * f.l, y + Math.sin(a) * len * f.l);
    ctx.stroke();
  }
}

function tailPoints(base: P, n: number, len: number, angleAt: (u: number) => number): P[] {
  const pts: P[] = [base];
  let x = base.x;
  let y = base.y;
  const step = len / n;
  for (let i = 1; i <= n; i++) {
    const a = angleAt(i / n);
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
    pts.push({ x, y });
  }
  return pts;
}

function star(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

// ================================================================== EGÉR (házi egér)

const MOUSE = {
  furTop: '#a29386',
  furMid: '#7a6c62',
  furLow: '#574b44',
  belly: '#c9bdb0',
  skin: '#d6a19c',
  skinDark: '#b4837f',
  ear: '#a58c85',
  earInner: '#dca1a0',
};

export function drawMouse(ctx: Ctx, p: Player, t: number, emissive = false): void {
  if (p.hidden) {
    if (emissive) drawPeekingEyes(ctx, p, t);
    return;
  }
  const flat = p.dead && p.deathCause === 'car';
  const moving = p.onGround && Math.abs(p.vx) > 15 && !p.dead;
  const air = !p.onGround && !p.dead;
  const sneak = p.sneaking && !air;
  const ph = p.walkPhase * 1.3;
  const b = moving ? -Math.abs(Math.sin(ph)) * 1.4 : Math.sin(t * 2.4) * 0.35; // futás-bólintás / légzés
  const h = b + (sneak ? 2.2 : 0) + (air ? -1 : 0);

  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h);
  if (flat) ctx.scale(1.6, 0.25);
  ctx.scale(p.facing, 1);
  if (sneak) ctx.scale(1.08, 0.84);
  if (air) ctx.scale(p.vy < 0 ? 0.94 : 1.04, p.vy < 0 ? 1.08 : 0.96);

  const eye = { x: 16.2, y: -10.6 + h };
  if (emissive) {
    if (!p.dead) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ell(ctx, eye.x + 0.7, eye.y - 0.8, 0.75, 0.75);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // talajárnyék
  if (p.onGround) {
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 20);
    g.addColorStop(0, 'rgba(0,0,0,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ell(ctx, 0, 0, 20, 2.6);
    ctx.fill();
  }

  // --- farok: hosszú, csupasz, elvékonyodó
  const tail = tailPoints({ x: -16.5, y: -5.5 + b }, 16, 38, (u) => {
    if (air) return Math.PI - 0.35 - u * 0.6;
    if (sneak) return Math.PI + 0.05 + Math.sin(t * 2 + u * 4) * 0.08;
    return Math.PI + 0.25 - u * 0.5 + Math.sin(t * 3 + u * 5 + ph * 0.4) * 0.22 * u;
  });
  for (let i = 0; i < tail.length - 1; i++) {
    const u = i / (tail.length - 1);
    ctx.fillStyle = u < 0.08 ? MOUSE.furMid : i % 2 ? '#c69b95' : '#bd918b';
    capsule(ctx, tail[i].x, tail[i].y, 1.7 * (1 - u) + 0.35, tail[i + 1].x, tail[i + 1].y, 1.7 * (1 - u - 1 / 16) + 0.35);
  }

  // --- túloldali lábak (sötétebbek)
  const hindF = air ? { x: -2, y: -2 } : gait(ph + Math.PI, 4, 2.5, moving);
  const frontF = air ? { x: 3, y: -3 } : gait(ph, 3.5, 2.2, moving);
  ctx.fillStyle = MOUSE.skinDark;
  capsule(ctx, -11 + hindF.x, -1.2 + hindF.y, 1.3, -4.5 + hindF.x, -0.6 + hindF.y, 0.9);
  capsule(ctx, 8, -5 + b, 1.3, 10.5 + frontF.x, -0.6 + frontF.y, 0.9);

  // --- test
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(-17, -5 + b);
    ctx.bezierCurveTo(-19.5, -13 + b, -10, -19.5 + b, 0, -17.2 + b);
    ctx.bezierCurveTo(8, -16 + b, 12.5, -11 + b, 11, -4.8 + b);
    ctx.bezierCurveTo(6, -1.3 + b, -9, -1.3 + b, -17, -5 + b);
    ctx.closePath();
  };
  const fur = ctx.createLinearGradient(0, -19 + b, 0, -1 + b);
  fur.addColorStop(0, MOUSE.furTop);
  fur.addColorStop(0.45, MOUSE.furMid);
  fur.addColorStop(0.8, MOUSE.furLow);
  fur.addColorStop(1, MOUSE.belly);
  ctx.fillStyle = fur;
  bodyPath();
  ctx.fill();
  ctx.save();
  bodyPath();
  ctx.clip();
  furStrokes(ctx, -19, -19 + b, 31, 17, 2.4, Math.PI - 0.35, 'rgba(50,40,35,0.35)', 'rgba(200,185,170,0.25)', 90);
  // has
  ctx.fillStyle = 'rgba(205,193,180,0.75)';
  ell(ctx, -1, -2 + b, 12, 3);
  ctx.fill();
  // comb (izmos hátsó láb a bundán belül)
  ctx.fillStyle = 'rgba(70,58,52,0.35)';
  ell(ctx, -10.5, -6.5 + b, 6, 5);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,22,18,0.35)';
  ctx.lineWidth = 0.6;
  bodyPath();
  ctx.stroke();

  // --- közeli lábak
  const hindN = air ? { x: -1, y: -2.5 } : gait(ph, 4, 2.5, moving);
  const frontN = air ? { x: 4, y: -3.5 } : gait(ph + Math.PI, 3.5, 2.2, moving);
  ctx.fillStyle = MOUSE.skin;
  capsule(ctx, -12 + hindN.x, -1 + hindN.y, 1.4, -4 + hindN.x, -0.5 + hindN.y, 1);
  for (let k = 0; k < 3; k++) {
    ell(ctx, -3.6 + hindN.x + k * 0.3, -0.4 + hindN.y - k * 0.4 + 0.4, 0.7, 0.55);
    ctx.fill();
  }
  ctx.fillStyle = MOUSE.furMid;
  capsule(ctx, 8.5, -6 + b, 2, 10 + frontN.x * 0.5, -3 + frontN.y * 0.5, 1.4);
  ctx.fillStyle = MOUSE.skin;
  capsule(ctx, 10 + frontN.x * 0.5, -3 + frontN.y * 0.5, 1.2, 11.5 + frontN.x, -0.5 + frontN.y, 0.9);

  // --- túloldali fül (a fej mögött)
  const earRot = sneak ? -0.9 : -0.25 + Math.sin(t * 1.7) * 0.05;
  ctx.fillStyle = '#8b746e';
  ell(ctx, 7.5, -16 + h, 4.6, 5.6, earRot - 0.2);
  ctx.fill();

  // --- fej: hegyes orr, kerek koponya
  const headPath = () => {
    ctx.beginPath();
    ctx.moveTo(4.5, -12 + h);
    ctx.bezierCurveTo(8.5, -17.2 + h, 16, -15.8 + h, 20, -11.2 + h);
    ctx.bezierCurveTo(22.5, -9.2 + h, 25.5, -8.4 + h, 25.9, -7.1 + h);
    ctx.bezierCurveTo(25.6, -5.6 + h, 22, -4.3 + h, 18, -4.4 + h);
    ctx.bezierCurveTo(13, -4.2 + h, 8, -4.6 + h, 4.5, -6.2 + h);
    ctx.closePath();
  };
  const hg = ctx.createLinearGradient(0, -16 + h, 0, -4 + h);
  hg.addColorStop(0, MOUSE.furTop);
  hg.addColorStop(0.6, MOUSE.furMid);
  hg.addColorStop(1, '#a8998c');
  ctx.fillStyle = hg;
  headPath();
  ctx.fill();
  ctx.save();
  headPath();
  ctx.clip();
  furStrokes(ctx, 4, -17 + h, 22, 13, 1.8, Math.PI - 0.15, 'rgba(50,40,35,0.3)', 'rgba(210,195,180,0.25)', 50);
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,22,18,0.3)';
  ctx.lineWidth = 0.5;
  headPath();
  ctx.stroke();

  // --- közeli fül: vékony, áttetsző, rózsaszín belsővel
  ctx.save();
  ctx.translate(10.5, -16.2 + h);
  ctx.rotate(earRot);
  const es = sneak ? 0.8 : 1;
  ctx.fillStyle = MOUSE.ear;
  ell(ctx, 0, 0, 5.6 * es, 6.6 * es);
  ctx.fill();
  const eg = ctx.createRadialGradient(0.5, 0.8, 0.5, 0.5, 0.8, 5);
  eg.addColorStop(0, '#f0b5b2');
  eg.addColorStop(1, '#c28783');
  ctx.fillStyle = eg;
  ell(ctx, 0.5, 0.7, 3.9 * es, 4.9 * es);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,220,0.35)';
  ctx.lineWidth = 0.5;
  ell(ctx, 0, 0, 5.6 * es, 6.6 * es);
  ctx.stroke();
  ctx.restore();

  // --- szem: nagy, fekete, fényes "gyöngyszem"
  if (p.dead && !flat) {
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(eye.x - 1.8, eye.y - 1.8); ctx.lineTo(eye.x + 1.8, eye.y + 1.8);
    ctx.moveTo(eye.x + 1.8, eye.y - 1.8); ctx.lineTo(eye.x - 1.8, eye.y + 1.8);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0b0807';
    ell(ctx, eye.x, eye.y, 2.35, sneak ? 1.5 : 2.15);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ell(ctx, eye.x + 0.7, eye.y - 0.8, 0.75, 0.75);
    ctx.fill();
    ell(ctx, eye.x - 0.8, eye.y + 0.7, 0.3, 0.3);
    ctx.fill();
    if (sneak) {
      ctx.strokeStyle = '#4a3f39';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(eye.x - 2.6, eye.y - 1.2);
      ctx.lineTo(eye.x + 2.4, eye.y - 1.6);
      ctx.stroke();
    }
  }

  // --- orr, száj, bajusz
  ctx.fillStyle = '#d4848c';
  ell(ctx, 25.7, -7.2 + h, 1.3, 1.1);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,38,0.6)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(23.6, -5.2 + h);
  ctx.lineTo(21.8, -5 + h);
  ctx.stroke();
  const wig = moving ? Math.sin(t * 18) * 0.04 : Math.sin(t * 7) * 0.05;
  ctx.strokeStyle = 'rgba(235,230,220,0.6)';
  ctx.lineWidth = 0.45;
  for (let k = 0; k < 5; k++) {
    const a = -0.38 + k * 0.17 + wig;
    const len = 13 + (k % 2) * 3;
    ctx.beginPath();
    ctx.moveTo(23, -7 + h);
    ctx.quadraticCurveTo(23 + Math.cos(a) * len * 0.5, -7 + h + Math.sin(a) * len * 0.5 - 0.6, 23 + Math.cos(a) * len, -7 + h + Math.sin(a) * len + 0.6);
    ctx.stroke();
  }

  ctx.restore();

  if (p.dead && !flat) {
    ctx.fillStyle = '#ffe066';
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * TAU) / 3;
      star(ctx, p.cx + Math.cos(a) * 14, p.y - 6 + Math.sin(a) * 4, 3.2);
    }
  }
}

function drawPeekingEyes(ctx: Ctx, p: Player, t: number): void {
  const s = p.hiddenIn;
  if (!s) return;
  const blink = Math.sin(t * 1.7) > 0.97 ? 0.15 : 1;
  const x = s.x + s.w / 2 + 2;
  const y = s.kind === 'drain' ? s.y + 4 : s.y + s.h * 0.55;
  for (const dx of [-3.5, 3.5]) {
    ctx.fillStyle = '#050403';
    ell(ctx, x + dx, y, 2.2, 2 * blink);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ell(ctx, x + dx + 0.7, y - 0.6 * blink, 0.7, 0.7 * blink);
    ctx.fill();
  }
}

// ================================================================== MACSKA (cirmos házimacska)

const CAT_S = 1.25;
const CAT = {
  top: '#e3a061',
  mid: '#c97f3f',
  low: '#a9622c',
  cream: '#f2dcb8',
  stripe: 'rgba(122,58,20,0.62)',
  far: '#a8612d',
  pink: '#e39aa2',
};

interface CatPose { o: number; hx: number; hy: number; open: number; pupil: number; earsBack: boolean; }

function catPose(c: Cat): CatPose {
  const moving = Math.abs(c.vx) > 1;
  const run = Math.abs(c.vx) > 150;
  const crouch = c.state === 'suspicious' ? 5 : run ? 2.5 : 0;
  const bob = moving ? Math.sin(c.anim * (run ? 28 : 14)) * (run ? 1.4 : 0.7) : Math.sin(c.anim * 2) * 0.35;
  const o = crouch + bob;
  let hx = 36;
  let hy = -44 + o;
  if (c.state === 'investigate' && !moving) {
    hx = 38;
    hy = -26 + o + Math.sin(c.anim * 9) * 1.2; // szimatol a földön
  } else if (c.state === 'suspicious') {
    hy -= 1;
  } else if (run) {
    hx = 39;
    hy = -40 + o;
  }
  const blink = Math.sin(c.anim * 0.9 + c.minX) > 0.985 ? 0.1 : 1;
  const chase = c.state === 'chase';
  return { o, hx, hy, open: blink * (chase ? 0.8 : 1), pupil: chase ? 2.3 : c.state === 'suspicious' ? 1.6 : 0.9, earsBack: chase };
}

function catEye(ctx: Ctx, pose: CatPose, glow: boolean, color: string): void {
  const ex = pose.hx + 8;
  const ey = pose.hy - 3;
  const op = pose.open;
  ctx.beginPath();
  ctx.moveTo(ex - 3.8, ey + 0.3);
  ctx.quadraticCurveTo(ex - 0.5, ey - 3.6 * op, ex + 3.6, ey - 0.6);
  ctx.quadraticCurveTo(ex + 0.5, ey + 2.8 * op, ex - 3.8, ey + 0.3);
  ctx.closePath();
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 9;
  }
  const g = ctx.createRadialGradient(ex, ey, 0.3, ex, ey, 3.8);
  g.addColorStop(0, glow ? '#fffbe0' : '#e4ee86');
  g.addColorStop(0.5, color);
  g.addColorStop(1, glow ? color : '#6f8f25');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  if (op > 0.3) {
    ctx.fillStyle = '#0a0806';
    ell(ctx, ex + 0.3, ey - 0.3, pose.pupil, 2.5 * op);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ell(ctx, ex + 1.3, ey - 1.3, 0.6, 0.6);
    ctx.fill();
  }
  if (!glow) {
    ctx.strokeStyle = '#2b170c';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(ex - 3.8, ey + 0.3);
    ctx.quadraticCurveTo(ex - 0.5, ey - 3.6 * op, ex + 3.6, ey - 0.6);
    ctx.stroke();
  }
}

export function drawCat(ctx: Ctx, c: Cat, emissive = false): void {
  const pose = catPose(c);
  const { o, hx, hy } = pose;
  const moving = Math.abs(c.vx) > 1;
  const run = Math.abs(c.vx) > 150;
  const ph = c.anim * (run ? 14 : 7);
  const stride = run ? 12 : 6.5;
  const lift = run ? 7 : 4;

  ctx.save();
  ctx.translate(c.cx, c.y + c.h);
  ctx.scale(c.facing * CAT_S, CAT_S);

  if (emissive) {
    catEye(ctx, pose, true, c.state === 'chase' ? '#ffd23a' : '#b8f05a');
    ctx.restore();
    return;
  }

  const sh = ctx.createRadialGradient(0, 0, 2, 0, 0, 40);
  sh.addColorStop(0, 'rgba(0,0,0,0.4)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ell(ctx, 2, 0, 40, 3.5);
  ctx.fill();

  // --- farok
  const chase = c.state === 'chase';
  const tail = tailPoints({ x: -29, y: -31 + o }, 18, chase ? 46 : 52, (u) => {
    if (chase) return Math.PI + 0.9 + u * 0.7 + Math.sin(c.anim * 10) * 0.05;
    if (c.state === 'suspicious') return Math.PI - 0.15 + Math.sin(c.anim * 9 + u * 3) * 0.35 * u;
    return Math.PI - 0.45 + u * 1.5 + Math.sin(c.anim * 2.2 + u * 3) * 0.25 * u;
  });
  for (let i = 0; i < tail.length - 1; i++) {
    const u = i / (tail.length - 1);
    const r0 = (chase ? 5.2 : 3.4) * (1 - u * 0.45);
    const r1 = (chase ? 5.2 : 3.4) * (1 - (u + 1 / 18) * 0.45);
    ctx.fillStyle = u > 0.85 ? '#7a3c16' : Math.floor(i / 2) % 2 ? CAT.mid : '#a35a26';
    capsule(ctx, tail[i].x, tail[i].y, r0, tail[i + 1].x, tail[i + 1].y, r1);
  }

  // --- lábak: átlós párok mozognak együtt
  const hip = { x: -20, y: -26 + o };
  const shoulder = { x: 19, y: -27 + o };
  const drawFront = (phase: number, col: string, pawCol: string) => {
    const g = gait(phase, stride, lift, moving);
    const foot = { x: 21 + g.x, y: g.y };
    const elbow = ik(shoulder, foot, 13, 15, true);
    ctx.fillStyle = col;
    capsule(ctx, shoulder.x, shoulder.y, 5, elbow.x, elbow.y, 3.4);
    capsule(ctx, elbow.x, elbow.y, 3.4, foot.x, foot.y - 1.6, 2.6);
    ctx.fillStyle = pawCol;
    ell(ctx, foot.x + 1.4, foot.y - 1.6, 3.6, 2.1);
    ctx.fill();
  };
  const drawHind = (phase: number, col: string, pawCol: string) => {
    const g = gait(phase, stride, lift, moving);
    const knee = { x: -15 + g.x * 0.35, y: -16 + o };
    const foot = { x: -20 + g.x, y: g.y };
    const hock = ik(knee, foot, 9, 10, true);
    ctx.fillStyle = col;
    capsule(ctx, hip.x, hip.y, 7.5, knee.x, knee.y, 4.5);
    capsule(ctx, knee.x, knee.y, 4.2, hock.x, hock.y, 2.9);
    capsule(ctx, hock.x, hock.y, 2.9, foot.x, foot.y - 1.6, 2.5);
    ctx.fillStyle = pawCol;
    ell(ctx, foot.x + 1.2, foot.y - 1.6, 3.4, 2);
    ctx.fill();
  };
  drawHind(ph, CAT.far, '#c9a07a');
  drawFront(ph + Math.PI, CAT.far, '#c9a07a');

  // --- törzs
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-30, -27 + o);
    ctx.bezierCurveTo(-33, -37 + o, -16, -42 + o, 2, -40 + o);
    ctx.bezierCurveTo(14, -39 + o, 24, -38 + o, 28, -31 + o);
    ctx.bezierCurveTo(31, -24 + o, 25, -17 + o, 16, -17 + o);
    ctx.bezierCurveTo(4, -16 + o, -12, -15 + o, -22, -18 + o);
    ctx.bezierCurveTo(-28, -20 + o, -31, -23 + o, -30, -27 + o);
    ctx.closePath();
  };
  const fur = ctx.createLinearGradient(0, -42 + o, 0, -15 + o);
  fur.addColorStop(0, CAT.top);
  fur.addColorStop(0.5, CAT.mid);
  fur.addColorStop(0.85, CAT.low);
  fur.addColorStop(1, CAT.cream);
  ctx.fillStyle = fur;
  torso();
  ctx.fill();
  ctx.save();
  torso();
  ctx.clip();
  // makréla-csíkozás
  ctx.strokeStyle = CAT.stripe;
  ctx.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const x = -25 + k * 7.5;
    ctx.lineWidth = 2.6 - (k % 2) * 0.6;
    ctx.beginPath();
    ctx.moveTo(x + 2, -42 + o);
    ctx.bezierCurveTo(x - 1, -34 + o, x + 2, -29 + o, x - 2, -21 + o);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(110,50,18,0.5)';
  ctx.beginPath();
  ctx.moveTo(-30, -38 + o);
  ctx.bezierCurveTo(-14, -42.5 + o, 10, -42 + o, 26, -37 + o);
  ctx.stroke();
  furStrokes(ctx, -33, -42 + o, 62, 27, 2.6, Math.PI - 0.2, 'rgba(90,40,10,0.28)', 'rgba(255,220,170,0.22)');
  ctx.fillStyle = 'rgba(242,220,184,0.85)';
  ell(ctx, 4, -16 + o, 18, 4);
  ctx.fill();
  // comb tömege
  ctx.fillStyle = 'rgba(120,60,20,0.25)';
  ell(ctx, -20, -27 + o, 10, 9);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,25,8,0.35)';
  ctx.lineWidth = 0.7;
  torso();
  ctx.stroke();

  drawHind(ph + Math.PI, CAT.mid, CAT.cream);
  drawFront(ph, CAT.mid, CAT.cream);

  // --- nyak
  ctx.fillStyle = CAT.mid;
  capsule(ctx, 22, -33 + o, 8.5, hx - 5, hy + 2, 7.5);
  ctx.fillStyle = 'rgba(242,220,184,0.8)';
  capsule(ctx, 26, -24 + o, 4, hx + 2, hy + 7, 4);

  // --- túloldali fül
  const ear = (bx1: number, by1: number, tipx: number, tipy: number, bx2: number, by2: number, col: string, inner: boolean) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(bx1, by1);
    ctx.quadraticCurveTo((bx1 + tipx) / 2 - 1, (by1 + tipy) / 2, tipx, tipy);
    ctx.quadraticCurveTo((bx2 + tipx) / 2 + 1, (by2 + tipy) / 2, bx2, by2);
    ctx.closePath();
    ctx.fill();
    if (inner) {
      ctx.fillStyle = CAT.pink;
      ctx.beginPath();
      ctx.moveTo(bx1 + 1.5, by1 - 0.5);
      ctx.lineTo(tipx + 0.6, tipy + 3);
      ctx.lineTo(bx2 - 1.5, by2 - 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,245,230,0.75)';
      ctx.lineWidth = 0.5;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo((bx1 + bx2) / 2 + k - 1, (by1 + by2) / 2);
        ctx.lineTo(tipx + k * 0.6, tipy + 4 + k);
        ctx.stroke();
      }
    }
  };
  if (pose.earsBack) ear(hx + 1, hy - 10, hx - 8, hy - 15, hx + 7, hy - 9, '#a35a26', false);
  else ear(hx + 1, hy - 11, hx + 6.5, hy - 23, hx + 9, hy - 8.5, '#a35a26', false);

  // --- fej
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 11, hy + 1);
    ctx.bezierCurveTo(hx - 12, hy - 9, hx - 3, hy - 13, hx + 5, hy - 11);
    ctx.bezierCurveTo(hx + 10, hy - 10, hx + 13, hy - 6, hx + 15, hy - 2);
    ctx.bezierCurveTo(hx + 17.5, hy, hx + 18, hy + 2.5, hx + 17, hy + 4);
    ctx.bezierCurveTo(hx + 15, hy + 7, hx + 11, hy + 9, hx + 6, hy + 9);
    ctx.bezierCurveTo(hx - 1, hy + 10, hx - 9, hy + 8, hx - 11, hy + 1);
    ctx.closePath();
  };
  const hg = ctx.createLinearGradient(0, hy - 13, 0, hy + 10);
  hg.addColorStop(0, CAT.top);
  hg.addColorStop(0.6, CAT.mid);
  hg.addColorStop(1, '#b86d33');
  ctx.fillStyle = hg;
  head();
  ctx.fill();
  ctx.save();
  head();
  ctx.clip();
  furStrokes(ctx, hx - 12, hy - 13, 30, 23, 1.8, Math.PI - 0.1, 'rgba(90,40,10,0.25)', 'rgba(255,225,180,0.25)', 70);
  // homlok "M" és arccsíkok
  ctx.strokeStyle = CAT.stripe;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(hx - 2, hy - 12); ctx.lineTo(hx, hy - 6);
  ctx.moveTo(hx + 2.5, hy - 12); ctx.lineTo(hx + 3, hy - 6.5);
  ctx.moveTo(hx + 5, hy - 11); ctx.lineTo(hx + 5.5, hy - 7);
  ctx.moveTo(hx - 9, hy - 1); ctx.quadraticCurveTo(hx - 3, hy - 2, hx + 2, hy + 1);
  ctx.moveTo(hx - 9, hy + 3); ctx.quadraticCurveTo(hx - 3, hy + 2, hx + 2, hy + 4);
  ctx.stroke();
  // fehér pofa és áll
  ctx.fillStyle = CAT.cream;
  ell(ctx, hx + 12.5, hy + 4.2, 6, 4.2);
  ctx.fill();
  ell(ctx, hx + 7, hy + 8, 6, 2.6);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,25,8,0.35)';
  ctx.lineWidth = 0.6;
  head();
  ctx.stroke();

  // --- közeli fül
  if (pose.earsBack) ear(hx - 5, hy - 9, hx - 15, hy - 12, hx + 2, hy - 11, CAT.mid, true);
  else ear(hx - 6, hy - 9, hx - 4, hy - 24, hx + 3, hy - 11.5, CAT.mid, true);

  // --- szem, orr, száj, bajusz
  catEye(ctx, pose, false, '#a8c83e');
  ctx.fillStyle = '#d97a88';
  ctx.beginPath();
  ctx.moveTo(hx + 15.5, hy + 0.2);
  ctx.lineTo(hx + 18, hy + 0.6);
  ctx.lineTo(hx + 16.8, hy + 2.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a2a18';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(hx + 16.8, hy + 2.6);
  ctx.lineTo(hx + 16.4, hy + 4.4);
  ctx.quadraticCurveTo(hx + 14, hy + 6, hx + 12, hy + 5);
  ctx.stroke();
  if (chase) {
    // nyitott száj fogakkal – fújtat
    ctx.fillStyle = '#4a1418';
    ctx.beginPath();
    ctx.moveTo(hx + 16.2, hy + 4.4);
    ctx.quadraticCurveTo(hx + 14, hy + 11, hx + 7, hy + 9);
    ctx.lineTo(hx + 9, hy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(hx + 14.5, hy + 4.6); ctx.lineTo(hx + 14, hy + 7.6); ctx.lineTo(hx + 13.2, hy + 4.8);
    ctx.moveTo(hx + 11.5, hy + 8.6); ctx.lineTo(hx + 11, hy + 6.2); ctx.lineTo(hx + 10.2, hy + 8.4);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(90,40,20,0.6)';
  for (const [dx, dy] of [[12, 3.2], [13.5, 4.6], [11, 4.8]]) {
    ell(ctx, hx + dx, hy + dy, 0.35, 0.35);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,250,0.75)';
  ctx.lineWidth = 0.4;
  const wig = Math.sin(c.anim * 3) * 0.04;
  for (let k = 0; k < 4; k++) {
    const a = -0.22 + k * 0.14 + wig;
    ctx.beginPath();
    ctx.moveTo(hx + 13, hy + 4);
    ctx.quadraticCurveTo(hx + 13 + Math.cos(a) * 11, hy + 4 + Math.sin(a) * 11 - 1, hx + 13 + Math.cos(a) * 22, hy + 4 + Math.sin(a) * 22 + 1.5);
    ctx.stroke();
  }

  ctx.restore();
}

// ================================================================== KUTYA (bokszer-keverék)

const DOG = {
  top: '#b98251',
  mid: '#9a6436',
  low: '#7a4a25',
  far: '#6f4320',
  mask: '#2b1d16',
  white: '#efe6d8',
};

export function dogCollar(d: Dog, groundY: number): P {
  const sleeping = d.state === 'sleep' || d.state === 'waking';
  return sleeping ? { x: d.cx + d.facing * 30, y: groundY - 20 } : { x: d.cx + d.facing * 38, y: groundY - 58 };
}

export function drawDog(ctx: Ctx, d: Dog, groundY: number, emissive = false): void {
  const sleeping = d.state === 'sleep' || d.state === 'waking';

  // lánc (világkoordinátában)
  if (!emissive) {
    const ax = d.anchor - 100;
    const ay = groundY - 30;
    const col = dogCollar(d, groundY);
    const sag = Math.max(0, d.chain - Math.abs(col.x - ax)) * 0.25 + 10;
    ctx.strokeStyle = '#8d9299';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + col.x) / 2, Math.min(groundY - 2, Math.max(ay, col.y) + sag), col.x, col.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  ctx.translate(d.cx, d.y + d.h);
  ctx.scale(d.facing, 1);
  if (sleeping) drawDogSleeping(ctx, d, emissive);
  else drawDogStanding(ctx, d, emissive);
  ctx.restore();
}

function dogHead(ctx: Ctx, hx: number, hy: number, barking: boolean, asleep: boolean): void {
  // túloldali fül
  ctx.fillStyle = DOG.low;
  ell(ctx, hx - 2, hy - 7, 5, 8, 0.4);
  ctx.fill();
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 13, hy + 2);
    ctx.bezierCurveTo(hx - 14, hy - 10, hx - 4, hy - 15, hx + 6, hy - 12);
    ctx.bezierCurveTo(hx + 10, hy - 11, hx + 11, hy - 7, hx + 13, hy - 6);
    ctx.bezierCurveTo(hx + 19, hy - 6, hx + 24, hy - 5, hx + 25, hy);
    ctx.bezierCurveTo(hx + 26, hy + 5, hx + 24, hy + 8, hx + 22, hy + 9);
    ctx.bezierCurveTo(hx + 22, hy + 14, hx + 18, hy + 16, hx + 12, hy + 15); // lógó pofazacskó
    ctx.bezierCurveTo(hx + 4, hy + 16, hx - 8, hy + 13, hx - 13, hy + 2);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, hy - 14, 0, hy + 16);
  g.addColorStop(0, DOG.top);
  g.addColorStop(0.7, DOG.mid);
  g.addColorStop(1, DOG.low);
  ctx.fillStyle = g;
  head();
  ctx.fill();
  ctx.save();
  head();
  ctx.clip();
  furStrokes(ctx, hx - 14, hy - 15, 40, 31, 1.6, Math.PI - 0.1, 'rgba(60,30,10,0.22)', 'rgba(255,220,180,0.18)', 60);
  // sötét maszk a pofán
  const mg = ctx.createLinearGradient(hx + 6, 0, hx + 16, 0);
  mg.addColorStop(0, 'rgba(43,29,22,0)');
  mg.addColorStop(1, 'rgba(43,29,22,0.92)');
  ctx.fillStyle = mg;
  ctx.fillRect(hx + 4, hy - 12, 24, 30);
  // homlokráncok
  ctx.strokeStyle = 'rgba(60,30,10,0.45)';
  ctx.lineWidth = 0.8;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(hx - 2 + k * 2, hy - 11 + k * 0.5);
    ctx.quadraticCurveTo(hx + 3 + k * 2, hy - 13 + k, hx + 8 + k, hy - 10 + k);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,15,5,0.4)';
  ctx.lineWidth = 0.7;
  head();
  ctx.stroke();
  // orr
  ctx.fillStyle = '#121010';
  ell(ctx, hx + 24, hy - 1.5, 3.6, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ell(ctx, hx + 24.5, hy - 2.8, 1.2, 0.7);
  ctx.fill();
  if (barking) {
    ctx.fillStyle = '#3a0f12';
    ctx.beginPath();
    ctx.moveTo(hx + 23, hy + 6);
    ctx.quadraticCurveTo(hx + 18, hy + 20, hx + 6, hy + 14);
    ctx.lineTo(hx + 8, hy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e07b86';
    ell(ctx, hx + 14, hy + 15, 5, 2.5, 0.3);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(hx + 20, hy + 7); ctx.lineTo(hx + 19, hy + 10.5); ctx.lineTo(hx + 18, hy + 7.3);
    ctx.fill();
  }
  // szem
  if (asleep) {
    ctx.strokeStyle = '#1e120b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(hx + 5, hy - 5, 3, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#efe0c8';
    ell(ctx, hx + 6, hy - 5, 3.2, 2.6);
    ctx.fill();
    ctx.fillStyle = '#2a170c';
    ell(ctx, hx + 6.6, hy - 5, 2, 2.2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ell(ctx, hx + 7.3, hy - 5.8, 0.6, 0.6);
    ctx.fill();
    // mérges szemöldök
    ctx.strokeStyle = '#3a2210';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hx + 1.5, hy - 9.5);
    ctx.lineTo(hx + 10, hy - 7);
    ctx.stroke();
  }
  // közeli lógó fül
  ctx.fillStyle = DOG.low;
  ctx.beginPath();
  ctx.moveTo(hx - 7, hy - 11);
  ctx.bezierCurveTo(hx - 1, hy - 13, hx + 1, hy - 6, hx - 2, hy + 3);
  ctx.bezierCurveTo(hx - 5, hy + 5, hx - 9, hy + 1, hx - 10, hy - 4);
  ctx.closePath();
  ctx.fill();
}

function drawDogStanding(ctx: Ctx, d: Dog, emissive: boolean): void {
  const moving = Math.abs(d.vx) > 1;
  const ph = d.anim * 13;
  const bob = moving ? Math.sin(ph * 2) * 1.6 : Math.sin(d.anim * 3) * 0.6;
  const o = bob;
  const barking = d.barkCd > 0.4;
  const hx = 54;
  const hy = -62 + o + (barking ? -2 : 0);

  if (emissive) {
    ctx.fillStyle = '#ff7a50';
    ctx.shadowColor = '#ff6a40';
    ctx.shadowBlur = 7;
    ell(ctx, hx + 6.6, hy - 5, 1.6, 1.6);
    ctx.fill();
    ctx.shadowBlur = 0;
    return;
  }

  const sh = ctx.createRadialGradient(0, 0, 2, 0, 0, 60);
  sh.addColorStop(0, 'rgba(0,0,0,0.4)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ell(ctx, 4, 0, 60, 4.5);
  ctx.fill();

  // farok – mereven felfelé, rezeg
  ctx.fillStyle = DOG.mid;
  const tail = tailPoints({ x: -46, y: -50 + o }, 6, 22, (u) => Math.PI + 1.0 + u * 0.4 + Math.sin(d.anim * 25) * 0.12);
  for (let i = 0; i < tail.length - 1; i++) capsule(ctx, tail[i].x, tail[i].y, 3.6 - i * 0.4, tail[i + 1].x, tail[i + 1].y, 3.2 - i * 0.4);

  const shoulder = { x: 28, y: -42 + o };
  const hip = { x: -36, y: -46 + o };
  const front = (phase: number, col: string, paw: string) => {
    const g = gait(phase, 13, 8, moving);
    const foot = { x: 30 + g.x, y: g.y };
    const elbow = ik(shoulder, foot, 20, 23, true);
    ctx.fillStyle = col;
    capsule(ctx, shoulder.x, shoulder.y, 8, elbow.x, elbow.y, 5);
    capsule(ctx, elbow.x, elbow.y, 5, foot.x, foot.y - 3, 4);
    ctx.fillStyle = paw;
    ell(ctx, foot.x + 2, foot.y - 2.5, 5.5, 3);
    ctx.fill();
  };
  const hind = (phase: number, col: string, paw: string) => {
    const g = gait(phase, 13, 8, moving);
    const knee = { x: -28 + g.x * 0.3, y: -26 + o };
    const foot = { x: -34 + g.x, y: g.y };
    const hock = ik(knee, foot, 13, 14, true);
    ctx.fillStyle = col;
    capsule(ctx, hip.x, hip.y, 13, knee.x, knee.y, 7);
    capsule(ctx, knee.x, knee.y, 6, hock.x, hock.y, 4);
    capsule(ctx, hock.x, hock.y, 4, foot.x, foot.y - 3, 3.6);
    ctx.fillStyle = paw;
    ell(ctx, foot.x + 2, foot.y - 2.5, 5, 3);
    ctx.fill();
  };
  hind(ph, DOG.far, '#5a3518');
  front(ph + Math.PI, DOG.far, '#5a3518');

  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-48, -46 + o);
    ctx.bezierCurveTo(-50, -60 + o, -30, -63 + o, -6, -61 + o);
    ctx.bezierCurveTo(14, -60 + o, 30, -61 + o, 38, -55 + o);
    ctx.bezierCurveTo(46, -45 + o, 40, -28 + o, 28, -26 + o);
    ctx.bezierCurveTo(14, -27 + o, 0, -32 + o, -18, -32 + o);
    ctx.bezierCurveTo(-34, -32 + o, -47, -35 + o, -48, -46 + o);
    ctx.closePath();
  };
  const fg = ctx.createLinearGradient(0, -63 + o, 0, -26 + o);
  fg.addColorStop(0, DOG.top);
  fg.addColorStop(0.55, DOG.mid);
  fg.addColorStop(1, DOG.low);
  ctx.fillStyle = fg;
  torso();
  ctx.fill();
  ctx.save();
  torso();
  ctx.clip();
  furStrokes(ctx, -50, -63 + o, 92, 37, 2, Math.PI - 0.15, 'rgba(60,30,10,0.22)', 'rgba(255,220,180,0.18)');
  // bordák és izmok halvány árnyéka
  ctx.strokeStyle = 'rgba(60,30,10,0.22)';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(8 + k * 6, -50 + o);
    ctx.quadraticCurveTo(4 + k * 6, -40 + o, 8 + k * 6, -32 + o);
    ctx.stroke();
  }
  // fehér mellfolt
  ctx.fillStyle = DOG.white;
  ell(ctx, 36, -38 + o, 7, 12, -0.3);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,15,5,0.4)';
  ctx.lineWidth = 0.8;
  torso();
  ctx.stroke();

  hind(ph + Math.PI, DOG.mid, '#efe6d8');
  front(ph, DOG.mid, '#efe6d8');

  // nyak + nyakörv tüskékkel
  ctx.fillStyle = DOG.mid;
  capsule(ctx, 32, -50 + o, 12, hx - 6, hy + 4, 11);
  ctx.fillStyle = '#b3262e';
  capsule(ctx, 36, -66 + o, 2.8, 42, -46 + o, 2.8);
  ctx.fillStyle = '#d8dde3';
  for (let k = 0; k < 4; k++) {
    const y = -63 + o + k * 4.5;
    const x = 37 + k * 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 2, y); ctx.lineTo(x - 6, y + 1.6); ctx.lineTo(x - 2, y + 3);
    ctx.fill();
  }
  dogHead(ctx, hx, hy, barking, false);
}

function drawDogSleeping(ctx: Ctx, d: Dog, emissive: boolean): void {
  if (emissive) {
    ctx.scale(d.facing, 1);
    ctx.fillStyle = 'rgba(220,230,255,0.85)';
    ctx.font = '700 14px Fredoka, system-ui, sans-serif';
    for (let i = 0; i < 3; i++) {
      const k = (d.anim * 0.6 + i / 3) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.fillText('z', 44 * d.facing + k * 22 * d.facing, -38 - k * 40 - i * 2);
    }
    ctx.globalAlpha = 1;
    return;
  }
  const br = Math.sin(d.anim * 1.6);
  const sh = ctx.createRadialGradient(0, 0, 2, 0, 0, 64);
  sh.addColorStop(0, 'rgba(0,0,0,0.4)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ell(ctx, 0, 0, 64, 5);
  ctx.fill();

  // farok a föld mentén
  ctx.fillStyle = DOG.mid;
  capsule(ctx, -50, -10, 3.5, -66, -4, 2.6);
  // hátsó lábak összehúzva
  ctx.fillStyle = DOG.far;
  ell(ctx, -36, -6, 14, 6);
  ctx.fill();

  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-52, -12);
    ctx.bezierCurveTo(-54, -28 - br, -30, -34 - br * 1.5, -4, -33 - br);
    ctx.bezierCurveTo(16, -32 - br, 30, -26, 32, -16);
    ctx.bezierCurveTo(32, -6, 22, -1, 8, -1);
    ctx.lineTo(-40, -1);
    ctx.bezierCurveTo(-50, -1, -52, -6, -52, -12);
    ctx.closePath();
  };
  const fg = ctx.createLinearGradient(0, -34, 0, 0);
  fg.addColorStop(0, DOG.top);
  fg.addColorStop(0.6, DOG.mid);
  fg.addColorStop(1, DOG.low);
  ctx.fillStyle = fg;
  torso();
  ctx.fill();
  ctx.save();
  torso();
  ctx.clip();
  furStrokes(ctx, -54, -34, 88, 34, 2, Math.PI - 0.15, 'rgba(60,30,10,0.22)', 'rgba(255,220,180,0.18)');
  ctx.fillStyle = 'rgba(80,45,20,0.3)';
  ell(ctx, -34, -14, 15, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,15,5,0.4)';
  ctx.lineWidth = 0.8;
  torso();
  ctx.stroke();
  // mellső lábak előrenyújtva, rajtuk a fej
  ctx.fillStyle = DOG.mid;
  capsule(ctx, 20, -8, 6, 56, -4, 4.5);
  ctx.fillStyle = DOG.white;
  ell(ctx, 58, -3.5, 5.5, 3.2);
  ctx.fill();
  // nyakörv
  ctx.fillStyle = '#b3262e';
  capsule(ctx, 28, -26, 2.6, 30, -10, 2.6);
  ctx.save();
  ctx.translate(44, -14);
  ctx.rotate(0.12);
  dogHead(ctx, 0, 0, false, true);
  ctx.restore();
}
