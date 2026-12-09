import { emptyInput, InputState } from "../src/sim/types";
import { supportAt } from "../src/sim/collision";
import { World } from "../src/sim/world";

/** A simple deterministic bot used for replay tests. Runs right, shoots, jumps at gaps, sweeps its aim at the boss. */
export function botInput(w: World): InputState {
  const p = w.player, i = emptyInput();
  i.shootHeld = true;
  if (w.bossLocked) {
    const target = 3290 + 60 * (0.5 + 0.5 * Math.sin(w.tick / 90));
    i.right = p.x < target - 2; i.left = p.x > target + 2;
    i.up = Math.sin(w.tick / 25) > 0; // alternates horizontal and up-diagonal shots
    if (i.up && !i.right && !i.left) i.right = true;
    return i;
  }
  i.right = true;
  const edge = !supportAt(w.level, p.x + 14, p.y);
  if (p.grounded && edge) { i.jumpPressed = true; }
  i.jumpHeld = !p.grounded || i.jumpPressed;
  return i;
}
