import { emptyInput, InputState } from "./sim/types";

const MAP: Record<string, keyof InputState | undefined> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  KeyZ: "jumpHeld", KeyJ: "jumpHeld", Space: "jumpHeld",
  KeyX: "shootHeld", KeyK: "shootHeld",
};

/** Samples held keys once per sim tick. Fresh presses are reported on exactly one tick. */
export class InputSampler {
  private held = emptyInput();
  private pressedJump = false;
  private pressedShoot = false;

  constructor(target: Window) {
    target.addEventListener("keydown", (e) => this.down(e));
    target.addEventListener("keyup", (e) => this.up(e));
    target.addEventListener("blur", () => this.clear());
  }
  clear(): void { this.held = emptyInput(); this.pressedJump = this.pressedShoot = false; }

  private down(e: KeyboardEvent): void {
    const k = MAP[e.code];
    if (!k) return;
    e.preventDefault();
    if (!e.repeat) {
      if (k === "jumpHeld" && !this.held.jumpHeld) this.pressedJump = true;
      if (k === "shootHeld" && !this.held.shootHeld) this.pressedShoot = true;
    }
    this.held[k] = true;
  }
  private up(e: KeyboardEvent): void {
    const k = MAP[e.code];
    if (!k) return;
    e.preventDefault();
    this.held[k] = false;
  }

  /** Call once per simulation tick. */
  snapshot(): InputState {
    const s: InputState = { ...this.held, jumpPressed: this.pressedJump, shootPressed: this.pressedShoot };
    this.pressedJump = false; this.pressedShoot = false;
    return s;
  }
}
