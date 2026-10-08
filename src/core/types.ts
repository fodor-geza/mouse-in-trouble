// Pályaleíró adatszerkezetek. A pályák JSON-ban vannak (src/data/levels),
// így Androidon (assets/) változtatás nélkül újrahasznosíthatók.
import type { DifficultyId } from './difficulty';
import type { Rect, Vec } from './math';

export type SolidKind =
  | 'ground' | 'crate' | 'bin' | 'ledge' | 'bench' | 'pot' | 'fence' | 'trashcan'
  | 'stone' | 'stall' | 'awning' | 'barrel';
export interface SolidDef extends Rect {
  kind: SolidKind;
  /** Csak felülről szilárd (át lehet ugrani alulról). */
  oneWay?: boolean;
  /** Árnyékot vet / takarja a látást. */
  occluder?: boolean;
}

export type LightKind = 'street' | 'window' | 'porch' | 'car';
export interface LightDef {
  id: string;
  kind: LightKind;
  x: number;
  y: number;
  radius: number;
  /** Irány fokban (0 = jobbra, 90 = lefelé). */
  dir: number;
  /** Fénykúp teljes szöge fokban (360 = pontfény). */
  spread: number;
  intensity: number;
  color: string;
  on?: boolean;
  flicker?: boolean;
}

export type HidingKind = 'box' | 'bush' | 'drain' | 'pipe';
export interface HidingSpotDef extends Rect { kind: HidingKind; }

export interface PickupDef { x: number; y: number; kind: 'cheese'; }

export type InteractKind = 'can' | 'flowerpot' | 'switch' | 'crossButton';
export interface InteractableDef {
  id: string;
  kind: InteractKind;
  x: number;
  y: number;
  /** switch: lámpa id; crossButton: út id */
  target?: string;
  /** can: lökés iránya (-1 balra, 1 jobbra) */
  dir?: number;
}

export interface EnemyDef {
  kind: 'cat' | 'dog';
  x: number;
  minX?: number;
  maxX?: number;
  /** dog: lánc hossza */
  chain?: number;
  /** Csak ettől a nehézségtől jelenik meg. */
  minDifficulty?: DifficultyId;
}

export interface RoadDef { id: string; x: number; w: number; interval: number; speed: number; }
export interface PuddleDef { x: number; w: number; }

export type ZoneKind = 'alley' | 'street' | 'road' | 'yard' | 'house' | 'park' | 'pond' | 'market';
export interface ZoneDef { x: number; w: number; kind: ZoneKind; }

export interface HintDef { x: number; w: number; key: string; }

/** Galamb: x = talppont közepe, y = talaj/párkány teteje. */
export interface PigeonDef { x: number; y: number; }
/** Bagoly a fán / lámpán: x, y = ülőhely (a bagoly talpa). */
export interface OwlDef { x: number; y: number; dir?: number; }
/** Egérfogó: x = bal széle, y = amin áll (talaj vagy polc teteje). */
export interface TrapDef { x: number; y: number; }
/** Víz (tó): ide esni halálos. */
export interface WaterDef { x: number; w: number; }
/** Díszlet: fa, kapu, szökőkút, standponyva stb. (csak rajz). */
export interface DecorDef { kind: 'tree' | 'gate' | 'fountain' | 'reeds' | 'lampPark'; x: number; y?: number; h?: number; }

export interface LevelDef {
  id: string;
  nameKey: string;
  width: number;
  height: number;
  groundY: number;
  ambient: number;
  spawn: Vec;
  goal: Rect;
  checkpoints: number[];
  zones: ZoneDef[];
  solids: SolidDef[];
  lights: LightDef[];
  hidingSpots: HidingSpotDef[];
  pickups: PickupDef[];
  interactables: InteractableDef[];
  enemies: EnemyDef[];
  roads: RoadDef[];
  puddles: PuddleDef[];
  hints: HintDef[];
  pigeons?: PigeonDef[];
  owls?: OwlDef[];
  traps?: TrapDef[];
  water?: WaterDef[];
  decor?: DecorDef[];
}
