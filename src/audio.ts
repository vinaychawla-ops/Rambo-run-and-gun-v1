import { Music } from "./music";
import type { SimEvent } from "./sim/types";

const LS_MUSIC = "rrg.music", LS_ALL = "rrg.sound";

/** Web Audio: SFX synthesized in code, music through the sequencer. Starts only after the first user key press. */
export class Audio {
  ctx: AudioContext | null = null;
  music: Music | null = null;
  private master!: GainNode; private musicBus!: GainNode; private sfxBus!: GainNode;
  musicOn = localStorage.getItem(LS_MUSIC) !== "0";
  soundOn = localStorage.getItem(LS_ALL) !== "0";
  private pending: (() => void)[] = [];

  /** Call from a keydown handler. Safe to call repeatedly. */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain(); this.musicBus = this.ctx.createGain(); this.sfxBus = this.ctx.createGain();
      this.musicBus.connect(this.master); this.sfxBus.connect(this.master);
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this.musicBus.gain.value = 0.35; this.sfxBus.gain.value = 0.8;
      this.applyGains();
      this.music = new Music(this.ctx, this.musicBus);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    const p = this.pending; this.pending = []; p.forEach((f) => f());
  }

  private applyGains(): void {
    this.master.gain.value = this.soundOn ? 1 : 0;
    this.musicBus.gain.value = this.musicOn ? 0.35 : 0;
  }
  toggleMusic(): void { this.musicOn = !this.musicOn; localStorage.setItem(LS_MUSIC, this.musicOn ? "1" : "0"); if (this.ctx) this.applyGains(); }
  toggleSound(): void { this.soundOn = !this.soundOn; localStorage.setItem(LS_ALL, this.soundOn ? "1" : "0"); if (this.ctx) this.applyGains(); }

  /** Start a music loop. If audio is still locked, it starts right after the first key press. */
  play(name: string, onEnd?: () => void): void {
    if (!this.music) { this.pending = [() => this.music?.play(name, onEnd)]; return; }
    this.music.play(name, onEnd);
  }
  stopMusic(): void { this.pending = []; this.music?.stop(); }
  pause(): void { void this.ctx?.suspend(); }
  resume(): void { if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume(); }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }
  private noiseBurst(dur: number, vol: number, freq: number, delay = 0): void {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t);
  }

  sfx(ev: SimEvent): void {
    if (!this.ctx) return;
    switch (ev) {
      case "shoot": this.tone("square", 900, 300, 0.08, 0.25); break;
      case "spread": this.tone("square", 700, 200, 0.1, 0.22); this.noiseBurst(0.08, 0.15, 5000); break;
      case "hit": this.noiseBurst(0.05, 0.25, 3000); break;
      case "kill": this.noiseBurst(0.22, 0.4, 2200); this.tone("triangle", 300, 60, 0.2, 0.3); break;
      case "pdeath": this.tone("square", 600, 60, 0.5, 0.35); this.noiseBurst(0.3, 0.3, 1500); break;
      case "pickup": [523, 659, 784, 1047].forEach((f, i) => this.tone("square", f, f, 0.07, 0.22, i * 0.06)); break;
      case "bosshit": this.tone("square", 120, 80, 0.08, 0.3); break;
      case "bossboom": this.noiseBurst(0.5, 0.5, 900); this.tone("triangle", 120, 30, 0.5, 0.4); break;
      case "oneup": [659, 784, 1319].forEach((f, i) => this.tone("square", f, f, 0.08, 0.2, i * 0.08)); break;
      default: break;
    }
  }
}
