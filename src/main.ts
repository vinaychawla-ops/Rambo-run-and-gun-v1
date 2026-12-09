import stage from "./level/stage1.json";
import { Audio } from "./audio";
import { InputSampler } from "./input";
import { Renderer } from "./render";
import { loadAssets } from "./assets";
import { H, Level, W } from "./sim/types";
import { World } from "./sim/world";

const level = stage as unknown as Level;
const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
ctx.imageSmoothingEnabled = false;
const params = new URLSearchParams(location.search);
let debug = params.get("debug") === "1";
const debugTrack = params.get("track");

// integer scaling
function fit(): void {
  const s = Math.max(1, Math.floor(Math.min(window.innerWidth / W, window.innerHeight / H)));
  canvas.style.width = `${W * s}px`; canvas.style.height = `${H * s}px`;
}
window.addEventListener("resize", fit); fit();

const audio = new Audio();
const input = new InputSampler(window);
let renderer!: Renderer;

type Mode = "title" | "playing" | "paused" | "over";
let mode: Mode = "title";
let world = new World(level);
let titleTick = 0;
let lastTime = performance.now(), acc = 0, fps = 60;
const STEP = 1 / 60;

function startGame(): void {
  world = new World(level, { god: params.get("god") === "1" });
  mode = "playing";
  audio.play("stage");
}
function toTitle(): void { mode = "title"; audio.play("title"); }

let started = false;
window.addEventListener("keydown", (e) => {
  audio.unlock();
  if (!started) { started = true; audio.play(debugTrack ?? "title"); }
  if (e.repeat) return;
  if (e.code === "KeyM") audio.toggleMusic();
  else if (e.code === "KeyN") audio.toggleSound();
  else if (e.code === "Backquote" || e.code === "F3") debug = !debug;
  else if (e.code === "Enter") {
    e.preventDefault();
    if (mode === "title") startGame();
    else if (mode === "playing") { mode = "paused"; audio.pause(); }
    else if (mode === "paused") { mode = "playing"; audio.resume(); }
    else if (mode === "over") toTitle();
  }
});
window.addEventListener("blur", () => { if (mode === "playing") { mode = "paused"; audio.pause(); } });

function onEvents(evs: string[]): void {
  for (const ev of evs) {
    audio.sfx(ev as never);
    switch (ev) {
      case "bossStart": audio.stopMusic(); break;
      case "bossboom": renderer.kick(6, 40, 0.6); break;
      case "bossMusic": audio.play("boss"); break;
      case "pdeath": renderer.kick(4, 16, 0.4); audio.play("death"); break;
      case "respawn": audio.play(world.bossLocked ? "boss" : "stage"); break;
      case "clear": audio.play("clear"); mode = "over"; break;
      case "gameover": audio.play("gameover"); mode = "over"; break;
    }
  }
}

function frame(now: number): void {
  const dt = Math.min((now - lastTime) / 1000, 0.1); // clamp so a hidden tab never teleports entities
  lastTime = now;
  fps = fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
  if (mode === "playing") {
    acc += dt;
    while (acc >= STEP) {
      const bigBefore = world.fx.filter((f) => f.big).length;
      onEvents(world.step(input.snapshot())); acc -= STEP;
      if (world.fx.filter((f) => f.big).length > bigBefore) renderer.kick(3, 12, 0.25);
    }
  } else { acc = 0; input.snapshot(); }
  if (mode === "title") { titleTick++; renderer.title(audio.soundOn, titleTick); }
  else {
    renderer.draw(world, debug, fps);
    if (mode === "paused") renderer.overlay("paused", world.score);
    if (mode === "over") renderer.overlay(world.phase === "clear" ? "clear" : "gameover", world.score);
  }
  renderer.soundIcons(audio.musicOn, audio.soundOn);
  requestAnimationFrame(frame);
}
loadAssets().then((a) => { renderer = new Renderer(ctx, a); requestAnimationFrame(frame); });

// handles for tests and debugging
(window as unknown as Record<string, unknown>).__game = { get world() { return world; }, get mode() { return mode; }, audio };
