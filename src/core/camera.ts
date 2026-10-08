import { clamp } from './math';

export class Camera {
  x = 0;
  y = 0;

  constructor(public readonly w: number, public readonly h: number) {}

  follow(targetX: number, levelW: number, dt: number): void {
    const goal = clamp(targetX - this.w * 0.45, 0, Math.max(0, levelW - this.w));
    this.x += (goal - this.x) * Math.min(1, dt * 4);
  }

  snap(targetX: number, levelW: number): void {
    this.x = clamp(targetX - this.w * 0.45, 0, Math.max(0, levelW - this.w));
  }
}
