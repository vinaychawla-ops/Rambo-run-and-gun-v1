# Builds src/art/atlas.png + atlas.json and the background layer PNGs. Run from the repo root:  python3 scripts/art/build.py
import json, os, sys, math, random
sys.path.insert(0, os.path.dirname(__file__))
from art import *

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "src", "art")
os.makedirs(OUT, exist_ok=True)
P = 512  # parallax layer period in pixels (layers tile horizontally)

# ---------- periodic backgrounds ----------
def ridge_p(base, amp, col, hi, seed, ks):
    random.seed(seed); img = L(P, 240); d = ImageDraw.Draw(img)
    ph = [random.random() * 6.283 for _ in ks]
    wts = [1.0, 0.55, 0.3][:len(ks)]
    for x in range(P):
        h = amp * (0.55 + 0.4 * sum(w * math.sin(2 * math.pi * k * x / P + p) for k, w, p in zip(ks, wts, ph)) / sum(wts))
        y = int(base - h); rect(d, x, y, x, 239, col); rect(d, x, y, x, y, hi)
    return img

def jungle_p(base, col, hi, dark, seed, size, step):
    random.seed(seed); img = L(P, 240); d = ImageDraw.Draw(img)
    rect(d, 0, base, P, 239, col)
    x = 0
    while x < P:
        r = random.randint(*size); y = base - random.randint(0, 8)
        for off in (-P, 0, P):
            xx = x + off
            d.ellipse([xx - r, y - r, xx + r, y + r // 2], fill=col)
            d.ellipse([xx - r + 3, y - r + 1, xx + r // 2, y - r // 3], fill=hi)
            d.ellipse([xx + r // 3, y - r // 3, xx + r - 2, y + r // 3], fill=dark)
        x += random.randint(*step)
    return img

def trees_p():
    img = L(P, 240); d = ImageDraw.Draw(img)
    random.seed(21)
    for x, h, lean in [(40, 96, -6), (150, 120, 8), (270, 88, -4), (380, 110, 6), (470, 100, -8)]:
        palm(img, x, 196, h, lean)
    # hanging vines
    for x in range(20, P, 37):
        l = random.randint(10, 30); rect(d, x, 0, x, l, (30, 96, 60, 255))
    return img

def water_tile(w=64, h=34):
    img = Image.new("RGBA", (w, h)); d = ImageDraw.Draw(img)
    for y in range(h):
        f = y / h; rect(d, 0, y, w, y, (int(44 - 22 * f), int(128 - 56 * f), int(196 - 70 * f), 255))
    random.seed(9)
    for _ in range(9):
        y = random.randint(2, h - 3); x = random.randint(0, w - 1); ln = random.randint(5, 10)
        for off in (-w, 0, w): rect(d, x + off, y, x + off + ln, y, (160, 214, 244, 255))
    return img

def sky_img():
    return sky()

def ridge_with_falls():
    img = ridge_p(176, 44, (48, 60, 120, 255), (96, 110, 170, 255), 5, [3, 7, 17])
    # waterfall down the ridge face
    waterfall(img, 300, 150, 216)
    return img

# ---------- tiles ----------
def bridge32():
    img = L(32, 14); d = ImageDraw.Draw(img)
    rect(d, 0, 0, 31, 3, (190, 134, 66, 255)); rect(d, 0, 0, 31, 0, (236, 186, 104, 255)); rect(d, 0, 3, 31, 3, (122, 80, 38, 255))
    for x in (0, 8, 16, 24): rect(d, x, 0, x, 3, (90, 56, 28, 255))
    rect(d, 0, 4, 31, 5, (80, 60, 48, 255))
    rect(d, 14, 6, 17, 13, (104, 108, 122, 255)); rect(d, 14, 6, 14, 13, (150, 154, 168, 255)); rect(d, 17, 6, 17, 13, (70, 72, 88, 255))
    return img

# ---------- boss fortress (140x152, anchored at world (3380,40)) ----------
def boss_wall():
    img = L(140, 152); d = ImageDraw.Draw(img)
    bevel(d, 0, 12, 139, 151, (96, 100, 120, 255), (150, 156, 176, 255), (56, 58, 74, 255))
    for y in range(24, 150, 18): rect(d, 2, y, 139, y + 1, (70, 72, 90, 255))
    for x in range(3, 138, 10):
        for y in (15, 148): rect(d, x, y, x, y, (40, 42, 56, 255))
    for x in range(0, 140, 16): bevel(d, x, 0, x + 11, 13, (110, 114, 134, 255), (164, 170, 190, 255), (60, 62, 80, 255))
    for x in range(0, 140, 12): d.polygon([(x, 144), (x + 6, 144), (x + 12, 152), (x + 6, 152)], fill=(250, 200, 40, 255))
    # gate housing behind the core (global x 3392..3432, y 120..162 -> local 12..52 x 80..122)
    bevel(d, 8, 76, 58, 126, (64, 66, 84, 255), (110, 114, 134, 255), (34, 36, 48, 255))
    rect(d, 14, 82, 52, 120, (30, 32, 44, 255))
    # secondary decorative turrets on the right side (not hittable)
    for (cx, cy) in [(100, 50), (100, 112)]:
        bevel(d, cx - 10, cy - 14, cx + 10, cy + 14, (82, 86, 104, 255), (140, 146, 166, 255), (44, 46, 60, 255)); d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(255, 70, 100, 255))
    for (x, y) in [(70, 40), (120, 90), (84, 130)]:
        d.line([x, y, x + 7, y + 6, x + 4, y + 14, x + 11, y + 20], fill=(24, 22, 32, 255), width=1)
    return outline(img, (14, 12, 26, 255))

def dead_player():
    s = player(pal_player(), "stand", 0, (1, 0))
    return s.rotate(70, expand=True, resample=Image.NEAREST)

# ---------- pack ----------
frames = []  # (name, image)
def add(name, img): frames.append((name, img))

PL = pal_player(); SO = pal_soldier()
AIMS = {"f": (1, 0), "u": (0, -1), "uf": (1, -1), "df": (1, 1), "d": (0, 1)}
for an, av in AIMS.items():
    add(f"p_stand_{an}", player(PL, "stand", 0, av))
    for i in range(4): add(f"p_run{i}_{an}", player(PL, "run", i, av))
for i in range(4): add(f"p_jump{i}", player(PL, "jump", i))
add("p_prone", player(PL, "prone")); add("p_dead", dead_player())
for i in range(4): add(f"s_run{i}", player(SO, "run", i, (1, 0)))
for k in range(12): add(f"t{k}", turret(k * math.pi * 2 / 12, blink=(k % 2 == 0)))
add("pb0", pillbox(True)); add("pb1", pillbox(False))
add("pod0", pod()); 
for k, a in enumerate([-0.5, 0.0, 0.5]): add(f"cn{k}", cannon(a))
add("cn_dead", cannon(0.0, on=False))
add("core0", core_spr(0)); add("core1", core_spr(1)); add("core2", core_spr(2))
for i in range(5): add(f"ex{i}", explosion(i, 30, 2))
add("b_p", bullet_spr("p")); add("b_s", bullet_spr("s")); add("b_e", bullet_spr("e"))
for i, seed in enumerate((1, 2, 3)): add(f"tt{i}", rock_tile(seed, top=True))
for i, seed in enumerate((11, 12, 13, 14)): add(f"tf{i}", rock_tile(seed))
add("br", bridge32()); add("medal", medal()); add("boss_wall", boss_wall())

# shelf packer
frames.sort(key=lambda f: -f[1].height)
AW = 512; x = y = rowh = 0; placed = {}
for name, im in frames:
    if x + im.width > AW: x = 0; y += rowh + 1; rowh = 0
    placed[name] = (x, y, im.width, im.height); x += im.width + 1; rowh = max(rowh, im.height)
AH = y + rowh + 1
atlas = Image.new("RGBA", (AW, AH), (0, 0, 0, 0))
for name, im in frames: atlas.alpha_composite(im, placed[name][:2])
atlas.save(os.path.join(OUT, "atlas.png"))
json.dump(placed, open(os.path.join(OUT, "atlas.json"), "w"), indent=0)

sky_img().save(os.path.join(OUT, "sky.png"))
ridge_p(150, 56, (70, 52, 124, 255), (120, 92, 170, 255), 2, [2, 5, 11]).save(os.path.join(OUT, "ridge1.png"))
ridge_with_falls().save(os.path.join(OUT, "ridge2.png"))
jungle_p(172, (24, 84, 86, 255), (52, 140, 110, 255), (16, 60, 66, 255), 7, (9, 16), (8, 13)).save(os.path.join(OUT, "canopy1.png"))
jungle_p(188, (14, 60, 56, 255), (34, 112, 80, 255), (8, 42, 44, 255), 11, (11, 20), (10, 16)).save(os.path.join(OUT, "canopy2.png"))
trees_p().save(os.path.join(OUT, "trees.png"))
water_tile().save(os.path.join(OUT, "water.png"))
print("atlas", atlas.size, len(placed), "frames")
