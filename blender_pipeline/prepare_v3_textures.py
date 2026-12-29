"""
prepare_v3_textures.py — Blender 5.2.2 v3 Artisanal Song Textures
Generates:
  1. public/textures/scroll_landscape_albedo.jpg (512x1024 seamless Song Dynasty ink-wash
     misty mountain, bamboo & vermilion collector-seal watermark on aged Xuan paper)
  2. public/textures/bamboo_mat_albedo.jpg & bamboo_mat_normal.jpg (512x512 seamless
     woven Song bamboo desk mat for the giant scholar's rosewood tabletop)
"""
import os
import math
import bpy
import numpy as np

ROOT = r"D:\Inkroll_Desk"
PUB_TEX_DIR = os.path.join(ROOT, "public", "textures")
os.makedirs(PUB_TEX_DIR, exist_ok=True)


def save_rgb_array(arr_uint8, filepath, quality=84):
    h, w, _ = arr_uint8.shape
    img = bpy.data.images.new(name=os.path.basename(filepath), width=w, height=h, alpha=False)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = arr_uint8[::-1, :, :].astype(np.float32) / 255.0
    img.pixels.foreach_set(rgba.ravel())
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = quality
    scene.render.image_settings.color_mode = "RGB"
    img.save_render(filepath=filepath, scene=scene)
    bpy.data.images.remove(img)
    print(f"[V3-TEX] Saved {filepath} ({w}x{h}, {os.path.getsize(filepath)//1024} KB)")


def load_xuan_base(w, h):
    xuan_path = os.path.join(PUB_TEX_DIR, "xuan_paper_albedo.jpg")
    if os.path.exists(xuan_path):
        img = bpy.data.images.load(xuan_path)
        img.scale(w, h)
        buf = np.empty(w * h * 4, dtype=np.float32)
        img.pixels.foreach_get(buf)
        bpy.data.images.remove(img)
        rgba = buf.reshape((h, w, 4))
        return np.clip(rgba[::-1, :, :3] * 255.0, 0, 255).astype(np.float32)
    base = np.zeros((h, w, 3), dtype=np.float32)
    base[:, :] = [242.0, 234.0, 216.0]
    return base


def build_song_scroll_landscape(w=512, h=1024):
    """
    Paints a subtle, seamlessly tileable along V (height) Song Dynasty ink-wash
    misty mountain & ruled calligraphy handscroll watermark with collector red seals.
    Contrast is kept delicate (18% max ink wash) so gameplay props pop with 100% clarity.
    """
    canvas = load_xuan_base(w, h)
    # Warm aged Xuan tone (#F3EAD7)
    canvas = canvas * 0.55 + np.array([243.0, 234.0, 215.0], dtype=np.float32) * 0.45

    u = np.linspace(0.0, 1.0, w, endpoint=False, dtype=np.float32)[None, :]  # (1, W)
    v = np.linspace(0.0, 2.0 * math.pi, h, endpoint=False, dtype=np.float32)[:, None]  # (H, 1) periodic!

    # 1. Faint Song calligraphy column ruling lines ("乌丝栏" subtle warm sepia lines)
    sepia = np.array([152.0, 132.0, 108.0], dtype=np.float32)
    # Outer double frame lines along left & right scroll margins
    margin_mask = (
        (np.abs(u - 0.065) < 0.004)
        | (np.abs(u - 0.078) < 0.0025)
        | (np.abs(u - 0.935) < 0.004)
        | (np.abs(u - 0.922) < 0.0025)
    ).astype(np.float32)
    col_lines = ((np.sin(u * math.pi * 12.0) ** 24) * ((u > 0.10) & (u < 0.90))).astype(np.float32) * 0.25
    rule_alpha = np.clip(margin_mask * 0.48 + col_lines, 0, 0.5) * np.ones((h, 1), dtype=np.float32)
    canvas = canvas * (1.0 - rule_alpha[:, :, None]) + sepia * rule_alpha[:, :, None]

    # 2. Layered periodic distant misty Song mountains ("水墨远山云烟") drifting near left & right margins
    ink_col = np.array([64.0, 68.0, 72.0], dtype=np.float32)
    teal_col = np.array([104.0, 136.0, 132.0], dtype=np.float32)

    # Left bank misty ridge (protruding inward from u=0.07 up to u~0.30)
    ridge_l1 = 0.20 + 0.065 * np.sin(v * 2.0 + 0.4) + 0.035 * np.sin(v * 5.0 - 1.1) + 0.018 * np.cos(v * 9.0)
    wash_l1 = np.clip((ridge_l1 - u) / 0.14, 0.0, 1.0) * (u > 0.068).astype(np.float32)
    # Soft mist fade toward base
    wash_l1 = (wash_l1 ** 0.7) * np.exp(-np.maximum(0.0, ridge_l1 - u) * 9.5) * 0.22

    # Right bank青绿远山 ridge (protruding inward from u=0.93 down to u~0.68)
    ridge_r1 = 0.79 + 0.065 * np.cos(v * 2.0 - 0.8) + 0.038 * np.sin(v * 4.0 + 0.7) + 0.016 * np.sin(v * 11.0)
    wash_r1 = np.clip((u - ridge_r1) / 0.14, 0.0, 1.0) * (u < 0.932).astype(np.float32)
    wash_r1 = (wash_r1 ** 0.7) * np.exp(-np.maximum(0.0, u - ridge_r1) * 9.0) * 0.20

    canvas = canvas * (1.0 - wash_l1[:, :, None]) + ink_col * wash_l1[:, :, None]
    canvas = canvas * (1.0 - wash_r1[:, :, None]) + teal_col * wash_r1[:, :, None]

    # 3. Delicate periodic calligraphic ink-bamboo leaf & poetry brush whispers
    rng = np.random.default_rng(202612)
    for _ in range(28):
        cu = rng.choice([rng.uniform(0.11, 0.26), rng.uniform(0.74, 0.89)])
        cv = rng.uniform(0.08, 0.92) * h
        ang = rng.uniform(-0.7, 0.7)
        elen = rng.uniform(18.0, 34.0)
        ewid = rng.uniform(2.2, 3.8)
        yy = np.arange(h, dtype=np.float32)[:, None] - cv
        # Wrap periodic Y
        yy = np.where(yy > h * 0.5, yy - h, np.where(yy < -h * 0.5, yy + h, yy))
        xx = np.arange(w, dtype=np.float32)[None, :] - cu * w
        ca, sa = math.cos(ang), math.sin(ang)
        rx = xx * ca + yy * sa
        ry = -xx * sa + yy * ca
        leaf = np.exp(-((rx / elen) ** 2 + (ry / ewid) ** 2) * 2.2) * 0.14
        canvas = canvas * (1.0 - leaf[:, :, None]) + ink_col * leaf[:, :, None]

    # 4. Two authentic Vermilion Collector Seal Stamps ("朱文鉴藏印") per tile period
    cinnabar = np.array([196.0, 66.0, 46.0], dtype=np.float32)
    for sx, sy, sw, sh in [(int(w * 0.13), int(h * 0.22), 26, 26), (int(w * 0.84), int(h * 0.71), 24, 32)]:
        patch = np.zeros((sh, sw), dtype=np.float32)
        patch[:3, :] = 1.0
        patch[-3:, :] = 1.0
        patch[:, :3] = 1.0
        patch[:, -3:] = 1.0
        # Faux seal-script strokes inside stamp
        patch[6:-6:5, 5:-5] = 0.85
        patch[5:-5, sw // 2 - 1 : sw // 2 + 1] = 0.85
        # Distressed aged Xuan paper grain through seal ink
        grain = rng.uniform(0.35, 0.72, (sh, sw)).astype(np.float32)
        alpha = patch * grain * 0.55
        canvas[sy : sy + sh, sx : sx + sw] = (
            canvas[sy : sy + sh, sx : sx + sw] * (1.0 - alpha[:, :, None]) + cinnabar * alpha[:, :, None]
        )

    out_path = os.path.join(PUB_TEX_DIR, "scroll_landscape_albedo.jpg")
    save_rgb_array(np.clip(canvas, 0, 255).astype(np.uint8), out_path, quality=85)


def build_woven_bamboo_mat(size=512):
    """
    Synthesizes a seamless 512x512 Song Woven Bamboo Study Mat (竹编书席/茶席):
    horizontal split golden-green bamboo slats bound by vertical dark silk threads,
    plus matching tangent-space normal map.
    """
    rng = np.random.default_rng(8812)
    n_slats = 32  # 16px per bamboo slat
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[:, None]

    slat_idx = np.floor(v * n_slats).astype(np.int32)
    slat_f = (v * n_slats) - slat_idx  # 0..1 across each bamboo strip

    # Rounded convex profile of each split bamboo strip
    arch = np.sin(slat_f * math.pi) ** 0.65
    # Alternating subtle slat color variation & bamboo node shifts
    slat_tones = rng.uniform(-11.0, 11.0, n_slats).astype(np.float32)
    tone_shift = slat_tones[slat_idx[:, 0]][:, None]

    # Fine longitudinal bamboo vascular fibers along U
    fibers = (
        0.5 * np.sin(u * 2 * math.pi * 6.0 + slat_idx * 1.7)
        + 0.35 * np.sin(u * 2 * math.pi * 19.0 + v * 90.0)
    )

    # Vertical woven dark-brown silk binding cords at 4 periodic columns
    cord_mask = np.zeros((1, size), dtype=np.float32)
    for cu in (0.125, 0.375, 0.625, 0.875):
        du = np.minimum(np.abs(u - cu), 1.0 - np.abs(u - cu))
        cord_mask = np.maximum(cord_mask, np.exp(-((du / 0.011) ** 2)))

    # Warm golden-sage Song aged bamboo palette (#8E8558 -> #A99B68)
    rgb = np.zeros((size, size, 3), dtype=np.float32)
    rgb[:, :, 0] = 132.0 + arch * 36.0 + tone_shift + fibers * 5.0
    rgb[:, :, 1] = 122.0 + arch * 34.0 + tone_shift * 0.8 + fibers * 4.5
    rgb[:, :, 2] = 78.0 + arch * 24.0 + tone_shift * 0.5 + fibers * 3.0

    # Darken crevices between bamboo strips
    crevice = (slat_f < 0.07) | (slat_f > 0.93)
    rgb = np.where(crevice[:, :, None], rgb * 0.58, rgb)

    # Overlay woven silk binding threads (#3A271D)
    cord_wave = 0.82 + 0.18 * np.cos(v * n_slats * 2 * math.pi)
    cord_col = np.array([58.0, 39.0, 29.0], dtype=np.float32)[None, None, :] * cord_wave[:, :, None]
    ca = (cord_mask * 0.90)[:, :, None]
    rgb = rgb * (1.0 - ca) + cord_col * ca

    height = arch * (1.0 - cord_mask * 0.35) + cord_mask * 0.45 * cord_wave
    gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 2.4
    gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 3.2
    nx, ny, nz = -gx, -gy, np.ones_like(height)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    norm = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)

    save_rgb_array(np.clip(rgb, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "bamboo_mat_albedo.jpg"), quality=84)
    save_rgb_array(np.clip(norm * 255.0, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "bamboo_mat_normal.jpg"), quality=82)


def _norm_from_height(height, sx=2.2, sy=2.2):
    gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * sx
    gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * sy
    nx, ny, nz = -gx, -gy, np.ones_like(height)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    return np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)


def build_song_carved_lattice(size=512):
    """
    Synthesizes seamless 512x512 Song Carved Rosewood Lattice & Cloud-Fretwork (宋式紫檀雕花冰裂锦纹)
    albedo + normal maps for folding screens, Bogu-jia shelves, bridge rails, and seesaw joinery.
    """
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[:, None]

    # Periodic Song geometric double-key lattice (万字不到头 / 冰裂锦纹) + fine wood grain
    cell_u = (u * 8.0) % 1.0
    cell_v = (v * 8.0) % 1.0
    bar_main = ((cell_u < 0.12) | (cell_u > 0.88) | (cell_v < 0.12) | (cell_v > 0.88)).astype(np.float32)
    # Inner stepped diamond key fret
    du = np.abs(cell_u - 0.5)
    dv = np.abs(cell_v - 0.5)
    diamond = (np.abs((du + dv) - 0.34) < 0.055).astype(np.float32)
    center_dot = ((du < 0.09) & (dv < 0.09)).astype(np.float32)
    relief = np.clip(bar_main * 0.92 + diamond * 0.78 + center_dot * 0.85, 0.0, 1.0)

    # Fine dark rosewood cathedral grain along V
    grain = 0.5 + 0.32 * np.sin(u * 2 * math.pi * 18.0 + 1.4 * np.sin(v * 2 * math.pi * 3.0)) + 0.18 * np.cos(u * 2 * math.pi * 43.0 + v * 2 * math.pi * 5.0)
    rgb = np.zeros((size, size, 3), dtype=np.float32)
    # Rich lacquered Zitan rosewood recessed recess (#2D1611) to warm carved ridge (#593024)
    rgb[:, :, 0] = 44.0 + relief * 46.0 + grain * 14.0
    rgb[:, :, 1] = 22.0 + relief * 26.0 + grain * 8.0
    rgb[:, :, 2] = 18.0 + relief * 19.0 + grain * 6.0

    # Soft bevel height for crisp normal catchlights
    h_smooth = 0.25 * (relief + np.roll(relief, 1, 0) + np.roll(relief, 1, 1) + np.roll(np.roll(relief, 1, 0), 1, 1))
    norm = _norm_from_height(h_smooth + grain * 0.08, sx=2.6, sy=2.6)

    save_rgb_array(np.clip(rgb, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "song_lattice_albedo.jpg"), quality=80)
    save_rgb_array(np.clip(norm * 255.0, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "song_lattice_normal.jpg"), quality=78)


def build_lacquer_gold_filigree(size=512):
    """
    Synthesizes seamless 512x512 Aged Cinnabar Lacquer with Gold Cloud Filigree (朱漆描金云雷纹)
    albedo + normal maps for imperial seal piston collars, decorative plaques & palace trim.
    """
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[:, None]

    # Periodic cloud-scroll filigree (如意云雷纹) wave interference
    w1 = np.sin(u * 2 * math.pi * 6.0) * np.cos(v * 2 * math.pi * 6.0)
    w2 = np.cos((u + v) * 2 * math.pi * 6.0) * np.sin((u - v) * 2 * math.pi * 6.0)
    filigree = np.exp(-(((w1 + 0.55 * w2) / 0.14) ** 2))
    # Subtle antique border fret every quarter tile
    cu = (u * 4.0) % 1.0
    cv = (v * 4.0) % 1.0
    frame_line = (((np.abs(cu - 0.06) < 0.015) | (np.abs(cv - 0.06) < 0.015)) * 0.72).astype(np.float32)
    gold_mask = np.clip(np.maximum(filigree * 0.85, frame_line), 0.0, 1.0)

    # Subtle aged lacquer patina mottling
    patina = 0.5 + 0.25 * np.sin(u * 2 * math.pi * 3.0 + 0.7) * np.cos(v * 2 * math.pi * 4.0) + 0.25 * np.sin((u * 9.0 - v * 7.0) * math.pi)
    cinnabar = np.zeros((size, size, 3), dtype=np.float32)
    cinnabar[:, :, 0] = 178.0 + patina * 26.0
    cinnabar[:, :, 1] = 48.0 + patina * 14.0
    cinnabar[:, :, 2] = 34.0 + patina * 10.0

    gold_col = np.array([218.0, 178.0, 96.0], dtype=np.float32)[None, None, :]
    rgb = cinnabar * (1.0 - gold_mask[:, :, None] * 0.78) + gold_col * (gold_mask[:, :, None] * 0.78)
    norm = _norm_from_height(gold_mask * 0.65 + patina * 0.12, sx=2.0, sy=2.0)

    save_rgb_array(np.clip(rgb, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "lacquer_filigree_albedo.jpg"), quality=80)
    save_rgb_array(np.clip(norm * 255.0, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "lacquer_filigree_normal.jpg"), quality=78)


def build_screen_landscape_silk(size=512):
    """
    Synthesizes a dedicated 512x512 Song Misty Blue-Green Mountain Silk Screen Painting (宋代青绿山水屏风绢画)
    with warm antique silk weave, layered ink-and-malachite peaks, pine silhouettes, and a red seal stamp.
    """
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[:, None]

    # Warm antique Song silk backdrop (#EADEC2) with subtle woven crosshatch
    weave = 0.5 + 0.25 * np.sin(u * 2 * math.pi * 96.0) + 0.25 * np.sin(v * 2 * math.pi * 96.0)
    canvas = np.zeros((size, size, 3), dtype=np.float32)
    canvas[:, :, 0] = 232.0 - v * 16.0 + weave * 5.0
    canvas[:, :, 1] = 219.0 - v * 18.0 + weave * 4.5
    canvas[:, :, 2] = 188.0 - v * 20.0 + weave * 4.0

    # 3 layered misty mountain ridges (v=0 top sky -> v=1 bottom foreground!)
    layers = [
        (0.42 + 0.12 * np.sin(u * 2 * math.pi + 0.5) + 0.06 * np.sin(u * 4 * math.pi - 0.8), [118.0, 146.0, 142.0], 0.42),
        (0.60 + 0.10 * np.cos(u * 2 * math.pi - 0.3) + 0.07 * np.sin(u * 6 * math.pi + 1.1), [76.0, 108.0, 102.0], 0.58),
        (0.76 + 0.08 * np.sin(u * 4 * math.pi + 1.9) + 0.04 * np.cos(u * 8 * math.pi),        [52.0, 62.0, 60.0],  0.72),
    ]
    for ridge_v, col_rgb, alpha_max in layers:
        depth = v - ridge_v
        mask = (depth > 0.0).astype(np.float32) * np.exp(-np.maximum(0.0, depth) * 4.2) * alpha_max
        col = np.array(col_rgb, dtype=np.float32)[None, None, :]
        canvas = canvas * (1.0 - mask[:, :, None]) + col * mask[:, :, None]

    # Soft misty river valley cloud band across lower-mid screen
    mist = np.exp(-(((v - 0.68) / 0.07) ** 2)) * 0.42
    mist_col = np.array([242.0, 234.0, 214.0], dtype=np.float32)[None, None, :]
    canvas = canvas * (1.0 - mist[:, :, None]) + mist_col * mist[:, :, None]

    # Small collector vermilion chop in upper-right corner
    sy, sx = int(size * 0.16), int(size * 0.80)
    canvas[sy : sy + 22, sx : sx + 22] = canvas[sy : sy + 22, sx : sx + 22] * 0.38 + np.array([196.0, 56.0, 40.0]) * 0.62

    save_rgb_array(np.clip(canvas, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "screen_landscape_silk.jpg"), quality=82)


if __name__ == "__main__":
    build_song_scroll_landscape(512, 1024)
    build_woven_bamboo_mat(512)
    build_song_carved_lattice(512)
    build_lacquer_gold_filigree(512)
    build_screen_landscape_silk(512)
    print("[V4-TEX] Song scroll, bamboo mat, carved lattice, lacquer filigree & silk landscape textures generated.")
