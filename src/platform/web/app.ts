// Webes játékkeret: fix időlépéses ciklus, állapotgép (menü/játék/szünet/eredmény), összekötés.
import { DIFFICULTIES, DIFFICULTY, type DifficultyId } from '../../core/difficulty';
import { I18n, LANGS, type Lang } from '../../core/i18n';
import { emptyInput } from '../../core/input';
import { World } from '../../core/world';
import { DICTS, LEVELS } from '../../data';
import { WebAudio } from './audio';
import { setupFullscreen } from './fullscreen';
import { WebInput } from './input';
import { Renderer } from './render/renderer';
import { webStorage } from './storage';
import { Ui } from './ui';

type Mode = 'menu' | 'playing' | 'paused' | 'result';
const STEP = 1 / 60;

export class App {
  private i18n: I18n;
  private renderer: Renderer;
  private input: WebInput;
  private audio = new WebAudio();
  private ui: Ui;
  private world: World;
  private mode: Mode = 'menu';
  private acc = 0;
  private last = 0;
  private endTimer = 0;
  private hints = true;
  private difficulty: DifficultyId = 'normal';
  private levelIndex = 0;
  /** A legmagasabb feloldott pálya indexe. */
  private unlocked = 0;
  private readonly isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  constructor(canvas: HTMLCanvasElement) {
    const stored = webStorage.get('lang') as Lang | null;
    const lang: Lang = stored && LANGS.includes(stored) ? stored : navigator.language.toLowerCase().startsWith('hu') ? 'hu' : 'en';
    this.i18n = new I18n(DICTS, lang);
    this.audio.enabled = webStorage.get('sound') !== 'off';
    this.hints = webStorage.get('hints') !== 'off';
    const sd = webStorage.get('difficulty') as DifficultyId | null;
    if (sd && DIFFICULTIES.includes(sd)) this.difficulty = sd;
    this.unlocked = Math.min(LEVELS.length - 1, Math.max(0, Number(webStorage.get('unlocked') ?? 0) || 0));
    this.levelIndex = Math.min(this.unlocked, Math.max(0, Number(webStorage.get('level') ?? 0) || 0));

    this.renderer = new Renderer(canvas);
    // Érintőképernyőn a vezérlőgombok a játéktér alatti sávba kerülnek (lásd styles.css).
    document.body.classList.toggle('touch-ui', this.isTouch);
    if (this.isTouch) this.renderer.darkness = 0.64;
    this.input = new WebInput(canvas, (x, y) => this.renderer.toLogical(x, y));
    this.input.bindTouchButtons(document.getElementById('touch')!);
    this.input.onToggleHints = () => this.toggleHints();
    this.input.onPause = () => {
      if (this.mode === 'playing') this.pause();
      else if (this.mode === 'paused') this.resume();
    };

    this.ui = new Ui(this.i18n, {
      onPlay: () => this.newGame(),
      onResume: () => this.resume(),
      onPause: () => this.pause(),
      onRestart: () => this.newGame(),
      onMainMenu: () => this.toMenu(),
      onLang: (l) => this.setLang(l),
      onToggleSound: () => {
        this.audio.enabled = !this.audio.enabled;
        webStorage.set('sound', this.audio.enabled ? 'on' : 'off');
        this.refreshUi();
      },
      onToggleHints: () => this.toggleHints(),
      onLevel: (i) => {
        if (i > this.unlocked) return;
        this.levelIndex = i;
        webStorage.set('level', String(i));
        this.world = new World(LEVELS[i]);
        this.renderer.prepare(this.world, this.i18n);
        this.refreshUi();
      },
      onNext: () => {
        if (this.levelIndex < LEVELS.length - 1) {
          this.levelIndex++;
          webStorage.set('level', String(this.levelIndex));
        }
        this.newGame();
      },
      onDifficulty: (d) => {
        this.difficulty = d;
        webStorage.set('difficulty', d);
        this.refreshUi();
      },
    });

    this.world = new World(LEVELS[this.levelIndex]);
    this.renderer.prepare(this.world, this.i18n);
    this.refreshUi();
    this.ui.show('menu');

    this.fit();
    window.addEventListener('resize', () => this.fit());
    setupFullscreen(document.getElementById('fullscreenBtn')!, () => this.fit());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'playing') this.pause();
    });
  }

  /** Vászon méretezése; érintős módban a gombsáv magasságát kihagyjuk alul. */
  private fit(): void {
    const bar = this.isTouch ? document.getElementById('touch')!.offsetHeight : 0;
    this.renderer.resize(bar);
  }

  start(): void {
    // Fejlesztéshez: konzolból elérhető állapot (window.__app.world), élesben nincs benne.
    if (import.meta.env.DEV) (window as unknown as { __app: App }).__app = this;
    requestAnimationFrame((t) => this.frame(t));
  }

  // ------------------------------------------------------------ állapotváltások

  private newGame(): void {
    (document.activeElement as HTMLElement | null)?.blur();
    this.audio.unlock();
    this.world = new World(LEVELS[this.levelIndex], DIFFICULTY[this.difficulty], Date.now() & 0xffff);
    this.renderer.prepare(this.world, this.i18n);
    this.renderer.reset();
    this.input.clear();
    this.mode = 'playing';
    this.endTimer = 0;
    this.acc = 0;
    this.ui.show(null);
    this.ui.setInGameControls(true, this.isTouch);
  }

  private pause(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.ui.show('pause');
    this.ui.setInGameControls(false, this.isTouch);
  }

  private resume(): void {
    (document.activeElement as HTMLElement | null)?.blur();
    if (this.mode !== 'paused') return;
    this.audio.unlock();
    this.input.clear();
    this.mode = 'playing';
    this.ui.show(null);
    this.ui.setInGameControls(true, this.isTouch);
  }

  private toMenu(): void {
    this.mode = 'menu';
    this.world = new World(LEVELS[this.levelIndex]);
    this.renderer.prepare(this.world, this.i18n);
    this.refreshUi();
    this.renderer.reset();
    this.ui.show('menu');
    this.ui.setInGameControls(false, this.isTouch);
  }

  private refreshUi(): void {
    this.ui.translate(this.audio.enabled, this.hints, this.difficulty);
    this.ui.setLevels(LEVELS.length, this.unlocked, this.levelIndex);
  }

  private toggleHints(): void {
    this.hints = !this.hints;
    webStorage.set('hints', this.hints ? 'on' : 'off');
    this.refreshUi();
  }

  private setLang(l: Lang): void {
    this.i18n.setLang(l);
    webStorage.set('lang', l);
    this.refreshUi();
    this.renderer.prepare(this.world, this.i18n);
  }

  // ------------------------------------------------------------ ciklus

  private frame(ts: number): void {
    const dt = Math.min(0.1, (ts - this.last) / 1000 || 0);
    this.last = ts;

    if (this.mode === 'playing') {
      this.acc += dt;
      while (this.acc >= STEP) {
        // A "pressed" események csak az első lépésben jönnek, utána üresek.
        this.world.update(STEP, this.input.consume(this.world.camera.x, this.world.camera.y));
        const events = this.world.drainEvents();
        for (const e of events) this.audio.play(e, this.world.player.cx);
        this.renderer.onEvents(events, this.world, this.i18n);
        this.acc -= STEP;
      }
      if (this.world.status === 'won' || this.world.status === 'gameOver') {
        this.endTimer += dt;
        if (this.endTimer > 1.3) {
          this.mode = 'result';
          this.ui.setInGameControls(false, this.isTouch);
          const won = this.world.status === 'won';
          if (won && this.levelIndex + 1 > this.unlocked && this.levelIndex + 1 < LEVELS.length) {
            this.unlocked = this.levelIndex + 1;
            webStorage.set('unlocked', String(this.unlocked));
          }
          this.ui.showResult(won, this.world.cheese, this.world.totalCheese, this.world.time, this.difficulty, this.levelIndex < LEVELS.length - 1);
        }
      }
    } else if (this.mode === 'menu') {
      // "Attract mode": a világ él a menü mögött (macska járőrözik, lámpa villog).
      this.world.update(dt, emptyInput());
      this.world.drainEvents();
    }

    this.renderer.render(this.world, this.i18n, this.mode === 'playing' ? dt : 0, this.mode === 'playing', this.hints);
    requestAnimationFrame((t) => this.frame(t));
  }
}
