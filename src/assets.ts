import atlasUrl from "./art/atlas.png?url";
import atlasJson from "./art/atlas.json";
import skyUrl from "./art/sky.png?url";
import ridge1Url from "./art/ridge1.png?url";
import ridge2Url from "./art/ridge2.png?url";
import canopy1Url from "./art/canopy1.png?url";
import canopy2Url from "./art/canopy2.png?url";
import treesUrl from "./art/trees.png?url";
import waterUrl from "./art/water.png?url";

type Rect = [number, number, number, number];
const FRAMES = atlasJson as unknown as Record<string, Rect>;

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error(`failed to load ${url}`));
    im.src = url;
  });
}

export interface Assets {
  atlas: HTMLImageElement;
  sky: HTMLImageElement; ridge1: HTMLImageElement; ridge2: HTMLImageElement;
  canopy1: HTMLImageElement; canopy2: HTMLImageElement; trees: HTMLImageElement; water: HTMLImageElement;
}

export async function loadAssets(): Promise<Assets> {
  const [atlas, sky, ridge1, ridge2, canopy1, canopy2, trees, water] = await Promise.all(
    [atlasUrl, skyUrl, ridge1Url, ridge2Url, canopy1Url, canopy2Url, treesUrl, waterUrl].map(load));
  return { atlas, sky, ridge1, ridge2, canopy1, canopy2, trees, water };
}

/** Draws atlas frames with an anchor point; keeps a white-flash cache for hit feedback. */
export class Sprites {
  private flashCache = new Map<string, HTMLCanvasElement>();
  constructor(private ctx: CanvasRenderingContext2D, private a: Assets) {}

  has(name: string): boolean { return name in FRAMES; }
  size(name: string): { w: number; h: number } { const f = FRAMES[name]; return { w: f[2], h: f[3] }; }

  /** Draw frame `name` so that its (ax, ay) pixel lands on world (x, y). flip mirrors around the anchor. */
  draw(name: string, ax: number, ay: number, x: number, y: number, flip = false, flash = false, scale = 1): void {
    const f = FRAMES[name]; if (!f) return;
    const g = this.ctx;
    const src: CanvasImageSource = flash ? this.flashed(name, f) : this.a.atlas;
    const sx = flash ? 0 : f[0], sy = flash ? 0 : f[1];
    const w = f[2] * scale, h = f[3] * scale;
    const px = Math.round(x), py = Math.round(y);
    if (flip) {
      g.save(); g.translate(px, 0); g.scale(-1, 1);
      g.drawImage(src, sx, sy, f[2], f[3], Math.round(-ax * scale), Math.round(py - ay * scale), w, h);
      g.restore();
    } else g.drawImage(src, sx, sy, f[2], f[3], Math.round(px - ax * scale), Math.round(py - ay * scale), w, h);
  }

  private flashed(name: string, f: Rect): HTMLCanvasElement {
    let c = this.flashCache.get(name);
    if (!c) {
      c = document.createElement("canvas"); c.width = f[2]; c.height = f[3];
      const g = c.getContext("2d")!;
      g.drawImage(this.a.atlas, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
      g.globalCompositeOperation = "source-atop"; g.fillStyle = "#fff"; g.fillRect(0, 0, f[2], f[3]);
      this.flashCache.set(name, c);
    }
    return c;
  }
}
