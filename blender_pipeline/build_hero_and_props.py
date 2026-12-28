"""
build_hero_and_props.py — Blender 5.2.2 Handcrafted Low-Poly Hero & 6 Sticky Props
Strictly loads shared materials from assets/blender_source/materials_library.blend.
Produces .blend sources in assets/blender_source/:
  - hero_ink_ball.blend      (radius strictly 0.50m, hand-kneaded soft pine-soot ink)
  - hero_paper_cat.blend     (origin at paw soles (0,0,0), height 0.68m, split Cat_Body/Head/Tail/Scarf)
  - prop_coin.blend          (dia 0.32m, Kaiyuan Tongbao coin with true square center hole & raised rim)
  - prop_cinnabar.blend      (0.28x0.20x0.24m hand-pinched beveled cinnabar seal-paste block)
  - prop_paper_crane.blend   (wingspan 0.42m origami Xuan paper crane)
  - prop_bamboo_stick.blend  (length 0.65m chamfered bamboo counting rod with sculpted nodes)
  - prop_celadon_bead.blend  (dia 0.26m Ru-ware celadon prayer bead with concave cord dimples)
  - prop_magnet_shard.blend  (0.30x0.18x0.26m faceted lodestone crystal paperweight shard)
Also renders assets/concept_art/ortho_props_sheet.png (2x3 studio orthographic sheet).
"""
import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT = r"D:\Inkroll_Desk"
SRC_DIR = os.path.join(ROOT, "assets", "blender_source")
MAT_LIB = os.path.join(SRC_DIR, "materials_library.blend")
CONCEPT_DIR = os.path.join(ROOT, "assets", "concept_art")


def reset_scene_with_materials():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(MAT_LIB, link=False) as (data_from, data_to):
        data_to.materials = list(data_from.materials)
    return {m.name: m for m in bpy.data.materials}


def apply_box_uv(bm, scale=1.5):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u + 0.5, v + 0.5)


def finalize_mesh(name, bm, mat, smooth=True, weighted_normal=False, uv_scale=1.5):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, scale=uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if weighted_normal and smooth:
        wn = obj.modifiers.new(name="WeightedNormal", type="WEIGHTED_NORMAL")
        wn.keep_sharp = True
        wn.weight = 50
    return obj


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[BUILD] Saved {path}")


# ---------------------------------------------------------------------------
# 1. HERO INK BALL (radius = 0.50m)
# ---------------------------------------------------------------------------
def build_hero_ink_ball():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.50)
    # Subtle hand-kneaded soft pine-soot ink lumpiness (keeps radius very close to 0.50m)
    for v in bm.verts:
        p = v.co.normalized()
        disp = (
            0.016 * math.sin(p.x * 5.0 + p.y * 3.0) * math.cos(p.z * 4.2)
            + 0.010 * math.sin(p.y * 8.0 - p.z * 6.0)
        )
        v.co = p * (0.50 + disp)
    finalize_mesh("Hero_InkBall", bm, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=1.2)
    save_blend("hero_ink_ball.blend")


# ---------------------------------------------------------------------------
# 2. HERO PAPER CAT (Origin at paw soles (0,0,0), height ~0.68m)
#    Faithfully inspired by ortho_cat_hero.png: origami faceted Xuan paper cat
#    with fluttering vermilion red scarf, split into Cat_Body, Cat_Head, Cat_Tail, Cat_Scarf
# ---------------------------------------------------------------------------
def add_origami_limb(bm, top_pos, knee_pos, paw_pos, r_top, r_mid, r_paw):
    """Build an angular 6-sided folded paper leg from hip/shoulder to paw."""
    rings = [
        (top_pos, r_top),
        (knee_pos, r_mid),
        (paw_pos + Vector((0, 0.02, 0.035)), r_paw * 0.9),
        (paw_pos + Vector((0, 0.035, 0.0)), r_paw * 1.05),
    ]
    ring_verts = []
    sides = 6
    for center, rad in rings:
        rv = []
        for i in range(sides):
            ang = i * (2 * math.pi / sides) + math.pi / 6
            rv.append(bm.verts.new(center + Vector((math.cos(ang) * rad, math.sin(ang) * rad * 1.15, 0))))
        ring_verts.append(rv)
    for r_idx in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[r_idx], ring_verts[r_idx + 1]
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(ring_verts[0][::-1])
    bm.faces.new(ring_verts[-1])


def build_hero_paper_cat():
    mats = reset_scene_with_materials()
    root = bpy.data.objects.new("CatRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # --- A. Cat_Body (origami faceted torso + 4 folded legs, paw soles at z=0) ---
    bm_body = bmesh.new()
    # Sculpted origami torso along Y (front = +Y, back = -Y, up = +Z)
    # Cross-section rings along Y from rump (-0.24) to chest (+0.20)
    torso_profile = [
        (-0.24, 0.25, 0.06, 0.06),
        (-0.18, 0.28, 0.13, 0.11),
        (-0.07, 0.28, 0.15, 0.13),
        (0.06,  0.29, 0.15, 0.13),
        (0.16,  0.33, 0.13, 0.12),
        (0.21,  0.37, 0.08, 0.08),
    ]
    sides = 8
    rings = []
    for y, zc, rx, rz in torso_profile:
        rv = []
        for i in range(sides):
            ang = i * (2 * math.pi / sides)
            # Slightly diamond-origami silhouette
            k = 1.0 + (0.08 if i % 2 == 0 else -0.04)
            x = math.cos(ang) * rx * k
            z = zc + math.sin(ang) * rz * k
            rv.append(bm_body.verts.new((x, y, z)))
        rings.append(rv)
    for r_idx in range(len(rings) - 1):
        r0, r1 = rings[r_idx], rings[r_idx + 1]
        for i in range(sides):
            ni = (i + 1) % sides
            bm_body.faces.new((r0[i], r1[i], r1[ni], r0[ni]))
    bm_body.faces.new(rings[0][::-1])
    bm_body.faces.new(rings[-1])

    # 4 origami legs grounded strictly at z = 0.0
    add_origami_limb(bm_body, Vector((-0.095, 0.13, 0.25)), Vector((-0.095, 0.14, 0.11)), Vector((-0.095, 0.15, 0.0)), 0.052, 0.038, 0.042)
    add_origami_limb(bm_body, Vector((0.095,  0.13, 0.25)), Vector((0.095,  0.14, 0.11)), Vector((0.095,  0.15, 0.0)), 0.052, 0.038, 0.042)
    add_origami_limb(bm_body, Vector((-0.105, -0.14, 0.24)), Vector((-0.11, -0.19, 0.12)), Vector((-0.10, -0.14, 0.0)), 0.058, 0.042, 0.044)
    add_origami_limb(bm_body, Vector((0.105,  -0.14, 0.24)), Vector((0.11,  -0.19, 0.12)), Vector((0.10,  -0.14, 0.0)), 0.058, 0.042, 0.044)

    body_obj = finalize_mesh("Cat_Body", bm_body, mats["Mat_XuanPaper"], smooth=False, uv_scale=2.2)
    body_obj.parent = root

    # --- B. Cat_Head (origin at neck pivot (0, 0.16, 0.40)) ---
    bm_head = bmesh.new()
    bmesh.ops.create_icosphere(bm_head, subdivisions=2, radius=0.145)
    for v in bm_head.verts:
        # Shape into adorable origami faceted feline head (wider cheeks, slight snout at +Y)
        v.co.x *= 1.16
        v.co.y *= 1.02
        v.co.z *= 0.94
        if v.co.y > 0.07 and v.co.z < 0.02:
            v.co.y += 0.045 * max(0.0, 1.0 - abs(v.co.x) / 0.12)
            v.co.z -= 0.015
        v.co.z += 0.11  # lift above neck pivot

    # Crisp folded triangular origami ears
    for side in (-1.0, 1.0):
        base_out = bm_head.verts.new((side * 0.135, 0.00, 0.19))
        base_in  = bm_head.verts.new((side * 0.045, 0.02, 0.22))
        base_bk  = bm_head.verts.new((side * 0.095, -0.075, 0.19))
        tip      = bm_head.verts.new((side * 0.130, 0.015, 0.335))
        inner_pk = bm_head.verts.new((side * 0.092, 0.045, 0.225))
        bm_head.faces.new((base_out, inner_pk, tip))
        bm_head.faces.new((inner_pk, base_in, tip))
        bm_head.faces.new((base_in, base_bk, tip))
        bm_head.faces.new((base_bk, base_out, tip))
        bm_head.faces.new((base_out, base_bk, base_in, inner_pk))

    head_obj = finalize_mesh("Cat_Head", bm_head, mats["Mat_XuanPaper"], smooth=False, uv_scale=2.6)
    head_obj.location = (0.0, 0.16, 0.38)
    head_obj.parent = root

    # Eyes, Nose & Ink-Brush Whiskers (child of Cat_Head with Mat_InkEye)
    bm_feat = bmesh.new()
    for side in (-1.0, 1.0):
        ret = bmesh.ops.create_icosphere(bm_feat, subdivisions=1, radius=0.021)
        bmesh.ops.translate(bm_feat, verts=ret["verts"], vec=(side * 0.068, 0.148, 0.118))
        # 3 crisp ink whiskers per cheek
        for wi, dz in enumerate((-0.018, 0.0, 0.018)):
            p0 = Vector((side * 0.06, 0.155, 0.072 + dz * 0.5))
            p1 = Vector((side * 0.175, 0.135, 0.068 + dz * 1.4))
            d = (p1 - p0).normalized()
            up = Vector((0, 0, 1))
            perp = d.cross(up).normalized() * 0.0038
            upv = perp.cross(d).normalized() * 0.0038
            v0 = bm_feat.verts.new(p0 - perp - upv)
            v1 = bm_feat.verts.new(p0 + perp - upv)
            v2 = bm_feat.verts.new(p0 + upv)
            v3 = bm_feat.verts.new(p1 - perp * 0.35)
            v4 = bm_feat.verts.new(p1 + perp * 0.35)
            v5 = bm_feat.verts.new(p1 + upv * 0.35)
            bm_feat.faces.new((v0, v1, v4, v3))
            bm_feat.faces.new((v1, v2, v5, v4))
            bm_feat.faces.new((v2, v0, v3, v5))
            bm_feat.faces.new((v3, v4, v5))
    # Tiny triangular ink nose
    ret_n = bmesh.ops.create_cone(bm_feat, cap_ends=True, segments=4, radius1=0.018, radius2=0.004, depth=0.018)
    bmesh.ops.rotate(bm_feat, verts=ret_n["verts"], cent=(0,0,0), matrix=Euler((math.radians(-90), 0, math.pi/4)).to_matrix())
    bmesh.ops.translate(bm_feat, verts=ret_n["verts"], vec=(0.0, 0.178, 0.078))
    feat_obj = finalize_mesh("Cat_FaceInk", bm_feat, mats["Mat_InkEye"], smooth=False, uv_scale=4.0)
    feat_obj.parent = head_obj

    # --- C. Cat_Tail (origin at rump base (0, -0.22, 0.28)) ---
    bm_tail = bmesh.new()
    tail_pts = [
        (Vector((0.0, 0.0,   0.0)),   0.036),
        (Vector((0.0, -0.09, 0.02)),  0.032),
        (Vector((0.0, -0.17, 0.08)),  0.028),
        (Vector((0.0, -0.21, 0.17)),  0.026),
        (Vector((0.0, -0.18, 0.25)),  0.022),
        (Vector((0.0, -0.13, 0.27)),  0.012),
    ]
    t_rings = []
    for pt, rad in tail_pts:
        rv = []
        for i in range(6):
            ang = i * (2 * math.pi / 6)
            rv.append(bm_tail.verts.new(pt + Vector((math.cos(ang)*rad, math.sin(ang)*rad*0.7, math.sin(ang)*rad*0.7))))
        t_rings.append(rv)
    for ri in range(len(t_rings) - 1):
        r0, r1 = t_rings[ri], t_rings[ri + 1]
        for i in range(6):
            ni = (i + 1) % 6
            bm_tail.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm_tail.faces.new(t_rings[0][::-1])
    bm_tail.faces.new(t_rings[-1])
    tail_obj = finalize_mesh("Cat_Tail", bm_tail, mats["Mat_XuanPaper"], smooth=False, uv_scale=3.0)
    tail_obj.location = (0.0, -0.22, 0.28)
    tail_obj.parent = root

    # --- D. Cat_Scarf (origin at collar (0, 0.15, 0.36), fluttering vermilion red ribbon!) ---
    bm_scarf = bmesh.new()
    # Folded neck collar ring
    c_segs = 12
    inner_r, outer_r, h_half = 0.092, 0.138, 0.038
    ring_bi, ring_bo, ring_ti, ring_to = [], [], [], []
    for i in range(c_segs):
        ang = i * (2 * math.pi / c_segs)
        ca, sa = math.cos(ang), math.sin(ang)
        dip = -0.025 if sa > 0 else 0.015  # lower in front, higher in back
        ring_bi.append(bm_scarf.verts.new((ca * inner_r, sa * inner_r, -h_half + dip)))
        ring_bo.append(bm_scarf.verts.new((ca * outer_r, sa * outer_r, -h_half + dip - 0.01)))
        ring_ti.append(bm_scarf.verts.new((ca * inner_r, sa * inner_r,  h_half + dip)))
        ring_to.append(bm_scarf.verts.new((ca * outer_r, sa * outer_r,  h_half + dip + 0.01)))
    for i in range(c_segs):
        ni = (i + 1) % c_segs
        bm_scarf.faces.new((ring_bo[i], ring_bo[ni], ring_to[ni], ring_to[i]))
        bm_scarf.faces.new((ring_to[i], ring_to[ni], ring_ti[ni], ring_ti[i]))
        bm_scarf.faces.new((ring_ti[i], ring_ti[ni], ring_bi[ni], ring_bi[i]))
        bm_scarf.faces.new((ring_bi[i], ring_bi[ni], ring_bo[ni], ring_bo[i]))

    # Two origami fluttering vermilion scarf tails trailing backward (-Y)
    def add_ribbon(pts, width=0.055, thick=0.012):
        sec = []
        for idx, p in enumerate(pts):
            w = width * (1.0 + 0.28 * (idx / (len(pts) - 1)))
            v0 = bm_scarf.verts.new(p + Vector((-w * 0.5, 0, -thick * 0.5)))
            v1 = bm_scarf.verts.new(p + Vector(( w * 0.5, 0, -thick * 0.5)))
            v2 = bm_scarf.verts.new(p + Vector(( w * 0.5, 0,  thick * 0.5)))
            v3 = bm_scarf.verts.new(p + Vector((-w * 0.5, 0,  thick * 0.5)))
            sec.append((v0, v1, v2, v3))
        for k in range(len(sec) - 1):
            a, b = sec[k], sec[k + 1]
            for j in range(4):
                nj = (j + 1) % 4
                bm_scarf.faces.new((a[j], a[nj], b[nj], b[j]))
        bm_scarf.faces.new(sec[0][::-1])
        bm_scarf.faces.new(sec[-1])

    add_ribbon([
        Vector((-0.03, -0.10, 0.02)),
        Vector((-0.07, -0.22, 0.07)),
        Vector((-0.05, -0.35, 0.04)),
        Vector((-0.09, -0.47, 0.10)),
    ], width=0.058)
    add_ribbon([
        Vector((0.04, -0.10, 0.01)),
        Vector((0.09, -0.20, 0.04)),
        Vector((0.12, -0.31, -0.01)),
        Vector((0.15, -0.41, 0.04)),
    ], width=0.048)

    scarf_obj = finalize_mesh("Cat_Scarf", bm_scarf, mats["Mat_Cinnabar"], smooth=False, uv_scale=3.0)
    scarf_obj.location = (0.0, 0.15, 0.36)
    scarf_obj.parent = root

    save_blend("hero_paper_cat.blend")


# ---------------------------------------------------------------------------
# 3. SIX STICKY STATIONERY PROPS (Origin strictly at centroid (0,0,0), <= 500 Tris)
# ---------------------------------------------------------------------------
def create_coin_bm():
    """Kaiyuan Tongbao: dia 0.32m (r=0.16m), thickness 0.055m, true square hole & raised rim."""
    bm = bmesh.new()
    segs = 16
    r_out = 0.16
    r_rim = 0.132
    sq_out = 0.062  # raised square inner collar
    sq_in = 0.045   # true square perforation half-width
    h_rim = 0.0275  # total thick = 0.055m
    h_field = 0.018

    # Map circle angles cleanly onto square perimeter for quad topology!
    def sq_pt(ang, half):
        c, s = math.cos(ang), math.sin(ang)
        m = max(abs(c), abs(s))
        return (c / m * half, s / m * half)

    # 4 concentric loops on top (+Z) and bottom (-Z)
    top_loops, bot_loops = [], []
    loop_defs = [
        ("circle", r_out, h_rim * 0.85),
        ("circle", r_out * 0.96, h_rim),
        ("circle", r_rim, h_rim),
        ("circle", r_rim * 0.94, h_field),
        ("square", sq_out, h_field),
        ("square", sq_out * 0.94, h_rim * 0.92),
        ("square", sq_in, h_rim * 0.92),
    ]
    for kind, rad, z in loop_defs:
        tl, bl = [], []
        for i in range(segs):
            ang = i * (2 * math.pi / segs) + math.pi / 4
            if kind == "circle":
                x, y = math.cos(ang) * rad, math.sin(ang) * rad
            else:
                x, y = sq_pt(ang, rad)
            tl.append(bm.verts.new((x, y, z)))
            bl.append(bm.verts.new((x, y, -z)))
        top_loops.append(tl)
        bot_loops.append(bl)

    for li in range(len(loop_defs) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((top_loops[li][i], top_loops[li][ni], top_loops[li+1][ni], top_loops[li+1][i]))
            bm.faces.new((bot_loops[li][ni], bot_loops[li][i], bot_loops[li+1][i], bot_loops[li+1][ni]))
    # Outer edge wall & inner square hole wall
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((bot_loops[0][i], bot_loops[0][ni], top_loops[0][ni], top_loops[0][i]))
        bm.faces.new((top_loops[-1][i], top_loops[-1][ni], bot_loops[-1][ni], bot_loops[-1][i]))
    return bm


def create_cinnabar_bm():
    """Hand-pinched vermilion cinnabar seal-paste cube: 0.28 x 0.20 x 0.24m with soft bevels."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=(0.28, 0.24, 0.20))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    # Soft hand-pinched clay dimples & rounded corners
    for v in bm.verts:
        nx = v.co.x / 0.14
        ny = v.co.y / 0.12
        nz = v.co.z / 0.10
        r = math.sqrt(nx*nx + ny*ny + nz*nz)
        if r > 1.05:
            shrink = 1.0 / (1.0 + 0.14 * (r - 1.0))
            v.co *= shrink
        # Organic thumb-press clay surface
        v.co.z += 0.010 * math.sin(nx * 2.7 + ny * 2.1)
        v.co.x += 0.008 * math.cos(nz * 2.5 - ny * 1.9)
    return bm


def create_paper_crane_bm():
    """Iconic low-poly origami Xuan paper crane: wingspan 0.42m, height 0.24m."""
    bm = bmesh.new()
    # Diamond folded central body (y: front=+0.11, back=-0.11)
    v_top = bm.verts.new((0.0, 0.0, 0.065))
    v_bot = bm.verts.new((0.0, 0.0, -0.055))
    v_frt = bm.verts.new((0.0, 0.105, 0.005))
    v_bck = bm.verts.new((0.0, -0.105, 0.005))
    v_l   = bm.verts.new((-0.075, 0.0, 0.005))
    v_r   = bm.verts.new(( 0.075, 0.0, 0.005))
    for tri in [
        (v_top, v_frt, v_r), (v_top, v_r, v_bck), (v_top, v_bck, v_l), (v_top, v_l, v_frt),
        (v_bot, v_r, v_frt), (v_bot, v_bck, v_r), (v_bot, v_l, v_bck), (v_bot, v_frt, v_l),
    ]:
        bm.faces.new(tri)

    # Two thin folded triangular/quad wings (wingspan 0.42m -> x = +-0.21m)
    for s in (-1.0, 1.0):
        # Upper and lower skin for clean double-sided thickness
        w_root_f = Vector((s * 0.055,  0.075, 0.012))
        w_root_b = Vector((s * 0.055, -0.075, 0.012))
        w_mid_f  = Vector((s * 0.135,  0.045, 0.078))
        w_mid_b  = Vector((s * 0.135, -0.055, 0.065))
        w_tip    = Vector((s * 0.212, -0.015, 0.125))
        th = Vector((0, 0, 0.008))
        pts = [w_root_f, w_root_b, w_mid_b, w_tip, w_mid_f]
        top_v = [bm.verts.new(p + th * 0.5) for p in pts]
        bot_v = [bm.verts.new(p - th * 0.5) for p in pts]
        if s > 0:
            bm.faces.new((top_v[0], top_v[1], top_v[2], top_v[4]))
            bm.faces.new((top_v[4], top_v[2], top_v[3]))
            bm.faces.new((bot_v[4], bot_v[2], bot_v[1], bot_v[0]))
            bm.faces.new((bot_v[3], bot_v[2], bot_v[4]))
        else:
            bm.faces.new((top_v[4], top_v[2], top_v[1], top_v[0]))
            bm.faces.new((top_v[3], top_v[2], top_v[4]))
            bm.faces.new((bot_v[0], bot_v[1], bot_v[2], bot_v[4]))
            bm.faces.new((bot_v[4], bot_v[2], bot_v[3]))
        for i in range(len(pts)):
            ni = (i + 1) % len(pts)
            if s > 0:
                bm.faces.new((top_v[i], bot_v[i], bot_v[ni], top_v[ni]))
            else:
                bm.faces.new((top_v[ni], bot_v[ni], bot_v[i], top_v[i]))

    # Slender folded neck + bent beak (+Y) and raised tail (-Y)
    def add_spike(p0, p1, p2, r0, r1, r2):
        def ring(p, r):
            return [
                bm.verts.new(p + Vector((-r, 0, 0))),
                bm.verts.new(p + Vector((0, r, 0))),
                bm.verts.new(p + Vector((r, 0, 0))),
                bm.verts.new(p + Vector((0, -r, 0))),
            ]
        r_a = ring(p0, r0)
        r_b = ring(p1, r1)
        tip = bm.verts.new(p2)
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((r_a[i], r_a[ni], r_b[ni], r_b[i]))
            bm.faces.new((r_b[i], r_b[ni], tip))
        bm.faces.new(r_a[::-1])

    add_spike(Vector((0, 0.08, 0.01)), Vector((0, 0.145, 0.135)), Vector((0, 0.205, 0.112)), 0.028, 0.018, 0.004)
    add_spike(Vector((0, -0.08, 0.01)), Vector((0, -0.155, 0.105)), Vector((0, -0.205, 0.155)), 0.026, 0.015, 0.004)

    # Recenter strictly to geometric centroid
    center = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=-center)
    return bm


def create_bamboo_stick_bm():
    """Slender Song bamboo counting rod (竹算筹): length 0.65m along X, 0.08x0.06m with 2 bamboo nodes."""
    bm = bmesh.new()
    # Profile stations along X from -0.325 to +0.325
    stations = [
        (-0.325, 0.72), (-0.312, 0.96),
        (-0.14,  0.98), (-0.115, 1.16), (-0.105, 1.00), (-0.095, 1.14), (-0.075, 0.98),
        ( 0.085, 0.98), ( 0.105, 1.15), ( 0.115, 1.00), ( 0.125, 1.13), ( 0.145, 0.98),
        ( 0.312, 0.96), ( 0.325, 0.72),
    ]
    sides = 8
    rx, rz = 0.040, 0.030  # 0.08 x 0.06 m
    rings = []
    for x, s in stations:
        rv = []
        for i in range(sides):
            ang = i * (2 * math.pi / sides) + math.pi / 8
            rv.append(bm.verts.new((x, math.cos(ang) * rx * s, math.sin(ang) * rz * s)))
        rings.append(rv)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return bm


def create_celadon_bead_bm():
    """Ru-ware sky-blue celadon prayer bead: dia 0.26m (r=0.13m) with polar cord dimples."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=0.13)
    for v in bm.verts:
        v.co.z *= 0.88  # classic slightly oblate Buddhist bead
        r_xy = math.hypot(v.co.x, v.co.y)
        if r_xy < 0.042:
            # Subtle concave string-hole dimple at top & bottom poles
            indent = (1.0 - r_xy / 0.042) * 0.028
            v.co.z -= math.copysign(indent, v.co.z)
    return bm


def create_magnet_shard_bm():
    """Faceted lodestone paperweight mineral crystal shard: ~0.30 x 0.18 x 0.26m."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.15)
    rng = random.Random(42)
    for v in bm.verts:
        v.co.x *= 1.05 + rng.uniform(-0.14, 0.18)
        v.co.y *= 0.88 + rng.uniform(-0.14, 0.16)
        v.co.z *= 0.68 + rng.uniform(-0.12, 0.14)
    # Bevel crystal ridges slightly for sharp metallic rim catchlights
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.008, segments=1, affect="EDGES", clamp_overlap=True)
    center = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=-center)
    return bm


def build_all_props():
    specs = [
        ("prop_coin",         "Prop_Coin",         create_coin_bm,         "Mat_AncientBronze", True,  True,  3.0),
        ("prop_cinnabar",     "Prop_Cinnabar",     create_cinnabar_bm,     "Mat_Cinnabar",      True,  True,  3.2),
        ("prop_paper_crane",  "Prop_PaperCrane",   create_paper_crane_bm,  "Mat_XuanPaper",     False, False, 2.8),
        ("prop_bamboo_stick", "Prop_BambooStick",  create_bamboo_stick_bm, "Mat_Bamboo",        True,  True,  2.5),
        ("prop_celadon_bead", "Prop_CeladonBead",  create_celadon_bead_bm, "Mat_Celadon",       True,  False, 3.0),
        ("prop_magnet_shard", "Prop_MagnetShard",  create_magnet_shard_bm, "Mat_Lodestone",     False, False, 3.0),
    ]
    for fname, obj_name, fn, mat_name, sm, wn, uvs in specs:
        mats = reset_scene_with_materials()
        bm = fn()
        finalize_mesh(obj_name, bm, mats[mat_name], smooth=sm, weighted_normal=wn, uv_scale=uvs)
        save_blend(f"{fname}.blend")


def render_ortho_props_sheet():
    """Render a clean 2x3 studio orthographic prop sheet on #F5F0E6 background."""
    mats = reset_scene_with_materials()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1344
    scene.render.resolution_y = 756
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"

    # Warm off-white #F5F0E6 world background
    world = bpy.data.worlds.new("OrthoWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.915, 0.875, 0.800, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    # Place 6 props in a clean 2x3 grid with slight hero tilt so front/top geometry reads unmistakably
    items = [
        (create_coin_bm,         "Mat_AncientBronze", True,  True,  (-0.85,  0.32, 0), (0.95, 0.0, 0.2), 1.55),
        (create_cinnabar_bm,     "Mat_Cinnabar",      True,  True,  ( 0.00,  0.32, 0), (0.65, 0.25, 0.4), 1.55),
        (create_paper_crane_bm,  "Mat_XuanPaper",     False, False, ( 0.85,  0.32, 0), (0.45, 0.0, -0.55), 1.35),
        (create_bamboo_stick_bm, "Mat_Bamboo",        True,  True,  (-0.85, -0.34, 0), (0.55, 0.15, 0.35), 1.05),
        (create_celadon_bead_bm, "Mat_Celadon",       True,  False, ( 0.00, -0.34, 0), (0.45, 0.25, 0.2), 1.75),
        (create_magnet_shard_bm, "Mat_Lodestone",     False, False, ( 0.85, -0.34, 0), (0.55, 0.35, -0.4), 1.65),
    ]
    for idx, (fn, mname, sm, wn, loc, rot, sc) in enumerate(items):
        obj = finalize_mesh(f"Sheet_{idx}", fn(), mats[mname], smooth=sm, weighted_normal=wn, uv_scale=3.0)
        obj.location = loc
        obj.rotation_euler = rot
        obj.scale = (sc, sc, sc)

    # Orthographic camera looking straight down -Z
    cam_data = bpy.data.cameras.new("OrthoCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 2.75
    cam = bpy.data.objects.new("OrthoCam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, 0.0, 4.0)
    cam.rotation_euler = (0.0, 0.0, 0.0)
    scene.camera = cam

    # Soft studio 3-point key/fill/rim lighting
    for lname, loc, rot, energy, col in [
        ("Key",  (2.5, -2.0, 4.0), (0.5, 0.5, 0.4), 2.8, (1.0, 0.96, 0.90)),
        ("Fill", (-3.0, 1.5, 3.0), (-0.4, -0.5, 0.0), 1.4, (0.88, 0.94, 1.0)),
    ]:
        ldata = bpy.data.lights.new(lname, type="SUN")
        ldata.energy = energy
        ldata.color = col
        lobj = bpy.data.objects.new(lname, ldata)
        scene.collection.objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = rot

    out_path = os.path.join(CONCEPT_DIR, "ortho_props_sheet.png")
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved orthographic prop sheet: {out_path}")


if __name__ == "__main__":
    build_hero_ink_ball()
    build_hero_paper_cat()
    build_all_props()
    render_ortho_props_sheet()
    print("[STAGE3-A] Hero & 6 props complete.")
