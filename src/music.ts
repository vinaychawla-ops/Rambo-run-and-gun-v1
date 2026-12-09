import { NoteEv, Track, TRACKS } from "./tracks";

/** Seconds per 16th-note step. */
export const stepSeconds = (bpm: number): number => 60 / bpm / 4;

/** Map an absolute step counter to a position inside the track (handles looping). Returns -1 when a one-shot has ended. */
export function posForAbs(t: Track, abs: number): number {
  if (abs < t.steps) return abs;
  if (!t.loop) return -1;
  return t.loopStart + ((abs - t.steps) % (t.steps - t.loopStart));
}

/** Absolute audio time of step `abs`, given the time of step 0. */
export const timeForAbs = (t: Track, startTime: number, abs: number): number => startTime + abs * stepSeconds(t.bpm);

export const midiToHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export function indexByStep(t: Track): Map<number, NoteEv[]> {
  const map = new Map<number, NoteEv[]>();
  for (const n of t.notes) { const a = map.get(n.s); if (a) a.push(n); else map.set(n.s, [n]); }
  return map;
}

/** Look-ahead step sequencer on top of Web Audio. Music bus and master gain are set by the caller. */
export class Music {
  private ctx: AudioContext;
  private dest: AudioNode;
  private bus: GainNode | null = null;
  private noise: AudioBuffer;
  private waves: PeriodicWave[];
  private cur: { track: Track; idx: Map<number, NoteEv[]>; start: number; next: number; onEnd?: () => void } | null = null;
  private timer: number | null = null;
  currentName = "";

  constructor(ctx: AudioContext, dest: AudioNode) {
    this.ctx = ctx; this.dest = dest;
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < d.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; d[i] = (seed / 0xffffffff) * 2 - 1; }
    this.waves = [0.125, 0.25, 0.5].map((duty) => {
      const N = 32, real = new Float32Array(N + 1), imag = new Float32Array(N + 1);
      for (let n = 1; n <= N; n++) imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
      return ctx.createPeriodicWave(real, imag);
    });
  }

  play(name: string, onEnd?: () => void): void {
    const track = TRACKS[name];
    if (!track) return;
    this.stop();
    this.currentName = name;
    this.bus = this.ctx.createGain();
    this.bus.connect(this.dest);
    this.cur = { track, idx: indexByStep(track), start: this.ctx.currentTime + 0.06, next: 0, onEnd };
    this.timer = window.setInterval(() => this.pump(), 25);
    this.pump();
  }

  stop(): void {
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    this.cur = null; this.currentName = "";
    const old = this.bus; this.bus = null;
    if (old) { // fade out quickly so already-scheduled notes do not click or linger
      old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.01);
      window.setTimeout(() => old.disconnect(), 300);
    }
  }

  private pump(): void {
    const c = this.cur;
    if (!c) return;
    const horizon = this.ctx.currentTime + 0.12;
    while (timeForAbs(c.track, c.start, c.next) < horizon) {
      const pos = posForAbs(c.track, c.next);
      if (pos < 0) {
        const cb = c.onEnd; this.stop(); cb?.();
        return;
      }
      const when = timeForAbs(c.track, c.start, c.next);
      for (const n of c.idx.get(pos) ?? []) this.voice(n, when, stepSeconds(c.track.bpm));
      c.next++;
    }
  }

  private voice(n: NoteEv, when: number, step: number): void {
    const ctx = this.ctx, dur = n.l * step;
    const g = ctx.createGain();
    g.connect(this.bus!);
    if (n.ch === 3) {
      const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const f = ctx.createBiquadFilter();
      if (n.m === 0) { f.type = "highpass"; f.frequency.value = 6000; }
      else if (n.m === 1) { f.type = "bandpass"; f.frequency.value = 1800; }
      else { f.type = "lowpass"; f.frequency.value = 160; }
      const len = n.m === 0 ? 0.04 : n.m === 1 ? 0.12 : 0.1;
      g.gain.setValueAtTime(n.v, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + len);
      src.connect(f); f.connect(g);
      src.start(when); src.stop(when + len + 0.02);
      return;
    }
    const osc = ctx.createOscillator();
    if (n.ch === 2) osc.type = "triangle";
    else osc.setPeriodicWave(this.waves[n.d ?? 1]);
    osc.frequency.value = midiToHz(n.m);
    const peak = n.v * (n.ch === 2 ? 1 : 0.6);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.005);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.6), when + Math.min(dur, 0.15));
    g.gain.setValueAtTime(Math.max(0.0002, peak * 0.6), when + Math.max(0.01, dur - 0.02));
    g.gain.linearRampToValueAtTime(0.0001, when + dur);
    if (n.ch === 0 && n.d === 1 && n.l >= 4) { // light vibrato on held lead notes
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 6; depth.gain.value = 10;
      lfo.connect(depth); depth.connect(osc.detune);
      lfo.start(when + 0.1); lfo.stop(when + dur + 0.02);
    }
    osc.connect(g);
    osc.start(when); osc.stop(when + dur + 0.02);
  }
}
