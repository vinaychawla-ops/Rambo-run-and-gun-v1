import { Body, Level } from "./types";
import { T } from "../tuning";
import { supportAt } from "./collision";

export type EnemyType = "runner" | "turret" | "pillbox" | "cannon" | "core";
export interface Enemy extends Body {
  id: number; type: EnemyType; hp: number; maxHp: number;
  dir: 1 | -1; cd: number; burst: number; turnTimer: number; anim: number; flash: number;
  aimStep: number; // turret aim index (0..11) for rendering
}

let nextId = 1;
export const resetEnemyIds = (): void => { nextId = 1; };

function base(type: EnemyType, x: number, y: number, w: number, h: number, hp: number): Enemy {
  return {
    id: nextId++, type, x, y, vx: 0, vy: 0, w, h, grounded: false, onBridge: false, hp, maxHp: hp,
    dir: -1, cd: 0, burst: 0, turnTimer: 0, anim: 0, flash: 0, aimStep: 0,
  };
}
export const makeRunner = (x: number, y: number, dir: 1 | -1): Enemy => {
  const e = base("runner", x, y, T.RUNNER.w, T.RUNNER.h, T.RUNNER.hp); e.dir = dir; return e;
};
export const makeTurret = (x: number, y: number): Enemy => { const e = base("turret", x, y, T.TURRET.w, T.TURRET.h, T.TURRET.hp); e.cd = 45; return e; };
export const makePillbox = (x: number, y: number): Enemy => base("pillbox", x, y, T.PILLBOX.w, T.PILLBOX.h, T.PILLBOX.hp);
export const makeCannon = (x: number, y: number): Enemy => { const e = base("cannon", x, y, T.CANNON.w, T.CANNON.h, T.CANNON.hp); e.cd = 60; return e; };
export const makeCore = (x: number, y: number): Enemy => { const e = base("core", x, y, T.CORE.w, T.CORE.h, T.CORE.hp); e.cd = 60; return e; };

/** Runner steers toward the player but turns back at ledges (no support ahead). */
export function runnerSteer(level: Level, e: Enemy, playerX: number): void {
  if (e.turnTimer > 0) e.turnTimer--;
  if (e.grounded && e.turnTimer === 0) {
    const want: 1 | -1 = playerX >= e.x ? 1 : -1;
    e.dir = want;
    if (!supportAt(level, e.x + e.dir * (e.w / 2 + 3), e.y)) {
      e.dir = (want === 1 ? -1 : 1);
      e.turnTimer = 40;
    }
  } else if (e.grounded && e.turnTimer > 0) {
    if (!supportAt(level, e.x + e.dir * (e.w / 2 + 3), e.y)) e.dir = (e.dir === 1 ? -1 : 1);
  }
  e.vx = e.dir * T.RUNNER.speed;
  e.anim++;
}

/** Turret aim quantized to 12 steps (30 degrees each). */
export function quantizeAim(dx: number, dy: number, steps = 12): { ax: number; ay: number; step: number } {
  const ang = Math.atan2(dy, dx);
  const unit = (Math.PI * 2) / steps;
  const step = ((Math.round(ang / unit) % steps) + steps) % steps;
  const q = step * unit;
  return { ax: Math.cos(q), ay: Math.sin(q), step };
}
