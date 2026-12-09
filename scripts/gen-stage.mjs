// Generates src/level/stage1.json. All layout is original. Run: npm run gen:stage
import { writeFileSync } from "node:fs";
const TILE = 16, COLS = 220, ROWS = 15, GROUND_ROW = 12;
const pits = [[700, 860], [1100, 1260], [2300, 2400]];
const grid = [];
for (let r = 0; r < ROWS; r++) {
  let row = "";
  for (let c = 0; c < COLS; c++) {
    const x0 = c * TILE, x1 = x0 + TILE;
    let solid = r >= GROUND_ROW;
    if (solid && pits.some(([a, b]) => x0 >= a && x1 <= b)) solid = false;
    // boss wall (solid) on the right edge of the arena
    if (c >= 214 && r >= 5) solid = true;
    row += solid ? "#" : ".";
  }
  grid.push(row);
}
const bridges = [
  { x0: 680, x1: 880, y: 160 }, { x0: 760, x1: 860, y: 128 },
  { x0: 1080, x1: 1280, y: 160 }, { x0: 1140, x1: 1240, y: 128 },
  { x0: 1800, x1: 1960, y: 160 }, { x0: 1860, x1: 1940, y: 128 },
  { x0: 2310, x1: 2380, y: 160 },
];
const spawns = [];
const R = (at) => spawns.push({ t: "runner", at, side: "R" });
const L = (at) => spawns.push({ t: "runner", at, side: "L" });
[100, 260, 420, 760, 1000, 1180, 1400, 1560, 1800, 2050, 2200, 2450, 2600, 2700].forEach(R);
[1600, 1860, 2100, 2480].forEach(L);
spawns.sort((a, b) => a.at - b.at);
const statics = [
  { t: "pillbox", x: 940, y: 192 }, { t: "pillbox", x: 2000, y: 192 },
  { t: "turret", x: 1020, y: 192 }, { t: "turret", x: 1360, y: 192 },
  { t: "turret", x: 1700, y: 192 }, { t: "turret", x: 2100, y: 192 },
  { t: "turret", x: 2500, y: 192 }, { t: "turret", x: 2650, y: 192 },
];
const level = {
  name: "Stage 1", tile: TILE, widthPx: COLS * TILE, heightPx: 240,
  playerStart: { x: 24, y: 192 }, grid, bridges, spawns, statics,
  boss: { x: 3404, cannonA: 122, cannonB: 184, core: 158, wallX0: 3380, wallX1: 3424 },
};
writeFileSync(new URL("../src/level/stage1.json", import.meta.url), JSON.stringify(level));
console.log("stage1.json written", level.widthPx, "px");
