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


if __name__ == "__main__":
    build_song_scroll_landscape(512, 1024)
    build_woven_bamboo_mat(512)
    print("[V3-TEX] Song scroll & bamboo mat textures generated.")
