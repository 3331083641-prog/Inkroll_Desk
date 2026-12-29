"""
build_hero_and_props.py — Blender 5.2.2 Museum-Grade Sculpted Hero, Mounts & 6 Sticky Props (v5)
Strictly loads shared 1024px PBR materials from assets/blender_source/materials_library.blend.
Preserves exact gameplay scales (R=0.50m ink ball, sole Z=0.0m paper cat), origins, and exact
PaperCatController node names (`Cat_Body/Head/Tail/Scarf/ArmL/ArmR/FootL/FootR`).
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


def loft_faceted_tube(bm, stations, sides=6, mat_idx=0, cap_start=True, cap_end=True):
    """
    Lofts a crisp origami-faceted tube along stations = [(Vector, rx, ry, twist_deg, crease_ratio), ...].
    Produces clean triangulated origami fold ridges!
    """
    rings = []
    for idx, st in enumerate(stations):
        pt, rx, ry, twist_deg, crease = st
        # Compute local tangent along spine
        if idx == 0:
            tang = (stations[1][0] - pt).normalized()
        elif idx == len(stations) - 1:
            tang = (pt - stations[idx - 1][0]).normalized()
        else:
            tang = (stations[idx + 1][0] - stations[idx - 1][0]).normalized()
        ref = Vector((1, 0, 0)) if abs(tang.x) < 0.85 else Vector((0, 0, 1))
        side_v = tang.cross(ref).normalized()
        up_v = side_v.cross(tang).normalized()
        # Keep right-handed consistent X-oriented frame
        if side_v.x < 0 and abs(tang.x) < 0.85:
            side_v = -side_v
            up_v = -up_v
        rv = []
        tw = math.radians(twist_deg)
        for i in range(sides):
            ang = i * (2.0 * math.pi / sides) + tw
            k = crease if (i % 2 == 0) else (2.0 - crease)
            p = pt + side_v * (math.cos(ang) * rx * k) + up_v * (math.sin(ang) * ry * k)
            rv.append(bm.verts.new(p))
        rings.append(rv)

    for r_i in range(len(rings) - 1):
        r0, r1 = rings[r_i], rings[r_i + 1]
        for i in range(sides):
            ni = (i + 1) % sides
            # Diagonal origami triangulation alternating per ring for museum paper facets!
            if (r_i + i) % 2 == 0:
                f1 = bm.faces.new((r0[i], r0[ni], r1[ni]))
                f2 = bm.faces.new((r0[i], r1[ni], r1[i]))
            else:
                f1 = bm.faces.new((r0[i], r0[ni], r1[i]))
                f2 = bm.faces.new((r0[ni], r1[ni], r1[i]))
            f1.material_index = mat_idx
            f2.material_index = mat_idx

    if cap_start:
        f0 = bm.faces.new(rings[0][::-1])
        f0.material_index = mat_idx
    if cap_end:
        f1 = bm.faces.new(rings[-1])
        f1.material_index = mat_idx
    return rings


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[BUILD v5] Saved {path}")


# ---------------------------------------------------------------------------
# 1. HERO INK BALL (R = 0.50m, 1,840 tris hand-kneaded glossy wet pine-soot lacquer!)
#    Matches v4_title_keyart_ref.png rich hammered glossy black ink sphere!
# ---------------------------------------------------------------------------
def build_hero_ink_ball():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    # 40x24 UV sphere -> strictly 1,840 tris (right in the 1,600-2,000 tris v5 spec!)
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=0.50)
    for v in bm.verts:
        p = v.co.normalized()
        # Multi-frequency organic hand-kneaded pine-soot clay undulations (strictly ~0.50m R!)
        broad = math.sin(p.x * 4.5 + p.y * 3.8 + p.z * 2.7) * math.cos(p.z * 4.1 - p.x * 3.2)
        thumb = math.cos(p.y * 9.2 - p.z * 7.8) * math.sin(p.x * 8.4 + p.z * 5.2)
        hammer = math.sin(p.x * 15.5 - p.y * 13.5) * math.cos(p.z * 14.5 + p.y * 10.8)
        disp = 0.0105 * broad + 0.0062 * thumb + 0.0028 * hammer
        v.co = p * (0.50 + disp)
    finalize_mesh("Hero_InkBall", bm, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=1.65)
    save_blend("hero_ink_ball.blend")


# ---------------------------------------------------------------------------
# 2. HERO PAPER CAT (v5 Museum-Grade Origami Sculpture matching v4_title_keyart_ref.png!)
#    Origin at hind paw soles (0,0,0), total height ~0.73m, faces +Y in Blender (+Z in Three.js after PI rot).
#    Preserves ALL exact PaperCatController node names:
#    `Cat_Body`, `Cat_Head`, `Cat_Tail`, `Cat_Scarf`, `Cat_ArmL`, `Cat_ArmR`, `Cat_FootL`, `Cat_FootR`!
# ---------------------------------------------------------------------------
def build_origami_foreleg(name, side, mats, poised_step=False):
    """Slender diamond-faceted origami front leg pivoted at shoulder (0,0,0), poised gracefully downward."""
    bm = bmesh.new()
    if poised_step:
        # Graceful slightly raised feline stepping paw matching v4_title_keyart_ref.png!
        stations = [
            (Vector((0.0,           0.000,  0.012)), 0.044, 0.056, 45.0, 1.12),
            (Vector((side * 0.014,  0.042, -0.054)), 0.036, 0.044, 45.0, 1.14),
            (Vector((side * 0.014,  0.088, -0.108)), 0.028, 0.032, 45.0, 1.14),
            (Vector((side * 0.010,  0.108, -0.168)), 0.022, 0.026, 45.0, 1.12),
            (Vector((side * 0.008,  0.088, -0.204)), 0.026, 0.032, 45.0, 1.08),
        ]
    else:
        # Planted dainty origami foreleg resting cleanly near the sphere crown (world Z ~ 0.004)
        stations = [
            (Vector((0.0,           0.000,  0.012)), 0.044, 0.056, 45.0, 1.12),
            (Vector((side * 0.012,  0.018, -0.056)), 0.036, 0.044, 45.0, 1.14),
            (Vector((side * 0.010,  0.008, -0.132)), 0.028, 0.032, 45.0, 1.14),
            (Vector((side * 0.006,  0.018, -0.206)), 0.022, 0.026, 45.0, 1.12),
            (Vector((side * 0.006,  0.034, -0.248)), 0.026, 0.034, 45.0, 1.08),
        ]
    # Build crisp 6-sided faceted origami leg
    rings = []
    for pt, rx, ry, tw_deg, crease in stations:
        rv = []
        tw = math.radians(tw_deg)
        for i in range(6):
            ang = i * (2.0 * math.pi / 6.0) + tw
            k = crease if (i % 2 == 0) else (2.0 - crease)
            rv.append(bm.verts.new(pt + Vector((math.cos(ang) * rx * k, math.sin(ang) * ry * k, 0.0))))
        rings.append(rv)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(6):
            ni = (i + 1) % 6
            if (ri + i) % 2 == 0:
                bm.faces.new((r0[i], r0[ni], r1[ni]))
                bm.faces.new((r0[i], r1[ni], r1[i]))
            else:
                bm.faces.new((r0[i], r0[ni], r1[i]))
                bm.faces.new((r0[ni], r1[ni], r1[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])

    # Crisp folded origami shoulder-blade facet flap
    p_top = Vector((-side * 0.014, 0.005, 0.032))
    p_frt = Vector(( side * 0.038, 0.048, -0.025))
    p_bck = Vector(( side * 0.036, -0.042, -0.028))
    p_low = Vector(( side * 0.024, 0.010, -0.092))
    vt, vf, vb, vl = bm.verts.new(p_top), bm.verts.new(p_frt), bm.verts.new(p_bck), bm.verts.new(p_low)
    v_in = bm.verts.new(Vector((-side * 0.018, 0.004, -0.035)))
    for tri in [(vt, vf, vl), (vt, vl, vb), (vt, vb, v_in), (vt, v_in, vf), (vf, v_in, vl), (vb, vl, v_in)]:
        bm.faces.new(tri)

    return finalize_mesh(name, bm, mats.get("Mat_PaperOrigami", mats["Mat_XuanPaper"]), smooth=False, uv_scale=2.6)


def build_origami_hindleg(name, side, hip_z, mats):
    """Sculpted feline origami hind leg pivoted at hip (0,0,0), paw sole strictly grounded at local z = -hip_z."""
    bm = bmesh.new()
    stations = [
        (Vector((0.0,           0.012,  0.018)), 0.052, 0.072, 30.0, 1.14),  # angular origami thigh top
        (Vector((side * 0.014,  0.024, -0.056)), 0.044, 0.064, 30.0, 1.15),  # wide folded haunch diamond
        (Vector((side * 0.010, -0.038, -0.128)), 0.030, 0.040, 30.0, 1.14),  # crisp feline hock joint (rear bend!)
        (Vector((side * 0.006, -0.010, -0.198)), 0.023, 0.028, 30.0, 1.12),  # tapered faceted shin
        (Vector((side * 0.006,  0.024, -hip_z)), 0.027, 0.036, 30.0, 1.08),  # grounded dainty folded paw sole!
    ]
    rings = []
    for pt, rx, ry, tw_deg, crease in stations:
        rv = []
        tw = math.radians(tw_deg)
        for i in range(6):
            ang = i * (2.0 * math.pi / 6.0) + tw
            k = crease if (i % 2 == 0) else (2.0 - crease)
            rv.append(bm.verts.new(pt + Vector((math.cos(ang) * rx * k, math.sin(ang) * ry * k, 0.0))))
        rings.append(rv)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(6):
            ni = (i + 1) % 6
            if (ri + i) % 2 == 0:
                bm.faces.new((r0[i], r0[ni], r1[ni]))
                bm.faces.new((r0[i], r1[ni], r1[i]))
            else:
                bm.faces.new((r0[i], r0[ni], r1[i]))
                bm.faces.new((r0[ni], r1[ni], r1[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return finalize_mesh(name, bm, mats.get("Mat_PaperOrigami", mats["Mat_XuanPaper"]), smooth=False, uv_scale=2.6)


def build_hero_paper_cat():
    mats = reset_scene_with_materials()
    root = bpy.data.objects.new("CatRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # --- A. Cat_Body (Sleek museum origami feline torso with layered chest diamond & angular spine!) ---
    bm_body = bmesh.new()
    # (y, z_center, rx, rz, spine_peak_z, belly_tuck_z)
    body_stations = [
        (-0.215, 0.258, 0.044, 0.042, 0.014, 0.000),  # rump tail-socket apex
        (-0.155, 0.256, 0.112, 0.098, 0.022, -0.008), # folded pelvic haunches
        (-0.075, 0.252, 0.118, 0.104, 0.020, -0.010), # sleek midsection
        ( 0.010, 0.264, 0.104, 0.096, 0.018,  0.006), # tucked feline waist
        ( 0.092, 0.288, 0.122, 0.112, 0.024, -0.018), # proud broad origami chest
        ( 0.145, 0.326, 0.104, 0.100, 0.018, -0.014), # arched upper chest / collar base
        ( 0.168, 0.370, 0.068, 0.068, 0.008,  0.000), # slender origami neck
    ]
    sides = 8
    rings = []
    for y, zc, rx, rz, sp_z, bt_z in body_stations:
        rv = []
        for i in range(sides):
            ang = i * (2.0 * math.pi / sides)
            # Crisp diamond crease profile: sharp ridge at top (i=2), sides (i=0,4), sternum (i=6)!
            ca, sa = math.cos(ang), math.sin(ang)
            k = 1.12 if (i % 2 == 0) else 0.90
            x = ca * rx * k
            z = zc + sa * rz * k
            if i == 2:
                z += sp_z
            elif i == 6:
                z += bt_z
            rv.append(bm_body.verts.new((x, y, z)))
        rings.append(rv)

    for r_idx in range(len(rings) - 1):
        r0, r1 = rings[r_idx], rings[r_idx + 1]
        for i in range(sides):
            ni = (i + 1) % sides
            if (r_idx + i) % 2 == 0:
                bm_body.faces.new((r0[i], r1[i], r1[ni]))
                bm_body.faces.new((r0[i], r1[ni], r0[ni]))
            else:
                bm_body.faces.new((r0[i], r1[i], r0[ni]))
                bm_body.faces.new((r0[ni], r1[i], r1[ni]))
    bm_body.faces.new(rings[0][::-1])
    bm_body.faces.new(rings[-1])

    # Crisp sculpted folded diamond origami chest breastplate (matches v4_title_keyart_ref!)
    c_top = bm_body.verts.new((0.0, 0.162, 0.355))
    c_mid = bm_body.verts.new((0.0, 0.214, 0.268))
    c_bot = bm_body.verts.new((0.0, 0.135, 0.188))
    c_l   = bm_body.verts.new((-0.098, 0.150, 0.278))
    c_r   = bm_body.verts.new(( 0.098, 0.150, 0.278))
    c_in  = bm_body.verts.new((0.0, 0.105, 0.272))
    for tri in [(c_top, c_l, c_mid), (c_top, c_mid, c_r), (c_mid, c_l, c_bot), (c_mid, c_bot, c_r),
                (c_top, c_in, c_l), (c_top, c_r, c_in), (c_bot, c_l, c_in), (c_bot, c_in, c_r)]:
        bm_body.faces.new(tri)

    # Layered triangular origami flank folds on both sides for unmistakable paper-craft shadow lines!
    for sx in (-1.0, 1.0):
        fl_f = bm_body.verts.new((sx * 0.118,  0.075, 0.285))
        fl_b = bm_body.verts.new((sx * 0.128, -0.118, 0.258))
        fl_t = bm_body.verts.new((sx * 0.082, -0.025, 0.352))
        fl_d = bm_body.verts.new((sx * 0.104, -0.028, 0.198))
        fl_in = bm_body.verts.new((sx * 0.068, -0.022, 0.272))
        if sx > 0:
            tris = [(fl_t, fl_b, fl_f), (fl_f, fl_b, fl_d), (fl_t, fl_f, fl_in), (fl_t, fl_in, fl_b), (fl_d, fl_b, fl_in), (fl_d, fl_in, fl_f)]
        else:
            tris = [(fl_t, fl_f, fl_b), (fl_f, fl_d, fl_b), (fl_t, fl_in, fl_f), (fl_t, fl_b, fl_in), (fl_d, fl_in, fl_b), (fl_d, fl_f, fl_in)]
        for t in tris:
            bm_body.faces.new(t)

    body_obj = finalize_mesh("Cat_Body", bm_body, mats.get("Mat_PaperOrigami", mats["Mat_XuanPaper"]), smooth=False, uv_scale=2.2)
    body_obj.parent = root

    # --- A2. Cat_ArmL & Cat_ArmR (Slender faceted origami forelegs pivoted at shoulders) ---
    # ArmR poised in a graceful lifted feline step (visible on right side of v4_title_keyart_ref!)
    for side, suffix, poised in [(-1.0, "L", False), (1.0, "R", True)]:
        arm_obj = build_origami_foreleg(f"Cat_Arm{suffix}", side, mats, poised_step=poised)
        arm_obj.location = (side * 0.090, 0.118, 0.252)
        arm_obj.parent = root

    # --- A3. Cat_FootL & Cat_FootR (Sculpted faceted origami hind legs grounded strictly at Z = 0.0!) ---
    hip_z = 0.248
    for side, suffix in [(-1.0, "L"), (1.0, "R")]:
        foot_obj = build_origami_hindleg(f"Cat_Foot{suffix}", side, hip_z, mats)
        foot_obj.location = (side * 0.092, -0.115, hip_z)
        foot_obj.parent = root

    # --- B. Cat_Head (Bespoke Museum Origami Feline Head matching v4_title_keyart_ref.png!) ---
    # Built from exact architectural folded vertices: wide diamond cheeks, recessed eye sockets,
    # crisp triangular forehead-to-nose bridge, delicate folded chin, razor-sharp recessed inner ears!
    bm_head = bmesh.new()

    # Exact symmetric origami vertex coordinates in head-local space (neck socket at (0,0,0), nose +Y, crown +Z)
    v_crown   = bm_head.verts.new(( 0.000, -0.010, 0.228))
    v_brow    = bm_head.verts.new(( 0.000,  0.118, 0.194))
    v_bridge  = bm_head.verts.new(( 0.000,  0.156, 0.126))
    v_nose    = bm_head.verts.new(( 0.000,  0.184, 0.088))
    v_chin    = bm_head.verts.new(( 0.000,  0.132, 0.032))
    v_throat  = bm_head.verts.new(( 0.000,  0.025, 0.012))
    v_nape    = bm_head.verts.new(( 0.000, -0.112, 0.055))
    v_occip   = bm_head.verts.new(( 0.000, -0.126, 0.158))

    # Mirrored lateral origami facets (left = -1, right = +1)
    side_v = {}
    for s in (-1, 1):
        side_v[s] = {
            "temple":  bm_head.verts.new((s * 0.098,  0.055, 0.202)),
            "eye_in":  bm_head.verts.new((s * 0.044,  0.128, 0.134)),  # subtly recessed origami eye fold!
            "eye_out": bm_head.verts.new((s * 0.108,  0.098, 0.146)),
            "cheek":   bm_head.verts.new((s * 0.152,  0.048, 0.098)),  # iconic wide diamond cheek flare!
            "muzzle":  bm_head.verts.new((s * 0.068,  0.142, 0.072)),
            "jaw":     bm_head.verts.new((s * 0.094,  0.038, 0.036)),
            "back_hi": bm_head.verts.new((s * 0.108, -0.065, 0.168)),
            "back_lo": bm_head.verts.new((s * 0.092, -0.068, 0.068)),
        }

    def add_tri_s(s, a, b, c, mat_idx=0):
        f = bm_head.faces.new((a, b, c) if s > 0 else (a, c, b))
        f.material_index = mat_idx
        return f

    for s in (-1, 1):
        sv = side_v[s]
        # Forehead & crown origami diamond planes
        add_tri_s(s, v_crown, v_brow, sv["temple"])
        add_tri_s(s, v_crown, sv["temple"], sv["back_hi"])
        add_tri_s(s, v_crown, sv["back_hi"], v_occip)
        # Upper face & subtly recessed sculptural origami eye planes (pure origami facet lighting!)
        add_tri_s(s, v_brow, v_bridge, sv["eye_in"])
        add_tri_s(s, v_brow, sv["eye_in"], sv["temple"])
        add_tri_s(s, sv["temple"], sv["eye_in"], sv["eye_out"], mat_idx=0)
        add_tri_s(s, sv["eye_in"], sv["muzzle"], sv["eye_out"], mat_idx=0)
        # Nose bridge, muzzle & wide diamond cheek planes
        add_tri_s(s, v_bridge, v_nose, sv["muzzle"])
        add_tri_s(s, v_bridge, sv["muzzle"], sv["eye_in"])
        add_tri_s(s, sv["eye_out"], sv["muzzle"], sv["cheek"])
        add_tri_s(s, sv["temple"], sv["eye_out"], sv["cheek"])
        add_tri_s(s, sv["temple"], sv["cheek"], sv["back_hi"])
        # Chin, lower jaw & throat origami planes
        add_tri_s(s, v_nose, v_chin, sv["muzzle"])
        add_tri_s(s, sv["muzzle"], v_chin, sv["jaw"])
        add_tri_s(s, sv["muzzle"], sv["jaw"], sv["cheek"])
        add_tri_s(s, v_chin, v_throat, sv["jaw"])
        # Back of skull & nape closure
        add_tri_s(s, sv["cheek"], sv["jaw"], sv["back_lo"])
        add_tri_s(s, sv["cheek"], sv["back_lo"], sv["back_hi"])
        add_tri_s(s, sv["back_hi"], sv["back_lo"], v_occip)
        add_tri_s(s, v_occip, sv["back_lo"], v_nape)
        add_tri_s(s, sv["jaw"], v_throat, v_nape)
        add_tri_s(s, sv["jaw"], v_nape, sv["back_lo"])

        # Razor-sharp tall pointed origami ears with double-beveled paper wall & deep recessed inner ear pocket!
        e_in   = bm_head.verts.new((s * 0.044,  0.032, 0.214))
        e_out  = bm_head.verts.new((s * 0.130,  0.018, 0.186))
        e_back = bm_head.verts.new((s * 0.090, -0.068, 0.186))
        e_tip  = bm_head.verts.new((s * 0.124,  0.038, 0.352))
        # Inner recessed paper pocket vertices
        e_pin  = bm_head.verts.new((s * 0.062,  0.042, 0.214))
        e_pout = bm_head.verts.new((s * 0.114,  0.030, 0.198))
        e_pdep = bm_head.verts.new((s * 0.092,  0.008, 0.236))

        add_tri_s(s, e_in, e_tip, e_back, 0)
        add_tri_s(s, e_back, e_tip, e_out, 0)
        add_tri_s(s, e_out, e_tip, e_pout, 0)
        add_tri_s(s, e_pin, e_tip, e_in, 0)
        add_tri_s(s, e_in, e_back, e_out, 0)
        add_tri_s(s, e_in, e_out, e_pout, 0)
        add_tri_s(s, e_in, e_pout, e_pin, 0)
        # Recessed shaded inner-ear origami triangles (mat_idx=1 warm ivory crease!)
        add_tri_s(s, e_pout, e_tip, e_pdep, 1)
        add_tri_s(s, e_pdep, e_tip, e_pin, 1)
        add_tri_s(s, e_pout, e_pdep, e_pin, 1)

    head_obj = finalize_multi_mesh(
        "Cat_Head",
        bm_head,
        [mats.get("Mat_PaperOrigami", mats["Mat_XuanPaper"]), mats["Mat_CatInnerEar"]],
        smooth=False,
        uv_scale=2.8,
    )
    head_obj.location = (0.0, 0.155, 0.365)
    head_obj.parent = root

    # --- C. Cat_Tail (Graceful 10-segment high-swept faceted origami feline tail matching keyart!) ---
    bm_tail = bmesh.new()
    tail_stations = [
        (Vector((0.0,  0.000, 0.000)), 0.034, 0.034, 45.0, 1.14),
        (Vector((0.0, -0.055, 0.025)), 0.032, 0.032, 45.0, 1.14),
        (Vector((0.0, -0.115, 0.068)), 0.030, 0.030, 45.0, 1.14),
        (Vector((0.0, -0.168, 0.130)), 0.028, 0.028, 45.0, 1.15),
        (Vector((0.0, -0.205, 0.205)), 0.026, 0.026, 45.0, 1.15),
        (Vector((0.0, -0.218, 0.285)), 0.024, 0.024, 45.0, 1.14),
        (Vector((0.0, -0.202, 0.358)), 0.021, 0.021, 45.0, 1.12),
        (Vector((0.0, -0.166, 0.415)), 0.017, 0.017, 45.0, 1.10),
        (Vector((0.0, -0.130, 0.448)), 0.008, 0.008, 45.0, 1.05),
    ]
    loft_faceted_tube(bm_tail, tail_stations, sides=6, mat_idx=0, cap_start=True, cap_end=True)
    tail_obj = finalize_mesh("Cat_Tail", bm_tail, mats.get("Mat_PaperOrigami", mats["Mat_XuanPaper"]), smooth=False, uv_scale=3.0)
    tail_obj.location = (0.0, -0.210, 0.265)
    tail_obj.parent = root

    # --- D. Cat_Scarf (Museum Sculpted Deep Crimson #B92A22 Silk Wrap & Billowing Ribbons matching keyart!) ---
    bm_scarf = bmesh.new()
    # Sleek, pleated folded crimson silk neckerchief with crisp V-front fold (no puffy donut bulk!)
    c_segs = 18
    for layer_i, (r_in, r_out, z_off, h_half, v_drop) in enumerate([
        (0.066, 0.096,  0.008, 0.026, -0.024),
        (0.070, 0.104, -0.016, 0.022, -0.048),
    ]):
        bi, bo, ti, to = [], [], [], []
        for i in range(c_segs):
            ang = i * (2.0 * math.pi / c_segs)
            ca, sa = math.cos(ang), math.sin(ang)
            front_f = max(0.0, sa) ** 1.4
            dip = v_drop * front_f + 0.008 * max(0.0, -sa)
            pleat = 0.005 * math.sin(ang * 7.0 + layer_i * 1.5)
            bi.append(bm_scarf.verts.new((ca * r_in, sa * r_in, z_off - h_half + dip)))
            bo.append(bm_scarf.verts.new((ca * (r_out + pleat), sa * (r_out + pleat), z_off - h_half + dip - 0.004)))
            ti.append(bm_scarf.verts.new((ca * r_in, sa * r_in, z_off + h_half + dip)))
            to.append(bm_scarf.verts.new((ca * (r_out + pleat), sa * (r_out + pleat), z_off + h_half + dip + 0.004)))
        for i in range(c_segs):
            ni = (i + 1) % c_segs
            bm_scarf.faces.new((bo[i], bo[ni], to[ni], to[i]))
            bm_scarf.faces.new((to[i], to[ni], ti[ni], ti[i]))
            bm_scarf.faces.new((ti[i], ti[ni], bi[ni], bi[i]))
            bm_scarf.faces.new((bi[i], bi[ni], bo[ni], bo[i]))

    # Sculpted silk nape knot
    add_box_to_bm(bm_scarf, (0.056, 0.048, 0.044), (0.010, -0.098, 0.004), rot=(0.25, 0.18, 0.22), bevel=0.011, mat_idx=0)

    def add_billowing_ribbon(pts_with_twist, base_w=0.064, thick=0.011):
        """Sweeps a graceful curving silk scarf ribbon with organic wave twist & tapered swallowtail tip."""
        sections = []
        n = len(pts_with_twist)
        for idx, (pt, twist_rad, w_scale) in enumerate(pts_with_twist):
            if idx == 0:
                tang = (pts_with_twist[1][0] - pt).normalized()
            elif idx == n - 1:
                tang = (pt - pts_with_twist[idx - 1][0]).normalized()
            else:
                tang = (pts_with_twist[idx + 1][0] - pts_with_twist[idx - 1][0]).normalized()
            up0 = Vector((0, 0, 1))
            right0 = tang.cross(up0).normalized()
            up1 = right0.cross(tang).normalized()
            ct, st = math.cos(twist_rad), math.sin(twist_rad)
            r_vec = right0 * ct + up1 * st
            n_vec = -right0 * st + up1 * ct
            w = base_w * w_scale
            t = thick * (0.75 + 0.25 * (1.0 - idx / max(1, n - 1)))
            v0 = bm_scarf.verts.new(pt - r_vec * (w * 0.5) - n_vec * (t * 0.5))
            v1 = bm_scarf.verts.new(pt + r_vec * (w * 0.5) - n_vec * (t * 0.5))
            v2 = bm_scarf.verts.new(pt + r_vec * (w * 0.5) + n_vec * (t * 0.5))
            v3 = bm_scarf.verts.new(pt - r_vec * (w * 0.5) + n_vec * (t * 0.5))
            sections.append((v0, v1, v2, v3))
        for k in range(n - 1):
            a, b = sections[k], sections[k + 1]
            for j in range(4):
                nj = (j + 1) % 4
                bm_scarf.faces.new((a[j], a[nj], b[nj], b[j]))
        bm_scarf.faces.new(sections[0][::-1])
        bm_scarf.faces.new(sections[-1])

    # Two dynamic crimson silk ribbons streaming backward & fluttering up like v4_title_keyart_ref.png!
    add_billowing_ribbon([
        (Vector((-0.012, -0.105,  0.018)),  0.15, 0.55),
        (Vector((-0.042, -0.175,  0.068)),  0.32, 0.92),
        (Vector((-0.068, -0.255,  0.115)),  0.18, 1.15),
        (Vector((-0.052, -0.345,  0.128)), -0.12, 1.18),
        (Vector((-0.088, -0.435,  0.165)), -0.28, 0.88),
        (Vector((-0.110, -0.508,  0.155)), -0.38, 0.24),
    ], base_w=0.072)
    add_billowing_ribbon([
        (Vector(( 0.022, -0.108,  0.002)), -0.18, 0.52),
        (Vector(( 0.068, -0.182,  0.028)), -0.34, 0.86),
        (Vector(( 0.112, -0.268,  0.018)), -0.15, 1.05),
        (Vector(( 0.145, -0.352,  0.046)),  0.16, 1.02),
        (Vector(( 0.172, -0.425,  0.032)),  0.32, 0.68),
        (Vector(( 0.188, -0.478,  0.016)),  0.40, 0.20),
    ], base_w=0.062)

    scarf_obj = finalize_mesh("Cat_Scarf", bm_scarf, mats["Mat_Cinnabar"], smooth=True, weighted_normal=True, uv_scale=3.0)
    scarf_obj.location = (0.0, 0.140, 0.352)
    scarf_obj.parent = root

    save_blend("hero_paper_cat.blend")


# ---------------------------------------------------------------------------
# 3. SIX STICKY STATIONERY PROPS (v5 Artisan Polish, strictly <= 800 Tris!)
# ---------------------------------------------------------------------------
def create_coin_v5():
    """Kaiyuan Tongbao (<=760 tris): 20-segment beveled patinated antique bronze rim, square hole collar & dual 4-char relief."""
    bm = bmesh.new()
    segs = 20
    r_out = 0.16
    r_rim = 0.126
    sq_out = 0.064
    sq_in = 0.044
    h_rim = 0.028
    h_field = 0.016

    def sq_pt(ang, half):
        c, s = math.cos(ang), math.sin(ang)
        m = max(abs(c), abs(s))
        return (c / m * half, s / m * half)

    loop_defs = [
        ("circle", r_out,        h_rim * 0.80, 0),
        ("circle", r_out * 0.94, h_rim,        0),
        ("circle", r_rim,        h_rim,        0),
        ("circle", r_rim * 0.94, h_field,      1),  # sunken verdigris patinated bronze field
        ("square", sq_out,       h_field,      0),
        ("square", sq_out * 0.92, h_rim * 0.95, 0),
        ("square", sq_in,        h_rim * 0.95, 0),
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

    # Crisp embossed relief calligraphic character strokes ("开·元·通·宝") on both faces
    for sz in (1.0, -1.0):
        for cx, cy, sx, sy in [
            (0,  0.095, 0.036, 0.010), (0,  0.084, 0.024, 0.018),
            (0, -0.095, 0.034, 0.010), (0, -0.084, 0.026, 0.018),
            ( 0.094, 0, 0.018, 0.032), (-0.094, 0, 0.018, 0.032),
        ]:
            add_box_to_bm(bm, (sx, sy, 0.010), (cx, cy, sz * (h_field + 0.004)), mat_idx=0)

    return bm, ["Mat_AncientBronze", "Mat_BronzePatina"], True, True


def create_cinnabar_v5():
    """Hand-pinched rich vermilion cinnabar seal-paste block with antique bronze embossed stamp rim."""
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

    for dx, dy, sx, sy in [
        (0, 0.072, 0.17, 0.016), (0, -0.072, 0.17, 0.016),
        (-0.077, 0, 0.016, 0.13), (0.077, 0, 0.016, 0.13),
        (0, 0, 0.068, 0.068),
    ]:
        add_box_to_bm(bm, (sx, sy, 0.014), (dx, dy, 0.102), mat_idx=1 if sx < 0.07 else 0)

    center = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=-center)
    return bm, ["Mat_Cinnabar", "Mat_AncientBronze"], True, True


def create_paper_crane_v5():
    """Crisp pleated museum origami Xuan paper crane with celadon-silk wingtips & vermilion beak."""
    bm = bmesh.new()
    v_top = bm.verts.new((0.0, 0.0, 0.074))
    v_bot = bm.verts.new((0.0, 0.0, -0.052))
    v_frt = bm.verts.new((0.0, 0.110, 0.008))
    v_bck = bm.verts.new((0.0, -0.110, 0.008))
    v_l   = bm.verts.new((-0.076, 0.0, 0.008))
    v_r   = bm.verts.new(( 0.076, 0.0, 0.008))
    for tri in [
        (v_top, v_frt, v_r), (v_top, v_r, v_bck), (v_top, v_bck, v_l), (v_top, v_l, v_frt),
        (v_bot, v_r, v_frt), (v_bot, v_bck, v_r), (v_bot, v_l, v_bck), (v_bot, v_frt, v_l),
    ]:
        f = bm.faces.new(tri)
        f.material_index = 0

    for s in (-1.0, 1.0):
        pts = [
            Vector((s * 0.052,  0.078, 0.014)),
            Vector((s * 0.052, -0.078, 0.014)),
            Vector((s * 0.142, -0.058, 0.076)),
            Vector((s * 0.214, -0.014, 0.134)),
            Vector((s * 0.142,  0.054, 0.088)),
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
        f_tip.material_index = 1
        for i in range(len(pts)):
            ni = (i + 1) % len(pts)
            fw = bm.faces.new((tv[i], bv[i], bv[ni], tv[ni]) if s > 0 else (tv[ni], bv[ni], bv[i], tv[i]))
            fw.material_index = 0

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


def create_bamboo_stick_v5():
    """Song aged bamboo counting rod (length 0.65m) with realistic nodes & crimson tally band."""
    bm = bmesh.new()
    stations = [
        (-0.325, 0.74, 1), (-0.310, 0.96, 0),
        (-0.145, 0.98, 1), (-0.122, 1.18, 1), (-0.110, 1.01, 1), (-0.098, 1.16, 0), (-0.075, 0.98, 0),
        (-0.024, 0.99, 2), ( 0.024, 0.99, 0),
        ( 0.075, 0.98, 1), ( 0.098, 1.16, 1), ( 0.110, 1.01, 1), ( 0.122, 1.18, 0), ( 0.145, 0.98, 0),
        ( 0.310, 0.96, 1), ( 0.325, 0.74, 1),
    ]
    sides = 10
    rx, rz = 0.040, 0.031
    rings = []
    for x, s, _ in stations:
        rv = []
        for i in range(sides):
            ang = i * (2 * math.pi / sides) + math.pi / 10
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


def create_celadon_bead_v5():
    """Ru-ware crackled celadon prayer bead (dia 0.26m) with antique bronze filigree polar caps."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=22, v_segments=14, radius=0.13)
    for v in bm.verts:
        v.co.z *= 0.88
        r_xy = math.hypot(v.co.x, v.co.y)
        if r_xy < 0.045:
            indent = (1.0 - r_xy / 0.045) * 0.026
            v.co.z -= math.copysign(indent, v.co.z)
    for f in bm.faces:
        cz = abs(f.calc_center_median().z)
        f.material_index = 1 if cz > 0.092 else 0
    return bm, ["Mat_Celadon", "Mat_AncientBronze"], True, False


def create_magnet_shard_v5():
    """Chiseled dark lodestone paperweight ore with glowing azure magnetic crystal prisms."""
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
        ("prop_coin",         "Prop_Coin",         create_coin_v5,         3.0),
        ("prop_cinnabar",     "Prop_Cinnabar",     create_cinnabar_v5,     3.2),
        ("prop_paper_crane",  "Prop_PaperCrane",   create_paper_crane_v5,  2.8),
        ("prop_bamboo_stick", "Prop_BambooStick",  create_bamboo_stick_v5, 2.5),
        ("prop_celadon_bead", "Prop_CeladonBead",  create_celadon_bead_v5, 3.0),
        ("prop_magnet_shard", "Prop_MagnetShard",  create_magnet_shard_v5, 3.0),
    ]
    for fname, obj_name, fn, uvs in specs:
        mats = reset_scene_with_materials()
        bm, mat_names, sm, wn = fn()
        finalize_multi_mesh(obj_name, bm, [mats[m] for m in mat_names], smooth=sm, weighted_normal=wn, uv_scale=uvs)
        save_blend(f"{fname}.blend")


def build_switchable_mounts():
    # --- [2] hero_mount_gold_ink (Gilded Huizhou Imperial Ink Wheel) ---
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=22, radius=0.494)
    for v in bm.verts:
        ang = math.atan2(v.co.z, v.co.y)
        flute = 0.011 * math.cos(ang * 12.0) * (1.0 - min(1.0, abs(v.co.x) / 0.45))
        v.co *= 1.0 + flute
    for f in bm.faces:
        c = f.calc_center_median()
        if abs(c.x) < 0.085 or (0.26 < abs(c.x) < 0.34):
            f.material_index = 1
        else:
            f.material_index = 0
    for i in range(8):
        a = i * (2 * math.pi / 8)
        add_box_to_bm(bm, (0.14, 0.075, 0.075), (0.0, math.cos(a) * 0.484, math.sin(a) * 0.484), rot=(a, 0, 0), bevel=0.012, mat_idx=2)
    finalize_multi_mesh("Hero_MountGoldInk", bm, [mats["Mat_InkWet"], mats["Mat_AncientBronze"], mats["Mat_GoldEmber"]],
                        smooth=True, weighted_normal=True, uv_scale=1.6)
    save_blend("hero_mount_gold_ink.blend")

    # --- [3] hero_mount_sesame_cake (Song Scholar's Osmanthus Sesame Pastry Ball) ---
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.488)
    for v in bm.verts:
        p = v.co.normalized()
        puff = 0.012 * math.sin(p.x * 8.0) * math.cos(p.y * 8.0 + p.z * 6.0)
        v.co = p * (0.488 + puff)
    for f in bm.faces:
        c = f.calc_center_median()
        if abs(c.x) > 0.39 and (c.y * c.y + c.z * c.z) < 0.045:
            f.material_index = 2
        elif abs(c.x) > 0.25 + 0.05 * math.sin(math.atan2(c.z, c.y) * 5.0):
            f.material_index = 1
        else:
            f.material_index = 0
    rng = random.Random(108)
    for i in range(42):
        theta = i * 2.399963
        u = -0.86 + (i / 41.0) * 1.72
        r_ring = math.sqrt(max(0.0, 1.0 - u * u))
        n = Vector((u, math.cos(theta) * r_ring, math.sin(theta) * r_ring)).normalized()
        pos = n * 0.492
        rot = (rng.uniform(0, 3.14), rng.uniform(0, 3.14), rng.uniform(0, 3.14))
        add_box_to_bm(bm, (0.048, 0.024, 0.020), pos, rot=rot, mat_idx=1 if i % 4 != 0 else 2)
    finalize_multi_mesh("Hero_MountSesameCake", bm, [mats["Mat_PaperKraft"], mats["Mat_XuanPaper"], mats["Mat_Cinnabar"]],
                        smooth=True, weighted_normal=False, uv_scale=1.8)
    save_blend("hero_mount_sesame_cake.blend")

    # --- [4] hero_mount_celadon_globe (Ru-Ware Celadon Filigree Rolling Globe) ---
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=22, radius=0.494)
    for f in bm.faces:
        c = f.calc_center_median()
        on_band = abs(c.x) < 0.055 or abs(c.y) < 0.055 or abs(c.z) < 0.055
        f.material_index = 1 if on_band else 0
    for px, py, pz in [(0.49, 0, 0), (-0.49, 0, 0), (0, 0.49, 0), (0, -0.49, 0), (0, 0, 0.49), (0, 0, -0.49)]:
        add_box_to_bm(bm, (0.09, 0.09, 0.09), (px, py, pz), bevel=0.018, mat_idx=2)
    finalize_multi_mesh("Hero_MountCeladonGlobe", bm, [mats["Mat_Celadon"], mats["Mat_AncientBronze"], mats["Mat_WhiteJade"]],
                        smooth=True, weighted_normal=True, uv_scale=1.6)
    save_blend("hero_mount_celadon_globe.blend")


if __name__ == "__main__":
    build_hero_ink_ball()
    build_hero_paper_cat()
    build_switchable_mounts()
    build_all_props()
    print("[STAGE3-A v5] Museum Origami Cat, Subdiv-4 Ink Ball, Mounts & 6 Sticky Props complete.")
