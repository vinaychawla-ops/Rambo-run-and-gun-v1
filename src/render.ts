import { H, W, TILE } from "./sim/types";
import { World } from "./sim/world";
import { Enemy } from "./sim/enemies";
import { drawCentered, drawText } from "./font";
import { boxOf } from "./sim/collision";
import { Assets, Sprites } from "./assets";
import { muzzle } from "./sim/player";

const C = {
  sky0: "#1b1f4b", sky1: "#5b3a7a", sky2: "#c4627a", far: "#2c2a52", mid: "#3b3a68",
  groundTop: "#3fa34d", ground: "#6b4a2b", groundDark: "#4a3220", bridge: "#c9a24a", bridgeDark: "#8a6a2a",
  player: "#2f8fe0", skin: "#f0c090", band: "#e03030", gun: "#ddd",
  runner: "#b02020", runnerDark: "#701010", turret: "#7a7a88", turretDark: "#4a4a55",
  pill: "#9aa", boss: "#40324a", bossDark: "#2a2030", cannon: "#e0803a", core: "#ff4060",
  bullet: "#ffee55", ebullet: "#ff77cc", spread: "#7cf06a",
};

export class Renderer {
  private spr: Sprites;
  private shakeT = 0; private shakeAmp = 0; private flashA = 0;
  /** Screen shake (px amplitude, frames) and white flash (0-1). Render-only; never touches the sim. */
  kick(amp: number, frames: number, flash: number): void {
    if (amp >= this.shakeAmp || this.shakeT <= 0) { this.shakeAmp = amp; this.shakeT = frames; }
    this.flashA = Math.max(this.flashA, flash);
  }
  constructor(private ctx: CanvasRenderingContext2D, readonly assets: Assets) { ctx.imageSmoothingEnabled = false; this.spr = new Sprites(ctx, assets); }

  private bg(w: World): void {
    const g = this.ctx, A = this.assets, cam = w.cameraX;
    g.drawImage(A.sky, 0, 0, W, H);
    const layer = (im: HTMLImageElement, par: number): void => {
      const off = Math.floor(cam * par) % 512;
      g.drawImage(im, -off, 0); g.drawImage(im, 512 - off, 0);
    };
    layer(A.ridge1, 0.12); layer(A.ridge2, 0.25); layer(A.canopy1, 0.4); layer(A.canopy2, 0.55); layer(A.trees, 0.75);
  }

  private water(w: World, cam: number): void {
    const g = this.ctx, A = this.assets, wy = 206;
    const off = Math.floor(w.tick / 6) % 64;
    for (let x = -off + Math.floor(cam / 64) * 64; x < cam + W; x += 64) g.drawImage(A.water, x, wy);
  }

  draw(w: World, debug: boolean, fps = 0): void {
    const g = this.ctx, cam = Math.floor(w.cameraX);
    let sx = 0, sy = 0;
    if (this.shakeT > 0) { const k = this.shakeAmp * (this.shakeT / 18 > 1 ? 1 : this.shakeT / 18); sx = Math.round((Math.random() * 2 - 1) * k); sy = Math.round((Math.random() * 2 - 1) * k); this.shakeT--; }
    g.save(); g.translate(sx, sy);
    this.bg(w);
    g.save(); g.translate(-cam, 0);
    this.tiles(w, cam);
    this.bossWall(w);
    for (const e of w.enemies) this.enemy(e, w);
    for (const it of w.items) this.spr.draw("pod0", 12, 9, it.x, it.y - 5);
    this.player(w);
    for (const b of w.bullets) this.spr.draw(w.player.weapon === "spread" ? "b_s" : "b_p", 4, 4, b.x, b.y);
    for (const b of w.ebullets) this.spr.draw("b_e", 4, 4, b.x, b.y);
    for (const f of w.fx) {
      const k = Math.min(4, Math.floor((1 - f.t / f.t0) * 5));
      this.spr.draw(`ex${k}`, 15, 15, f.x, f.y, false, false, f.big ? 1.6 : 1);
    }
    if (debug) this.debugWorld(w);
    g.restore();
    g.restore();
    if (this.flashA > 0.02) { g.fillStyle = `rgba(255,255,255,${this.flashA.toFixed(2)})`; g.fillRect(0, 0, W, H); this.flashA *= 0.8; }
    this.hud(w, debug, fps);
  }

  private tiles(w: World, cam: number): void {
    const g = this.ctx, lv = w.level, S = this.spr;
    this.water(w, cam);
    const c0 = Math.max(0, Math.floor(cam / TILE)), c1 = Math.min(lv.grid[0].length - 1, c0 + W / TILE + 1);
    for (let r = 0; r < lv.grid.length; r++) for (let c = c0; c <= c1; c++) {
      if (lv.grid[r][c] !== "#") continue;
      if (c >= 214 && r < 12) continue; // boss wall is drawn separately
      const above = lv.grid[r - 1]?.[c] === "#";
      const h = (c * 7 + r * 13 + ((c * r) % 5)) & 3;
      S.draw(above ? `tf${h}` : `tt${h % 3}`, 0, 0, c * TILE, r * TILE);
    }
    for (const b of lv.bridges) {
      if (b.x1 < cam || b.x0 > cam + W) continue;
      for (let x = b.x0; x < b.x1; x += 32) S.draw("br", 0, 0, x, b.y);
    }
    g.fillStyle = "#000";
  }

  private bossWall(w: World): void {
    const b = w.level.boss;
    this.spr.draw("boss_wall", 0, 0, b.wallX0, 40);
  }

  private enemy(e: Enemy, w: World): void {
    const S = this.spr, fl = e.flash > 0;
    if (e.type === "runner") S.draw(`s_run${Math.floor(e.anim / 5) % 4}`, 20, 41, e.x, e.y, e.dir < 0, fl);
    else if (e.type === "turret") S.draw(`t${e.aimStep}`, 20, 38, e.x, e.y, false, fl);
    else if (e.type === "pillbox") S.draw(Math.floor(w.tick / 20) % 2 ? "pb1" : "pb0", 10, 26, e.x, e.y, false, fl);
    else if (e.type === "cannon") {
      const dy = w.player.y - 14 - (e.y - 12);
      S.draw(dy < -24 ? "cn0" : dy > 24 ? "cn2" : "cn1", 38, 22, e.x, e.y - 12, false, fl);
    } else if (e.type === "core") {
      const open = w.cannonsAlive === 0;
      S.draw(open ? (Math.floor(w.tick / 10) % 2 ? "core2" : "core1") : "core0", 18, 24, e.x, e.y - 18, false, fl);
    }
  }

  private player(w: World): void {
    const g = this.ctx, p = w.player, S = this.spr;
    if (!p.alive) { S.draw("p_dead", 28, 30, p.x, p.y - 10, p.facing > 0); return; }
    if (p.invuln > 0 && Math.floor(w.tick / 3) % 2 === 0) return; // blink
    const flip = p.facing < 0;
    if (p.pose === "prone") S.draw("p_prone", 20, 41, p.x, p.y, flip);
    else if (p.pose === "jump") S.draw(`p_jump${Math.floor(p.anim / 4) % 4}`, 20, 41, p.x, p.y, flip);
    else {
      const up = p.ay < -0.1, down = p.ay > 0.1, diag = Math.abs(p.ax) > 0.1;
      const aim = up ? (diag ? "uf" : "u") : down ? (diag ? "df" : "d") : "f";
      const name = p.pose === "run" ? `p_run${Math.floor(p.anim / 5) % 4}_${aim}` : `p_stand_${aim}`;
      S.draw(name, 20, 41, p.x, p.y, flip);
    }
    const fired = p.cooldown >= (p.weapon === "spread" ? 8 : 6);
    if (fired) {
      const m = muzzle(p);
      g.fillStyle = "#ffee82"; g.fillRect(Math.round(m.x) - 3, Math.round(m.y) - 3, 6, 6);
      g.fillStyle = "#fff"; g.fillRect(Math.round(m.x) - 1, Math.round(m.y) - 1, 2, 2);
    }
  }

  private debugWorld(w: World): void {
    const g = this.ctx;
    g.lineWidth = 1;
    const box = (b: { x0: number; y0: number; x1: number; y1: number }, col: string): void => {
      g.strokeStyle = col; g.strokeRect(b.x0 + 0.5, b.y0 + 0.5, b.x1 - b.x0 - 1, b.y1 - b.y0 - 1);
    };
    box(boxOf(w.player), "#0f0");
    for (const e of w.enemies) box(boxOf(e), "#f80");
    for (const b of w.bullets) box({ x0: b.x - 2, y0: b.y - 2, x1: b.x + 2, y1: b.y + 2 }, "#ff0");
    for (const b of w.ebullets) box({ x0: b.x - 2, y0: b.y - 2, x1: b.x + 2, y1: b.y + 2 }, "#f0f");
    g.strokeStyle = "#0ff";
    g.beginPath(); g.moveTo(w.player.x, w.player.y - 20); g.lineTo(w.player.x + w.player.ax * 24, w.player.y - 20 + w.player.ay * 24); g.stroke();
    g.strokeStyle = "#f44";
    for (const s of w.level.spawns) { g.beginPath(); g.moveTo(s.at + W, 0); g.lineTo(s.at + W, 12); g.stroke(); }
    g.strokeStyle = "#08f";
    for (const b of w.level.bridges) g.strokeRect(b.x0 + 0.5, b.y + 0.5, b.x1 - b.x0, 4);
  }

  private hud(w: World, debug: boolean, fps: number): void {
    const g = this.ctx;
    drawText(g, "1P", 8, 6, "#fff", 1);
    for (let i = 0; i < Math.max(0, w.lives - (w.phase === "dying" ? 0 : 1)) && i < 8; i++) this.spr.draw("medal", 0, 0, 22 + i * 10, 3);
    drawText(g, String(w.score).padStart(6, "0"), 100, 6, "#fff", 1);
    drawText(g, w.player.weapon === "spread" ? "S" : "R", 150, 6, w.player.weapon === "spread" ? C.spread : "#ccc", 1);
    if (w.bossLocked && w.bossDying === 0 && w.core) {
      const exposed = w.cannonsAlive === 0;
      const frac = exposed ? w.core.hp / w.core.maxHp : 1;
      g.fillStyle = "#222"; g.fillRect(168, 6, 80, 5);
      g.fillStyle = exposed ? C.core : C.cannon; g.fillRect(169, 7, Math.round(78 * frac), 3);
      drawText(g, "BOSS", 168, 13, "#fff", 1);
    }
    if (debug) {
      drawText(g, `T${w.tick} X${Math.round(w.player.x)} CAM${Math.round(w.cameraX)} FPS${Math.round(fps)}`, 8, 228, "#0f0", 1);
    }
  }

  title(audioOn: boolean, tick: number): void {
    const g = this.ctx;
    const A = this.assets, cam = tick * 0.6;
    g.drawImage(A.sky, 0, 0, W, H);
    for (const [im, par] of [[A.ridge1, 0.12], [A.ridge2, 0.25], [A.canopy1, 0.4], [A.canopy2, 0.55], [A.trees, 0.75]] as const) {
      const off = Math.floor(cam * par) % 512; g.drawImage(im, -off, 0); g.drawImage(im, 512 - off, 0);
    }
    for (let x = 0; x < W; x += TILE) { this.spr.draw("tt0", 0, 0, x, 192); this.spr.draw("tf0", 0, 0, x, 208); this.spr.draw("tf1", 0, 0, x, 224); }
    this.spr.draw(`p_run${Math.floor(tick / 6) % 4}_f`, 20, 41, 40, 192);
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, 40, W, 120);
    drawCentered(g, "RAMBO", 52, "#ff5040", 6);
    drawCentered(g, "RUN AND GUN", 90, "#ffee55", 3);
    drawCentered(g, "V1 - STAGE 1", 116, "#fff", 1);
    if (Math.floor(tick / 30) % 2 === 0) drawCentered(g, "PRESS ENTER", 150, "#fff", 2);
    drawCentered(g, "ARROWS/WASD MOVE  Z JUMP  X SHOOT", 178, "#ddd", 1);
    drawCentered(g, "DOWN+JUMP DROP THROUGH BRIDGE", 188, "#ddd", 1);
    drawCentered(g, "M MUSIC  N SOUND  ENTER PAUSE", 198, "#ddd", 1);
    drawCentered(g, `PRESS ANY KEY FOR SOUND  ${audioOn ? "" : "(MUTED)"}`, 216, "#aaa", 1);
  }

  overlay(kind: "gameover" | "clear" | "paused", score: number): void {
    const g = this.ctx;
    g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(0, 70, W, 100);
    if (kind === "clear") { drawCentered(g, "STAGE CLEAR", 88, "#ffee55", 3); drawCentered(g, `SCORE ${score}`, 118, "#fff", 2); drawCentered(g, "ENTER FOR TITLE", 144, "#ccc", 1); }
    else if (kind === "gameover") { drawCentered(g, "GAME OVER", 88, "#ff5040", 3); drawCentered(g, `SCORE ${score}`, 118, "#fff", 2); drawCentered(g, "ENTER FOR TITLE", 144, "#ccc", 1); }
    else { drawCentered(g, "PAUSED", 96, "#fff", 3); drawCentered(g, "ENTER TO RESUME", 130, "#ccc", 1); }
  }

  soundIcons(music: boolean, sound: boolean): void {
    drawText(this.ctx, `M:${music ? "ON" : "OFF"} N:${sound ? "ON" : "OFF"}`, 190, 232, "#999", 1);
  }
}
