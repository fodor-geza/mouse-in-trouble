// DOM-alapú menük (főmenü, súgó, szünet, eredmény). Csak a webes réteg része.
import { DIFFICULTIES, type DifficultyId } from '../../core/difficulty';
import { LANGS, type I18n, type Lang } from '../../core/i18n';

export type Screen = 'menu' | 'howto' | 'pause' | 'result' | null;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export interface UiHandlers {
  onPlay(): void;
  onResume(): void;
  onPause(): void;
  onRestart(): void;
  onMainMenu(): void;
  onLang(lang: Lang): void;
  onToggleSound(): void;
  onToggleHints(): void;
  onDifficulty(d: DifficultyId): void;
}

export class Ui {
  private screens = ['menu', 'howto', 'pause', 'result'];

  constructor(private i18n: I18n, h: UiHandlers) {
    $('playBtn').addEventListener('click', h.onPlay);
    $('howtoBtn').addEventListener('click', () => this.show('howto'));
    $('resumeBtn').addEventListener('click', h.onResume);
    $('soundBtn').addEventListener('click', h.onToggleSound);
    $('pauseBtn').addEventListener('click', h.onPause);
    document.querySelectorAll<HTMLElement>('[data-diff]').forEach((b) =>
      b.addEventListener('click', () => {
        const d = b.dataset.diff as DifficultyId;
        if (DIFFICULTIES.includes(d)) h.onDifficulty(d);
      }),
    );
    document.querySelectorAll('[data-hints-toggle]').forEach((b) => b.addEventListener('click', h.onToggleHints));
    document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => this.show('menu')));
    document.querySelectorAll('[data-restart]').forEach((b) => b.addEventListener('click', h.onRestart));
    document.querySelectorAll('[data-mainmenu]').forEach((b) => b.addEventListener('click', h.onMainMenu));
    document.querySelectorAll<HTMLElement>('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => {
        const l = b.dataset.lang as Lang;
        if (LANGS.includes(l)) h.onLang(l);
      }),
    );
  }

  show(screen: Screen): void {
    for (const s of this.screens) $(s).classList.toggle('hidden', s !== screen);
  }

  setInGameControls(visible: boolean, touch: boolean): void {
    $('pauseBtn').classList.toggle('hidden', !visible);
    $('touch').classList.toggle('hidden', !(visible && touch));
  }

  translate(soundOn: boolean, hintsOn: boolean, diff: DifficultyId): void {
    document.documentElement.lang = this.i18n.lang;
    document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
      el.textContent = this.i18n.t(el.dataset.i18n!);
    });
    document.querySelectorAll<HTMLElement>('[data-lang]').forEach((b) => b.classList.toggle('on', b.dataset.lang === this.i18n.lang));
    document.querySelectorAll<HTMLElement>('[data-diff]').forEach((b) => b.classList.toggle('on', b.dataset.diff === diff));
    $('soundBtn').textContent = this.i18n.t(soundOn ? 'menu.on' : 'menu.off');
    document.querySelectorAll<HTMLElement>('[data-hints-toggle]').forEach((b) => {
      b.textContent = this.i18n.t(hintsOn ? 'menu.on' : 'menu.off');
    });
  }

  showResult(win: boolean, cheese: number, total: number, time: number, diff: DifficultyId): void {
    const t = this.i18n;
    $('resultIcon').textContent = win ? '🏠' : '😿';
    $('resultTitle').textContent = t.t(win ? 'result.win' : 'result.lose');
    $('resultText').textContent = t.t(win ? 'result.winText' : 'result.loseText');
    const mm = Math.floor(time / 60);
    const ss = Math.floor(time % 60).toString().padStart(2, '0');
    $('resultStats').textContent = `${t.t(`diff.${diff}`)} · ${t.t('result.cheese', { n: cheese, total })} · ${t.t('result.time', { t: `${mm}:${ss}` })}`;
    this.show('result');
  }
}
