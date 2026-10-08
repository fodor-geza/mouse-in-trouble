// Böngészős bemenet: billentyűzet, egér/érintés a vásznon (point & click), érintőgombok.
import type { InputState } from '../../core/input';
import type { Vec } from '../../core/math';

export class WebInput {
  private keys = new Set<string>();
  private jumpQueued = false;
  private hideQueued = false;
  private useQueued = false;
  private clickQueued: Vec | null = null;
  private touch = { left: false, right: false, jump: false };
  sneakToggle = false;
  /** Pause/Esc lenyomás – a játékkeret kezeli. */
  onPause: (() => void) | null = null;
  /** Tippek ki/be (H). */
  onToggleHints: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, private toLogical: (x: number, y: number) => Vec) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) this.jumpQueued = true;
      if (['ArrowDown', 'KeyS'].includes(e.code)) this.hideQueued = true;
      if (['KeyE', 'Enter', 'NumpadEnter'].includes(e.code)) this.useQueued = true;
      if (e.code === 'KeyH') this.onToggleHints?.();
      if (['Escape', 'KeyP'].includes(e.code)) this.onPause?.();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (e) => {
      this.clickQueued = this.toLogical(e.clientX, e.clientY);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Érintőgombok bekötése (data-touch="left|right|jump|hide|use|sneak"). */
  bindTouchButtons(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>('[data-touch]').forEach((el) => {
      const kind = el.dataset.touch!;
      const set = (v: boolean) => {
        if (kind === 'left' || kind === 'right' || kind === 'jump') this.touch[kind] = v;
        el.classList.toggle('active', v || (kind === 'sneak' && this.sneakToggle));
      };
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        if (kind === 'jump') this.jumpQueued = true;
        if (kind === 'hide') this.hideQueued = true;
        if (kind === 'use') this.useQueued = true;
        if (kind === 'sneak') this.sneakToggle = !this.sneakToggle;
        set(true);
      });
      const up = () => set(false);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    });
  }

  /**
   * A következő szimulációs lépés bemenete. A "pressed" események csak egyszer jönnek ki.
   * A kattintást a kamera alapján világkoordinátára váltjuk.
   */
  consume(camX: number, camY: number): InputState {
    const k = this.keys;
    const s: InputState = {
      left: k.has('ArrowLeft') || k.has('KeyA') || this.touch.left,
      right: k.has('ArrowRight') || k.has('KeyD') || this.touch.right,
      jump: k.has('Space') || k.has('ArrowUp') || k.has('KeyW') || this.touch.jump,
      jumpPressed: this.jumpQueued,
      hidePressed: this.hideQueued,
      usePressed: this.useQueued,
      sneak: k.has('ShiftLeft') || k.has('ShiftRight') || this.sneakToggle,
      click: this.clickQueued ? { x: this.clickQueued.x + camX, y: this.clickQueued.y + camY } : null,
    };
    this.jumpQueued = false;
    this.hideQueued = false;
    this.useQueued = false;
    this.clickQueued = null;
    return s;
  }

  clear(): void {
    this.keys.clear();
    this.jumpQueued = this.hideQueued = this.useQueued = false;
    this.clickQueued = null;
  }
}
