"""
build_hero_and_props.py — Blender 5.2.2 Handcrafted Multi-Material Hero & 6 Sticky Props (v2 Deep Polish)
Strictly loads shared materials from assets/blender_source/materials_library.blend.
Preserves exact gameplay scales, origins, child node names, and <=500 tri prop budgets!
"""
import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Euler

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


def finalize_multi_mesh(name, bm, mat_list, smooth=True, weighted_normal=False, uv_scale=1.5):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, scale=uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    for m in mat_list:
        obj.data.materials.append(m)
    if weighted_normal and smooth:
        wn = obj.modifiers.new(name="WeightedNormal", type="WEIGHTED_NORMAL")
        wn.keep_sharp = True
        wn.weight = 50
    return obj


def finalize_mesh(name, bm, mat, smooth=True, weighted_normal=False, uv_scale=1.5):
    return finalize_multi_mesh(name, bm, [mat] if mat else [], smooth=smooth, weighted_normal=weighted_normal, uv_scale=uv_scale)


def add_box_to_bm(bm, size, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, mat_idx=0):
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, verts=tmp.verts, vec=size)
    if bevel > 0:
        bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
    if any(abs(a) > 1e-5 for a in rot):
        bmesh.ops.rotate(tmp, verts=tmp.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(tmp, verts=tmp.verts, vec=center)
    for f in tmp.faces:
        f.material_index = mat_idx
    me = bpy.data.meshes.new("_tmp")
    tmp.to_mesh(me)
    tmp.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[BUILD v2] Saved {path}")


# ---------------------------------------------------------------------------
# 1. HERO INK BALL (radius strictly 0.50m, sculpted hand-kneaded wet pine-soot swirl)
# ---------------------------------------------------------------------------
def build_hero_ink_ball():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.50)
    for v in bm.verts:
        p = v.co.normalized()
        swirl = math.sin(p.x * 6.0 + p.y * 4.5 + p.z * 3.0)
        dimple = math.cos(p.y * 9.0 - p.z * 7.5) * math.sin(p.x * 7.0)
        disp = 0.015 * swirl + 0.008 * dimple
        v.co = p * (0.50 + disp)
    finalize_mesh("Hero_InkBall", bm, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=1.35)
    save_blend("hero_ink_ball.blend")


# ---------------------------------------------------------------------------
# 2. HERO PAPER CAT (Origin at paw soles (0,0,0), height ~0.73m, articulated Arms & Pedaling Feet!)
#    v4 Artisan Upgrade: crisp origami chest diamond, 3-toe folded paws, calligraphic smile,
#    ink-dipped origami tail tip, and gold-trimmed pleated vermilion scarf!
# ---------------------------------------------------------------------------
def build_articulated_limb_mesh(name, mats, joints, radii, has_pink_pad=True, add_toes=True):
    """Creates an independent pivoted origami limb mesh (local origin at (0,0,0) = shoulder/hip joint)."""
    bm = bmesh.new()
    sides = 6
    ring_verts = []
    for idx, (pt, rad) in enumerate(zip(joints, radii)):
        y_stretch = 1.24 if idx == len(joints) - 1 else 1.06
        rv = []
        for i in range(sides):
            ang = i * (2 * math.pi / sides) + math.pi / 6
            crease = 1.12 if i in (1, 4) else 0.93
            rv.append(
                bm.verts.new(
                    pt + Vector((math.cos(ang) * rad * crease, math.sin(ang) * rad * y_stretch, 0))
                )
            )
        ring_verts.append(rv)
    for r_idx in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[r_idx], ring_verts[r_idx + 1]
        for i in range(sides):
            ni = (i + 1) % sides
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.material_index = 0
    f_top = bm.faces.new(ring_verts[0][::-1])
    f_top.material_index = 0
    f_bot = bm.faces.new(ring_verts[-1])
    f_bot.material_index = 1 if has_pink_pad else 0

    # 3 crisp folded origami toes at paw front (+Y) matching ortho_cat_hero.png!
    if add_toes:
        paw_pt = joints[-1]
        paw_r = radii[-1]
        for tx_off in (-0.018, 0.0, 0.018):
            add_box_to_bm(
                bm,
                (0.015, 0.024, 0.016),
                (paw_pt.x + tx_off, paw_pt.y + paw_r * 0.95, paw_pt.z + 0.009),
                rot=(0.15, 0, tx_off * 6.0),
                mat_idx=0,
            )

    mat_list = [mats["Mat_XuanPaper"], mats["Mat_CatInnerEar"]] if has_pink_pad else [mats["Mat_XuanPaper"]]
    return finalize_multi_mesh(name, bm, mat_list, smooth=False, uv_scale=2.6)


def build_hero_paper_cat():
    mats = reset_scene_with_materials()
    root = bpy.data.objects.new("CatRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # --- A. Cat_Body (Plump faceted origami torso with folded chest diamond & haunch pleats!) ---
    bm_body = bmesh.new()
    torso_profile = [
        (-0.22, 0.205, 0.068, 0.062),
        (-0.16, 0.225, 0.142, 0.125),
        (-0.07, 0.245, 0.158, 0.140),  # cute plump lower belly/hips
        ( 0.02, 0.275, 0.148, 0.132),
        ( 0.10, 0.312, 0.146, 0.132),  # origami chest ruff
        ( 0.16, 0.348, 0.124, 0.116),
        ( 0.20, 0.382, 0.080, 0.080),
    ]
    sides = 10
    rings = []
    for y, zc, rx, rz in torso_profile:
        rv = []
        for i in range(sides):
            ang = i * (2 * math.pi / sides)
            k = 1.09 if i % 2 == 0 else 0.94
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

    # Folded paper dorsal spine ridge + crisp origami chest diamond pleat + haunch fold facets
    add_box_to_bm(bm_body, (0.024, 0.31, 0.028), (0.0, -0.02, 0.398), rot=(0.14, 0, 0))
    add_box_to_bm(bm_body, (0.115, 0.042, 0.125), (0.0, 0.165, 0.285), rot=(-0.28, 0.0, math.pi / 4))
    for sx in (-1.0, 1.0):
        add_box_to_bm(bm_body, (0.045, 0.145, 0.125), (sx * 0.138, -0.095, 0.232), rot=(0.18, sx * 0.26, sx * 0.16))
        add_box_to_bm(bm_body, (0.036, 0.115, 0.098), (sx * 0.128, 0.085, 0.318), rot=(-0.12, -sx * 0.22, -sx * 0.12))

    body_obj = finalize_mesh("Cat_Body", bm_body, mats["Mat_XuanPaper"], smooth=False, uv_scale=2.2)
    body_obj.parent = root

    # --- A2. Cat_ArmL & Cat_ArmR (Shoulder-pivoted balancing arms with 3 folded origami toes!) ---
    for side, suffix in [(-1.0, "L"), (1.0, "R")]:
        arm_joints = [
            Vector((0.0, 0.0, 0.0)),
            Vector((side * 0.048, 0.025, -0.068)),
            Vector((side * 0.086, 0.045, -0.132)),
            Vector((side * 0.104, 0.056, -0.165)),
        ]
        arm_obj = build_articulated_limb_mesh(
            f"Cat_Arm{suffix}",
            mats,
            arm_joints,
            [0.046, 0.039, 0.036, 0.041],
            has_pink_pad=True,
            add_toes=True,
        )
        arm_obj.location = (side * 0.112, 0.095, 0.315)
        arm_obj.parent = root

    # --- A3. Cat_FootL & Cat_FootR (Hip-pivoted hind paws grounded strictly at world z=0.0!) ---
    for side, suffix in [(-1.0, "L"), (1.0, "R")]:
        hip_z = 0.205
        foot_joints = [
            Vector((0.0, 0.0, 0.0)),
            Vector((side * 0.012, -0.030, -0.085)),
            Vector((side * 0.006,  0.008, -0.155)),
            Vector((side * 0.006,  0.036, -hip_z)),
        ]
        foot_obj = build_articulated_limb_mesh(
            f"Cat_Foot{suffix}",
            mats,
            foot_joints,
            [0.058, 0.046, 0.040, 0.048],
            has_pink_pad=True,
            add_toes=True,
        )
        foot_obj.location = (side * 0.096, -0.075, hip_z)
        foot_obj.parent = root

    # --- B. Cat_Head (multi-material: Mat_XuanPaper [0], Mat_CatInnerEar [1]) ---
    bm_head = bmesh.new()
    bmesh.ops.create_icosphere(bm_head, subdivisions=2, radius=0.148)
    for v in bm_head.verts:
        cheek_flare = 1.25 if (-0.03 < v.co.z < 0.04 and abs(v.co.x) > 0.08) else 1.14
        v.co.x *= cheek_flare
        v.co.y *= 1.03
        v.co.z *= 0.93
        if v.co.y > 0.065 and v.co.z < 0.025:
            v.co.y += 0.054 * max(0.0, 1.0 - abs(v.co.x) / 0.115)
            v.co.z -= 0.012
        v.co.z += 0.112

    for f in bm_head.faces:
        f.material_index = 0

    # Sculpted origami cheek-tuft folds & forehead diamond crease
    add_box_to_bm(bm_head, (0.044, 0.028, 0.052), (0.0, 0.142, 0.155), rot=(-0.22, 0.0, math.pi / 4), mat_idx=0)
    for side in (-1.0, 1.0):
        add_box_to_bm(bm_head, (0.052, 0.046, 0.034), (side * 0.162, 0.042, 0.086), rot=(0.0, side * 0.24, side * -0.35), mat_idx=0)

    # Tall crisp origami ears with double-folded rim & recessed pink-blush inner ear pocket (mat_idx = 1)
    for side in (-1.0, 1.0):
        bo = bm_head.verts.new((side * 0.144, -0.005, 0.188))
        bi = bm_head.verts.new((side * 0.042,  0.022, 0.222))
        bb = bm_head.verts.new((side * 0.095, -0.084, 0.186))
        tip = bm_head.verts.new((side * 0.138, 0.020, 0.358))
        pocket = bm_head.verts.new((side * 0.096, 0.028, 0.238))
        p_in = bm_head.verts.new((side * 0.062, 0.038, 0.228))
        p_out = bm_head.verts.new((side * 0.124, 0.024, 0.215))

        for tri in [(bi, bb, tip), (bb, bo, tip), (bo, p_out, tip), (p_in, bi, tip), (bo, bb, bi, p_in, p_out)]:
            f = bm_head.faces.new(tri)
            f.material_index = 0
        for tri in [(p_out, pocket, tip), (pocket, p_in, tip), (p_out, p_in, pocket)]:
            f = bm_head.faces.new(tri)
            f.material_index = 1

    head_obj = finalize_multi_mesh(
        "Cat_Head",
        bm_head,
        [mats["Mat_XuanPaper"], mats["Mat_CatInnerEar"]],
        smooth=False,
        uv_scale=2.6,
    )
    head_obj.location = (0.0, 0.16, 0.38)
    head_obj.parent = root

    # Eyes (with white catchlights!), Calligraphic Brow Dashes, Nose, Cat-Mouth 'w' & 6 Ink Whiskers
    bm_feat = bmesh.new()
    for side in (-1.0, 1.0):
        ret = bmesh.ops.create_icosphere(bm_feat, subdivisions=2, radius=0.024)
        for v in ret["verts"]:
            v.co.y *= 0.65
        bmesh.ops.translate(bm_feat, verts=ret["verts"], vec=(side * 0.068, 0.151, 0.120))
        for f in bm_feat.faces:
            if f.material_index == 0:
                f.material_index = 0

        # Tiny white catchlight diamond on upper-outer eye
        ret_hl = bmesh.ops.create_icosphere(bm_feat, subdivisions=0, radius=0.0068)
        bmesh.ops.translate(bm_feat, verts=ret_hl["verts"], vec=(side * 0.075, 0.165, 0.128))
        for v in ret_hl["verts"]:
            for f in v.link_faces:
                f.material_index = 1

        # Expressive tiny calligraphic brow dot & 'w' cat smile cheek strokes
        add_box_to_bm(bm_feat, (0.024, 0.008, 0.007), (side * 0.064, 0.154, 0.156), rot=(0.0, side * -0.18, 0.0), mat_idx=0)
        add_box_to_bm(bm_feat, (0.024, 0.009, 0.007), (side * 0.014, 0.182, 0.060), rot=(0.0, side * 0.38, 0.0), mat_idx=0)

        # 3 tapered ink-brush whiskers per cheek
        for dz in (-0.019, 0.0, 0.019):
            p0 = Vector((side * 0.058, 0.158, 0.074 + dz * 0.45))
            p1 = Vector((side * 0.194, 0.132, 0.070 + dz * 1.45))
            d = (p1 - p0).normalized()
            perp = d.cross(Vector((0, 0, 1))).normalized() * 0.0042
            upv = perp.cross(d).normalized() * 0.0042
            v0 = bm_feat.verts.new(p0 - perp - upv)
            v1 = bm_feat.verts.new(p0 + perp - upv)
            v2 = bm_feat.verts.new(p0 + upv)
            v3 = bm_feat.verts.new(p1 - perp * 0.25)
            v4 = bm_feat.verts.new(p1 + perp * 0.25)
            v5 = bm_feat.verts.new(p1 + upv * 0.25)
            for face_vs in [(v0, v1, v4, v3), (v1, v2, v5, v4), (v2, v0, v3, v5), (v3, v4, v5)]:
                f = bm_feat.faces.new(face_vs)
                f.material_index = 0

    # Cute origami nose (terracotta-cinnabar mat 2) + vertical philtrum line
    add_box_to_bm(bm_feat, (0.006, 0.009, 0.016), (0.0, 0.184, 0.068), mat_idx=0)
    ret_n = bmesh.ops.create_cone(bm_feat, cap_ends=True, segments=4, radius1=0.019, radius2=0.004, depth=0.019)
    bmesh.ops.rotate(bm_feat, verts=ret_n["verts"], cent=(0, 0, 0), matrix=Euler((math.radians(-90), 0, math.pi / 4)).to_matrix())
    bmesh.ops.translate(bm_feat, verts=ret_n["verts"], vec=(0.0, 0.185, 0.080))
    for v in ret_n["verts"]:
        for f in v.link_faces:
            f.material_index = 2

    feat_obj = finalize_multi_mesh(
        "Cat_FaceInk",
        bm_feat,
        [mats["Mat_InkEye"], mats["Mat_XuanPaper"], mats["Mat_Cinnabar"]],
        smooth=False,
        uv_scale=4.0,
    )
    feat_obj.parent = head_obj

    # --- C. Cat_Tail (9-segment graceful S-curved folded origami tail with ink-dipped brush tip!) ---
    bm_tail = bmesh.new()
    tail_pts = [
        (Vector((0.0,  0.00, 0.00)), 0.038),
        (Vector((0.0, -0.06, 0.01)), 0.035),
        (Vector((0.0, -0.12, 0.04)), 0.032),
        (Vector((0.0, -0.17, 0.09)), 0.030),
        (Vector((0.0, -0.20, 0.15)), 0.028),
        (Vector((0.0, -0.20, 0.21)), 0.026),
        (Vector((0.0, -0.17, 0.26)), 0.024),
        (Vector((0.0, -0.13, 0.29)), 0.018),
        (Vector((0.0, -0.10, 0.30)), 0.008),
    ]
    t_rings = []
    for pt, rad in tail_pts:
        rv = []
        for i in range(6):
            ang = i * (2 * math.pi / 6)
            crease = 1.14 if i % 2 == 0 else 0.89
            rv.append(
                bm_tail.verts.new(
                    pt + Vector((math.cos(ang) * rad * crease, math.sin(ang) * rad * 0.68, math.sin(ang) * rad * 0.68))
                )
            )
        t_rings.append(rv)
    for ri in range(len(t_rings) - 1):
        r0, r1 = t_rings[ri], t_rings[ri + 1]
        midx = 1 if ri >= len(t_rings) - 3 else 0  # calligraphic ink-dipped tail tip!
        for i in range(6):
            ni = (i + 1) % 6
            f = bm_tail.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.material_index = midx
    bm_tail.faces.new(t_rings[0][::-1]).material_index = 0
    bm_tail.faces.new(t_rings[-1]).material_index = 1
    tail_obj = finalize_multi_mesh(
        "Cat_Tail", bm_tail, [mats["Mat_XuanPaper"], mats["Mat_InkWet"]], smooth=False, uv_scale=3.0
    )
    tail_obj.location = (0.0, -0.22, 0.28)
    tail_obj.parent = root

    # --- D. Cat_Scarf (Origami pleated vermilion neck wrap + front bow + gold-hemmed fluttering ribbons!) ---
    bm_scarf = bmesh.new()
    c_segs = 14
    inner_r, outer_r, h_half = 0.090, 0.146, 0.044
    ring_bi, ring_bo, ring_ti, ring_to = [], [], [], []
    for i in range(c_segs):
        ang = i * (2 * math.pi / c_segs)
        ca, sa = math.cos(ang), math.sin(ang)
        dip = -0.028 if sa > 0 else 0.016
        pleat = 0.009 * (1 if i % 2 == 0 else -1)
        ring_bi.append(bm_scarf.verts.new((ca * inner_r, sa * inner_r, -h_half + dip)))
        ring_bo.append(bm_scarf.verts.new((ca * (outer_r + pleat), sa * (outer_r + pleat), -h_half + dip - 0.01)))
        ring_ti.append(bm_scarf.verts.new((ca * inner_r, sa * inner_r,  h_half + dip)))
        ring_to.append(bm_scarf.verts.new((ca * (outer_r + pleat), sa * (outer_r + pleat),  h_half + dip + 0.01)))
    for i in range(c_segs):
        ni = (i + 1) % c_segs
        for f in [
            bm_scarf.faces.new((ring_bo[i], ring_bo[ni], ring_to[ni], ring_to[i])),
            bm_scarf.faces.new((ring_to[i], ring_to[ni], ring_ti[ni], ring_ti[i])),
            bm_scarf.faces.new((ring_ti[i], ring_ti[ni], ring_bi[ni], ring_bi[i])),
            bm_scarf.faces.new((ring_bi[i], ring_bi[ni], ring_bo[ni], ring_bo[i])),
        ]:
            f.material_index = 0

    # Front chest origami bow knot + two petite front scarf lapels (matching ortho_cat_hero.png!) + back knot
    add_box_to_bm(bm_scarf, (0.056, 0.044, 0.052), (0.0, 0.146, -0.032), rot=(0.25, 0.0, 0.0), bevel=0.006, mat_idx=0)
    add_box_to_bm(bm_scarf, (0.048, 0.016, 0.095), (-0.042, 0.150, -0.088), rot=(0.22, -0.25, 0.42), mat_idx=0)
    add_box_to_bm(bm_scarf, (0.048, 0.016, 0.095), ( 0.042, 0.150, -0.088), rot=(0.22,  0.25, -0.42), mat_idx=0)
    add_box_to_bm(bm_scarf, (0.075, 0.068, 0.065), (0.015, -0.135, 0.02), rot=(0.2, 0.3, 0.4), bevel=0.008, mat_idx=0)
    # Tiny gilded bronze bell-charm hanging at the front knot!
    add_box_to_bm(bm_scarf, (0.026, 0.026, 0.026), (0.0, 0.168, -0.052), rot=(0.4, 0.4, 0.4), bevel=0.006, mat_idx=1)

    def add_origami_streamer(pts, width=0.064, thick=0.013):
        sec = []
        for idx, p in enumerate(pts):
            t = idx / (len(pts) - 1)
            w = width * (0.85 + 0.45 * math.sin(t * math.pi * 0.85))
            if idx == len(pts) - 1:
                w *= 0.42  # swallowtail tapered tip
            v0 = bm_scarf.verts.new(p + Vector((-w * 0.5, 0, -thick * 0.5)))
            v1 = bm_scarf.verts.new(p + Vector(( w * 0.5, 0, -thick * 0.5)))
            v2 = bm_scarf.verts.new(p + Vector(( w * 0.5, 0,  thick * 0.5)))
            v3 = bm_scarf.verts.new(p + Vector((-w * 0.5, 0,  thick * 0.5)))
            sec.append((v0, v1, v2, v3))
        for k in range(len(sec) - 1):
            a, b = sec[k], sec[k + 1]
            midx = 1 if k == len(sec) - 2 else 0  # gold brocade tail hem
            for j in range(4):
                nj = (j + 1) % 4
                f = bm_scarf.faces.new((a[j], a[nj], b[nj], b[j]))
                f.material_index = midx
        bm_scarf.faces.new(sec[0][::-1]).material_index = 0
        bm_scarf.faces.new(sec[-1]).material_index = 1

    # Iconic origami zigzag fluttering ribbons
    add_origami_streamer([
        Vector((-0.02, -0.13, 0.02)),
        Vector((-0.08, -0.23, 0.08)),
        Vector((-0.05, -0.34, 0.04)),
        Vector((-0.11, -0.45, 0.12)),
        Vector((-0.09, -0.55, 0.09)),
    ], width=0.068)
    add_origami_streamer([
        Vector((0.04, -0.13, 0.01)),
        Vector((0.10, -0.22, 0.05)),
        Vector((0.14, -0.32, 0.00)),
        Vector((0.19, -0.42, 0.06)),
        Vector((0.17, -0.50, 0.03)),
    ], width=0.056)

    scarf_obj = finalize_multi_mesh(
        "Cat_Scarf", bm_scarf, [mats["Mat_Cinnabar"], mats["Mat_AncientBronze"]], smooth=False, uv_scale=3.0
    )
    scarf_obj.location = (0.0, 0.15, 0.36)
    scarf_obj.parent = root

    save_blend("hero_paper_cat.blend")


# ---------------------------------------------------------------------------
# 3. SIX STICKY STATIONERY PROPS (Multi-material artisan polish, strictly <= 500 Tris!)
# ---------------------------------------------------------------------------
def create_coin_v2():
    """Kaiyuan Tongbao (<=496 tris): bright bronze rim & square collar + patinated field + 4 relief character bosses."""
    bm = bmesh.new()
    segs = 16
    r_out = 0.16
    r_rim = 0.128
    sq_out = 0.062
    sq_in = 0.044
    h_rim = 0.0275
    h_field = 0.016

    def sq_pt(ang, half):
        c, s = math.cos(ang), math.sin(ang)
        m = max(abs(c), abs(s))
        return (c / m * half, s / m * half)

    loop_defs = [
        ("circle", r_out,        h_rim * 0.86, 0),
        ("circle", r_out * 0.95, h_rim,        0),
        ("circle", r_rim,        h_rim,        0),
        ("circle", r_rim * 0.94, h_field,      1),  # sunken patinated bronze field
        ("square", sq_out,       h_field,      0),
        ("square", sq_out * 0.93, h_rim * 0.94, 0),
        ("square", sq_in,        h_rim * 0.94, 0),
    ]
    top_loops, bot_loops = [], []
    for kind, rad, z, _ in loop_defs:
        tl, bl = [], []
        for i in range(segs):
            ang = i * (2 * math.pi / segs) + math.pi / 4
            x, y = (math.cos(ang) * rad, math.sin(ang) * rad) if kind == "circle" else sq_pt(ang, rad)
            tl.append(bm.verts.new((x, y, z)))
            bl.append(bm.verts.new((x, y, -z)))
        top_loops.append(tl)
        bot_loops.append(bl)

    for li in range(len(loop_defs) - 1):
        midx = 1 if li == 3 else 0
        for i in range(segs):
            ni = (i + 1) % segs
            ft = bm.faces.new((top_loops[li][i], top_loops[li][ni], top_loops[li + 1][ni], top_loops[li + 1][i]))
            fb = bm.faces.new((bot_loops[li][ni], bot_loops[li][i], bot_loops[li + 1][i], bot_loops[li + 1][ni]))
            ft.material_index = midx
            fb.material_index = midx

    for i in range(segs):
        ni = (i + 1) % segs
        f1 = bm.faces.new((bot_loops[0][i], bot_loops[0][ni], top_loops[0][ni], top_loops[0][i]))
        f2 = bm.faces.new((top_loops[-1][i], top_loops[-1][ni], bot_loops[-1][ni], bot_loops[-1][i]))
        f1.material_index = 0
        f2.material_index = 0

    # 4 embossed relief character glyphs ("开·元·通·宝") on N/S/E/W of obverse face (+48 tris -> total 496 tris!)
    for cx, cy, sx, sy in [(0, 0.094, 0.030, 0.022), (0, -0.094, 0.030, 0.022), (0.094, 0, 0.022, 0.030), (-0.094, 0, 0.022, 0.030)]:
        add_box_to_bm(bm, (sx, sy, 0.011), (cx, cy, h_field + 0.0055), mat_idx=0)

    return bm, ["Mat_AncientBronze", "Mat_BronzePatina"], True, True


def create_cinnabar_v2():
    """Hand-pinched vermilion cinnabar seal-paste block with gold-rimmed embossed seal stamp motif on top."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=(0.28, 0.24, 0.20))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    for v in bm.verts:
        nx, ny, nz = v.co.x / 0.14, v.co.y / 0.12, v.co.z / 0.10
        r = math.sqrt(nx * nx + ny * ny + nz * nz)
        if r > 1.05:
            v.co *= 1.0 / (1.0 + 0.14 * (r - 1.0))
        v.co.z += 0.008 * math.sin(nx * 2.7 + ny * 2.1)
        v.co.x += 0.006 * math.cos(nz * 2.5 - ny * 1.9)
    for f in bm.faces:
        f.material_index = 0

    # Embossed auspicious gold-flecked seal border & seal glyph on top (+Z)
    for dx, dy, sx, sy in [
        (0, 0.072, 0.17, 0.016), (0, -0.072, 0.17, 0.016),
        (-0.077, 0, 0.016, 0.13), (0.077, 0, 0.016, 0.13),
        (0, 0, 0.068, 0.068),
    ]:
        add_box_to_bm(bm, (sx, sy, 0.014), (dx, dy, 0.102), mat_idx=1 if sx < 0.07 else 0)

    center = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=-center)
    return bm, ["Mat_Cinnabar", "Mat_GoldEmber"], True, True


def create_paper_crane_v2():
    """Crisp pleated origami Xuan paper crane with celadon silk-border wing crease accents."""
    bm = bmesh.new()
    # Folded diamond central body
    v_top = bm.verts.new((0.0, 0.0, 0.072))
    v_bot = bm.verts.new((0.0, 0.0, -0.052))
    v_frt = bm.verts.new((0.0, 0.108, 0.008))
    v_bck = bm.verts.new((0.0, -0.108, 0.008))
    v_l   = bm.verts.new((-0.076, 0.0, 0.008))
    v_r   = bm.verts.new(( 0.076, 0.0, 0.008))
    for tri in [
        (v_top, v_frt, v_r), (v_top, v_r, v_bck), (v_top, v_bck, v_l), (v_top, v_l, v_frt),
        (v_bot, v_r, v_frt), (v_bot, v_bck, v_r), (v_bot, v_l, v_bck), (v_bot, v_frt, v_l),
    ]:
        f = bm.faces.new(tri)
        f.material_index = 0

    # Two multi-pleated folded origami wings (wingspan 0.42m)
    for s in (-1.0, 1.0):
        pts = [
            Vector((s * 0.052,  0.078, 0.014)),
            Vector((s * 0.052, -0.078, 0.014)),
            Vector((s * 0.140, -0.058, 0.074)),
            Vector((s * 0.214, -0.014, 0.132)),
            Vector((s * 0.142,  0.052, 0.086)),
        ]
        th = Vector((0, 0, 0.009))
        tv = [bm.verts.new(p + th * 0.5) for p in pts]
        bv = [bm.verts.new(p - th * 0.5) for p in pts]
        if s > 0:
            f_in = bm.faces.new((tv[0], tv[1], tv[2], tv[4]))
            f_tip = bm.faces.new((tv[4], tv[2], tv[3]))
            bm.faces.new((bv[4], bv[2], bv[1], bv[0]))
            bm.faces.new((bv[3], bv[2], bv[4]))
        else:
            f_in = bm.faces.new((tv[4], tv[2], tv[1], tv[0]))
            f_tip = bm.faces.new((tv[3], tv[2], tv[4]))
            bm.faces.new((bv[0], bv[1], bv[2], bv[4]))
            bm.faces.new((bv[4], bv[2], bv[3]))
        f_in.material_index = 0
        f_tip.material_index = 1  # delicate celadon-tinted origami wingtip accent!
        for i in range(len(pts)):
            ni = (i + 1) % len(pts)
            fw = bm.faces.new((tv[i], bv[i], bv[ni], tv[ni]) if s > 0 else (tv[ni], bv[ni], bv[i], tv[i]))
            fw.material_index = 0

    # Arched neck + folded crane head + beak (+Y) and tall origami tail (-Y)
    def add_folded_neck(p0, p1, p2, r0, r1, mat_tip=0):
        def ring(p, r):
            return [
                bm.verts.new(p + Vector((-r * 0.75, 0, 0))),
                bm.verts.new(p + Vector((0, r, 0))),
                bm.verts.new(p + Vector((r * 0.75, 0, 0))),
                bm.verts.new(p + Vector((0, -r, 0))),
            ]
        ra, rb = ring(p0, r0), ring(p1, r1)
        tip = bm.verts.new(p2)
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((ra[i], ra[ni], rb[ni], rb[i])).material_index = 0
            bm.faces.new((rb[i], rb[ni], tip)).material_index = mat_tip
        bm.faces.new(ra[::-1]).material_index = 0

    add_folded_neck(Vector((0, 0.08, 0.01)), Vector((0, 0.148, 0.145)), Vector((0, 0.212, 0.112)), 0.028, 0.019, mat_tip=2)
    add_folded_neck(Vector((0, -0.08, 0.01)), Vector((0, -0.158, 0.115)), Vector((0, -0.210, 0.172)), 0.026, 0.015, mat_tip=0)

    center = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=-center)
    return bm, ["Mat_XuanPaper", "Mat_SilkBrocade", "Mat_Cinnabar"], False, False


def create_bamboo_stick_v2():
    """Song bamboo counting rod (length 0.65m) with golden bamboo nodes & crimson cinnabar tally ring."""
    bm = bmesh.new()
    # (x, scale, band_mat_after)
    stations = [
        (-0.325, 0.74, 1), (-0.310, 0.96, 0),
        (-0.145, 0.98, 1), (-0.122, 1.18, 1), (-0.110, 1.01, 1), (-0.098, 1.16, 0), (-0.075, 0.98, 0),
        (-0.024, 0.99, 2), ( 0.024, 0.99, 0),  # central crimson cinnabar tally mark!
        ( 0.075, 0.98, 1), ( 0.098, 1.16, 1), ( 0.110, 1.01, 1), ( 0.122, 1.18, 0), ( 0.145, 0.98, 0),
        ( 0.310, 0.96, 1), ( 0.325, 0.74, 1),
    ]
    sides = 8
    rx, rz = 0.040, 0.031
    rings = []
    for x, s, _ in stations:
        rv = []
        for i in range(sides):
            ang = i * (2 * math.pi / sides) + math.pi / 8
            rv.append(bm.verts.new((x, math.cos(ang) * rx * s, math.sin(ang) * rz * s)))
        rings.append(rv)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        midx = stations[ri][2]
        for i in range(sides):
            ni = (i + 1) % sides
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.material_index = midx
    bm.faces.new(rings[0][::-1]).material_index = 1
    bm.faces.new(rings[-1]).material_index = 1
    return bm, ["Mat_Bamboo", "Mat_BambooGold", "Mat_Cinnabar"], True, True


def create_celadon_bead_v2():
    """Ru-ware sky-blue celadon prayer bead (dia 0.26m) with antique bronze filigree polar collars."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=0.13)
    for v in bm.verts:
        v.co.z *= 0.88
        r_xy = math.hypot(v.co.x, v.co.y)
        if r_xy < 0.045:
            indent = (1.0 - r_xy / 0.045) * 0.026
            v.co.z -= math.copysign(indent, v.co.z)
    for f in bm.faces:
        # Polar filigree bronze bead-cap rings around top & bottom cord holes
        cz = abs(f.calc_center_median().z)
        f.material_index = 1 if cz > 0.092 else 0
    return bm, ["Mat_Celadon", "Mat_AncientBronze"], True, False


def create_magnet_shard_v2():
    """Chiseled dark lodestone paperweight ore with glowing azure-blue magnetic crystal veins."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.145)
    rng = random.Random(42)
    for v in bm.verts:
        v.co.x *= 1.06 + rng.uniform(-0.14, 0.18)
        v.co.y *= 0.88 + rng.uniform(-0.14, 0.16)
        v.co.z *= 0.68 + rng.uniform(-0.12, 0.14)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.008, segments=1, affect="EDGES", clamp_overlap=True)
    for f in bm.faces:
        f.material_index = 0

    # Protruding glowing azure magnetic crystal prisms along rock clefts
    for loc, rot, sc in [
        ((0.04, 0.03, 0.06), (0.4, 0.2, 0.5), (0.11, 0.042, 0.045)),
        ((-0.05, -0.02, 0.05), (-0.3, 0.5, -0.2), (0.09, 0.038, 0.042)),
        ((0.01, -0.04, -0.05), (0.2, -0.4, 0.7), (0.10, 0.036, 0.038)),
    ]:
        add_box_to_bm(bm, sc, loc, rot=rot, bevel=0.004, mat_idx=1)

    center = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=-center)
    return bm, ["Mat_Lodestone", "Mat_LodestoneVein"], False, False


def build_all_props():
    specs = [
        ("prop_coin",         "Prop_Coin",         create_coin_v2,         3.0),
        ("prop_cinnabar",     "Prop_Cinnabar",     create_cinnabar_v2,     3.2),
        ("prop_paper_crane",  "Prop_PaperCrane",   create_paper_crane_v2,  2.8),
        ("prop_bamboo_stick", "Prop_BambooStick",  create_bamboo_stick_v2, 2.5),
        ("prop_celadon_bead", "Prop_CeladonBead",  create_celadon_bead_v2, 3.0),
        ("prop_magnet_shard", "Prop_MagnetShard",  create_magnet_shard_v2, 3.0),
    ]
    for fname, obj_name, fn, uvs in specs:
        mats = reset_scene_with_materials()
        bm, mat_names, sm, wn = fn()
        finalize_multi_mesh(obj_name, bm, [mats[m] for m in mat_names], smooth=sm, weighted_normal=wn, uv_scale=uvs)
        save_blend(f"{fname}.blend")


def build_switchable_mounts():
    """
    3 extra switchable rolling mounts (R = 0.50m) inspired by xQc Rolly [1-5] vehicle switching:
    [2] hero_mount_gold_ink: Gilded Huizhou Imperial Ink Wheel (sheds glittering gold-leaf flakes)
    [3] hero_mount_sesame_cake: Song Scholar's Osmanthus Sesame Pastry Ball (sheds physical pastry & sesame crumbs!)
    [4] hero_mount_celadon_globe: Ru-Ware Celadon Filigree Rolling Globe (high-speed drift carve)
    """
    # --- [2] hero_mount_gold_ink (<= 1,400 tris) ---
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=0.492)
    for v in bm.verts:
        # Subtle sculpted wheel-tread flutes & imperial ink-cake facets
        ang = math.atan2(v.co.z, v.co.y)
        flute = 0.010 * math.cos(ang * 12.0) * (1.0 - min(1.0, abs(v.co.x) / 0.45))
        v.co *= 1.0 + flute
    for f in bm.faces:
        c = f.calc_center_median()
        # Raised gilded equatorial & twin tread bands!
        if abs(c.x) < 0.085 or (0.26 < abs(c.x) < 0.34):
            f.material_index = 1
        else:
            f.material_index = 0
    # 8 embossed gilded dragon-seal studs around the rolling rim
    for i in range(8):
        a = i * (2 * math.pi / 8)
        add_box_to_bm(
            bm,
            (0.14, 0.075, 0.075),
            (0.0, math.cos(a) * 0.482, math.sin(a) * 0.482),
            rot=(a, 0, 0),
            bevel=0.01,
            mat_idx=2,
        )
    finalize_multi_mesh(
        "Hero_MountGoldInk",
        bm,
        [mats["Mat_InkWet"], mats["Mat_AncientBronze"], mats["Mat_GoldEmber"]],
        smooth=True,
        weighted_normal=True,
        uv_scale=1.5,
    )
    save_blend("hero_mount_gold_ink.blend")

    # --- [3] hero_mount_sesame_cake (Song Scholar's Donut/Pastry homage! <= 1,450 tris) ---
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.488)
    for v in bm.verts:
        p = v.co.normalized()
        puff = 0.012 * math.sin(p.x * 8.0) * math.cos(p.y * 8.0 + p.z * 6.0)
        v.co = p * (0.488 + puff)
    for f in bm.faces:
        c = f.calc_center_median()
        # Creamy sugar-frosting cap swirls on +/-X flanks & cinnabar osmanthus red dot
        if abs(c.x) > 0.39 and (c.y * c.y + c.z * c.z) < 0.045:
            f.material_index = 2  # festive cinnabar pastry stamp!
        elif abs(c.x) > 0.25 + 0.05 * math.sin(math.atan2(c.z, c.y) * 5.0):
            f.material_index = 1  # pale sweet glaze
        else:
            f.material_index = 0  # warm golden-baked sesame crust

    # 36 physical 3D toasted white sesame & osmanthus sprinkle seeds on the crust!
    rng = random.Random(108)
    for i in range(36):
        theta = i * 2.399963  # golden-angle spiral distribution
        u = -0.86 + (i / 35.0) * 1.72
        r_ring = math.sqrt(max(0.0, 1.0 - u * u))
        n = Vector((u, math.cos(theta) * r_ring, math.sin(theta) * r_ring)).normalized()
        pos = n * 0.492
        rot = (rng.uniform(0, 3.14), rng.uniform(0, 3.14), rng.uniform(0, 3.14))
        add_box_to_bm(bm, (0.048, 0.024, 0.020), pos, rot=rot, mat_idx=1 if i % 4 != 0 else 2)

    finalize_multi_mesh(
        "Hero_MountSesameCake",
        bm,
        [mats["Mat_PaperKraft"], mats["Mat_XuanPaper"], mats["Mat_Cinnabar"]],
        smooth=True,
        weighted_normal=False,
        uv_scale=1.8,
    )
    save_blend("hero_mount_sesame_cake.blend")

    # --- [4] hero_mount_celadon_globe (Ru-Ware Celadon Filigree Rolling Globe, <= 1,400 tris) ---
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=0.494)
    for f in bm.faces:
        c = f.calc_center_median()
        on_band = abs(c.x) < 0.055 or abs(c.y) < 0.055 or abs(c.z) < 0.055
        f.material_index = 1 if on_band else 0
    # 6 carved White Jade cabochon bosses at the 6 cardinal poles
    for px, py, pz in [(0.49, 0, 0), (-0.49, 0, 0), (0, 0.49, 0), (0, -0.49, 0), (0, 0, 0.49), (0, 0, -0.49)]:
        add_box_to_bm(bm, (0.09, 0.09, 0.09), (px, py, pz), bevel=0.018, mat_idx=2)

    finalize_multi_mesh(
        "Hero_MountCeladonGlobe",
        bm,
        [mats["Mat_Celadon"], mats["Mat_AncientBronze"], mats["Mat_WhiteJade"]],
        smooth=True,
        weighted_normal=True,
        uv_scale=1.6,
    )
    save_blend("hero_mount_celadon_globe.blend")


if __name__ == "__main__":
    build_hero_ink_ball()
    build_hero_paper_cat()
    build_switchable_mounts()
    build_all_props()
    print("[STAGE3-A v3] Upgraded Articulated Hero Cat, 4 Switchable Mounts & 6 Sticky Props complete.")
