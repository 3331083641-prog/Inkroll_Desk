"""
prepare_textures.py — Blender 5.2.2 Texture Pipeline
1. Generates mathematically seamless 1024x1024 Ru-ware celadon crackle albedo
   (assets/concept_art/tex_celadon_crackle.png) via periodic Voronoi F2-F1.
2. Downscales all 4 PBR albedo maps to 512x512 JPEG in public/textures/.
3. Generates 512x512 tangent-space Normal maps from luminance height gradients.
4. Exports a lightweight 540x960 poster background (public/textures/poster_scroll_bg.jpg).
"""
import os
import math
import bpy
import numpy as np

ROOT = r"D:\Inkroll_Desk"
CONCEPT_DIR = os.path.join(ROOT, "assets", "concept_art")
PUB_TEX_DIR = os.path.join(ROOT, "public", "textures")
os.makedirs(PUB_TEX_DIR, exist_ok=True)


def save_rgb_array(arr_uint8, filepath, file_format="PNG", quality=84):
    h, w, _ = arr_uint8.shape
    img = bpy.data.images.new(name=os.path.basename(filepath), width=w, height=h, alpha=False)
    # Blender expects RGBA float32 bottom-to-top
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = arr_uint8[::-1, :, :].astype(np.float32) / 255.0
    img.pixels.foreach_set(rgba.ravel())
    img.file_format = file_format
    scene = bpy.context.scene
    scene.render.image_settings.file_format = file_format
    if file_format == "JPEG":
        scene.render.image_settings.quality = quality
    scene.render.image_settings.color_mode = "RGB"
    img.save_render(filepath=filepath, scene=scene)
    bpy.data.images.remove(img)
    print(f"[TEX] Saved {filepath} ({w}x{h}, {os.path.getsize(filepath)//1024} KB)")


def generate_celadon_crackle(size=1024):
    """Synthesize seamless Song Ru-ware celadon sky-blue porcelain with golden-grey ice crackle."""
    rng = np.random.default_rng(202609)
    # Coarse primary crackle cells + secondary fine cells on a periodic [0,1)^2 torus
    def voronoi_edge(n_pts, grid_sz, jitter=0.82):
        # Jittered grid points for natural ceramic crackle cell sizes
        gx = int(math.sqrt(n_pts))
        xs = (np.arange(gx) + 0.5 + (rng.random((gx, gx)) - 0.5) * jitter) / gx
        ys = (np.arange(gx)[:, None] + 0.5 + (rng.random((gx, gx)) - 0.5) * jitter) / gx
        pts = np.stack([xs.ravel(), ys.ravel()], axis=-1)  # (N, 2)

        u = np.linspace(0.0, 1.0, grid_sz, endpoint=False, dtype=np.float32)
        uu, vv = np.meshgrid(u, u)
        d1 = np.full((grid_sz, grid_sz), 1e9, dtype=np.float32)
        d2 = np.full((grid_sz, grid_sz), 1e9, dtype=np.float32)

        for px, py in pts:
            dx = np.abs(uu - px)
            dx = np.minimum(dx, 1.0 - dx)
            dy = np.abs(vv - py)
            dy = np.minimum(dy, 1.0 - dy)
            dist = np.sqrt(dx * dx + dy * dy)
            m1 = dist < d1
            d2 = np.where(m1, d1, np.minimum(d2, dist))
            d1 = np.where(m1, dist, d1)
        return d2 - d1, d1

    # Compute at 512 and bilinearly upscale or compute directly at 512 then 1024 for speed
    e1, c1 = voronoi_edge(121, 512, 0.85)
    e2, _ = voronoi_edge(400, 512, 0.88)

    # Upsample 512 -> 1024 via smooth 2x repeat + box filter
    def up2(a):
        b = np.repeat(np.repeat(a, 2, axis=0), 2, axis=1)
        return 0.25 * (b + np.roll(b, 1, 0) + np.roll(b, 1, 1) + np.roll(np.roll(b, 1, 0), 1, 1))

    edge1 = up2(e1)
    edge2 = up2(e2)
    cell1 = up2(c1)

    # Periodic soft multi-frequency glaze depth mottling
    t = np.linspace(0, 2 * np.pi, size, endpoint=False, dtype=np.float32)
    tx, ty = np.meshgrid(t, t)
    mottle = (
        0.5
        + 0.22 * np.sin(tx * 2 + 0.4) * np.cos(ty * 2 - 0.7)
        + 0.16 * np.sin(tx * 5 - ty * 3 + 1.1)
        + 0.12 * np.cos(tx * 7 + ty * 6 - 0.5)
    )

    # Base Ru-ware celadon #8FAEB2 (143, 174, 178) with warm jade undertones
    base = np.zeros((size, size, 3), dtype=np.float32)
    base[:, :, 0] = 138.0 + mottle * 18.0 - cell1 * 40.0
    base[:, :, 1] = 170.0 + mottle * 16.0 - cell1 * 28.0
    base[:, :, 2] = 174.0 + mottle * 15.0 - cell1 * 22.0

    # Primary dark iron-gold crackle lines ("金丝铁线")
    crack1 = np.exp(-((edge1 / 0.0028) ** 2))
    # Secondary pale ice-crackle ("冰裂纹")
    crack2 = np.exp(-((edge2 / 0.0018) ** 2)) * 0.55

    # Iron-gold line color (#5E5648) & pale ice shimmer (#C8D8D8)
    cr1_col = np.array([92.0, 86.0, 74.0], dtype=np.float32)
    cr2_col = np.array([196.0, 212.0, 212.0], dtype=np.float32)

    img = base * (1.0 - 0.72 * crack1[:, :, None]) + cr1_col * (0.72 * crack1[:, :, None])
    img = img * (1.0 - 0.35 * crack2[:, :, None]) + cr2_col * (0.35 * crack2[:, :, None])

    # Tiny fine ceramic micro-grain
    noise = rng.normal(0.0, 2.2, (size, size, 1)).astype(np.float32)
    img = np.clip(img + noise, 0, 255).astype(np.uint8)
    out_concept = os.path.join(CONCEPT_DIR, "tex_celadon_crackle.png")
    save_rgb_array(img, out_concept, file_format="PNG")
    return out_concept


def load_image_rgb_resized(filepath, target_w, target_h):
    img = bpy.data.images.load(filepath)
    img.scale(target_w, target_h)
    buf = np.empty(target_w * target_h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    rgba = buf.reshape((target_h, target_w, 4))
    # Flip vertical back to top-to-bottom RGB uint8
    rgb = np.clip(rgba[::-1, :, :3] * 255.0, 0, 255).astype(np.uint8)
    return rgb


def make_normal_map(rgb_uint8, strength=2.2):
    gray = (
        0.299 * rgb_uint8[:, :, 0].astype(np.float32)
        + 0.587 * rgb_uint8[:, :, 1].astype(np.float32)
        + 0.114 * rgb_uint8[:, :, 2].astype(np.float32)
    ) / 255.0
    # Periodic Sobel gradients for seamless normal tiling
    gx = (
        np.roll(gray, -1, axis=1) - np.roll(gray, 1, axis=1)
        + 0.5 * (np.roll(np.roll(gray, -1, 0), -1, 1) - np.roll(np.roll(gray, -1, 0), 1, 1))
        + 0.5 * (np.roll(np.roll(gray, 1, 0), -1, 1) - np.roll(np.roll(gray, 1, 0), 1, 1))
    ) * strength
    gy = (
        np.roll(gray, -1, axis=0) - np.roll(gray, 1, axis=0)
        + 0.5 * (np.roll(np.roll(gray, -1, 0), -1, 1) - np.roll(np.roll(gray, 1, 0), -1, 1))
        + 0.5 * (np.roll(np.roll(gray, -1, 0), 1, 1) - np.roll(np.roll(gray, 1, 0), 1, 1))
    ) * strength

    nx = -gx
    ny = -gy
    nz = np.ones_like(gray)
    length = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    nx /= length
    ny /= length
    nz /= length

    n_rgb = np.stack([(nx * 0.5 + 0.5), (ny * 0.5 + 0.5), (nz * 0.5 + 0.5)], axis=-1)
    return np.clip(n_rgb * 255.0, 0, 255).astype(np.uint8)


def main():
    generate_celadon_crackle(1024)

    textures = [
        ("tex_wood_huali.png", "wood_huali", 2.0),
        ("tex_xuan_paper.png", "xuan_paper", 1.35),
        ("tex_celadon_crackle.png", "celadon_crackle", 1.8),
        ("tex_ink_wet.png", "ink_wet", 2.4),
    ]
    for src_name, dst_prefix, n_strength in textures:
        src_path = os.path.join(CONCEPT_DIR, src_name)
        if not os.path.exists(src_path):
            raise FileNotFoundError(f"Missing texture source: {src_path}")
        rgb512 = load_image_rgb_resized(src_path, 512, 512)
        save_rgb_array(rgb512, os.path.join(PUB_TEX_DIR, f"{dst_prefix}_albedo.jpg"), "JPEG", 84)
        norm512 = make_normal_map(rgb512, strength=n_strength)
        save_rgb_array(norm512, os.path.join(PUB_TEX_DIR, f"{dst_prefix}_normal.jpg"), "JPEG", 82)

    # Compress poster template for in-game 《文房奇物志》 Canvas Poster background
    poster_src = os.path.join(CONCEPT_DIR, "ui_poster_template.png")
    if os.path.exists(poster_src):
        poster_rgb = load_image_rgb_resized(poster_src, 540, 960)
        save_rgb_array(poster_rgb, os.path.join(PUB_TEX_DIR, "poster_scroll_bg.jpg"), "JPEG", 84)

    print("[TEX] All 512px seamless textures, normal maps, and poster bg ready.")


if __name__ == "__main__":
    main()
