import { describe, expect, it } from "vitest";
import { aimVector } from "../src/sim/player";
import { boxHitsSolid, moveBody } from "../src/sim/collision";
import { Body, emptyInput, W } from "../src/sim/types";
import { T } from "../src/tuning";
import { inp, level, mk, run, settle } from "./helpers";

const body = (x: number, y: number): Body => ({ x, y, vx: 0, vy: 0, w: 10, h: 28, grounded: false, onBridge: false });

describe("movement and gravity", () => {
  it("player lands on the ground at start", () => {
    const w = mk(); settle(w);
    expect(w.player.y).toBe(192);
    expect(w.player.grounded).toBe(true);
  });
  it("jump apex is about 42px and returns to ground", () => {
    const w = mk(); settle(w);
    let minY = 999;
    run(w, 80, (t) => { minY = Math.min(minY, w.player.y); return inp({ jumpPressed: t === 0, jumpHeld: true }); });
    expect(192 - minY).toBeGreaterThan(38);
    expect(192 - minY).toBeLessThan(46);
    expect(w.player.y).toBe(192);
  });
  it("releasing jump early gives a shorter hop", () => {
    const w = mk(); settle(w);
    let minY = 999;
    run(w, 80, (t) => { minY = Math.min(minY, w.player.y); return inp({ jumpPressed: t === 0, jumpHeld: t < 2 }); });
    expect(192 - minY).toBeLessThan(25);
  });
  it("does not tunnel through the floor at a huge fall speed", () => {
    const b = body(100, 150); b.vy = 5.9;
    for (let i = 0; i < 40; i++) moveBody(level, b);
    expect(b.y).toBe(192);
  });
  it("is blocked by the solid boss wall", () => {
    expect(boxHitsSolid(level, 3430, 100, 3440, 120)).toBe(true);
    expect(boxHitsSolid(level, 100, 100, 110, 120)).toBe(false);
  });
});

describe("one-way bridges and drop-through", () => {
  // bridge y=160 spans x 680..880 over a pit
  it("lands from above, passes up through from below", () => {
    const b = body(780, 190); b.vy = -4.6; // rising from below
    let maxRiseY = 999;
    for (let i = 0; i < 12; i++) { moveBody(level, b); maxRiseY = Math.min(maxRiseY, b.y); }
    expect(maxRiseY).toBeLessThan(160); // went through it
    for (let i = 0; i < 80 && !b.grounded; i++) moveBody(level, b);
    expect(b.grounded && b.onBridge).toBe(true);
    expect(b.y).toBe(160);
  });
  it("down + jump drops through and does not re-snap while the timer runs", () => {
    const w = mk(); w.player.x = 780; w.player.y = 150; w.cameraX = 640;
    run(w, 30, () => inp());
    expect(w.player.y).toBe(160); expect(w.player.onBridge).toBe(true);
    w.step(inp({ down: true, jumpPressed: true }));
    expect(w.player.dropTimer).toBeGreaterThan(0);
    run(w, T.DROP_TICKS, () => inp());
    expect(w.player.y).toBeGreaterThan(165);
  });
  it("down + jump on solid ground does nothing", () => {
    const w = mk(); settle(w);
    w.step(inp({ down: true, jumpPressed: true }));
    expect(w.player.y).toBe(192);
    expect(w.player.dropTimer).toBe(0);
  });
  it("walking off the bridge end falls to the ground", () => {
    const w = mk({ god: true }); w.player.x = 870; w.player.y = 150; w.cameraX = 700;
    run(w, 25, () => inp());
    run(w, 60, () => inp({ right: true }));
    expect(w.player.y).toBe(192);
  });
});

describe("aim and muzzle", () => {
  it("defaults to facing with no direction", () => {
    expect(aimVector(emptyInput(), -1, true)).toEqual({ ax: -1, ay: 0 });
  });
  it("diagonal speed equals horizontal speed for all 8 directions in the air", () => {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [hx, hy] of dirs) {
      const a = aimVector(inp({ right: hx > 0, left: hx < 0, down: hy > 0, up: hy < 0 }), 1, false);
      expect(Math.hypot(a.ax, a.ay)).toBeCloseTo(1, 6);
    }
  });
  it("down on the ground never aims down", () => {
    expect(aimVector(inp({ down: true }), 1, true)).toEqual({ ax: 1, ay: 0 });
  });
  it("prone: shorter box, low muzzle, cannot aim up", () => {
    const w = mk(); settle(w);
    w.step(inp({ down: true, shootHeld: true }));
    expect(w.player.pose).toBe("prone");
    expect(w.player.h).toBe(T.PRONE_H);
    const b = w.bullets[0];
    expect(192 - b.y).toBeLessThan(10);
    expect(b.vy).toBe(0);
  });
  it("up-right diagonal bullet travels at rifle speed", () => {
    const w = mk(); settle(w);
    w.step(inp({ up: true, right: true, shootHeld: true }));
    const b = w.bullets[0];
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(T.RIFLE.speed, 6);
    expect(b.vy).toBeLessThan(0);
  });
  it("muzzle height differs by pose", () => {
    const w = mk(); settle(w);
    w.step(inp({ shootHeld: true }));
    const stand = w.bullets[0].y;
    const w2 = mk(); settle(w2); w2.step(inp({ down: true, shootHeld: true }));
    expect(w2.bullets[0].y).toBeGreaterThan(stand + 10);
  });
});

describe("weapons", () => {
  it("rifle obeys cooldown and live-bullet cap", () => {
    const w = mk(); settle(w);
    let shots = 0;
    run(w, 20, () => inp({ shootHeld: true }));
    shots = w.bullets.length;
    expect(shots).toBeLessThanOrEqual(T.RIFLE.cap);
    expect(shots).toBe(3); // ticks 0, 8, 16
  });
  it("rifle never exceeds the cap", () => {
    const w = mk(); settle(w);
    let maxLive = 0;
    run(w, 200, () => { maxLive = Math.max(maxLive, w.bullets.length); return inp({ shootHeld: true, left: true }); });
    expect(maxLive).toBeLessThanOrEqual(T.RIFLE.cap);
  });
  it("spread fires five vectors sharing a cooldown and respects the cap", () => {
    const w = mk({ weapon: "spread" }); settle(w);
    w.step(inp({ shootHeld: true }));
    expect(w.bullets.length).toBe(5);
    const angles = new Set(w.bullets.map((b) => Math.round(Math.atan2(b.vy, b.vx) * 180 / Math.PI)));
    expect(angles.size).toBe(5);
    let maxLive = 0;
    run(w, 100, () => { maxLive = Math.max(maxLive, w.bullets.length); return inp({ shootHeld: true }); });
    expect(maxLive).toBeLessThanOrEqual(T.SPREAD.cap);
    const w2 = mk({ weapon: "spread" }); settle(w2);
    run(w2, 9, () => inp({ shootHeld: true }));
    expect(w2.bullets.length).toBe(5); // cooldown 10 blocks a second volley
  });
  it("death resets weapon to rifle", () => {
    const w = mk({ weapon: "spread" }); settle(w);
    w.killPlayer(false);
    run(w, T.DEATH_TICKS + 2, () => inp());
    expect(w.player.weapon).toBe("rifle");
    expect(w.player.invuln).toBeGreaterThan(0);
  });
});

describe("camera", () => {
  it("scrolls forward only and bounds the player on the left", () => {
    const w = mk(); settle(w);
    run(w, 200, () => inp({ right: true }));
    const cam = w.cameraX;
    expect(cam).toBeGreaterThan(0);
    run(w, 300, () => inp({ left: true }));
    expect(w.cameraX).toBe(cam);
    expect(w.player.x).toBeGreaterThanOrEqual(cam + T.LEFT_MARGIN);
  });
  it("locks at the boss arena", () => {
    const w = mk({ god: true }); w.cameraX = 3200; w.player.x = 3400; w.player.y = 192; w.step(inp());
    expect(w.cameraX).toBe(level.widthPx - W);
    expect(w.bossLocked).toBe(true);
  });
});

describe("enemy activation and AI", () => {
  it("off-screen turrets never fire", () => {
    const w = mk(); settle(w);
    run(w, 600, () => inp());
    expect(w.ebullets.length).toBe(0);
  });
  it("runners spawn only when the camera reaches their trigger", () => {
    const w = mk({ god: true }); settle(w);
    expect(w.enemies.filter((e) => e.type === "runner").length).toBe(0);
    w.cameraX = 100; w.step(inp());
    expect(w.enemies.filter((e) => e.type === "runner").length).toBe(1);
  });
  it("one-hit death costs a life and respawns with invulnerability", () => {
    const w = mk(); settle(w);
    w.killPlayer(false);
    expect(w.lives).toBe(T.START_LIVES - 1);
    run(w, T.DEATH_TICKS + 2, () => inp());
    expect(w.phase).toBe("playing");
    expect(w.player.invuln).toBeGreaterThan(0);
  });
  it("game over when lives run out", () => {
    const w = mk(); w.lives = 1; settle(w);
    w.killPlayer(false);
    run(w, T.DEATH_TICKS + 2, () => inp());
    expect(w.phase).toBe("gameover");
  });
  it("a pit kills the player", () => {
    const w = mk(); w.player.x = 760; w.player.y = 100; w.cameraX = 640; w.player.dropTimer = 0;
    // fall past bridge by dropping straight from below the bridge level
    w.player.y = 175; w.player.vy = 0;
    run(w, 80, () => inp());
    expect(w.lives).toBeLessThan(T.START_LIVES);
  });
});

describe("boss", () => {
  it("core is invulnerable until both cannons are dead", () => {
    const w = mk({ god: true }); w.cameraX = 3264; w.player.x = 3400;
    const core = w.core!;
    w.bullets.push({ x: core.x - 6, y: core.y - 18, vx: 1, vy: 0, life: 60, friendly: true });
    w.step(inp());
    expect(core.hp).toBe(T.CORE.hp);
    w.enemies = w.enemies.filter((e) => e.type !== "cannon");
    w.bullets.push({ x: core.x - 6, y: core.y - 18, vx: 1, vy: 0, life: 60, friendly: true });
    w.step(inp());
    expect(core.hp).toBe(T.CORE.hp - 1);
  });
});
