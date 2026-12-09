import { H, W, TILE } from "./sim/types";
import { World } from "./sim/world";
import { Enemy } from "./sim/enemies";
import { drawCentered, drawText } from "./font";
import { boxOf } from "./sim/collision";

const C = {
  sky0: "#1b1f4b", sky1: "#5b3a7a", sky2: "#c4627a", far: "#2c2a52", mid: "#3b3a68",
  groundTop: "#3fa34d", ground: "#6b4a2b", groundDark: "#4a3220", bridge: "#c9a24a", bridgeDark: "#8a6a2a",
  player: "#2f8fe0", skin: "#f0c090", band: "#e03030", gun: "#ddd",
  runner: "#b02020", runnerDark: "#701010", turret: "#7a7a88", turretDark: "#4a4a55",
  pill: "#9aa", boss: "#40324a", bossDark: "#2a2030", cannon: "#e0803a", core: "#ff4060",
  bullet: "#ffee55", ebullet: "#ff77cc", spread: "#7cf06a",
};

export class Renderer {
  constructor(private ctx: CanvasRenderingContext2D) { ctx.imageSmoothingEnabled = false; }

  private bg(w: World): void {
    const g = this.ctx;
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, C.sky0); grad.addColorStop(0.55, C.sky1); grad.addColorStop(1, C.sky2);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // two parallax mountain bands (original shapes)
    for (const [par, col, base, amp] of [[0.2, C.far, 150, 40], [0.5, C.mid, 170, 26]] as const) {
      g.fillStyle = col;
      const off = Math.floor(w.cameraX * par);
      for (let x = 0; x < W; x += 2) {
        const wx = x + off;
        const hgt = amp * (0.5 + 0.25 * Math.sin(wx / 37) + 0.25 * Math.sin(wx / 83 + 1));
        g.fillRect(x, Math.floor(base - hgt), 2, H);
      }
    }
  }

  draw(w: World, debug: boolean, fps = 0): void {
    const g = this.ctx, cam = Math.floor(w.cameraX);
    this.bg(w);
    g.save(); g.translate(-cam, 0);
    this.tiles(w, cam);
    this.bossWall(w);
    for (const e of w.enemies) this.enemy(e, w);
    for (const it of w.items) { g.fillStyle = C.spread; g.fillRect(Math.round(it.x - 5), Math.round(it.y - 10), 10, 10); drawText(g, "S", Math.round(it.x - 1), Math.round(it.y - 8), "#000"); }
    this.player(w);
    for (const b of w.bullets) { g.fillStyle = w.player.weapon === "spread" ? C.spread : C.bullet; g.fillRect(Math.round(b.x - 2), Math.round(b.y - 2), 4, 4); }
    for (const b of w.ebullets) { g.fillStyle = C.ebullet; g.fillRect(Math.round(b.x - 2), Math.round(b.y - 2), 4, 4); }
    for (const f of w.fx) {
      const r = (f.big ? 14 : 8) * (1 - f.t / 22);
      g.fillStyle = f.t % 4 < 2 ? "#fff3a0" : "#ff8030";
      g.fillRect(Math.round(f.x - r), Math.round(f.y - r), Math.round(r * 2), Math.round(r * 2));
    }
    if (debug) this.debugWorld(w);
    g.restore();
    this.hud(w, debug, fps);
  }

  private tiles(w: World, cam: number): void {
    const g = this.ctx, lv = w.level;
    const c0 = Math.max(0, Math.floor(cam / TILE)), c1 = Math.min(lv.grid[0].length - 1, c0 + W / TILE + 1);
    for (let r = 0; r < lv.grid.length; r++) for (let c = c0; c <= c1; c++) {
      if (lv.grid[r][c] !== "#") continue;
      if (c >= 214 && r < 12) continue; // boss wall is drawn separately
      const above = lv.grid[r - 1]?.[c] === "#";
      g.fillStyle = above ? C.ground : C.groundTop;
      g.fillRect(c * TILE, r * TILE, TILE, TILE);
      g.fillStyle = C.groundDark;
      g.fillRect(c * TILE, r * TILE + TILE - 1, TILE, 1);
      if (above) g.fillRect(c * TILE + ((r % 2) * 8), r * TILE, 1, TILE);
      else { g.fillStyle = "#2b7a35"; g.fillRect(c * TILE, r * TILE + 3, TILE, 1); }
    }
    for (const b of lv.bridges) {
      if (b.x1 < cam || b.x0 > cam + W) continue;
      g.fillStyle = C.bridge; g.fillRect(b.x0, b.y, b.x1 - b.x0, 4);
      g.fillStyle = C.bridgeDark;
      for (let x = b.x0; x < b.x1; x += 8) g.fillRect(x, b.y, 1, 4);
      g.fillRect(b.x0, b.y + 4, b.x1 - b.x0, 1);
      for (let x = b.x0 + 4; x < b.x1; x += 40) g.fillRect(x, b.y + 5, 2, 6);
    }
  }

  private bossWall(w: World): void {
    const g = this.ctx, b = w.level.boss;
    g.fillStyle = C.boss; g.fillRect(b.wallX0, 80, b.wallX1 - b.wallX0 + 96, 112);
    g.fillStyle = C.bossDark;
    for (let y = 84; y < 190; y += 12) g.fillRect(b.wallX0, y, b.wallX1 - b.wallX0 + 96, 2);
    g.fillRect(b.wallX0, 80, 4, 112);
  }

  private enemy(e: Enemy, w: World): void {
    const g = this.ctx, x = Math.round(e.x), y = Math.round(e.y);
    const flash = e.flash > 0;
    if (e.type === "runner") {
      g.fillStyle = flash ? "#fff" : C.runner; g.fillRect(x - 5, y - 24, 10, 16);
      g.fillStyle = C.skin; g.fillRect(x - 3, y - 24, 6, 5);
      g.fillStyle = C.runnerDark;
      const step = Math.floor(e.anim / 6) % 2;
      g.fillRect(x - 5 + step * 3, y - 8, 4, 8); g.fillRect(x + 1 - step * 3, y - 8, 4, 8);
    } else if (e.type === "turret") {
      g.fillStyle = flash ? "#fff" : C.turret; g.fillRect(x - 8, y - 14, 16, 14);
      g.fillStyle = C.turretDark; g.fillRect(x - 8, y - 4, 16, 4);
      const a = (e.aimStep * Math.PI * 2) / 12;
      g.strokeStyle = flash ? "#fff" : "#222"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x + Math.cos(a) * 10, y - 16 + Math.sin(a) * 10); g.stroke();
      g.fillStyle = flash ? "#fff" : C.turret; g.fillRect(x - 5, y - 24, 10, 10);
    } else if (e.type === "pillbox") {
      g.fillStyle = flash ? "#fff" : C.pill; g.fillRect(x - 8, y - 16, 16, 16);
      g.fillStyle = "#678"; g.fillRect(x - 8, y - 16, 16, 3); g.fillRect(x - 4, y - 10, 8, 3);
      g.fillStyle = C.spread; g.fillRect(x - 3, y - 24, 6, 6);
    } else if (e.type === "cannon") {
      g.fillStyle = flash ? "#fff" : C.cannon; g.fillRect(x - 8, y - 24, 16, 24);
      g.fillStyle = "#222"; g.fillRect(x - 14, y - 15, 10, 6);
    } else if (e.type === "core") {
      const exposed = w.cannonsAlive === 0;
      g.fillStyle = flash ? "#fff" : exposed ? C.core : "#603040";
      g.fillRect(x - 10, y - 36, 20, 36);
      g.fillStyle = exposed ? (w.tick % 20 < 10 ? "#ffd0d8" : "#ff90a0") : "#402030"; g.fillRect(x - 5, y - 24, 10, 12);
    }
  }

  private player(w: World): void {
    const g = this.ctx, p = w.player;
    if (!p.alive) {
      g.fillStyle = C.player; g.fillRect(Math.round(p.x - 5), Math.round(p.y - 20), 10, 20);
      return;
    }
    if (p.invuln > 0 && Math.floor(w.tick / 3) % 2 === 0) return; // blink
    const x = Math.round(p.x), y = Math.round(p.y), f = p.facing;
    if (p.pose === "prone") {
      g.fillStyle = C.player; g.fillRect(x - 12, y - 8, 24, 6);
      g.fillStyle = C.skin; g.fillRect(x + (f > 0 ? 6 : -12), y - 10, 6, 5);
      g.fillStyle = C.band; g.fillRect(x + (f > 0 ? 6 : -12), y - 10, 6, 1);
      g.fillStyle = C.gun; g.fillRect(x + (f > 0 ? 8 : -18), y - 6, 10, 2);
      return;
    }
    const air = p.pose === "jump";
    const bodyH = air ? 12 : 14;
    g.fillStyle = C.player; g.fillRect(x - 5, y - (air ? 20 : 28) + 7, 10, bodyH); // torso
    g.fillStyle = C.skin; g.fillRect(x - 3, y - (air ? 20 : 28), 6, 7);
    g.fillStyle = C.band; g.fillRect(x - 3, y - (air ? 20 : 28), 6, 2);
    g.fillStyle = "#1c4f8a";
    if (air) { g.fillRect(x - 5, y - 8, 10, 4); }
    else {
      const step = p.pose === "run" ? Math.floor(p.anim / 5) % 2 : 0;
      g.fillRect(x - 5 + step * 3, y - 14, 4, 14); g.fillRect(x + 1 - step * 3, y - 14, 4, 14);
    }
    // gun along the aim vector
    const mh = p.pose === "stand" || p.pose === "run" ? 20 : 16;
    g.strokeStyle = C.gun; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y - mh); g.lineTo(x + p.ax * 10, y - mh + p.ay * 10); g.stroke();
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
    for (let i = 0; i < Math.max(0, w.lives - (w.phase === "dying" ? 0 : 1)) && i < 8; i++) {
      g.fillStyle = C.player; g.fillRect(22 + i * 8, 5, 5, 7); g.fillStyle = C.band; g.fillRect(22 + i * 8, 5, 5, 1);
    }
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
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, C.sky0); grad.addColorStop(0.6, C.sky1); grad.addColorStop(1, C.sky2);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.fillStyle = C.far; for (let x = 0; x < W; x += 2) g.fillRect(x, 150 - Math.round(30 * (0.5 + 0.5 * Math.sin(x / 31))), 2, H);
    g.fillStyle = C.groundTop; g.fillRect(0, 200, W, 40);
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
