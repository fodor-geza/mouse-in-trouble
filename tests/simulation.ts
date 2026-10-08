// Szimulált végigjátszási és mechanika-tesztek (fej nélkül, a platformfüggetlen core-on).
// Futtatás: npm run test:sim
import { World } from '../src/core/world';
import { emptyInput, type InputState } from '../src/core/input';
import { DIFFICULTY, DIFFICULTIES, type DifficultyId } from '../src/core/difficulty';
import l1 from '../src/data/levels/level1.json';
import l2 from '../src/data/levels/level2.json';
import l3 from '../src/data/levels/level3.json';
import type { LevelDef } from '../src/core/types';

const LV = [l1, l2, l3].map((l) => l as unknown as LevelDef);
const mk = (i: number, d: DifficultyId = 'normal', seed = 7) => {
  const w = new World(LV[i], DIFFICULTY[d], seed);
  w.lives = 1;
  return w;
};
function step(w: World, frames: number, f: (w: World) => Partial<InputState> | 'stop', onEv?: (t: string) => void): string {
  for (let i = 0; i < frames; i++) {
    const r = f(w);
    if (r === 'stop') return 'stop';
    w.update(1 / 60, { ...emptyInput(), ...r });
    for (const e of w.drainEvents()) onEv?.(e.type);
    if (w.status !== 'playing') return w.status === 'won' ? 'won' : `dead:${w.player.deathCause}`;
  }
  return 'timeout';
}
const place = (w: World, x: number, y = 448) => { w.player.x = x; w.player.y = y; w.checkpoint = x; };
const out: string[] = [];
const log = (name: string, ok: boolean, info = '') => out.push(`${ok ? 'OK  ' : 'HIBA'} ${name} ${info}`);

// 0) Füstteszt: minden pálya 60 s tétlenül + 30 s jobbra futva, kivétel nélkül
for (let i = 0; i < 3; i++) {
  for (const d of DIFFICULTIES) {
    const w = mk(i, d);
    w.lives = 99;
    let err = '';
    try {
      step(w, 3600, () => ({}));
      step(w, 1800, () => ({ right: true }));
    } catch (e) { err = String(e); }
    log(`füst: pálya ${i + 1} ${d}`, !err, err);
  }
}

// 1) Galamb: futva megriad, a zajra a macska odanéz
{
  const w = mk(1); place(w, 430);
  let flutter = false;
  step(w, 120, () => ({ right: true }), (t) => { if (t === 'flutter') flutter = true; });
  const cat = w.cats[0];
  step(w, 30, () => ({}));
  log('galamb riad futásra', flutter);
  log('galamb zajára a macska nyomoz', cat.state === 'investigate' || cat.state === 'suspicious' || cat.state === 'chase', `macska=${cat.state}`);
}
// 1b) Galamb: lopakodva a pad alatt (a galambok a padon ülnek) nem riad
for (const d of DIFFICULTIES) {
  const w = mk(1, d); place(w, 455); w.cats = [];
  let flutter = false;
  const r = step(w, 60 * 12, (ww) => (ww.player.cx < 760 ? { right: true, sneak: true } : 'stop'), (t) => { if (t === 'flutter') flutter = true; });
  log(`galamb: lopakodás a pad alatt (${d})`, !flutter && r === 'stop', `riadt=${flutter} ${r}`);
}

// 2) Bagoly: futva a sötétben lecsap; lopakodva átenged
for (const d of DIFFICULTIES) {
  let caught = 0;
  let sneakOk = 0;
  for (let s = 1; s <= 5; s++) {
    const w = mk(1, d, s * 31); place(w, 1290);
    w.cats = [];
    const r = step(w, 60 * 8, (ww) => (ww.player.cx < 1680 ? { right: true } : 'stop'));
    if (r === 'dead:owl') caught++;
    const w2 = mk(1, d, s * 31); place(w2, 1290);
    w2.cats = [];
    const r2 = step(w2, 60 * 14, (ww) => (ww.player.cx < 1680 ? { right: true, sneak: true } : 'stop'));
    if (r2 === 'stop') sneakOk++;
  }
  log(`bagoly: futó egérre lecsap (${d})`, caught >= 3, `${caught}/5`);
  log(`bagoly: lopakodót átengedi (${d})`, sneakOk >= 4, `${sneakOk}/5`);
}

// 3) Víz: beleesni halálos; a köveken futva-ugorva át lehet kelni
{
  const w = mk(1); place(w, 1700);
  const r = step(w, 600, () => ({ right: true }));
  log('víz: beleesés halálos', r === 'dead:water', r);
}
for (const d of DIFFICULTIES) {
  const w = mk(1, d); place(w, 1700);
  const stones = w.solids.filter((s) => s.kind === 'stone');
  const r = step(w, 60 * 10, (ww) => {
    const p = ww.player;
    if (p.cx > 2290) return 'stop';
    // a következő perem előtt ugrik: ha a lába a perem szélén van
    const edges = [1780, ...stones.map((s) => s.x + s.w)];
    const nearEdge = p.onGround && edges.some((e) => p.x + p.w > e - 4 && p.x + p.w < e + 2);
    return { right: true, jumpPressed: nearEdge, jump: true };
  });
  log(`víz: átkelés a köveken (${d})`, r === 'stop', r);
}

// 4) Egérfogó: rálépni halálos, átugorva biztonságos
{
  const w = mk(1); place(w, 2330); w.cats = []; w.pigeons = [];
  const r = step(w, 300, (ww) => (ww.player.cx < 2440 ? { right: true } : 'stop'));
  log('csapda: rálépés halálos', r === 'dead:trap', r);
  const w2 = mk(1); place(w2, 2330); w2.cats = []; w2.pigeons = [];
  const r2 = step(w2, 300, (ww) => {
    const p = ww.player;
    if (p.cx > 2450) return 'stop';
    return { right: true, jumpPressed: p.onGround && p.x + p.w > 2370 && p.x + p.w < 2378, jump: true };
  });
  log('csapda: átugorva biztonságos', r2 === 'stop', r2);
}

// 5) 3. pálya: erkély + cserép → a kutya elszalad, az egér leugrik mögötte
for (const d of DIFFICULTIES) {
  let ok = 0;
  for (let s = 1; s <= 4; s++) {
    const w = mk(2, d, s * 17); place(w, 1900, 260);
    const dog = w.dogs[0];
    let st = 'toPot';
    const r = step(w, 60 * 30, (ww) => {
      const p = ww.player;
      switch (st) {
        case 'toPot': if (p.cx < 2150) return { right: true, sneak: true }; st = 'use'; return { usePressed: true };
        case 'use': if (dog.state === 'investigate' && Math.abs(dog.cx - dog.targetX) < 10) st = 'drop'; return {};
        case 'drop': if (p.onGround && p.y > 440) st = 'go'; return { right: true, sneak: true };
        case 'go': if (p.cx > 2215) return 'stop'; return { right: true, sneak: true };
      }
      return {};
    });
    if (r === 'stop' && dog.state !== 'chase') ok++;
    else if (s === 1) out.push(`     részlet: r=${r} st=${st} x=${w.player.cx.toFixed(0)} y=${w.player.y.toFixed(0)} kutya=${dog.state}@${dog.cx.toFixed(0)} cserép=${w.interactables.find((i) => i.id === 'pot3')?.x.toFixed(0)}`);
  }
  log(`3. pálya: kutya kijátszása az erkélyről (${d})`, ok >= 3, `${ok}/4`);
}


// 6) Járőröző macskák kijátszása búvóhellyel ("kivárós" stratégia), minden nehézségen
function patrolSection(name: string, lvl: number, start: number, hideX: number, target: number, catMinX: number, pre?: (w: World) => void) {
  for (const d of DIFFICULTIES) {
    let ok = 0;
    let detail = '';
    for (let s = 1; s <= 5; s++) {
      const w = mk(lvl, d, s * 101); place(w, start);
      w.owls = []; w.pigeons = [];
      pre?.(w);
      const cat = w.cats.find((c) => c.minX === catMinX)!;
      let st = 'wait';
      const r = step(w, 60 * 90, (ww) => {
        const p = ww.player;
        switch (st) {
          case 'wait':
            if (cat.state === 'patrol' && cat.facing === 1 && cat.cx > hideX + 60) st = 'toHide';
            return {};
          case 'toHide':
            if (Math.abs(p.cx - hideX) < 6) { st = 'hidden'; return { hidePressed: true }; }
            return { right: p.cx < hideX, left: p.cx > hideX, sneak: true, jumpPressed: p.onGround && ww.solids.some((so) => so.kind !== 'ground' && !so.oneWay && so.x - (p.x + p.w) < 6 && so.x - (p.x + p.w) > -2 && so.y < p.y + p.h), jump: true };
          case 'hidden':
            if (cat.facing === -1 && cat.cx < hideX - 60 && cat.state !== 'chase') st = 'go';
            return {};
          case 'go': {
            if (p.cx >= target) return 'stop';
            const far = Math.abs(p.cx - cat.cx) > 270;
            return { right: true, sneak: !far, jumpPressed: p.onGround && ww.solids.some((so) => so.kind !== 'ground' && !so.oneWay && so.x - (p.x + p.w) < 6 && so.x - (p.x + p.w) > -2 && so.y < p.y + p.h) || (p.onGround && ww.traps.some((tr) => !tr.sprung && tr.x - (p.x + p.w) < 14 && tr.x - (p.x + p.w) > 4)), jump: true };
          }
        }
        return {};
      });
      if (r === 'stop') ok++;
      else if (!detail) detail = `[${r} st=${st} x=${w.player.cx.toFixed(0)} macska=${cat.state}@${cat.cx.toFixed(0)}]`;
    }
    log(`${name} (${d})`, ok >= 4, `${ok}/5 ${detail}`);
  }
}
patrolSection('2. pálya macska 1 (bokor)', 1, 700, 915, 1180, 790);
patrolSection('2. pálya macska 2 (doboz a pad alatt)', 1, 2300, 2675, 3010, 2480, (w) => { w.traps.forEach((t) => (t.sprung = true)); });
patrolSection('2. pálya macska 3 (ház, doboz)', 1, 3820, 4111, 4580, 3890);
patrolSection('3. pálya macska 1 (doboz)', 2, 800, 1021, 1415, 940);
patrolSection('3. pálya macska 2 (lámpa le, doboz)', 2, 3300, 3651, 4170, 3420, (w) => { const l = w.lights.find((x) => x.id === 'm4'); if (l) l.on = false; w.traps.forEach((t) => (t.sprung = true)); });
console.log(out.join('\n'));
const bad = out.filter((l) => l.startsWith('HIBA')).length;
console.log(`\n${out.length - bad} rendben, ${bad} hiba`);
if (bad) process.exitCode = 1;
