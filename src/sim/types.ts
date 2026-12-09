export const W = 256;
export const H = 240;
export const TILE = 16;

export interface InputState {
  left: boolean; right: boolean; up: boolean; down: boolean;
  jumpHeld: boolean; jumpPressed: boolean;
  shootHeld: boolean; shootPressed: boolean;
}
export const emptyInput = (): InputState => ({
  left: false, right: false, up: false, down: false,
  jumpHeld: false, jumpPressed: false, shootHeld: false, shootPressed: false,
});

export interface Bridge { x0: number; x1: number; y: number }
export interface Level {
  name: string; tile: number; widthPx: number; heightPx: number;
  playerStart: { x: number; y: number };
  grid: string[]; bridges: Bridge[];
  spawns: { t: string; at: number; side: "L" | "R" }[];
  statics: { t: string; x: number; y: number }[];
  boss: { x: number; cannonA: number; cannonB: number; core: number; wallX0: number; wallX1: number };
}

/** Events emitted by the sim each tick; render and audio read them. */
export type SimEvent =
  | "shoot" | "spread" | "hit" | "kill" | "pdeath" | "pickup" | "bosshit"
  | "bossboom" | "bossStart" | "bossMusic" | "respawn" | "clear" | "gameover" | "oneup";

export interface Body {
  x: number; y: number; // x = center, y = feet
  vx: number; vy: number; w: number; h: number;
  grounded: boolean; onBridge: boolean;
}
