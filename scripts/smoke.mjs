// Browser smoke test: loads the built game, checks for console errors, plays with scripted keys, takes screenshots.
// Usage: npm run build && npm run smoke   (uses system Chrome via CHROME_PATH or /usr/bin/google-chrome)
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
mkdirSync("shots", { recursive: true });
const srv = spawn("npx", ["vite", "preview", "--port", "4173", "--strictPort"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 768, height: 720 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) ok = false; };
try {
  await page.goto("http://localhost:4173/?debug=0");
  await page.waitForTimeout(400);
  await page.screenshot({ path: "shots/01-title.png" });
  check("canvas present", (await page.$("canvas#game")) !== null);
  const size = await page.evaluate(() => { const c = document.getElementById("game"); return [c.width, c.height, c.getBoundingClientRect().width]; });
  check("buffer 256x240 and integer scaled", size[0] === 256 && size[1] === 240 && size[2] % 256 === 0);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  check("game started", (await page.evaluate(() => window.__game.mode)) === "playing");
  const x0 = await page.evaluate(() => window.__game.world.player.x);
  await page.keyboard.down("ArrowRight"); await page.keyboard.down("KeyX");
  await page.waitForTimeout(1800);
  await page.screenshot({ path: "shots/02-running.png" });
  await page.keyboard.press("KeyZ");
  await page.waitForTimeout(250);
  await page.screenshot({ path: "shots/03-jump.png" });
  await page.keyboard.up("ArrowRight"); await page.keyboard.up("KeyX");
  const x1 = await page.evaluate(() => window.__game.world.player.x);
  check("scripted keys move the player", x1 > x0 + 30);
  const audioOk = await page.evaluate(() => window.__game.audio.ctx && window.__game.audio.ctx.state);
  check("audio context created after key press", !!audioOk);
  // sim speed is independent of display: 2 seconds is about 120 ticks
  const t0 = await page.evaluate(() => window.__game.world.tick);
  await page.waitForTimeout(2000);
  const t1 = await page.evaluate(() => window.__game.world.tick);
  check("fixed 60 Hz sim (about 120 ticks in 2s)", t1 - t0 > 100 && t1 - t0 < 140);
  // mute toggles
  await page.keyboard.press("KeyM");
  check("M toggles music off", (await page.evaluate(() => window.__game.audio.musicOn)) === false);
  await page.keyboard.press("KeyM");
  await page.keyboard.press("KeyN");
  check("N toggles all sound off", (await page.evaluate(() => window.__game.audio.soundOn)) === false);
  await page.keyboard.press("KeyN");
  // debug overlay + boss arena shot via test handle
  await page.evaluate(() => { const w = window.__game.world; w.god = true; w.cameraX = 3200; w.player.x = 3380; w.player.y = 192; });
  await page.keyboard.press("Backquote");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "shots/04-boss-debug.png" });
  await page.keyboard.press("Backquote");
  await page.waitForTimeout(200);
  await page.screenshot({ path: "shots/05-boss.png" });
  check("boss arena locks camera", await page.evaluate(() => window.__game.world.bossLocked));
} catch (e) { console.log("ERROR", e); ok = false; }
check("no console errors", errors.length === 0);
if (errors.length) console.log(errors.join("\n"));
await browser.close(); srv.kill();
process.exit(ok ? 0 : 1);
