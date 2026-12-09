// Original chiptune compositions, written as note data. Nothing here is copied or transcribed from any existing game.
// Channels: 0 = pulse lead, 1 = pulse harmony/arpeggio, 2 = triangle bass, 3 = noise drums.
// A step is a 16th note. Drum notes: 0 = hi-hat, 1 = snare, 2 = kick.

export interface NoteEv { s: number; ch: 0 | 1 | 2 | 3; m: number; l: number; v: number; d?: 0 | 1 | 2 }
export interface Track { name: string; bpm: number; steps: number; loopStart: number; loop: boolean; notes: NoteEv[] }

const A4 = 69;
type Phrase = [number, number][]; // [semitones from root, steps]; semitone -99 is a rest

/** Place a phrase starting at `at`; returns the step after it. */
function lay(out: NoteEv[], at: number, ph: Phrase, root: number, ch: 0 | 1, v: number, d: 0 | 1 | 2): number {
  let s = at;
  for (const [semi, l] of ph) {
    if (semi !== -99) out.push({ s, ch, m: root + semi, l, v, d });
    s += l;
  }
  return s;
}

// Chord roots per bar for the main theme, A natural minor: Am Am G Am | F G Am Am
const MAIN_BARS = [0, 0, -2, 0, -4, -2, 0, 0];
const chordTones = (r: number): number[] => (r === -2 ? [0, 4, 7] : r === -4 ? [0, 4, 7] : [0, 3, 7]);

function bassBar(out: NoteEv[], at: number, root: number, drive: boolean): void {
  const r = root + A4 - 36;
  for (let i = 0; i < 8; i++) {
    const oct = drive && i % 4 === 3 ? 12 : 0;
    out.push({ s: at + i * 2, ch: 2, m: r + oct, l: 2, v: 0.9 });
  }
}
function arpBar(out: NoteEv[], at: number, root: number): void {
  const ct = chordTones(root).map((t) => A4 - 12 + root + t);
  const pat = [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 2, 1, 2];
  pat.forEach((k, i) => out.push({ s: at + i, ch: 1, m: ct[k] + 12, l: 1, v: 0.35, d: 0 }));
}
function drumBar(out: NoteEv[], at: number, fill: boolean): void {
  for (let i = 0; i < 16; i++) {
    if (i % 2 === 0) out.push({ s: at + i, ch: 3, m: 0, l: 1, v: 0.25 });
    if (i === 0 || i === 8 || i === 10) out.push({ s: at + i, ch: 3, m: 2, l: 1, v: 0.7 });
    if (i === 4 || i === 12) out.push({ s: at + i, ch: 3, m: 1, l: 1, v: 0.6 });
  }
  if (fill) for (const i of [13, 14, 15]) out.push({ s: at + i, ch: 3, m: 1, l: 1, v: 0.5 });
}

// Lead phrases, two bars each (32 steps), semitones from A4.
const A1: Phrase = [[0, 2], [3, 2], [7, 4], [5, 2], [3, 2], [0, 4], [-2, 2], [0, 2], [3, 4], [7, 2], [10, 2], [12, 4]];
const A2: Phrase = [[12, 2], [10, 2], [7, 4], [5, 2], [7, 2], [3, 4], [0, 2], [3, 2], [5, 2], [7, 2], [5, 2], [3, 2], [2, 2], [0, 2]];
const B1: Phrase = [[12, 3], [12, 3], [10, 2], [12, 4], [15, 4], [14, 3], [14, 3], [12, 2], [14, 4], [10, 4]];
const B2: Phrase = [[7, 3], [7, 3], [5, 2], [7, 4], [10, 4], [12, 2], [10, 2], [7, 2], [5, 2], [3, 4], [0, 4]];

function buildMain(): Track {
  const n: NoteEv[] = [];
  const BAR = 16;
  // 2-bar intro (bass + drums), then 4 sections of 8 bars: A, B, A (lead varied), C (bass-driven break)
  const sections: { lead: Phrase[]; drive: boolean; vib: boolean }[] = [
    { lead: [A1, A2, A1, A2], drive: false, vib: true },
    { lead: [B1, B2, B1, B2], drive: true, vib: true },
    { lead: [A2, A1, A2, A1], drive: true, vib: true },
    { lead: [B2, B1, A1, B1], drive: true, vib: false },
  ];
  let at = 0;
  for (let b = 0; b < 2; b++) { bassBar(n, at, 0, false); drumBar(n, at, b === 1); at += BAR; }
  const loopStart = at;
  for (const sec of sections) {
    for (let b = 0; b < 8; b++) {
      const bs = at + b * BAR;
      bassBar(n, bs, MAIN_BARS[b], sec.drive);
      arpBar(n, bs, MAIN_BARS[b]);
      drumBar(n, bs, b === 7);
    }
    let ls = at;
    for (const ph of sec.lead) ls = lay(n, ls, ph, A4, 0, 0.5, sec.vib ? 1 : 2);
    at += 8 * BAR;
  }
  return { name: "stage", bpm: 156, steps: at, loopStart, loop: true, notes: n };
}

function buildBoss(): Track {
  const n: NoteEv[] = [];
  const BAR = 16;
  // A phrygian: chromatic bass riff, fast arps, short repeating lead motif
  const riff = [0, 0, 1, 0, 0, 0, 3, 0, 0, 0, 1, 0, 6, 5, 3, 1];
  const bars = [0, 0, 0, 0, -2, -2, -4, -5];
  const motif: Phrase = [[12, 2], [13, 2], [12, 2], [8, 2], [12, 2], [13, 2], [15, 4]];
  let at = 0;
  for (let rep = 0; rep < 2; rep++) {
    for (let b = 0; b < 8; b++) {
      const bs = at + b * BAR, r = bars[b];
      riff.forEach((k, i) => n.push({ s: bs + i, ch: 2, m: A4 - 36 + r + k * (i % 4 === 3 ? 1 : 0), l: 1, v: 0.9 }));
      const ct = [0, 1, 7].map((t) => A4 - 12 + r + t);
      for (let i = 0; i < 16; i++) n.push({ s: bs + i, ch: 1, m: ct[i % 3] + 12, l: 1, v: 0.3, d: 1 });
      for (let i = 0; i < 16; i++) {
        if (i % 2 === 0) n.push({ s: bs + i, ch: 3, m: 0, l: 1, v: 0.25 });
        if (i % 4 === 0) n.push({ s: bs + i, ch: 3, m: 2, l: 1, v: 0.75 });
        if (i === 4 || i === 12) n.push({ s: bs + i, ch: 3, m: 1, l: 1, v: 0.65 });
        if (b === 7 && i >= 12) n.push({ s: bs + i, ch: 3, m: 1, l: 1, v: 0.5 });
      }
      if (b % 2 === 0) lay(n, bs, motif, A4 + r, 0, 0.5, 2);
      else if (rep === 1) lay(n, bs, [[19, 2], [20, 2], [19, 2], [15, 2], [19, 2], [20, 2], [22, 4]], A4 + r, 0, 0.5, 2);
    }
    at += 8 * BAR;
  }
  return { name: "boss", bpm: 180, steps: at, loopStart: 0, loop: true, notes: n };
}

function buildTitle(): Track {
  const n: NoteEv[] = [];
  const BAR = 16;
  const prog = [0, -4, -2, 0, 0, -4, -2, -2]; // 8 bars, slower and calmer
  prog.forEach((r, b) => {
    const bs = b * BAR;
    const root = A4 - 36 + r;
    n.push({ s: bs, ch: 2, m: root, l: 8, v: 0.9 }, { s: bs + 8, ch: 2, m: root + 7, l: 8, v: 0.9 });
    const ct = chordTones(r).map((t) => A4 - 12 + r + t);
    for (let i = 0; i < 16; i += 2) n.push({ s: bs + i, ch: 1, m: ct[(i / 2) % 3] + 12, l: 2, v: 0.28, d: 2 });
    if (b % 2 === 0) { n.push({ s: bs, ch: 3, m: 2, l: 1, v: 0.7 }, { s: bs + 8, ch: 3, m: 1, l: 1, v: 0.5 }); }
  });
  lay(n, 0, [[0, 6], [3, 2], [7, 8], [5, 6], [3, 2], [0, 8], [-2, 6], [0, 2], [3, 8], [2, 6], [0, 2], [-2, 8]], A4, 0, 0.45, 1);
  lay(n, 64, [[0, 6], [3, 2], [7, 8], [10, 6], [12, 2], [10, 8], [7, 6], [5, 2], [3, 8], [2, 6], [0, 2], [0, 8]], A4, 0, 0.45, 1);
  return { name: "title", bpm: 112, steps: 16 * 16, loopStart: 0, loop: true, notes: n };
}

function jingle(name: string, bpm: number, lead: Phrase, root: number, bass: Phrase): Track {
  const n: NoteEv[] = [];
  const end = lay(n, 0, lead, root, 0, 0.5, 2);
  // bass uses triangle channel
  let s = 0;
  for (const [semi, l] of bass) { if (semi !== -99) n.push({ s, ch: 2, m: root - 24 + semi, l, v: 0.9 }); s += l; }
  return { name, bpm, steps: Math.max(end, s) + 4, loopStart: 0, loop: false, notes: n };
}

export const TRACKS: Record<string, Track> = {
  stage: buildMain(),
  boss: buildBoss(),
  title: buildTitle(),
  death: jingle("death", 150, [[0, 2], [-1, 2], [-3, 2], [-5, 2], [-8, 6]], A4, [[-12, 8], [-14, 4]]),
  clear: jingle("clear", 140, [[0, 2], [4, 2], [7, 2], [12, 4], [7, 2], [12, 2], [16, 8]], A4, [[-12, 4], [-5, 4], [-12, 8]]),
  gameover: jingle("gameover", 100, [[3, 4], [0, 4], [-2, 4], [-5, 12]], A4, [[-12, 8], [-17, 8]]),
};
