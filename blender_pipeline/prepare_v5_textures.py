r"""
prepare_v5_textures.py — Blender 5.2.2 Museum-Grade 1024px Song-Ming PBR Texture Suite (v5)
Generates crisp, seamless 1024x1024 (and 1024x2048 scroll) Albedo + Normal + Roughness maps
into D:\Inkroll_Desk\public\textures\ calibrated to v4_grand_study_diorama & v4_title_keyart_ref:
  1. wood_huali_albedo / normal / roughness.jpg      (1024x1024 rich aged Huali walnut grain)
  2. wood_floor_albedo / normal.jpg                  (1024x1024 Ming sunlit wooden floorboards)
  3. scroll_landscape_albedo.jpg                     (1024x2048 Song misty mountain & pine Xuan scroll)
  4. xuan_paper_albedo / normal.jpg                  (1024x1024 handmade mulberry Xuan paper)
  5. ink_wet_albedo / normal.jpg                     (1024x1024 hammered hand-kneaded wet pine-soot ink)
  6. celadon_crackle_albedo / normal.jpg             (1024x1024 artifact-free Ru-ware celadon glaze)
  7. bronze_patina_albedo / normal.jpg               (1024x1024 hammered patinated antique bronze)
  8. jade_vein_albedo.jpg                            (1024x1024 mutton-fat white nephrite jade veining)
  9. bamboo_mat_albedo / normal.jpg                  (1024x1024 woven Song bamboo study rug)
 10. screen_landscape_silk.jpg                       (1024x1024 Song misty shanshui silk screen)
 11. song_lattice_albedo / normal.jpg                (1024x1024 subtle carved rosewood relief)
 12. lacquer_filigree_albedo / normal.jpg            (1024x1024 deep antique cinnabar lacquer with gold dust)
Strictly writes only to D: drive (zero C: temp writes).
"""
import os
import math
import bpy
import numpy as np

ROOT = r"D:\Inkroll_Desk"
CONCEPT_DIR = os.path.join(ROOT, "assets", "concept_art")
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
    print(f"[V5-TEX] Saved {os.path.basename(filepath):32s} | {w:4d}x{h:<4d} | {os.path.getsize(filepath)/1024.0:6.1f} KB")


def load_image_rgb(filepath, target_w, target_h):
    img = bpy.data.images.load(filepath)
    if img.size[0] != target_w or img.size[1] != target_h:
        img.scale(target_w, target_h)
    buf = np.empty(target_w * target_h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    rgba = buf.reshape((target_h, target_w, 4))
    return np.clip(rgba[::-1, :, :3] * 255.0, 0.0, 255.0).astype(np.float32)


def normal_from_height(height, strength=2.4):
    """Periodic Sobel tangent-space normal map (+Y down in image -> flip gy for OpenGL/glTF +Y up)."""
    gx = (
        (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 2.0
        + (np.roll(np.roll(height, -1, 0), -1, 1) - np.roll(np.roll(height, -1, 0), 1, 1))
        + (np.roll(np.roll(height, 1, 0), -1, 1) - np.roll(np.roll(height, 1, 0), 1, 1))
    ) * (0.25 * strength)
    gy = (
        (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 2.0
        + (np.roll(np.roll(height, -1, 0), -1, 1) - np.roll(np.roll(height, 1, 0), -1, 1))
        + (np.roll(np.roll(height, -1, 0), 1, 1) - np.roll(np.roll(height, 1, 0), 1, 1))
    ) * (0.25 * strength)
    nx = -gx
    ny = gy  # glTF / OpenGL tangent-space Y-up
    nz = np.ones_like(height, dtype=np.float32)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    n_rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    return np.clip(n_rgb * 255.0, 0.0, 255.0).astype(np.uint8)


def _periodic_value_noise(h, w, grid_h, grid_w, rng):
    """Exact seamless periodic bicubic-smoothstep value noise on [0,1)^2 torus."""
    grid = rng.random((grid_h, grid_w), dtype=np.float32)
    y = np.linspace(0.0, grid_h, h, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, grid_w, w, endpoint=False, dtype=np.float32)
    yi = np.floor(y).astype(np.int32) % grid_h
    xi = np.floor(x).astype(np.int32) % grid_w
    yi1 = (yi + 1) % grid_h
    xi1 = (xi + 1) % grid_w
    fy = y - np.floor(y)
    fx = x - np.floor(x)
    # Quintic Perlin smoothstep for C2 continuity (zero grid creases!)
    sy = (fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0))[:, None]
    sx = (fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0))[None, :]
    c00 = grid[yi[:, None], xi[None, :]]
    c10 = grid[yi[:, None], xi1[None, :]]
    c01 = grid[yi1[:, None], xi[None, :]]
    c11 = grid[yi1[:, None], xi1[None, :]]
    top = c00 + (c10 - c00) * sx
    bot = c01 + (c11 - c01) * sx
    return top + (bot - top) * sy


def periodic_fbm(h, w, freqs, seed=101, weights=None):
    """Photorealistic isotropic seamless multi-octave value fBm on a periodic [0,1)^2 torus."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), dtype=np.float32)
    total_w = 0.0
    if weights is None:
        weights = [0.55 ** i for i in range(len(freqs))]
    aspect = max(1, h // w)
    for f, amp in zip(freqs, weights):
        gw = max(2, int(f))
        gh = max(2, int(f * aspect))
        out += amp * _periodic_value_noise(h, w, gh, gw, rng)
        total_w += amp
    return np.clip(out / max(total_w, 1e-5), 0.0, 1.0)


def box_blur_periodic(arr, passes=2):
    out = arr.copy()
    for _ in range(passes):
        out = (
            out * 4.0
            + np.roll(out, 1, 0) + np.roll(out, -1, 0)
            + np.roll(out, 1, 1) + np.roll(out, -1, 1)
            + np.roll(np.roll(out, 1, 0), 1, 1) + np.roll(np.roll(out, 1, 0), -1, 1)
            + np.roll(np.roll(out, -1, 0), 1, 1) + np.roll(np.roll(out, -1, 0), -1, 1)
        ) / 12.0
    return out


# ===========================================================================
# 1. RICH AGED HUALI / DARK WALNUT ROSEWOOD (1024x1024 Albedo + Normal + Roughness)
# ===========================================================================
def build_huali_wood(size=1024):
    src = os.path.join(CONCEPT_DIR, "tex_wood_huali.png")
    rgb = load_image_rgb(src, size, size)

    # Enrich mahogany/walnut depth like v4_grand_study_diorama & v4_title_keyart_ref:
    # S-curve contrast boost + subtle warm amber undertone in midtones, deep espresso in pores
    f = rgb / 255.0
    lum = 0.299 * f[:, :, 0] + 0.587 * f[:, :, 1] + 0.114 * f[:, :, 2]
    # Preserve natural grain while deepening rich rosewood saturation
    mean_l = np.mean(lum)
    delta = (lum - mean_l) * 1.48
    boost = np.clip(mean_l + delta, 0.03, 0.96)
    ratio = boost / (lum + 1e-4)

    out = np.zeros_like(f)
    out[:, :, 0] = np.clip(f[:, :, 0] * ratio * 1.12, 0.0, 1.0)
    out[:, :, 1] = np.clip(f[:, :, 1] * ratio * 0.96, 0.0, 1.0)
    out[:, :, 2] = np.clip(f[:, :, 2] * ratio * 0.82, 0.0, 1.0)

    # Subtle satin patina variation across broad grain bands
    patina = periodic_fbm(size, size, [2, 5, 11], seed=307)
    out *= (0.90 + 0.20 * patina[:, :, None])
    out_u8 = np.clip(out * 255.0, 0.0, 255.0).astype(np.uint8)
    save_rgb_array(out_u8, os.path.join(PUB_TEX_DIR, "wood_huali_albedo.jpg"), quality=82)

    # Crisp pore + cathedral grain height for Normal and Roughness maps
    lum_new = (0.299 * out[:, :, 0] + 0.587 * out[:, :, 1] + 0.114 * out[:, :, 2]).astype(np.float32)
    norm_u8 = normal_from_height(lum_new, strength=3.0)
    save_rgb_array(norm_u8, os.path.join(PUB_TEX_DIR, "wood_huali_normal.jpg"), quality=78)

    # Roughness: dark wood pores rougher (0.58), glossy polished latewood bands smoother (0.24)
    rough = np.clip(0.56 - (lum_new - 0.12) * 0.95 + (patina - 0.5) * 0.12, 0.20, 0.64)
    rough_u8 = np.clip(np.repeat(rough[:, :, None], 3, axis=2) * 255.0, 0, 255).astype(np.uint8)
    save_rgb_array(rough_u8, os.path.join(PUB_TEX_DIR, "wood_huali_roughness.jpg"), quality=76)
    return out


# ===========================================================================
# 2. MING WOODEN FLOORBOARD PLANKS (1024x1024 Albedo + Normal)
#    Matches the sunlit warm timber hall floor in v4_grand_study_diorama.png!
# ===========================================================================
def build_wood_floor(wood_f, size=1024):
    rng = np.random.default_rng(5120)
    n_planks = 6  # 6 wide Ming hall timber floorboards across U
    plank_w = size // n_planks
    albedo = np.zeros((size, size, 3), dtype=np.float32)
    height = np.ones((size, size), dtype=np.float32) * 0.85

    # Rotate wood grain to run along V (length of floorboards), warm sunlit honey-walnut tone
    wood_warm = np.zeros_like(wood_f)
    wood_warm[:, :, 0] = np.clip(wood_f[:, :, 0] * 1.24 + 0.04, 0.0, 1.0)
    wood_warm[:, :, 1] = np.clip(wood_f[:, :, 1] * 1.18 + 0.02, 0.0, 1.0)
    wood_warm[:, :, 2] = np.clip(wood_f[:, :, 2] * 1.04, 0.0, 1.0)
    wood_lum = 0.299 * wood_warm[:, :, 0] + 0.587 * wood_warm[:, :, 1] + 0.114 * wood_warm[:, :, 2]

    for p in range(n_planks):
        x0 = p * plank_w
        x1 = size if p == n_planks - 1 else (p + 1) * plank_w
        pw = x1 - x0
        # Shift grain randomly in U and V per plank so no two adjacent planks match!
        shift_x = int(rng.integers(0, size))
        shift_y = int(rng.integers(0, size))
        rolled = np.roll(np.roll(wood_warm, shift_y, axis=0), shift_x, axis=1)[:, :pw, :]
        rolled_l = np.roll(np.roll(wood_lum, shift_y, axis=0), shift_x, axis=1)[:, :pw]

        # Subtle natural timber board tint variation (warm oak / aged huali / honey walnut)
        tone = float(rng.uniform(0.84, 1.16))
        warm_shift = np.array([float(rng.uniform(0.96, 1.05)), float(rng.uniform(0.95, 1.03)), float(rng.uniform(0.92, 1.02))], dtype=np.float32)
        board = np.clip(rolled * tone * warm_shift[None, None, :], 0.0, 1.0)

        # Horizontal butt-joint seam per plank (staggered Y position!)
        joint_y = int(((p * 0.37 + 0.19) % 1.0) * size)
        yy = np.arange(size, dtype=np.int32)
        dy_seam = np.minimum(np.abs(yy - joint_y), size - np.abs(yy - joint_y))
        # Slightly shift brightness across the butt joint
        second_half = ((yy - joint_y) % size) > (size // 2)
        board[second_half] *= float(rng.uniform(0.90, 1.08))

        # Beveled vertical plank edge V-groove (left & right edges of each plank)
        xx = np.arange(pw, dtype=np.float32)
        dist_edge_x = np.minimum(xx, (pw - 1) - xx)
        groove_x = np.clip(dist_edge_x / 5.5, 0.0, 1.0)
        groove_y = np.clip(dy_seam.astype(np.float32) / 4.5, 0.0, 1.0)
        seam_mask = np.minimum(groove_x[None, :], groove_y[:, None])
        bevel_h = (seam_mask ** 0.55) * 0.72 + rolled_l * 0.28

        # Darken recessed plank seams for crisp miniature joinery AO
        ao = 0.26 + 0.74 * (seam_mask ** 0.45)
        albedo[:, x0:x1, :] = board * ao[:, :, None]
        height[:, x0:x1] = bevel_h

        # Tiny twin wooden dowel pegs near each butt joint (traditional Ming joinery!)
        for peg_dy in (-14, 14):
            py = (joint_y + peg_dy) % size
            for peg_dx in (int(pw * 0.26), int(pw * 0.74)):
                for oy in range(-3, 4):
                    for ox in range(-3, 4):
                        if ox * ox + oy * oy <= 9:
                            albedo[(py + oy) % size, x0 + peg_dx + ox] *= 0.65
                            height[(py + oy) % size, x0 + peg_dx + ox] -= 0.08

    save_rgb_array(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "wood_floor_albedo.jpg"), quality=82)
    norm_u8 = normal_from_height(height, strength=3.8)
    save_rgb_array(norm_u8, os.path.join(PUB_TEX_DIR, "wood_floor_normal.jpg"), quality=78)


# ===========================================================================
# 3. HANDMADE XUAN PAPER (1024x1024 Albedo + Normal)
# ===========================================================================
def build_xuan_paper(size=1024):
    src = os.path.join(CONCEPT_DIR, "tex_xuan_paper.png")
    rgb = load_image_rgb(src, size, size)
    # Warm museum ivory paper tone matching v4_title_keyart_ref origami cat & scroll
    f = rgb / 255.0
    out = np.clip(f * np.array([1.01, 1.00, 0.98], dtype=np.float32), 0.0, 1.0)
    save_rgb_array(np.clip(out * 255.0, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "xuan_paper_albedo.jpg"), quality=82)
    lum = (0.299 * out[:, :, 0] + 0.587 * out[:, :, 1] + 0.114 * out[:, :, 2]).astype(np.float32)
    norm_u8 = normal_from_height(lum, strength=1.8)
    save_rgb_array(norm_u8, os.path.join(PUB_TEX_DIR, "xuan_paper_normal.jpg"), quality=76)
    return out * 255.0


# ===========================================================================
# 4. SONG INK-WASH MISTY MOUNTAIN HANDSCROLL (1024x2048 seamless along V!)
#    Rich calligraphy washes, delicate pine silhouettes & vermilion collector seals!
# ===========================================================================
def build_scroll_landscape(xuan_rgb, w=1024, h=2048):
    # Tile 1024x1024 Xuan paper vertically to 1024x2048 seamlessly
    canvas = np.concatenate([xuan_rgb, xuan_rgb], axis=0).astype(np.float32)
    # Bright warm Song antique Xuan ivory (#F3ECDA) so ink strokes & gameplay pop!
    canvas = canvas * 0.50 + np.array([244.0, 237.0, 219.0], dtype=np.float32) * 0.50

    u = np.linspace(0.0, 1.0, w, endpoint=False, dtype=np.float32)[None, :]
    v_rad = np.linspace(0.0, 2.0 * math.pi, h, endpoint=False, dtype=np.float32)[:, None]

    # Refined warm brocade outer scroll edge + double乌丝栏 ink hairlines
    border_col = np.array([198.0, 183.0, 152.0], dtype=np.float32)
    outer_edge = ((u < 0.032) | (u > 0.968)).astype(np.float32)
    canvas = canvas * (1.0 - outer_edge[:, :, None] * 0.55) + border_col * (outer_edge[:, :, None] * 0.55)

    sepia = np.array([132.0, 108.0, 82.0], dtype=np.float32)
    frame_lines = (
        (np.abs(u - 0.036) < 0.0022)
        | (np.abs(u - 0.047) < 0.0012)
        | (np.abs(u - 0.964) < 0.0022)
        | (np.abs(u - 0.953) < 0.0012)
    ).astype(np.float32)
    col_rule = ((np.sin(u * math.pi * 12.0) ** 48) * ((u > 0.08) & (u < 0.92))).astype(np.float32) * 0.10
    rule_a = np.clip(frame_lines * 0.65 + col_rule, 0.0, 0.68) * np.ones((h, 1), dtype=np.float32)
    canvas = canvas * (1.0 - rule_a[:, :, None]) + sepia * rule_a[:, :, None]

    # High-detail rocky Song mountain granulation (斧劈皴 ink texture!)
    mist_n = periodic_fbm(h, w, [4, 10, 24, 56, 112], seed=909, weights=[0.42, 0.28, 0.16, 0.09, 0.05])
    crag_n = periodic_fbm(h, w, [8, 20, 48, 96], seed=911)
    ink_dark = np.array([34.0, 36.0, 38.0], dtype=np.float32)
    ink_mid = np.array([68.0, 74.0, 72.0], dtype=np.float32)
    ink_blue = np.array([86.0, 112.0, 108.0], dtype=np.float32)

    # Multi-layer Song misty mountain ridges along LEFT and RIGHT margins (clean bright center!)
    r_l_far = 0.25 + 0.08 * np.sin(v_rad * 2.0 + 0.3) + 0.045 * np.sin(v_rad * 5.0 - 0.9) + (mist_n - 0.5) * 0.11
    d_lf = np.maximum(0.0, r_l_far - u)
    w_lf = (u > 0.048).astype(np.float32) * np.clip((r_l_far - u) / 0.020, 0.0, 1.0) * np.exp(-d_lf * 9.5) * (0.18 + 0.22 * crag_n)
    canvas = canvas * (1.0 - w_lf[:, :, None]) + ink_blue * w_lf[:, :, None]

    r_l_near = 0.165 + 0.055 * np.cos(v_rad * 3.0 + 1.4) + 0.032 * np.sin(v_rad * 7.0) + (mist_n - 0.5) * 0.09
    d_ln = np.maximum(0.0, r_l_near - u)
    crest_l = np.exp(-((u - r_l_near + 0.005) / 0.008) ** 2) * (0.35 + 0.35 * crag_n)
    w_ln = (u > 0.048).astype(np.float32) * np.clip(np.clip((r_l_near - u) / 0.015, 0.0, 1.0) * np.exp(-d_ln * 12.0) * (0.26 + 0.34 * crag_n) + crest_l * 0.55, 0.0, 0.65)
    canvas = canvas * (1.0 - w_ln[:, :, None]) + ink_dark * w_ln[:, :, None]

    r_r_far = 0.75 - 0.08 * np.cos(v_rad * 2.0 - 0.6) - 0.046 * np.sin(v_rad * 4.0 + 0.8) + (mist_n - 0.5) * 0.11
    d_rf = np.maximum(0.0, u - r_r_far)
    w_rf = (u < 0.952).astype(np.float32) * np.clip((u - r_r_far) / 0.020, 0.0, 1.0) * np.exp(-d_rf * 9.5) * (0.18 + 0.22 * crag_n)
    canvas = canvas * (1.0 - w_rf[:, :, None]) + ink_mid * w_rf[:, :, None]

    r_r_near = 0.835 - 0.052 * np.sin(v_rad * 3.0 - 1.1) - 0.030 * np.cos(v_rad * 6.0 + 0.5) + (mist_n - 0.5) * 0.09
    d_rn = np.maximum(0.0, u - r_r_near)
    crest_r = np.exp(-((u - r_r_near - 0.005) / 0.008) ** 2) * (0.35 + 0.35 * crag_n)
    w_rn = (u < 0.952).astype(np.float32) * np.clip(np.clip((u - r_r_near) / 0.015, 0.0, 1.0) * np.exp(-d_rn * 12.0) * (0.26 + 0.34 * crag_n) + crest_r * 0.55, 0.0, 0.65)
    canvas = canvas * (1.0 - w_rn[:, :, None]) + ink_dark * w_rn[:, :, None]

    # Delicate Song twisted pine silhouettes & distant reed clusters along the mountain ledges
    rng = np.random.default_rng(202655)

    def stamp_brush(cx_px, cy_px, rx, ry, angle, color, alpha):
        rad = int(max(rx, ry) * 2.8) + 4
        ys = (np.arange(int(cy_px) - rad, int(cy_px) + rad + 1) % h)
        x0 = max(0, int(cx_px) - rad)
        x1 = min(w, int(cx_px) + rad + 1)
        xs = np.arange(x0, x1)
        dy = (np.arange(int(cy_px) - rad, int(cy_px) + rad + 1) - cy_px)[:, None]
        dx = (xs - cx_px)[None, :]
        ca, sa = math.cos(angle), math.sin(angle)
        lx = dx * ca + dy * sa
        ly = -dx * sa + dy * ca
        mask = np.exp(-((lx / max(rx, 0.5)) ** 2 + (ly / max(ry, 0.5)) ** 2) * 2.6) * alpha
        patch = canvas[ys[:, None], xs[None, :]]
        canvas[ys[:, None], xs[None, :]] = patch * (1.0 - mask[:, :, None]) + color[None, None, :] * mask[:, :, None]

    for i in range(18):
        on_left = (i % 2 == 0)
        py = rng.uniform(0.04, 0.96) * h
        px = (rng.uniform(0.08, 0.21) if on_left else rng.uniform(0.79, 0.92)) * w
        for s in range(7):
            tx = px + (s * 4.2 if on_left else -s * 4.2) + math.sin(s * 0.8) * 3.5
            ty = py - s * 8.5
            stamp_brush(tx, ty, 3.4 - s * 0.28, 7.0, 0.28 if on_left else -0.28, ink_dark, 0.52)
        for k in range(6):
            fx = px + rng.uniform(-16, 26) * (1 if on_left else -1)
            fy = py - rng.uniform(20, 62)
            stamp_brush(fx, fy, rng.uniform(14, 28), rng.uniform(4.2, 7.2), rng.uniform(-0.22, 0.22), ink_dark, 0.46)

    for _ in range(44):
        cu = rng.uniform(0.07, 0.24) if rng.random() < 0.5 else rng.uniform(0.76, 0.93)
        cv = rng.uniform(0.03, 0.97) * h
        stamp_brush(cu * w, cv, rng.uniform(18, 40), rng.uniform(2.0, 4.0), rng.uniform(-0.9, 0.9), ink_mid, 0.22)

    # 3 Crisp Authentic Vermilion Collector Seals ("朱文鉴藏印")
    cinnabar = np.array([186.0, 42.0, 30.0], dtype=np.float32)
    seals = [
        (int(w * 0.105), int(h * 0.18), 48, 48),
        (int(w * 0.845), int(h * 0.52), 44, 60),
        (int(w * 0.115), int(h * 0.81), 40, 54),
    ]
    for sx, sy, sw, sh in seals:
        p = np.zeros((sh, sw), dtype=np.float32)
        p[:4, :] = 1.0; p[-4:, :] = 1.0; p[:, :4] = 1.0; p[:, -4:] = 1.0
        p[8:-8:7, 7:-7] = 0.92
        p[7:-7, sw // 2 - 2 : sw // 2 + 2] = 0.92
        p[sh // 2 - 2 : sh // 2 + 2, 7:-7] = 0.92
        p[10:sh // 2 - 4, 10:14] = 0.88
        p[sh // 2 + 4 : sh - 10, sw - 14 : sw - 10] = 0.88
        distress = rng.uniform(0.55, 0.92, (sh, sw)).astype(np.float32)
        a = p * distress * 0.78
        canvas[sy : sy + sh, sx : sx + sw] = (
            canvas[sy : sy + sh, sx : sx + sw] * (1.0 - a[:, :, None]) + cinnabar * a[:, :, None]
        )

    save_rgb_array(np.clip(canvas, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "scroll_landscape_albedo.jpg"), quality=82)


# ===========================================================================
# 5. HAMMERED HAND-KNEADED WET PINE-SOOT INK (1024x1024 Albedo + Normal)
#    Matches the glossy organically dimpled obsidian ink ball in v4_title_keyart_ref.png!
# ===========================================================================
def build_wet_ink(size=1024):
    src = os.path.join(CONCEPT_DIR, "tex_ink_wet.png")
    rgb = load_image_rgb(src, size, size)
    # Deep glossy pine-soot charcoal with subtle rich swirl modulation
    f = rgb / 255.0
    lum = 0.299 * f[:, :, 0] + 0.587 * f[:, :, 1] + 0.114 * f[:, :, 2]

    # Hand-kneaded hammered clay/lacquer dimples via periodic Voronoi F1 cell bumps + fBm swirls
    rng = np.random.default_rng(7741)
    gx = 14
    xs = (np.arange(gx) + 0.5 + (rng.random((gx, gx)) - 0.5) * 0.78) / gx
    ys = (np.arange(gx)[:, None] + 0.5 + (rng.random((gx, gx)) - 0.5) * 0.78) / gx
    pts = np.stack([xs.ravel(), ys.ravel()], axis=-1)

    grid = 512
    u = np.linspace(0.0, 1.0, grid, endpoint=False, dtype=np.float32)
    uu, vv = np.meshgrid(u, u)
    d1 = np.full((grid, grid), 1e9, dtype=np.float32)
    for px, py in pts:
        dx = np.abs(uu - px); dx = np.minimum(dx, 1.0 - dx)
        dy = np.abs(vv - py); dy = np.minimum(dy, 1.0 - dy)
        d1 = np.minimum(d1, np.sqrt(dx * dx + dy * dy))
    # Smooth soft hammered thumbprint hollows
    dimples512 = np.clip(d1 * gx, 0.0, 1.2) ** 1.4
    dimples512 = box_blur_periodic(dimples512, passes=4)
    # Upsample 512 -> 1024 smoothly
    dimples = np.repeat(np.repeat(dimples512, 2, axis=0), 2, axis=1)
    dimples = box_blur_periodic(dimples, passes=2)

    fine_swirl = periodic_fbm(size, size, [4, 9, 18, 32], seed=7742)
    height = dimples * 0.52 + lum * 0.34 + fine_swirl * 0.14

    # Deep obsidian pine-soot albedo (#141518 to #222327)
    albedo = np.clip(f * 0.72 + np.array([0.04, 0.042, 0.048], dtype=np.float32) * (0.7 + 0.6 * fine_swirl[:, :, None]), 0.03, 0.24)
    save_rgb_array(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "ink_wet_albedo.jpg"), quality=80)
    norm_u8 = normal_from_height(height, strength=3.4)
    save_rgb_array(norm_u8, os.path.join(PUB_TEX_DIR, "ink_wet_normal.jpg"), quality=78)


# ===========================================================================
# 6. AUTHENTIC RU-WARE CELADON CRACKLE GLAZE (1024x1024 Albedo + Normal)
#    Exact perpendicular distance to Voronoi bisector -> ZERO stretched lines!
# ===========================================================================
def build_celadon_crackle(size=1024):
    rng = np.random.default_rng(202699)

    def voronoi_exact_edge(gx, grid_sz, jitter=0.78):
        xs = (np.arange(gx) + 0.5 + (rng.random((gx, gx)) - 0.5) * jitter) / gx
        ys = (np.arange(gx)[:, None] + 0.5 + (rng.random((gx, gx)) - 0.5) * jitter) / gx
        pts = np.stack([xs.ravel(), ys.ravel()], axis=-1).astype(np.float32)

        u = np.linspace(0.0, 1.0, grid_sz, endpoint=False, dtype=np.float32)
        uu, vv = np.meshgrid(u, u)
        best_d2 = np.full((grid_sz, grid_sz), 1e9, dtype=np.float32)
        best_rx = np.zeros((grid_sz, grid_sz), dtype=np.float32)
        best_ry = np.zeros((grid_sz, grid_sz), dtype=np.float32)
        best_idx = np.zeros((grid_sz, grid_sz), dtype=np.int32)

        # Pass 1: find nearest site vector (rx, ry) on torus
        for idx, (px, py) in enumerate(pts):
            dx = px - uu
            dx = dx - np.round(dx)
            dy = py - vv
            dy = dy - np.round(dy)
            d2 = dx * dx + dy * dy
            m = d2 < best_d2
            best_d2 = np.where(m, d2, best_d2)
            best_rx = np.where(m, dx, best_rx)
            best_ry = np.where(m, dy, best_ry)
            best_idx = np.where(m, idx, best_idx)

        # Pass 2: exact perpendicular distance to closest Voronoi cell boundary!
        edge_d = np.full((grid_sz, grid_sz), 1e9, dtype=np.float32)
        for idx, (px, py) in enumerate(pts):
            dx = px - uu
            dx = dx - np.round(dx)
            dy = py - vv
            dy = dy - np.round(dy)
            vx = dx - best_rx
            vy = dy - best_ry
            vlen = np.sqrt(vx * vx + vy * vy)
            valid = (idx != best_idx) & (vlen > 1e-5)
            # Midpoint vector dot unit bisector normal
            proj = (0.5 * (dx + best_rx) * vx + 0.5 * (dy + best_ry) * vy) / np.maximum(vlen, 1e-5)
            edge_d = np.where(valid & (proj < edge_d), proj, edge_d)
        return np.maximum(edge_d, 0.0), np.sqrt(best_d2)

    e1_512, c1_512 = voronoi_exact_edge(10, 512, 0.80)
    e2_512, _ = voronoi_exact_edge(18, 512, 0.82)

    def up2(a):
        b = np.repeat(np.repeat(a, 2, axis=0), 2, axis=1)
        return box_blur_periodic(b, passes=1)

    e1 = up2(e1_512)
    e2 = up2(e2_512)
    c1 = up2(c1_512)

    mottle = periodic_fbm(size, size, [2, 5, 10, 20], seed=408)

    # Authentic muted Song Ru-ware / Longquan celadon (#7F9A92 to #95AEA5, NOT neon cyan!)
    base = np.zeros((size, size, 3), dtype=np.float32)
    base[:, :, 0] = 128.0 + mottle * 24.0 - c1 * 32.0
    base[:, :, 1] = 154.0 + mottle * 22.0 - c1 * 24.0
    base[:, :, 2] = 146.0 + mottle * 20.0 - c1 * 20.0

    # Delicate razor-sharp hairline crackle ("金丝铁线")
    crack1 = np.exp(-((e1 / 0.0022) ** 2))
    crack2 = np.exp(-((e2 / 0.0014) ** 2)) * 0.45

    iron_col = np.array([76.0, 72.0, 62.0], dtype=np.float32)
    ice_col = np.array([194.0, 208.0, 202.0], dtype=np.float32)

    img = base * (1.0 - 0.65 * crack1[:, :, None]) + iron_col * (0.65 * crack1[:, :, None])
    img = img * (1.0 - 0.28 * crack2[:, :, None]) + ice_col * (0.28 * crack2[:, :, None])

    noise = rng.normal(0.0, 1.5, (size, size, 1)).astype(np.float32)
    albedo_u8 = np.clip(img + noise, 0.0, 255.0).astype(np.uint8)
    save_rgb_array(albedo_u8, os.path.join(PUB_TEX_DIR, "celadon_crackle_albedo.jpg"), quality=82)

    height = 0.88 - crack1 * 0.42 - crack2 * 0.14 + mottle * 0.10
    norm_u8 = normal_from_height(height, strength=2.6)
    save_rgb_array(norm_u8, os.path.join(PUB_TEX_DIR, "celadon_crackle_normal.jpg"), quality=78)


# ===========================================================================
# 7. PATINATED EMBOSSED ANTIQUE BRONZE (1024x1024 Albedo + Normal)
#    Matches the museum antique olive-gold bronze censer & hardware in reference art!
# ===========================================================================
def build_antique_bronze(size=1024):
    fbm_broad = periodic_fbm(size, size, [4, 8, 16, 32], seed=601)
    fbm_fine = periodic_fbm(size, size, [24, 48, 96, 192], seed=602)
    rng = np.random.default_rng(603)
    # Fine hammered cast-bronze micro-pitting + subtle archaic Song cloud/key-fret micro-relief
    micro_grain = rng.normal(0.0, 0.04, (size, size)).astype(np.float32)
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[:, None]
    fret_u = np.abs(np.sin(u * math.pi * 16.0))
    fret_v = np.abs(np.sin(v * math.pi * 16.0))
    fret = ((fret_u < 0.14) | (fret_v < 0.14)).astype(np.float32) * 0.25

    verdigris = np.clip((0.40 - fbm_broad) / 0.26, 0.0, 1.0) ** 1.25
    burnish = np.clip((fbm_broad - 0.56) / 0.34, 0.0, 1.0)

    # Deeper museum-grade Song/Shang antique bronze with rich olive-brown body & dark verdigris recesses
    bronze_mid = np.array([104.0, 84.0, 48.0], dtype=np.float32)[None, None, :]
    bronze_hi = np.array([166.0, 136.0, 82.0], dtype=np.float32)[None, None, :]
    patina_col = np.array([52.0, 78.0, 64.0], dtype=np.float32)[None, None, :]

    rgb = bronze_mid * (0.78 + 0.36 * fbm_fine[:, :, None] + micro_grain[:, :, None] - fret[:, :, None] * 0.18)
    rgb = rgb * (1.0 - burnish[:, :, None] * 0.64) + bronze_hi * (burnish[:, :, None] * 0.64)
    rgb = rgb * (1.0 - verdigris[:, :, None] * 0.68) + patina_col * (verdigris[:, :, None] * 0.68)

    save_rgb_array(np.clip(rgb, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "bronze_patina_albedo.jpg"), quality=82)
    height = fbm_broad * 0.28 + fbm_fine * 0.50 + micro_grain * 0.30 - verdigris * 0.24 - fret * 0.22
    norm_u8 = normal_from_height(height, strength=3.6)
    save_rgb_array(norm_u8, os.path.join(PUB_TEX_DIR, "bronze_patina_normal.jpg"), quality=78)


# ===========================================================================
# 8. WHITE NEPHRITE JADE SUBTLE VEINING (1024x1024 Albedo)
#    Matches mech_seal_pillar in v4_ballance_obstacles_ortho.png!
# ===========================================================================
def build_jade_vein(size=1024):
    cloud1 = periodic_fbm(size, size, [3, 6, 14, 30], seed=801)
    cloud2 = periodic_fbm(size, size, [5, 12, 26, 56], seed=802)
    u = np.linspace(0.0, 2.0 * math.pi, size, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 2.0 * math.pi, size, endpoint=False, dtype=np.float32)[:, None]

    # Organic mutton-fat jade cloud marbling
    warp = np.sin(u * 2.0 + v * 2.0 + cloud1 * 5.8 + cloud2 * 2.6)
    vein = np.exp(-((warp / 0.20) ** 2)) * 0.34
    vein2 = np.exp(-((np.cos(u * 3.0 - v * 2.0 + cloud2 * 6.4) / 0.16) ** 2)) * 0.22

    # Warm creamy mutton-fat nephrite ivory (#EFEAE0) with soft warm parchment/ochre clouds
    base = np.zeros((size, size, 3), dtype=np.float32)
    base[:, :, 0] = 236.0 + cloud1 * 16.0 - cloud2 * 10.0
    base[:, :, 1] = 232.0 + cloud1 * 15.0 - cloud2 * 11.0
    base[:, :, 2] = 216.0 + cloud1 * 15.0 - cloud2 * 12.0

    vein_col = np.array([204.0, 196.0, 174.0], dtype=np.float32)[None, None, :]
    ochre_col = np.array([216.0, 200.0, 168.0], dtype=np.float32)[None, None, :]

    rgb = base * (1.0 - vein[:, :, None]) + vein_col * vein[:, :, None]
    rgb = rgb * (1.0 - vein2[:, :, None]) + ochre_col * vein2[:, :, None]
    save_rgb_array(np.clip(rgb, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "jade_vein_albedo.jpg"), quality=82)


# ===========================================================================
# 9. WOVEN SONG BAMBOO STUDY RUG (1024x1024 Albedo + Normal)
# ===========================================================================
def build_woven_bamboo_mat(size=1024):
    rng = np.random.default_rng(8815)
    n_slats = 48
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[:, None]

    slat_idx = np.floor(v * n_slats).astype(np.int32)
    slat_f = (v * n_slats) - slat_idx
    arch = np.sin(slat_f * math.pi) ** 0.65
    slat_tones = rng.uniform(-10.0, 10.0, n_slats).astype(np.float32)
    tone_shift = slat_tones[slat_idx[:, 0]][:, None]

    fibers = 0.5 * np.sin(u * 2 * math.pi * 10.0 + slat_idx * 1.7) + 0.35 * np.sin(u * 2 * math.pi * 31.0 + v * 120.0)
    cord_mask = np.zeros((1, size), dtype=np.float32)
    for cu in (0.125, 0.375, 0.625, 0.875):
        du = np.minimum(np.abs(u - cu), 1.0 - np.abs(u - cu))
        cord_mask = np.maximum(cord_mask, np.exp(-((du / 0.008) ** 2)))

    # Warm woven straw/bamboo mat like the hall floor rugs in v4_grand_study_diorama.png!
    rgb = np.zeros((size, size, 3), dtype=np.float32)
    rgb[:, :, 0] = 152.0 + arch * 34.0 + tone_shift + fibers * 4.0
    rgb[:, :, 1] = 138.0 + arch * 30.0 + tone_shift * 0.85 + fibers * 3.5
    rgb[:, :, 2] = 96.0 + arch * 22.0 + tone_shift * 0.6 + fibers * 2.5

    crevice = (slat_f < 0.07) | (slat_f > 0.93)
    rgb = np.where(crevice[:, :, None], rgb * 0.56, rgb)

    cord_wave = 0.82 + 0.18 * np.cos(v * n_slats * 2 * math.pi)
    cord_col = np.array([62.0, 44.0, 30.0], dtype=np.float32)[None, None, :] * cord_wave[:, :, None]
    ca = (cord_mask * 0.88)[:, :, None]
    rgb = rgb * (1.0 - ca) + cord_col * ca

    height = arch * (1.0 - cord_mask * 0.35) + cord_mask * 0.45 * cord_wave
    save_rgb_array(np.clip(rgb, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "bamboo_mat_albedo.jpg"), quality=82)
    save_rgb_array(normal_from_height(height, strength=3.0), os.path.join(PUB_TEX_DIR, "bamboo_mat_normal.jpg"), quality=78)


# ===========================================================================
# 10. SONG SILK SCREEN SHANSHUI PAINTING (1024x1024)
#     Matches the warm antique ink-wash folding screen in v4_grand_study_diorama.png!
# ===========================================================================
def build_screen_landscape_silk(size=1024):
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)[:, None]
    fbm = periodic_fbm(size, size, [3, 6, 12, 24], seed=918)

    # Warm aged golden silk canvas (#DFCFAF -> #CDB994) with subtle raw silk cross-weave
    weave = 0.5 + 0.25 * np.sin(u * 2 * math.pi * 160.0) + 0.25 * np.sin(v * 2 * math.pi * 160.0)
    canvas = np.zeros((size, size, 3), dtype=np.float32)
    canvas[:, :, 0] = 222.0 - v * 20.0 + weave * 4.5 + (fbm - 0.5) * 10.0
    canvas[:, :, 1] = 204.0 - v * 22.0 + weave * 4.0 + (fbm - 0.5) * 9.0
    canvas[:, :, 2] = 170.0 - v * 24.0 + weave * 3.5 + (fbm - 0.5) * 8.0

    # Layered Song ink-wash mountains (subtle warm charcoal-sepia & sage-ink like v4_grand_study_diorama!)
    layers = [
        (0.32 + 0.13 * np.sin(u * 2 * math.pi + 0.6) + 0.06 * np.sin(u * 4 * math.pi - 0.7) + (fbm - 0.5) * 0.05, [132.0, 134.0, 120.0], 0.40),
        (0.50 + 0.11 * np.cos(u * 2 * math.pi - 0.4) + 0.07 * np.sin(u * 6 * math.pi + 1.0) + (fbm - 0.5) * 0.04, [96.0, 102.0, 92.0], 0.56),
        (0.68 + 0.09 * np.sin(u * 4 * math.pi + 1.8) + 0.045 * np.cos(u * 8 * math.pi) + (fbm - 0.5) * 0.035, [62.0, 62.0, 56.0], 0.72),
    ]
    for ridge_v, col_rgb, alpha_max in layers:
        depth = v - ridge_v
        mask = (depth > 0.0).astype(np.float32) * np.exp(-np.maximum(0.0, depth) * 4.4) * alpha_max
        crest = np.exp(-(((v - ridge_v - 0.008) / 0.012) ** 2)) * (alpha_max * 0.52)
        tot = np.clip(mask + crest, 0.0, 0.82)
        col = np.array(col_rgb, dtype=np.float32)[None, None, :]
        canvas = canvas * (1.0 - tot[:, :, None]) + col * tot[:, :, None]

    # Soft golden mist river band
    mist = np.exp(-(((v - 0.62) / 0.065) ** 2)) * 0.46
    mist_col = np.array([232.0, 218.0, 188.0], dtype=np.float32)[None, None, :]
    canvas = canvas * (1.0 - mist[:, :, None]) + mist_col * mist[:, :, None]

    # Delicate vermilion seal stamp
    sy, sx = int(size * 0.14), int(size * 0.82)
    canvas[sy : sy + 36, sx : sx + 36] = canvas[sy : sy + 36, sx : sx + 36] * 0.35 + np.array([176.0, 46.0, 34.0]) * 0.65
    save_rgb_array(np.clip(canvas, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "screen_landscape_silk.jpg"), quality=82)


# ===========================================================================
# 11. SUBTLE ANTIQUE CINNABAR LACQUER & CARVED ROSEWOOD RELIEF (1024x1024)
#     Replaces v4's busy salmon grid with authentic warm deep museum lacquer!
# ===========================================================================
def build_refined_lacquer_and_lattice(wood_f, size=1024):
    fbm = periodic_fbm(size, size, [3, 6, 14, 28], seed=955)

    # Deep antique Ming cinnabar lacquer (#96221A -> #B42E22) with subtle worn-edge dark patina
    lac = np.zeros((size, size, 3), dtype=np.float32)
    lac[:, :, 0] = 152.0 + fbm * 34.0
    lac[:, :, 1] = 34.0 + fbm * 14.0
    lac[:, :, 2] = 26.0 + fbm * 10.0
    save_rgb_array(np.clip(lac, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "lacquer_filigree_albedo.jpg"), quality=80)
    save_rgb_array(normal_from_height(fbm, strength=1.5), os.path.join(PUB_TEX_DIR, "lacquer_filigree_normal.jpg"), quality=76)

    # Subtle dark carved Zitan rosewood (rich wood grain with gentle recessed relief, NO ugly plaid!)
    zitan = np.clip(wood_f * np.array([0.74, 0.62, 0.56], dtype=np.float32)[None, None, :], 0.0, 1.0)
    save_rgb_array(np.clip(zitan * 255.0, 0, 255).astype(np.uint8), os.path.join(PUB_TEX_DIR, "song_lattice_albedo.jpg"), quality=80)
    lum = (0.299 * zitan[:, :, 0] + 0.587 * zitan[:, :, 1] + 0.114 * zitan[:, :, 2]).astype(np.float32)
    save_rgb_array(normal_from_height(lum, strength=2.8), os.path.join(PUB_TEX_DIR, "song_lattice_normal.jpg"), quality=76)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    wood_f = build_huali_wood(1024)
    build_wood_floor(wood_f, 1024)
    xuan_rgb = build_xuan_paper(1024)
    build_scroll_landscape(xuan_rgb, 1024, 2048)
    build_wet_ink(1024)
    build_celadon_crackle(1024)
    build_antique_bronze(1024)
    build_jade_vein(1024)
    build_woven_bamboo_mat(1024)
    build_screen_landscape_silk(1024)
    build_refined_lacquer_and_lattice(wood_f, 1024)
    print("[V5-TEX] Complete 1024px Song-Ming PBR Texture Suite generated successfully!")


if __name__ == "__main__":
    main()
