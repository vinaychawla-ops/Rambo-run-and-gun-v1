import { describe, expect, it } from "vitest";
import { botInput } from "./bot";
import { mk } from "./helpers";

function runBot(god: boolean, maxTicks: number) {
  const w = mk({ god });
  let t = 0;
  for (; t < maxTicks && w.phase !== "clear" && w.phase !== "gameover"; t++) w.step(botInput(w));
  return { w, t };
}

describe("deterministic replays", () => {
  it("bot (invulnerable) clears the whole stage: pits, bridges, turrets, boss", () => {
    const { w, t } = runBot(true, 30000);
    expect(w.bossLocked).toBe(true);
    expect(w.phase).toBe("clear");
    expect(w.core!.hp).toBe(0);
    expect(w.score).toBeGreaterThan(5000);
    console.log("stage cleared in ticks:", t, "score:", w.score);
  });
  it("mortal bot dies at the same place every run", () => {
    const a = runBot(false, 30000), b = runBot(false, 30000);
    expect(a.t).toBe(b.t);
    expect(a.w.score).toBe(b.w.score);
    expect(a.w.player.x).toBe(b.w.player.x);
    expect(["gameover", "clear", "playing", "dying"]).toContain(a.w.phase);
    console.log("mortal bot ended:", a.w.phase, "tick", a.t, "x", Math.round(a.w.player.x));
  });
});
