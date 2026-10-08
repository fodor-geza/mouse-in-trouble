import './styles.css';
import { App } from './platform/web/app';

async function boot(): Promise<void> {
  // A háttér feliratai canvasra kerülnek, ezért megvárjuk a betűtípust (offline fallback: system-ui).
  try {
    await Promise.race([document.fonts.load('700 16px Fredoka'), new Promise((r) => setTimeout(r, 1500))]);
  } catch {
    /* nincs font – maradunk a rendszerfontnál */
  }
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  new App(canvas).start();
}

void boot();
