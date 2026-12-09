import { Body, Level, TILE } from "./types";
import { T } from "../tuning";

/** True if the pixel lies in a solid tile. Left/right of the map count as solid; above and below do not. */
export function solidAt(level: Level, px: number, py: number): boolean {
  if (px < 0 || px >= level.widthPx) return true;
  if (py < 0 || py >= level.heightPx) return false;
  const r = Math.floor(py / TILE), c = Math.floor(px / TILE);
  return level.grid[r]?.[c] === "#";
}

/** Any solid tile overlapping the box [x0,x1) x [y0,y1)? */
export function boxHitsSolid(level: Level, x0: number, y0: number, x1: number, y1: number): boolean {
  for (let y = Math.floor(y0 / TILE); y <= Math.floor((y1 - 0.001) / TILE); y++)
    for (let x = Math.floor(x0 / TILE); x <= Math.floor((x1 - 0.001) / TILE); x++)
      if (solidAt(level, x * TILE + 1, y * TILE + 1)) return true;
  return false;
}

/** Is there something to stand on at this x with feet at y (within 4px below)? Used by ledge-aware AI. */
export function supportAt(level: Level, x: number, y: number): boolean {
  if (solidAt(level, x, y + 1) || solidAt(level, x, y + 4)) return true;
  return level.bridges.some((b) => x >= b.x0 && x <= b.x1 && Math.abs(b.y - y) <= 4);
}

export interface AABB { x0: number; y0: number; x1: number; y1: number }
export const boxOf = (b: { x: number; y: number; w: number; h: number }): AABB => ({
  x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y - b.h, y1: b.y,
});
export const overlap = (a: AABB, b: AABB): boolean =>
  a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/**
 * Move a body one tick: horizontal then vertical, solid tiles on all sides,
 * one-way bridges only when falling from at or above the bridge top.
 * `dropTimer > 0` ignores bridges (drop-through).
 */
export function moveBody(level: Level, b: Body, dropTimer = 0): void {
  // horizontal
  const nx = b.x + b.vx;
  if (b.vx !== 0) {
    if (boxHitsSolid(level, nx - b.w / 2, b.y - b.h + 0.01, nx + b.w / 2, b.y - 0.01)) b.vx = 0;
    else b.x = nx;
  }
  // vertical
  const prevY = b.y;
  let ny = b.y + b.vy;
  b.grounded = false;
  b.onBridge = false;
  const xl = b.x - b.w / 2 + 1, xr = b.x + b.w / 2 - 1;
  if (b.vy >= 0) {
    let landY: number | null = null;
    let onBridge = false;
    for (const xs of [xl, b.x, xr]) {
      if (solidAt(level, xs, ny)) {
        const top = Math.floor(ny / TILE) * TILE;
        if (prevY <= top + 0.01) landY = landY === null ? top : Math.min(landY, top);
      }
    }
    if (dropTimer <= 0) {
      for (const br of level.bridges) {
        if (b.x >= br.x0 && b.x <= br.x1 && prevY <= br.y + 0.01 && ny >= br.y) {
          if (landY === null || br.y < landY) { landY = br.y; onBridge = true; }
        }
      }
    }
    if (landY !== null) {
      b.y = landY; b.vy = 0; b.grounded = true; b.onBridge = onBridge;
      return;
    }
  } else {
    const headY = ny - b.h;
    if (solidAt(level, xl, headY) || solidAt(level, xr, headY)) {
      ny = (Math.floor(headY / TILE) + 1) * TILE + b.h;
      b.vy = 0;
    }
  }
  b.y = ny;
  b.vy = Math.min(b.vy + T.GRAVITY, T.MAX_FALL);
}
