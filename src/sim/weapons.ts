import { T } from "../tuning";
import { muzzle, Player } from "./player";

export interface Bullet {
  x: number; y: number; vx: number; vy: number; life: number; friendly: boolean;
}

export const livePlayerBullets = (bullets: Bullet[]): number =>
  bullets.reduce((n, b) => n + (b.friendly ? 1 : 0), 0);

/** Try to fire. Returns "shoot"/"spread" if a volley left the barrel. */
export function tryFire(p: Player, shootHeld: boolean, bullets: Bullet[]): "shoot" | "spread" | null {
  if (!shootHeld || p.cooldown > 0) return null;
  const live = livePlayerBullets(bullets);
  const m = muzzle(p);
  if (p.weapon === "rifle") {
    if (live >= T.RIFLE.cap) return null;
    bullets.push({ x: m.x, y: m.y, vx: p.ax * T.RIFLE.speed, vy: p.ay * T.RIFLE.speed, life: T.RIFLE.life, friendly: true });
    p.cooldown = T.RIFLE.cooldown;
    return "shoot";
  }
  const n = T.SPREAD.angles.length;
  if (live + n > T.SPREAD.cap) return null;
  const base = Math.atan2(p.ay, p.ax);
  for (const deg of T.SPREAD.angles) {
    const a = base + (deg * Math.PI) / 180;
    bullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * T.SPREAD.speed, vy: Math.sin(a) * T.SPREAD.speed, life: T.SPREAD.life, friendly: true });
  }
  p.cooldown = T.SPREAD.cooldown;
  return "spread";
}
