import { describe, expect, it } from "vitest";
import { posForAbs, stepSeconds, timeForAbs, midiToHz, indexByStep } from "../src/music";
import { TRACKS } from "../src/tracks";

describe("scheduler timing math", () => {
  it("step length follows bpm (16th notes)", () => {
    expect(stepSeconds(120)).toBeCloseTo(0.125, 9);
    expect(stepSeconds(150)).toBeCloseTo(0.1, 9);
  });
  it("loops back to loopStart after the end", () => {
    const t = TRACKS.stage;
    expect(posForAbs(t, 0)).toBe(0);
    expect(posForAbs(t, t.steps)).toBe(t.loopStart);
    expect(posForAbs(t, t.steps + 5)).toBe(t.loopStart + 5);
    const len = t.steps - t.loopStart;
    expect(posForAbs(t, t.steps + len * 3 + 7)).toBe(t.loopStart + 7);
  });
  it("one-shot jingles end", () => {
    expect(posForAbs(TRACKS.death, TRACKS.death.steps)).toBe(-1);
    expect(posForAbs(TRACKS.death, 0)).toBe(0);
  });
  it("time is linear with no drift over a long run", () => {
    const t = TRACKS.stage;
    const n = Math.round((5 * 60) / stepSeconds(t.bpm)); // 5 minutes of steps
    expect(timeForAbs(t, 10, n) - 10).toBeCloseTo(n * stepSeconds(t.bpm), 6);
    expect(timeForAbs(t, 0, n)).toBeGreaterThan(299); expect(timeForAbs(t, 0, n)).toBeLessThan(301);
  });
  it("A4 is 440 Hz", () => { expect(midiToHz(69)).toBeCloseTo(440, 6); });
});

describe("track data validity", () => {
  for (const [name, t] of Object.entries(TRACKS)) {
    it(`${name}: notes are in range and finish inside the track`, () => {
      expect(t.notes.length).toBeGreaterThanOrEqual(4);
      for (const n of t.notes) {
        expect(n.s).toBeGreaterThanOrEqual(0);
        expect(n.s + n.l).toBeLessThanOrEqual(t.steps);
        expect(n.l).toBeGreaterThan(0);
        expect(n.v).toBeGreaterThan(0);
        expect(n.v).toBeLessThanOrEqual(1);
        if (n.ch !== 3) { expect(n.m).toBeGreaterThanOrEqual(24); expect(n.m).toBeLessThanOrEqual(108); }
        else expect([0, 1, 2]).toContain(n.m);
      }
      expect(t.loopStart).toBeLessThan(t.steps);
    });
    it(`${name}: no overlapping notes on the same melodic channel`, () => {
      for (const ch of [0, 1, 2] as const) {
        const ns = t.notes.filter((n) => n.ch === ch).sort((a, b) => a.s - b.s);
        for (let i = 1; i < ns.length; i++) expect(ns[i].s).toBeGreaterThanOrEqual(ns[i - 1].s + ns[i - 1].l);
      }
    });
  }
  it("loop lengths are about the planned size", () => {
    const sec = (n: string) => TRACKS[n].steps * stepSeconds(TRACKS[n].bpm);
    expect(sec("stage")).toBeGreaterThan(40); expect(sec("stage")).toBeLessThan(70);
    expect(sec("boss")).toBeGreaterThan(20);
    expect(sec("title")).toBeGreaterThan(15);
    for (const j of ["death", "clear", "gameover"]) expect(sec(j)).toBeLessThan(8);
  });
  it("index maps every note", () => {
    const t = TRACKS.boss, idx = indexByStep(t);
    let c = 0; idx.forEach((v) => (c += v.length));
    expect(c).toBe(t.notes.length);
  });
});
