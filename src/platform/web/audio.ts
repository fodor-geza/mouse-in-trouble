// Szintetizált hangeffektek WebAudio-val (nincs szükség hangfájlra).
// Androidon a GameEvent → hang leképezés ugyanez, csak SoundPool-lal.
import type { GameEvent } from '../../core/events';

export class WebAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;

  /** Csak felhasználói gesztus után hívható (böngésző-szabály). */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, filter: BiquadFilterType, freq: number, delay = 0): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime + delay;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  private meow(): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(480, t);
    o.frequency.linearRampToValueAtTime(760, t + 0.18);
    o.frequency.linearRampToValueAtTime(420, t + 0.5);
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(1800, t + 0.2);
    f.Q.value = 4;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(f).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.6);
  }

  play(e: GameEvent): void {
    if (!this.enabled || !this.ctx) return;
    switch (e.type) {
      case 'jump': this.tone('sine', 1300, 2100, 0.09, 0.12); break;
      case 'land': this.noise(0.08, 0.15, 'lowpass', 500); break;
      case 'collect': this.tone('triangle', 880, 880, 0.08, 0.2); this.tone('triangle', 1320, 1320, 0.12, 0.2, 0.07); break;
      case 'meow': this.meow(); break;
      case 'hiss': this.noise(0.45, 0.22, 'highpass', 3000); break;
      case 'bark':
        this.tone('square', 190, 110, 0.12, 0.18);
        this.noise(0.1, 0.12, 'lowpass', 900);
        this.tone('square', 210, 120, 0.12, 0.16, 0.16);
        break;
      case 'carSpawn': this.noise(0.9, 0.08, 'lowpass', 300); break;
      case 'horn': this.tone('square', 420, 410, 0.25, 0.08); this.tone('square', 520, 510, 0.25, 0.06); break;
      case 'caught':
        if (e.by === 'car') { this.noise(0.2, 0.3, 'lowpass', 200); this.tone('sine', 1800, 300, 0.4, 0.12, 0.05); }
        else this.tone('sawtooth', 600, 120, 0.6, 0.15);
        break;
      case 'switch': this.noise(0.04, 0.3, 'highpass', 2000); this.tone('sawtooth', 120, 60, 0.3, 0.06); break;
      case 'button': this.tone('square', 1000, 1000, 0.07, 0.08); this.tone('square', 1000, 1000, 0.07, 0.08, 0.15); break;
      case 'push': this.tone('triangle', 300, 500, 0.06, 0.1); break;
      case 'canDrop':
        for (const [f, d] of [[820, 0], [1270, 0.01], [2140, 0.02], [960, 0.18], [1500, 0.19]] as const) this.tone('sine', f, f * 0.97, 0.35, 0.12, d);
        break;
      case 'splash': this.noise(0.3, 0.2, 'bandpass', 1500); break;
      case 'hide': this.noise(0.15, 0.08, 'bandpass', 800); break;
      case 'checkpoint': this.tone('triangle', 660, 990, 0.2, 0.12); break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, 0.25, 0.18, i * 0.12));
        break;
      case 'gameOver':
        [392, 330, 262, 196].forEach((f, i) => this.tone('triangle', f, f * 0.98, 0.3, 0.16, i * 0.18));
        break;
      default: break;
    }
  }
}
