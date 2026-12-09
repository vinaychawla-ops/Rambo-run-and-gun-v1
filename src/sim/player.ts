import { Body, InputState } from "./types";
import { T } from "../tuning";

export type Pose = "stand" | "run" | "jump" | "prone";
export type Weapon = "rifle" | "spread";

export interface Player extends Body {
  facing: 1 | -1;
  pose: Pose;
  prone: boolean;
  dropTimer: number;
  invuln: number;
  weapon: Weapon;
  cooldown: number;
  ax: number; ay: number; // current aim vector (unit)
  alive: boolean;
  anim: number;
}

export function newPlayer(x: number, y: number): Player {
  return {
    x, y, vx: 0, vy: 0, w: T.STAND_W, h: T.STAND_H, grounded: false, onBridge: false,
    facing: 1, pose: "stand", prone: false, dropTimer: 0, invuln: 0,
    weapon: "rifle", cooldown: 0, ax: 1, ay: 0, alive: true, anim: 0,
  };
}

/** Aim vector from held directions. Diagonals are normalized so bullets do not speed up. */
export function aimVector(i: InputState, facing: 1 | -1, grounded: boolean): { ax: number; ay: number } {
  const hx = (i.right ? 1 : 0) - (i.left ? 1 : 0);
  // On the ground, down means prone, so it never aims down there.
  const hy = i.up ? -1 : i.down && !grounded ? 1 : 0;
  if (hx === 0 && hy === 0) return { ax: facing, ay: 0 };
  if (hx !== 0 && hy !== 0) return { ax: hx * Math.SQRT1_2, ay: hy * Math.SQRT1_2 };
  if (hy !== 0) return { ax: 0, ay: hy };
  return { ax: hx, ay: 0 };
}

export function muzzle(p: Player): { x: number; y: number } {
  const mh = T.MUZZLE_H[p.pose];
  return { x: p.x + p.ax * T.MUZZLE_FWD, y: p.y - mh + p.ay * T.MUZZLE_FWD };
}

/** Update intent/pose from input. Physics (moveBody) runs afterwards in the world. */
export function updatePlayerIntent(p: Player, i: InputState): void {
  if (p.dropTimer > 0) p.dropTimer--;
  if (p.invuln > 0) p.invuln--;
  if (p.cooldown > 0) p.cooldown--;
  const dir = (i.right ? 1 : 0) - (i.left ? 1 : 0);
  if (dir !== 0) p.facing = dir > 0 ? 1 : -1;

  p.prone = p.grounded && i.down && !i.up;
  p.vx = p.prone ? 0 : dir * T.RUN_SPEED;

  if (i.jumpPressed && p.grounded) {
    if (i.down && p.onBridge) {
      p.dropTimer = T.DROP_TICKS;
      p.y += 1; p.vy = 0.5; p.grounded = false; p.onBridge = false;
    } else if (!i.down) {
      p.vy = T.JUMP_VY; p.grounded = false;
    }
  }
  if (!i.jumpHeld && p.vy < T.JUMP_CUT_VY) p.vy = T.JUMP_CUT_VY;

  p.pose = !p.grounded ? "jump" : p.prone ? "prone" : dir !== 0 ? "run" : "stand";
  p.w = p.prone ? T.PRONE_W : T.STAND_W;
  p.h = p.prone ? T.PRONE_H : p.grounded ? T.STAND_H : T.AIR_H;
  if (p.pose === "run" || p.pose === "jump") p.anim++;
  const a = aimVector(i, p.facing, p.grounded);
  if (p.prone) { p.ax = p.facing; p.ay = 0; } else { p.ax = a.ax; p.ay = a.ay; }
}
