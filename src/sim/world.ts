import { Body, H, InputState, Level, SimEvent, W } from "./types";
import { T } from "../tuning";
import { boxOf, moveBody, overlap, solidAt } from "./collision";
import { aimVector, newPlayer, Player, updatePlayerIntent } from "./player";
import { Bullet, tryFire } from "./weapons";
import {
  Enemy, makeCannon, makeCore, makePillbox, makeRunner, makeTurret, quantizeAim, resetEnemyIds, runnerSteer,
} from "./enemies";

export type Phase = "playing" | "dying" | "gameover" | "clear";
export interface Item extends Body { kind: "S" }
export interface Fx { x: number; y: number; t: number; t0: number; big: boolean }
export interface WorldOptions { god?: boolean; weapon?: "rifle" | "spread" }

export class World {
  level: Level;
  phase: Phase = "playing";
  tick = 0;
  cameraX = 0;
  maxCamX: number;
  player: Player;
  bullets: Bullet[] = [];
  ebullets: Bullet[] = [];
  enemies: Enemy[] = [];
  items: Item[] = [];
  fx: Fx[] = [];
  events: SimEvent[] = [];
  score = 0;
  lives: number = T.START_LIVES;
  nextExtra: number = T.EXTRA_LIFE_EVERY;
  bossLocked = false;
  bossMusicTimer = 0;
  bossDying = 0;
  deathTimer = 0;
  god: boolean;
  private spawnIdx = 0;

  constructor(level: Level, opts: WorldOptions = {}) {
    this.level = level;
    this.god = !!opts.god;
    this.maxCamX = level.widthPx - W;
    resetEnemyIds();
    this.player = newPlayer(level.playerStart.x, level.playerStart.y);
    if (opts.weapon) this.player.weapon = opts.weapon;
    for (const s of level.statics) {
      if (s.t === "turret") this.enemies.push(makeTurret(s.x, s.y));
      else if (s.t === "pillbox") this.enemies.push(makePillbox(s.x, s.y));
    }
    const b = level.boss;
    this.enemies.push(makeCannon(b.x, b.cannonA), makeCannon(b.x, b.cannonB), makeCore(b.x + 8, b.core));
  }

  /** Static things only act while on screen. Runners are always active. */
  isOnScreen(e: { x: number }): boolean {
    return e.x >= this.cameraX - 8 && e.x <= this.cameraX + W + 8;
  }

  get cannonsAlive(): number { return this.enemies.filter((e) => e.type === "cannon").length; }
  get core(): Enemy | undefined { return this.enemies.find((e) => e.type === "core"); }
  get bossHp(): number { return this.core?.hp ?? 0; }

  step(input: InputState): SimEvent[] {
    this.events = [];
    this.tick++;
    for (const f of this.fx) f.t--;
    this.fx = this.fx.filter((f) => f.t > 0);
    if (this.phase === "gameover" || this.phase === "clear") return this.events;
    if (this.phase === "dying") { this.stepDying(); return this.events; }

    const p = this.player;
    updatePlayerIntent(p, input);
    const fired = tryFire(p, input.shootHeld, this.bullets);
    if (fired) this.events.push(fired);
    moveBody(this.level, p, p.dropTimer);
    // camera and screen bounds
    this.cameraX = Math.min(this.maxCamX, Math.max(this.cameraX, p.x - T.LEAD_X));
    p.x = Math.max(this.cameraX + T.LEFT_MARGIN, Math.min(this.cameraX + W - T.LEFT_MARGIN, p.x));
    if (p.y > H + 8) { this.killPlayer(true); return this.events; }

    if (!this.bossLocked && this.cameraX >= this.maxCamX - 0.01) {
      this.bossLocked = true; this.bossMusicTimer = T.BOSS_MUSIC_DELAY;
      this.events.push("bossStart");
    }
    if (this.bossMusicTimer > 0 && --this.bossMusicTimer === 0) this.events.push("bossMusic");

    this.spawnRunners();
    if (this.bossDying > 0) this.stepBossDeath();
    else this.stepEnemies();
    this.stepBullets();
    this.stepItems();
    this.checkPlayerHits();
    return this.events;
  }

  private spawnRunners(): void {
    const sp = this.level.spawns;
    while (this.spawnIdx < sp.length && this.cameraX >= sp[this.spawnIdx].at) {
      const s = sp[this.spawnIdx++];
      const fromLeft = s.side === "L";
      const x = fromLeft ? this.cameraX - 12 : this.cameraX + W + 12;
      this.enemies.push(makeRunner(x, 0, fromLeft ? 1 : -1));
    }
  }

  private stepEnemies(): void {
    const p = this.player;
    const survivors: Enemy[] = [];
    for (const e of this.enemies) {
      if (e.flash > 0) e.flash--;
      if (e.type === "runner") {
        runnerSteer(this.level, e, p.x);
        moveBody(this.level, e);
        if (e.y > H + 20 || e.x < this.cameraX - 48 || e.x > this.cameraX + W + 80) continue;
      } else if (e.type === "turret") {
        if (this.isOnScreen(e) && p.alive) {
          if (--e.cd <= 0) {
            const q = quantizeAim(p.x - e.x, p.y - 14 - (e.y - 16));
            e.aimStep = q.step;
            this.enemyShot(e.x, e.y - 16, q.ax, q.ay, T.TURRET.bulletSpeed);
            e.cd = T.TURRET.fireEvery;
          }
        }
      } else if (e.type === "cannon" && this.bossLocked) {
        if (e.cd > 0) e.cd--;
        else {
          if (e.burst === 0) e.burst = T.CANNON.burst;
          const dx = p.x - e.x, dy = p.y - 14 - (e.y - 12), d = Math.hypot(dx, dy) || 1;
          this.enemyShot(e.x - 6, e.y - 12, dx / d, dy / d, T.CANNON.bulletSpeed);
          e.burst--;
          e.cd = e.burst > 0 ? T.CANNON.burstGap : T.CANNON.burstEvery;
        }
      } else if (e.type === "core" && this.bossLocked && this.cannonsAlive === 0) {
        if (--e.cd <= 0) {
          for (const deg of [-40, -20, 0, 20, 40]) {
            const a = Math.PI + (deg * Math.PI) / 180;
            this.enemyShot(e.x - 8, e.y - 18, Math.cos(a), Math.sin(a), T.CORE.bulletSpeed);
          }
          e.cd = T.CORE.fireEvery;
        }
      }
      survivors.push(e);
    }
    this.enemies = survivors;
  }

  private enemyShot(x: number, y: number, ax: number, ay: number, speed: number): void {
    this.ebullets.push({ x, y, vx: ax * speed, vy: ay * speed, life: 600, friendly: false });
  }

  private stepBullets(): void {
    const cx = this.cameraX;
    const keep = (b: Bullet): boolean => {
      b.x += b.vx; b.y += b.vy; b.life--;
      if (b.life <= 0 || b.x < cx - 8 || b.x > cx + W + 8 || b.y < -8 || b.y > H + 8) return false;
      return !solidAt(this.level, b.x, b.y);
    };
    // friendly bullets: check enemy hits at the new position
    const next: Bullet[] = [];
    for (const b of this.bullets) {
      // a bullet that expires or hits a wall this tick can still hit an enemy at that position
      if (!keep(b)) { this.bulletHitsEnemy(b); continue; }
      if (this.bulletHitsEnemy(b)) continue;
      next.push(b);
    }
    this.bullets = next;
    this.ebullets = this.ebullets.filter(keep);
  }

  /** Returns true if the bullet was consumed. */
  private bulletHitsEnemy(b: Bullet): boolean {
    const bb = { x0: b.x - 2, x1: b.x + 2, y0: b.y - 2, y1: b.y + 2 };
    for (const e of this.enemies) {
      if (e.type !== "runner" && !this.isOnScreen(e)) continue;
      if (!overlap(bb, boxOf(e))) continue;
      if (e.type === "core" && this.cannonsAlive > 0) { this.events.push("bosshit"); return true; }
      if (this.bossDying > 0 && e.type === "core") return true;
      e.hp--; e.flash = 4;
      this.events.push(e.type === "core" || e.type === "cannon" ? "bosshit" : "hit");
      if (e.hp <= 0) this.killEnemy(e);
      return true;
    }
    return false;
  }

  private addScore(n: number): void {
    this.score += n;
    while (this.score >= this.nextExtra) { this.lives++; this.nextExtra += T.EXTRA_LIFE_EVERY; this.events.push("oneup"); }
  }

  private killEnemy(e: Enemy): void {
    this.events.push("kill");
    this.fx.push({ x: e.x, y: e.y - e.h / 2, t: 18, t0: 18, big: e.type !== "runner" });
    if (e.type === "core") {
      this.addScore(T.CORE.score);
      this.bossDying = T.BOSS_DEATH_TICKS;
      this.ebullets = [];
      e.hp = 0;
      return;
    }
    this.enemies = this.enemies.filter((o) => o !== e);
    if (e.type === "runner") this.addScore(T.RUNNER.score);
    else if (e.type === "turret") this.addScore(T.TURRET.score);
    else if (e.type === "cannon") this.addScore(T.CANNON.score);
    else if (e.type === "pillbox") {
      this.addScore(T.PILLBOX.score);
      this.items.push({ x: e.x, y: e.y - 8, vx: 0, vy: -2.5, w: 10, h: 10, grounded: false, onBridge: false, kind: "S" });
    }
  }

  private stepBossDeath(): void {
    this.bossDying--;
    this.ebullets = [];
    this.player.invuln = 999;
    if (this.bossDying % 10 === 0) {
      const b = this.level.boss;
      this.events.push("bossboom");
      this.fx.push({ x: b.x - 10 + ((this.tick * 7) % 40), y: 100 + ((this.tick * 13) % 80), t: 20, t0: 20, big: true });
    }
    if (this.bossDying === 0) { this.phase = "clear"; this.events.push("clear"); }
  }

  private stepItems(): void {
    const pb = boxOf(this.player);
    this.items = this.items.filter((it) => {
      moveBody(this.level, it);
      if (it.y > H + 20) return false;
      if (this.player.alive && overlap(pb, boxOf(it))) {
        this.player.weapon = "spread"; this.addScore(500); this.events.push("pickup");
        return false;
      }
      return true;
    });
  }

  private checkPlayerHits(): void {
    const p = this.player;
    if (!p.alive || p.invuln > 0 || this.god) return;
    const pb = boxOf(p);
    for (const e of this.enemies) {
      if (e.type === "runner" && overlap(pb, boxOf(e))) { this.killPlayer(false); return; }
    }
    for (const b of this.ebullets) {
      if (overlap(pb, { x0: b.x - 2, x1: b.x + 2, y0: b.y - 2, y1: b.y + 2 })) { this.killPlayer(false); return; }
    }
  }

  killPlayer(pit: boolean): void {
    const p = this.player;
    p.alive = false;
    p.vy = pit ? 0 : -3; p.vx = -p.facing * 0.6;
    this.events.push("pdeath");
    if (!this.god) this.lives--;
    this.phase = "dying";
    this.deathTimer = T.DEATH_TICKS;
  }

  private stepDying(): void {
    const p = this.player;
    p.x += p.vx; p.y += p.vy; p.vy += T.GRAVITY;
    if (--this.deathTimer > 0) return;
    if (this.lives <= 0) { this.phase = "gameover"; this.events.push("gameover"); return; }
    this.respawn();
  }

  private respawn(): void {
    const p = this.player;
    let sx = this.cameraX + 24;
    for (let x = this.cameraX + 24; x < this.cameraX + 140; x += 8) {
      if (solidAt(this.level, x, 12 * 16 + 1) && !solidAt(this.level, x, 5 * 16 + 1)) { sx = x; break; }
    }
    Object.assign(p, newPlayer(sx, 0));
    p.invuln = T.INVULN_TICKS;
    this.ebullets = [];
    this.enemies = this.enemies.filter((e) => e.type !== "runner" || e.x > this.cameraX + 110);
    this.phase = "playing";
    this.events.push("respawn");
  }

  /** Aim vector helper for tests and the renderer. */
  aimFor(i: InputState): { ax: number; ay: number } {
    return aimVector(i, this.player.facing, this.player.grounded);
  }
}
