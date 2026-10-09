// Teljes képernyő gomb és F billentyű. Csak a webes réteg része.
// Mobilon teljes képernyőnél fekvő tájolásra is próbálunk zárni (ahol a böngésző engedi).

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

const doc = document as FsDoc;

// Ikonok SVG-ben, mert a ⛶-féle jelek nem minden mobilos betűkészletben vannak meg.
const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON_ENTER = svg('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5');
const ICON_EXIT = svg('M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5');

export const fullscreenSupported = (): boolean => !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);

const isFullscreen = (): boolean => !!(doc.fullscreenElement || doc.webkitFullscreenElement);

async function enter(): Promise<void> {
  const el = document.documentElement as FsEl;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else el.webkitRequestFullscreen?.();
  } catch {
    return; // a böngésző/keret megtagadta
  }
  try {
    await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape');
  } catch {
    // asztali gépen és sok mobilon nem zárható – nem baj
  }
}

function exit(): void {
  if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => {});
  else doc.webkitExitFullscreen?.();
}

export function toggleFullscreen(): void {
  if (isFullscreen()) exit();
  else void enter();
}

/** Bekapcsolja a gombot (ha a böngésző támogatja) és az F billentyűt. */
export function setupFullscreen(btn: HTMLElement, onChange: () => void): void {
  if (!fullscreenSupported()) {
    btn.classList.add('hidden');
    return;
  }
  const update = () => {
    const on = isFullscreen();
    btn.innerHTML = on ? ICON_EXIT : ICON_ENTER;
    btn.classList.toggle('on', on);
    onChange();
  };
  btn.addEventListener('click', () => {
    toggleFullscreen();
    btn.blur(); // a Szóköz ne kapcsolja újra
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat) toggleFullscreen();
  });
  document.addEventListener('fullscreenchange', update);
  document.addEventListener('webkitfullscreenchange', update);
  update();
}
