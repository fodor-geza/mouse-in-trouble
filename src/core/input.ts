import type { Vec } from './math';

/**
 * Platformfüggetlen bemenet egy szimulációs lépésre.
 * A webes réteg billentyűzetből/egérből/érintésből állítja elő, Androidon a touch-handler.
 */
export interface InputState {
  left: boolean;
  right: boolean;
  /** Ugrás gomb nyomva tartva (változó ugrásmagasság). */
  jump: boolean;
  /** Ugrás gomb épp most lett lenyomva. */
  jumpPressed: boolean;
  /** Elbújás / előbújás. */
  hidePressed: boolean;
  /** A legközelebbi elérhető tárgy használata (billentyűs point & click). */
  usePressed: boolean;
  /** Lopakodás (lassú, csendes). */
  sneak: boolean;
  /** Kattintás/koppintás világkoordinátában (point & click). */
  click: Vec | null;
}

export const emptyInput = (): InputState => ({
  left: false,
  right: false,
  jump: false,
  jumpPressed: false,
  hidePressed: false,
  usePressed: false,
  sneak: false,
  click: null,
});
