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

const CAT_S = 1.2;
const CAT = {
  top: '#e3a262',
  mid: '#cc8443',
  low: '#ad6a31',
  cream: '#f1dcbc',
  stripe: 'rgba(130,62,20,0.38)',
  far: '#a9672f',
  pink: '#e7a3aa',
};

interface CatPose { o: number; hx: number; hy: number; open: number; pupil: number; earsBack: boolean; }

function catPose(c: Cat): CatPose {
  const moving = Math.abs(c.vx) > 1;
  const run = Math.abs(c.vx) > 150;
  const crouch = c.duck ? 10 : c.state === 'suspicious' ? 5 : run ? 2 : 0;
  const bob = moving ? Math.sin(c.anim * (run ? 28 : 14)) * (run ? 1.2 : 0.5) : Math.sin(c.anim * 2) * 0.3;
  const o = crouch + bob;
  let hx = 31;
  let hy = -41 + o;
  if (c.duck) {
    hx = 36;
    hy = -21 + bob; // a pad alatt: fej előre-le, fülek hátra
  } else if (c.state === 'investigate' && !moving) {
    hx = 35;
    hy = -23 + o + Math.sin(c.anim * 9) * 1; // orral a földön szimatol
  } else if (c.state === 'suspicious') {
    hx = 32;
    hy = -40 + o;
  } else if (run) {
    hx = 34;
    hy = -37 + o;
  }
  const blink = Math.sin(c.anim * 0.9 + c.minX) > 0.985 ? 0.1 : 1;
  const chase = c.state === 'chase';
  return { o, hx, hy, open: blink * (chase ? 0.75 : 1), pupil: chase ? 2.4 : c.state === 'suspicious' ? 1.7 : 0.9, earsBack: chase || c.duck };
}

function catEye(ctx: Ctx, pose: CatPose, glow: boolean, color: string): void {
  const ex = pose.hx + 5;
  const ey = pose.hy - 2.8;
  const op = pose.open;
  const almond = () => {
    ctx.beginPath();
    ctx.moveTo(ex - 3.4, ey + 0.4);
    ctx.quadraticCurveTo(ex - 0.2, ey - 3.4 * op, ex + 3.4, ey - 0.5);
    ctx.quadraticCurveTo(ex + 0.3, ey + 2.9 * op, ex - 3.4, ey + 0.4);
    ctx.closePath();
  };
  almond();
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
  }
  const g = ctx.createRadialGradient(ex, ey, 0.3, ex, ey, 3.6);
  g.addColorStop(0, glow ? '#fffbe0' : '#e9f08c');
  g.addColorStop(0.55, color);
  g.addColorStop(1, glow ? color : '#6c8a24');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  if (op > 0.3) {
    ctx.save();
    almond();
    ctx.clip();
    ctx.fillStyle = '#0a0806';
    ell(ctx, ex + 0.3, ey - 0.2, pose.pupil, 3);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ell(ctx, ex + 1.3, ey - 1.2, 0.55, 0.55);
    ctx.fill();
  }
  if (!glow) {
    ctx.strokeStyle = '#2b170c';
    ctx.lineWidth = 0.7;
    almond();
    ctx.stroke();
  }
}

export function drawCat(ctx: Ctx, c: Cat, emissive = false): void {
  const pose = catPose(c);
  const { o, hx, hy } = pose;
  const moving = Math.abs(c.vx) > 1;
  const run = Math.abs(c.vx) > 150;
  const ph = c.anim * (run ? 14 : 7);
  const stride = run ? 11 : 6;
  const lift = run ? 6 : 3.5;
  const chase = c.state === 'chase';

  ctx.save();
  ctx.translate(c.cx, c.y + c.h);
  ctx.scale(c.facing * CAT_S, CAT_S);

  if (emissive) {
    catEye(ctx, pose, true, chase ? '#ffd23a' : '#b8f05a');
    ctx.restore();
    return;
  }

  const sh = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
  sh.addColorStop(0, 'rgba(0,0,0,0.38)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ell(ctx, 0, 0, 36, 3);
  ctx.fill();

  // --- farok: lazán lóg, a vége felfelé kunkorodik
  const tail = tailPoints({ x: -26, y: -30 + o }, 18, chase ? 42 : 50, (u) => {
    if (chase) return Math.PI + 1.15 + u * 0.45 + Math.sin(c.anim * 10) * 0.04;
    if (c.state === 'suspicious') return Math.PI - 0.3 + Math.sin(c.anim * 9 + u * 3) * 0.4 * u;
    return Math.PI - 0.6 + u * 1.35 + Math.sin(c.anim * 2.2 + u * 3) * 0.18 * u;
  });
  for (let i = 0; i < tail.length - 1; i++) {
    const u = i / (tail.length - 1);
    const base = chase ? 4.4 : 2.7;
    const r0 = base * (1 - u * 0.4);
    const r1 = base * (1 - (u + 1 / 18) * 0.4);
    ctx.fillStyle = u > 0.88 ? '#8a4a1e' : Math.floor(i / 3) % 2 ? '#c27a3c' : '#b46b31';
    capsule(ctx, tail[i].x, tail[i].y, r0, tail[i + 1].x, tail[i + 1].y, r1);
  }

  // --- karcsú lábak; átlós párok mozognak együtt
  const shoulder = { x: 18, y: -27 + o };
  const hip = { x: -19, y: -27 + o };
  const drawFront = (phase: number, col: string, pawCol: string) => {
    const g = gait(phase, stride, lift, moving);
    const foot = { x: 20 + g.x, y: g.y };
    const elbow = ik(shoulder, foot, 12.5, 14, true);
    ctx.fillStyle = col;
    capsule(ctx, shoulder.x, shoulder.y, 3.8, elbow.x, elbow.y, 2.6);
    capsule(ctx, elbow.x, elbow.y, 2.5, foot.x, foot.y - 1.4, 2.1);
    ctx.fillStyle = pawCol;
    ell(ctx, foot.x + 1, foot.y - 1.4, 2.9, 1.7);
    ctx.fill();
  };
  const drawHind = (phase: number, col: string, pawCol: string) => {
    const g = gait(phase, stride, lift, moving);
    const knee = { x: -13 + g.x * 0.3, y: -17 + o };
    const foot = { x: -19 + g.x, y: g.y };
    const hock = ik(knee, foot, 8.5, 9.5, true);
    ctx.fillStyle = col;
    capsule(ctx, hip.x, hip.y, 6, knee.x, knee.y, 3.4);
    capsule(ctx, knee.x, knee.y, 3.1, hock.x, hock.y, 2.3);
    capsule(ctx, hock.x, hock.y, 2.2, foot.x, foot.y - 1.4, 2);
    ctx.fillStyle = pawCol;
    ell(ctx, foot.x + 1, foot.y - 1.4, 2.8, 1.6);
    ctx.fill();
  };
  drawHind(ph, CAT.far, '#c39a74');
  drawFront(ph + Math.PI, CAT.far, '#c39a74');

  // --- törzs nyakkal együtt, egyetlen körvonal (a fej takarja a nyak tetejét)
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-28, -27 + o);
    ctx.bezierCurveTo(-30, -36 + o, -18, -38 + o, -6, -36.5 + o);
    ctx.bezierCurveTo(4, -35.5 + o, 12, -36 + o, 17, -36 + o);
    ctx.bezierCurveTo(21, -37 + o, hx - 9, hy - 3, hx - 5, hy - 4);
    ctx.lineTo(hx + 1, hy + 6);
    ctx.bezierCurveTo(hx - 1, hy + 11, 28, -28 + o, 27, -24 + o);
    ctx.bezierCurveTo(26, -20 + o, 21, -18 + o, 15, -18 + o);
    ctx.bezierCurveTo(4, -18 + o, -10, -16.5 + o, -18, -19 + o);
    ctx.bezierCurveTo(-25, -20 + o, -28, -23 + o, -28, -27 + o);
    ctx.closePath();
  };
  const fur = ctx.createLinearGradient(0, Math.min(-38 + o, hy - 4), 0, -16 + o);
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
  // finom, szabálytalan csíkok – nem érnek le a hasig
  ctx.strokeStyle = CAT.stripe;
  ctx.lineCap = 'round';
  const stripes: [number, number][] = [[-22, 2.4], [-15, 1.8], [-8, 2.2], [-1, 1.6], [6, 2], [12, 1.5]];
  for (const [x, w] of stripes) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x + 1.5, -38 + o);
    ctx.quadraticCurveTo(x - 1, -31 + o, x + 0.5, -24 + o);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,55,18,0.3)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-28, -35 + o);
  ctx.bezierCurveTo(-14, -38.5 + o, 8, -37 + o, 22, -35.5 + o);
  ctx.stroke();
  // comb: klasszikus cirmos örvény
  ctx.strokeStyle = 'rgba(125,58,18,0.3)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-19, -26 + o, 5.5, 0.6, Math.PI * 1.7);
  ctx.stroke();
  furStrokes(ctx, -30, Math.min(-38 + o, hy - 6), hx + 4, 22 + Math.max(0, -38 + o - (hy - 6)), 2.2, Math.PI - 0.2, 'rgba(90,40,10,0.22)', 'rgba(255,225,180,0.2)');
  // mellkas előle krémszínű
  ctx.fillStyle = 'rgba(241,220,188,0.8)';
  ell(ctx, 25, -22 + o, 4.5, 6, -0.3);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,25,8,0.3)';
  ctx.lineWidth = 0.6;
  torso();
  ctx.stroke();

  drawHind(ph + Math.PI, CAT.mid, CAT.cream);
  drawFront(ph, CAT.mid, CAT.cream);

  // --- túloldali fül (a fej mögött)
  const ear = (b1x: number, b1y: number, tx: number, ty: number, b2x: number, b2y: number, col: string, inner: boolean) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(b1x, b1y);
    ctx.quadraticCurveTo((b1x + tx) / 2 - 0.8, (b1y + ty) / 2, tx, ty);
    ctx.quadraticCurveTo((b2x + tx) / 2 + 0.8, (b2y + ty) / 2, b2x, b2y);
    ctx.closePath();
    ctx.fill();
    if (inner) {
      ctx.fillStyle = CAT.pink;
      ctx.beginPath();
      ctx.moveTo(b1x + 1.6, b1y - 0.6);
      ctx.quadraticCurveTo((b1x + tx) / 2 + 0.6, (b1y + ty) / 2 + 0.6, tx + 0.4, ty + 3);
      ctx.quadraticCurveTo((b2x + tx) / 2 - 0.2, (b2y + ty) / 2 + 0.6, b2x - 1.4, b2y - 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,248,235,0.7)';
      ctx.lineWidth = 0.45;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo((b1x + b2x) / 2 + k - 1, (b1y + b2y) / 2 - 0.5);
        ctx.lineTo(tx + 0.3 + k * 0.5, ty + 4 + k);
        ctx.stroke();
      }
    }
  };
  if (pose.earsBack) ear(hx + 1, hy - 10, hx - 6, hy - 14, hx + 7, hy - 8, '#a55f28', false);
  else ear(hx + 1, hy - 10.5, hx + 5.5, hy - 18.5, hx + 7.5, hy - 7.5, '#a55f28', false);

  // --- fej: kerek koponya, rövid pofa
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 9, hy + 5);
    ctx.bezierCurveTo(hx - 12, hy - 1, hx - 9, hy - 10, hx - 1, hy - 10.5);
    ctx.bezierCurveTo(hx + 5, hy - 11, hx + 8, hy - 7, hx + 9.5, hy - 4);
    ctx.bezierCurveTo(hx + 11, hy - 2, hx + 12.5, hy - 1, hx + 12.5, hy + 1);
    ctx.bezierCurveTo(hx + 12.5, hy + 3, hx + 11, hy + 4.5, hx + 9.5, hy + 5);
    ctx.bezierCurveTo(hx + 8, hy + 7.5, hx + 4, hy + 8.5, hx, hy + 8);
    ctx.bezierCurveTo(hx - 4, hy + 8, hx - 8, hy + 7, hx - 9, hy + 5);
    ctx.closePath();
  };
  const hg = ctx.createLinearGradient(0, hy - 11, 0, hy + 8);
  hg.addColorStop(0, CAT.top);
  hg.addColorStop(0.65, CAT.mid);
  hg.addColorStop(1, '#bb7536');
  ctx.fillStyle = hg;
  head();
  ctx.fill();
  ctx.save();
  head();
  ctx.clip();
  furStrokes(ctx, hx - 12, hy - 11, 25, 20, 1.5, Math.PI - 0.1, 'rgba(90,40,10,0.22)', 'rgba(255,228,185,0.22)', 60);
  ctx.strokeStyle = 'rgba(125,58,18,0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(hx - 2.5, hy - 10.5); ctx.lineTo(hx - 1.5, hy - 6.5);
  ctx.moveTo(hx + 0.8, hy - 10.8); ctx.lineTo(hx + 1.2, hy - 7);
  ctx.moveTo(hx + 3.8, hy - 10); ctx.lineTo(hx + 3.6, hy - 7.2);
  ctx.moveTo(hx + 1, hy - 0.5); ctx.quadraticCurveTo(hx - 3, hy - 0.5, hx - 8, hy + 1.5);
  ctx.stroke();
  // fehér pofa és áll
  ctx.fillStyle = CAT.cream;
  ell(ctx, hx + 8.8, hy + 3.8, 4.4, 2.8);
  ctx.fill();
  ell(ctx, hx + 4, hy + 7, 4.2, 1.8);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,25,8,0.3)';
  ctx.lineWidth = 0.55;
  head();
  ctx.stroke();

  // --- közeli fül
  if (pose.earsBack) ear(hx - 6, hy - 7, hx - 13, hy - 11, hx + 1, hy - 10, CAT.mid, true);
  else ear(hx - 6.5, hy - 7.5, hx - 3.5, hy - 19, hx + 1.5, hy - 10.3, CAT.mid, true);

  // --- szem, orr, száj, bajusz
  catEye(ctx, pose, false, '#a6c63c');
  ctx.fillStyle = '#d98a95';
  ctx.beginPath();
  ctx.moveTo(hx + 10.6, hy - 0.4);
  ctx.lineTo(hx + 12.6, hy + 0.2);
  ctx.lineTo(hx + 11.4, hy + 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a2a18';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(hx + 11.4, hy + 1.8);
  ctx.lineTo(hx + 11.1, hy + 3);
  ctx.quadraticCurveTo(hx + 10, hy + 4.4, hx + 8.4, hy + 4);
  ctx.stroke();
  if (chase) {
    ctx.fillStyle = '#4a1418';
    ctx.beginPath();
    ctx.moveTo(hx + 11.1, hy + 3);
    ctx.quadraticCurveTo(hx + 10, hy + 8.5, hx + 5, hy + 7);
    ctx.lineTo(hx + 7, hy + 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(hx + 10.2, hy + 3.4); ctx.lineTo(hx + 9.8, hy + 5.6); ctx.lineTo(hx + 9.2, hy + 3.6);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,250,0.7)';
  ctx.lineWidth = 0.35;
  const wig = Math.sin(c.anim * 3) * 0.04;
  for (let k = 0; k < 4; k++) {
    const a = -0.12 + k * 0.12 + wig;
    ctx.beginPath();
    ctx.moveTo(hx + 9.5, hy + 3);
    ctx.quadraticCurveTo(hx + 9.5 + Math.cos(a) * 8, hy + 3 + Math.sin(a) * 8 - 0.6, hx + 9.5 + Math.cos(a) * 17, hy + 3 + Math.sin(a) * 17 + 1.6);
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
