// Nehézségi szintek. Minden hangolható érték itt van, a core többi része ezt olvassa.

export type DifficultyId = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: DifficultyId[] = ['easy', 'normal', 'hard'];

export interface Difficulty {
  id: DifficultyId;
  lives: number;
  /** Macska látótávolsága (px) és fél látószöge (rad). */
  catRange: number;
  catHalfAngle: number;
  /** Ennél nagyobb láthatóság kell, hogy a macska észrevegye az egeret. */
  catVisThreshold: number;
  /** Gyanú-gyűjtés szorzója. */
  catDetect: number;
  catPatrolSpeed: number;
  catChaseSpeed: number;
  /** Járőrözés közbeni hátranézés: [min, max] másodperc; null = soha. */
  catGlance: [number, number] | null;
  dogWake: number;
  dogChain: number;
  dogSpeed: number;
  /** Autók gyakoriságának és sebességének szorzója. */
  carInterval: number;
  carSpeed: number;
  /** Gyalogos zöld hossza (s), és szünet zöld után az első autóig (s). */
  crossTime: number;
  crossGrace: number;
  /** Az egér zajának szorzója. */
  noise: number;
  /** Bagoly: látótáv, észlelés, lecsapási sebesség. */
  owlRange: number;
  owlDetect: number;
  owlSpeed: number;
  /** Galamb ijedősségi szorzója (riadási távolság). */
  pigeonSkittish: number;
}

export const DIFFICULTY: Record<DifficultyId, Difficulty> = {
  easy: {
    id: 'easy', lives: 5,
    catRange: 290, catHalfAngle: 0.65, catVisThreshold: 0.2, catDetect: 0.65,
    catPatrolSpeed: 50, catChaseSpeed: 195, catGlance: null,
    dogWake: 0.6, dogChain: 210, dogSpeed: 230,
    carInterval: 1.45, carSpeed: 0.85, crossTime: 14, crossGrace: 2,
    noise: 0.8,
    owlRange: 300, owlDetect: 1, owlSpeed: 275, pigeonSkittish: 0.8,
  },
  normal: {
    id: 'normal', lives: 3,
    catRange: 340, catHalfAngle: 0.72, catVisThreshold: 0.16, catDetect: 1,
    catPatrolSpeed: 60, catChaseSpeed: 220, catGlance: [6, 10],
    dogWake: 1, dogChain: 235, dogSpeed: 255,
    carInterval: 1.15, carSpeed: 0.93, crossTime: 11, crossGrace: 1.5,
    noise: 1,
    owlRange: 310, owlDetect: 0.9, owlSpeed: 300, pigeonSkittish: 1,
  },
  hard: {
    id: 'hard', lives: 3,
    catRange: 380, catHalfAngle: 0.78, catVisThreshold: 0.13, catDetect: 1.35,
    catPatrolSpeed: 68, catChaseSpeed: 240, catGlance: [3, 6],
    dogWake: 1.35, dogChain: 255, dogSpeed: 275,
    carInterval: 1, carSpeed: 1, crossTime: 8, crossGrace: 1,
    noise: 1.15,
    owlRange: 350, owlDetect: 1.2, owlSpeed: 330, pigeonSkittish: 1.1,
  },
};
