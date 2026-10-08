// A játékmag eseményei. A platformréteg (hang, effektek, UI) ezekre reagál,
// a core sosem hív közvetlenül hangot vagy rajzolást.

export type CaughtBy = 'cat' | 'dog' | 'car' | 'owl' | 'trap' | 'water';

export type GameEvent =
  | { type: 'jump' }
  | { type: 'land' }
  | { type: 'collect'; x: number; y: number }
  | { type: 'noise'; x: number; y: number; r: number }
  | { type: 'meow'; x: number }
  | { type: 'hiss'; x: number }
  | { type: 'bark'; x: number }
  | { type: 'growl'; x: number }
  | { type: 'flutter'; x: number }
  | { type: 'hoot'; x: number }
  | { type: 'screech'; x: number }
  | { type: 'trapSnap'; x: number; y: number }
  | { type: 'carSpawn' }
  | { type: 'horn' }
  | { type: 'caught'; by: CaughtBy }
  | { type: 'switch'; on: boolean; x: number; y: number }
  | { type: 'button' }
  | { type: 'push' }
  | { type: 'canDrop'; x: number; y: number; material: 'metal' | 'clay' }
  | { type: 'splash'; x: number; y: number }
  | { type: 'hide' }
  | { type: 'unhide' }
  | { type: 'noHide' }
  | { type: 'tooFar' }
  | { type: 'nothingToUse' }
  | { type: 'checkpoint' }
  | { type: 'respawn' }
  | { type: 'win' }
  | { type: 'gameOver' };
