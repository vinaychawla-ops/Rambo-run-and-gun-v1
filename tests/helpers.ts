import stage from "../src/level/stage1.json";
import { emptyInput, InputState, Level } from "../src/sim/types";
import { World, WorldOptions } from "../src/sim/world";

export const level = stage as unknown as Level;
export const mk = (opts?: WorldOptions): World => new World(level, opts);
export const inp = (o: Partial<InputState> = {}): InputState => ({ ...emptyInput(), ...o });
export function run(w: World, n: number, f: (tick: number) => InputState): void {
  for (let i = 0; i < n; i++) w.step(f(i));
}
export function settle(w: World): void { run(w, 5, () => inp()); }
