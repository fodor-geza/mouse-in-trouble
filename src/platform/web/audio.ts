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

  /** Térhatású csatorna: hangerő a távolsággal csökken, pan a forrás iránya szerint. */
  private channel(x: number, listenerX: number): AudioNode {
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.value = Math.max(0.15, Math.min(1, 1 - Math.abs(x - listenerX) / 900));
    const panner = c.createStereoPanner();
    panner.pan.value = Math.max(-0.8, Math.min(0.8, (x - listenerX) / 500));
    g.connect(panner).connect(this.master!);
    return g;
  }

  /** Kutyaugatás: "vau-vau" – zengő fűrészhang formáns-szűrővel, levegős zajjal, érdes amplitúdóval. */
  private dogBark(out: AudioNode): void {
    const c = this.ctx!;
    const base = c.currentTime;
    for (const [delay, f0, vol] of [[0, 560, 0.55], [0.19, 500, 0.45]] as const) {
      const t = base + delay;
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * 0.7, t);
      o.frequency.exponentialRampToValueAtTime(f0, t + 0.025);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.5, t + 0.16);
      const rough = c.createOscillator();
      rough.frequency.value = 70;
      const roughGain = c.createGain();
      roughGain.gain.value = 0.35;
      const am = c.createGain();
      am.gain.value = 0.65;
      rough.connect(roughGain).connect(am.gain);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3000, t);
      lp.frequency.exponentialRampToValueAtTime(650, t + 0.16);
      const formant = c.createBiquadFilter();
      formant.type = 'peaking';
      formant.frequency.value = 1100;
      formant.Q.value = 2;
      formant.gain.value = 9;
      const env = c.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      o.connect(am).connect(lp).connect(formant).connect(env).connect(out);
      o.start(t);
      o.stop(t + 0.22);
      rough.start(t);
      rough.stop(t + 0.22);
      this.noiseTo(out, t, 0.09, 0.18, 'bandpass', 1400);
    }
  }

  /** Mély, érdes morgás: alacsony fűrészhang gyors amplitúdó-modulációval és torokzajjal. */
  private dogGrowl(out: AudioNode, dur = 1.3): void {
    const c = this.ctx!;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(82, t);
    o.frequency.linearRampToValueAtTime(105, t + dur * 0.6);
    o.frequency.linearRampToValueAtTime(90, t + dur);
    const vib = c.createOscillator();
    vib.frequency.value = 5.5;
    const vibGain = c.createGain();
    vibGain.gain.value = 5;
    vib.connect(vibGain).connect(o.frequency);
    const rough = c.createOscillator();
    rough.type = 'square';
    rough.frequency.value = 27;
    const roughGain = c.createGain();
    roughGain.gain.value = 0.45;
    const am = c.createGain();
    am.gain.value = 0.55;
    rough.connect(roughGain).connect(am.gain);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 650;
    lp.Q.value = 3;
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.5, t + 0.18);
    env.gain.setValueAtTime(0.5, t + dur - 0.3);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(am).connect(lp).connect(env).connect(out);
    for (const n of [o, vib, rough]) {
      n.start(t);
      n.stop(t + dur + 0.05);
    }
    this.noiseTo(out, t, dur, 0.06, 'bandpass', 380);
  }

  private noiseTo(out: AudioNode, t: number, dur: number, vol: number, filter: BiquadFilterType, freq: number): void {
    const c = this.ctx!;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t);
  }

  play(e: GameEvent, listenerX = 0): void {
    if (!this.enabled || !this.ctx) return;
    switch (e.type) {
      case 'jump': this.tone('sine', 1300, 2100, 0.09, 0.12); break;
      case 'land': this.noise(0.08, 0.15, 'lowpass', 500); break;
      case 'collect': this.tone('triangle', 880, 880, 0.08, 0.2); this.tone('triangle', 1320, 1320, 0.12, 0.2, 0.07); break;
      case 'meow': this.meow(); break;
      case 'hiss': this.noise(0.45, 0.22, 'highpass', 3000); break;
      case 'bark': this.dogBark(this.channel(e.x, listenerX)); break;
      case 'growl': this.dogGrowl(this.channel(e.x, listenerX)); break;
      case 'flutter': {
        // szárnycsapkodás: gyors, ritmusos levegős csattanások
        const out = this.channel(e.x, listenerX);
        for (let i = 0; i < 9; i++) this.noiseTo(out, this.ctx.currentTime + i * 0.07, 0.06, 0.22 - i * 0.015, 'bandpass', 1800 + (i % 3) * 400);
        break;
      }
      case 'hoot': {
        // "hu… huuu": tompa, mély szinusz enyhe vibrátóval
        const out = this.channel(e.x, listenerX);
        const t0 = this.ctx.currentTime;
        for (const [d, dur, f] of [[0, 0.22, 400], [0.42, 0.55, 380]] as const) {
          const o = this.ctx.createOscillator();
          o.type = 'sine';
          o.frequency.setValueAtTime(f, t0 + d);
          o.frequency.linearRampToValueAtTime(f * 0.92, t0 + d + dur);
          const lfo = this.ctx.createOscillator();
          lfo.frequency.value = 6;
          const lg = this.ctx.createGain();
          lg.gain.value = 6;
          lfo.connect(lg).connect(o.frequency);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, t0 + d);
          g.gain.exponentialRampToValueAtTime(0.18, t0 + d + 0.06);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + dur);
          o.connect(g).connect(out);
          o.start(t0 + d);
          o.stop(t0 + d + dur + 0.05);
          lfo.start(t0 + d);
          lfo.stop(t0 + d + dur + 0.05);
        }
        break;
      }
      case 'screech': {
        const out = this.channel(e.x, listenerX);
        this.noiseTo(out, this.ctx.currentTime, 0.5, 0.25, 'bandpass', 3200);
        this.tone('sawtooth', 2400, 1300, 0.45, 0.08);
        break;
      }
      case 'trapSnap':
        this.noise(0.05, 0.4, 'highpass', 2500);
        this.tone('triangle', 1900, 1700, 0.25, 0.1);
        this.tone('triangle', 2900, 2600, 0.2, 0.06, 0.01);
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
        if (e.material === 'clay') {
          this.noise(0.25, 0.35, 'highpass', 2200);
          this.noise(0.12, 0.3, 'lowpass', 300);
          for (const [f, d] of [[1850, 0], [2650, 0.015], [1400, 0.05], [3100, 0.07]] as const) this.tone('triangle', f, f * 0.9, 0.09, 0.08, d);
          break;
        }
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
