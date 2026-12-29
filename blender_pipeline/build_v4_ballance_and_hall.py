"""
build_v4_ballance_and_hall.py — Blender 5.2.2 Museum-Grade Ballance Obstacles & Grand Study Hall (v5 Upgrade)
Upgrades all 8 Ballance obstacles & Song-Ming Study Hall architectural centerpieces to close every visual gap vs
v4_grand_study_diorama.png, v4_title_keyart_ref.png & v4_ballance_obstacles_ortho.png:
  1. mech_seesaw_scale.blend       — (3.00 x 8.00 x 0.42 m), origin fulcrum (0,0,0), top deck Z=+0.12m (<=2,200 tris)
  2. mech_windmill_sweeper.blend   — (5.60 x 5.60 x 0.78 m), origin hub (0,0,0), R=2.80m, deep bronze hub + crimson tips (<=2,400 tris)
  3. mech_shuttle_raft.blend       — (3.40 x 3.60 x 0.88 m), origin top deck Z=0.00m, curved prow & Ming cloud reliefs (<=2,400 tris)
  4. mech_seal_piston.blend        — (2.80 x 2.80 x 3.20 m), origin center (0,0,0), veined white jade & riveted straps (<=2,400 tris)
  5. env_grand_screen.blend        — (16.0 x 1.80 x 12.0 m), origin Z=0, Song pierced medallion transom + cloud brackets (<=3,200 tris)
  6. env_arch_bridge.blend         — (4.20 x 9.00 x 2.00 m), 18 individual curved planks, twin arch ribs, lotus posts, pierced railings & cloud brackets (<=3,400 tris)
  7. env_curio_shelf.blend         — (9.60 x 2.20 x 11.0 m), beveled Huali/Rosewood Bogu-jia + Ming cloud brackets + curios (<=3,600 tris)
  8. env_pagoda_censer.blend       — (4.60 x 4.60 x 9.50 m), dark patinated bronze + verdigris, 3-tier upturned concave eaves, beast claws, pierced lattices & Mat_EmberCore (<=3,800 tris)
"""
import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler

ROOT = r"D:\Inkroll_Desk"
SRC_DIR = os.path.join(ROOT, "assets", "blender_source")
MAT_LIB = os.path.join(SRC_DIR, "materials_library.blend")


def reset_scene_with_materials():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(MAT_LIB, link=False) as (df, dt):
        dt.materials = list(df.materials)
    return {m.name: m for m in bpy.data.materials}


def get_mat(mats, name, fallback="Mat_Rosewood"):
    return mats.get(name, mats[fallback])


def apply_box_uv(bm, scale=0.6):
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


def finalize_mesh(name, bm, mat, smooth=True, weighted_normal=True, uv_scale=0.6):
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
    return obj


def make_box_bm(size, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, segments=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=size)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segments, affect="EDGES", clamp_overlap=True)
    if any(abs(a) > 1e-5 for a in rot):
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=center)
    return bm


def merge_bm(dst, src):
    me = bpy.data.meshes.new("_tmp_v5")
    src.to_mesh(me)
    src.free()
    dst.from_mesh(me)
    bpy.data.meshes.remove(me)


def add_lathe_to_bm(bm, profile_rz, segs=12, center=(0, 0, 0), rot=(0, 0, 0), fluting=0.0, flutes=8):
    tmp = bmesh.new()
    rings = []
    for r, z in profile_rz:
        rv = []
        for i in range(segs):
            ang = i * (2 * math.pi / segs)
            rf = r * (1.0 + fluting * math.cos(ang * flutes))
            rv.append(tmp.verts.new((math.cos(ang) * rf, math.sin(ang) * rf, z)))
        rings.append(rv)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            tmp.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    tmp.faces.new(rings[0][::-1])
    tmp.faces.new(rings[-1])
    if any(abs(a) > 1e-5 for a in rot):
        bmesh.ops.rotate(tmp, verts=tmp.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(tmp, verts=tmp.verts, vec=center)
    merge_bm(bm, tmp)


def add_ming_cloud_bracket(bm, corner_pos, dir_u, dir_v, width, height, thickness):
    """Curved Ming cloud-scroll corner spandrel bracket (卷云牙条)."""
    u = Vector(dir_u).normalized()
    v = Vector(dir_v).normalized()
    n = u.cross(v).normalized()
    c = Vector(corner_pos)
    pts_2d = [(0.0, 0.0), (1.0, 0.0), (0.98, 0.22), (0.76, 0.26), (0.60, 0.44), (0.36, 0.54), (0.26, 0.80), (0.0, 1.0)]
    tmp = bmesh.new()
    front, back = [], []
    for pu, pv in pts_2d:
        base_p = c + u * (pu * width) + v * (pv * height)
        front.append(tmp.verts.new(base_p + n * (thickness * 0.5)))
        back.append(tmp.verts.new(base_p - n * (thickness * 0.5)))
    tmp.faces.new(front)
    tmp.faces.new(back[::-1])
    m = len(pts_2d)
    for i in range(m):
        ni = (i + 1) % m
        tmp.faces.new((front[i], back[i], back[ni], front[ni]))
    bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
    merge_bm(bm, tmp)


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[BUILD v5] Saved {path}")


# ===========================================================================
# 1. MECH_SEESAW_SCALE — Carved Huali & Antique Bronze Balance Beam Plank (v5)
#    Exact: (3.00 x 8.00 x 0.42 m), origin (0,0,0), top deck Z=+0.12m (<=2,200 tris)
# ===========================================================================
def build_mech_seesaw_scale():
    mats = reset_scene_with_materials()

    bm_wood = bmesh.new()
    # Core plank with mitered longitudinal Huali deck slats
    merge_bm(bm_wood, make_box_bm((2.84, 7.56, 0.24), (0.0, 0.0, 0.0), bevel=0.025))
    # Underside tapered structural keel + Ming cloud spandrel ribs bracing the fulcrum
    merge_bm(bm_wood, make_box_bm((1.62, 4.40, 0.10), (0.0, 0.0, -0.17), bevel=0.018))
    for sx in (-1.22, 1.22):
        add_ming_cloud_bracket(bm_wood, (sx,  0.30, -0.11), (0,  1, 0), (0, 0, -1), 0.85, 0.10, 0.10)
        add_ming_cloud_bracket(bm_wood, (sx, -0.30, -0.11), (0, -1, 0), (0, 0, -1), 0.85, 0.10, 0.10)
    # Stepped split left/right tapered side guide curbs matching v4_ballance_obstacles_ortho TL!
    for sx in (-1.36, 1.36):
        for sy_sign in (-1.0, 1.0):
            merge_bm(bm_wood, make_box_bm((0.15, 2.86, 0.10), (sx, sy_sign * 2.18, 0.145), bevel=0.02))
            merge_bm(bm_wood, make_box_bm((0.11, 2.40, 0.04), (sx, sy_sign * 2.18, 0.180), bevel=0.01))
    finalize_mesh("Seesaw_RosewoodBeam", bm_wood, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.45)

    bm_paper = make_box_bm((2.24, 7.12, 0.012), (0.0, 0.0, 0.120), bevel=0.003)
    finalize_mesh("Seesaw_XuanTread", bm_paper, get_mat(mats, "Mat_XuanPaper"), smooth=True, weighted_normal=False, uv_scale=0.55)

    # Patinated Antique Bronze Fulcrum Collar, Pivot Axle (width=3.00m), Riveted End Caps (L=8.00m)
    bm_brass = bmesh.new()
    add_lathe_to_bm(bm_brass, [(0.11, -1.46), (0.11, 1.46)], segs=12, rot=(0, math.pi / 2, 0))
    for sx in (-1.46, 1.46):
        add_lathe_to_bm(bm_brass, [(0.15, -0.02), (0.16, 0.01), (0.11, 0.04)], segs=10,
                        center=(sx, 0.0, 0.0), rot=(0, (1 if sx > 0 else -1) * math.pi / 2, 0))
    merge_bm(bm_brass, make_box_bm((2.92, 0.60, 0.27), (0.0, 0.0, -0.01), bevel=0.022))
    for sy in (-3.86, 3.86):
        merge_bm(bm_brass, make_box_bm((2.92, 0.28, 0.27), (0.0, sy, 0.005), bevel=0.02))
        for rx in (-1.22, 0.0, 1.22):
            merge_bm(bm_brass, make_box_bm((0.06, 0.06, 0.025), (rx, sy, 0.145), bevel=0.006))
    for ty in (-3.0, -2.0, -1.0, 1.0, 2.0, 3.0):
        w = 1.80 if abs(ty) == 2.0 else 1.04
        merge_bm(bm_brass, make_box_bm((w, 0.055, 0.014), (0.0, ty, 0.124), bevel=0.0))
    finalize_mesh("Seesaw_BrassHardware", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.8)

    bm_jade = bmesh.new()
    add_lathe_to_bm(bm_jade, [(0.26, 0.120), (0.28, 0.132), (0.22, 0.138)], segs=12)
    finalize_mesh("Seesaw_JadeCenter", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=False, uv_scale=1.2)

    save_blend("mech_seesaw_scale.blend")


# ===========================================================================
# 2. MECH_WINDMILL_SWEEPER — Octagonal Aged Bronze Hub + 4 Slatted Bamboo/Xuan Sails (v5)
#    Exact: (5.60 x 5.60 x 0.78 m), origin hub (0,0,0), R=2.80m (<=2,400 tris)
# ===========================================================================
def build_mech_windmill_sweeper():
    mats = reset_scene_with_materials()

    # Deep Aged Bronze Octagonal Gear Hub + Concentric Gilt Crown & Rivets (Z in [-0.34, +0.44] = 0.78m)
    bm_hub = bmesh.new()
    hub_prof = [
        (0.42, -0.34), (0.52, -0.24), (0.56, -0.10), (0.60, 0.00),
        (0.56,  0.14), (0.50,  0.24), (0.36,  0.32), (0.20, 0.37), (0.04, 0.44),
    ]
    add_lathe_to_bm(bm_hub, hub_prof, segs=8)
    for k in range(8):
        ang = k * (math.pi / 4.0)
        merge_bm(bm_hub, make_box_bm((0.15, 0.12, 0.18), (math.cos(ang) * 0.60, math.sin(ang) * 0.60, 0.0), rot=(0, 0, ang), bevel=0.01))
    for k in range(4):
        ang = k * (math.pi / 2.0)
        merge_bm(bm_hub, make_box_bm((0.36, 0.24, 0.26), (math.cos(ang) * 0.62, math.sin(ang) * 0.62, 0.0), rot=(0, 0, ang), bevel=0.015))
    finalize_mesh("Sweeper_BronzeHub", bm_hub, get_mat(mats, "Mat_BronzeDark"), smooth=False, weighted_normal=False, uv_scale=0.9)

    bm_trim = bmesh.new()
    add_lathe_to_bm(bm_trim, [(0.44, 0.23), (0.48, 0.26), (0.36, 0.31)], segs=8)
    for k in range(8):
        ang = k * (math.pi / 4.0) + math.pi / 8.0
        merge_bm(bm_trim, make_box_bm((0.06, 0.06, 0.04), (math.cos(ang) * 0.42, math.sin(ang) * 0.42, 0.26), bevel=0.008))
    finalize_mesh("Sweeper_BronzeTrim", bm_trim, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)

    bm_arms = bmesh.new()
    bm_sails = bmesh.new()
    bm_tips = bmesh.new()
    arm_len = 2.10
    for k in range(4):
        ang = k * (math.pi / 2.0)
        ca, sa = math.cos(ang), math.sin(ang)

        def place_local(bm_target, size, lx, ly, lz, bevel=0.0):
            wx = lx * ca - ly * sa
            wy = lx * sa + ly * ca
            merge_bm(bm_target, make_box_bm(size, (wx, wy, lz), rot=(0, 0, ang), bevel=bevel))

        place_local(bm_arms, (arm_len, 0.11, 0.11), 0.56 + arm_len * 0.5, 0.0, 0.0, bevel=0.012)
        place_local(bm_arms, (arm_len - 0.14, 0.058, 0.058), 0.64 + (arm_len - 0.14) * 0.5, 0.44, 0.0, bevel=0.008)
        place_local(bm_arms, (arm_len - 0.14, 0.050, 0.050), 0.64 + (arm_len - 0.14) * 0.5, 0.0,  0.165)
        place_local(bm_arms, (arm_len - 0.14, 0.050, 0.050), 0.64 + (arm_len - 0.14) * 0.5, 0.0, -0.165)
        for rx in (0.94, 1.38, 1.82, 2.24, 2.64):
            place_local(bm_arms, (0.046, 0.48, 0.052), rx, 0.22, 0.0)
            place_local(bm_arms, (0.046, 0.055, 0.35), rx, 0.0, 0.0)
        place_local(bm_arms, (1.84, 0.036, 0.036), 1.76, 0.22, 0.0)  # mid horizontal bamboo lattice rib!

        place_local(bm_sails, (1.84, 0.40, 0.022), 1.78, 0.22, 0.012)
        place_local(bm_sails, (1.84, 0.022, 0.29), 1.78, 0.028, 0.0)

        # Deep Museum Crimson (#B92A22) lacquer frame tips strictly reaching R = 2.80m!
        place_local(bm_tips, (0.14, 0.50, 0.38), 2.73, 0.18, 0.0, bevel=0.012)
        place_local(bm_tips, (1.92, 0.050, 0.068), 1.76, 0.46, 0.0)

    finalize_mesh("Sweeper_BambooArms", bm_arms, get_mat(mats, "Mat_BambooGold", "Mat_HualiWood"), smooth=False, weighted_normal=False, uv_scale=1.0)
    finalize_mesh("Sweeper_XuanSails", bm_sails, get_mat(mats, "Mat_XuanPaper"), smooth=False, weighted_normal=False, uv_scale=1.0)
    finalize_mesh("Sweeper_CinnabarTips", bm_tips, get_mat(mats, "Mat_Cinnabar"), smooth=False, weighted_normal=False, uv_scale=1.2)

    save_blend("mech_windmill_sweeper.blend")


# ===========================================================================
# 3. MECH_SHUTTLE_RAFT — Curved Huali Boat-Hull & Celadon Ferry Raft (v5)
#    Exact: (3.40 x 3.60 x 0.88 m), origin top deck strictly Z=0.00m (<=2,400 tris)
# ===========================================================================
def build_mech_shuttle_raft():
    mats = reset_scene_with_materials()

    # Swept Curved Ming Boat-Hull Chine (Z = -0.36..0.00m, matching v4_ballance_obstacles_ortho BL!)
    bm_wood = bmesh.new()
    hull_stations = [
        (3.26, 3.46,  0.00),
        (3.24, 3.42, -0.11),
        (3.04, 3.16, -0.22),
        (2.74, 2.76, -0.31),
        (2.38, 2.34, -0.36),
    ]
    h_rings = []
    for hw, hl, z in hull_stations:
        hx, hy = hw * 0.5, hl * 0.5
        h_rings.append([
            bm_wood.verts.new((-hx, -hy, z)),
            bm_wood.verts.new(( hx, -hy, z)),
            bm_wood.verts.new(( hx,  hy, z)),
            bm_wood.verts.new((-hx,  hy, z)),
        ])
    for ri in range(len(h_rings) - 1):
        r0, r1 = h_rings[ri], h_rings[ri + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm_wood.faces.new((r0[k], r1[k], r1[nk], r0[nk]))
    bm_wood.faces.new(h_rings[0])
    bm_wood.faces.new(h_rings[-1][::-1])

    # Molded rosewood side gunwale rails + Ming cloud relief apron brackets along flanks
    for sx in (-1.63, 1.63):
        merge_bm(bm_wood, make_box_bm((0.14, 2.94, 0.11), (sx, 0.0, 0.035), bevel=0.018))
        add_ming_cloud_bracket(bm_wood, (sx, -1.25, -0.10), (0,  1, 0), (0, 0, -1), 0.45, 0.14, 0.08)
        add_ming_cloud_bracket(bm_wood, (sx,  1.25, -0.10), (0, -1, 0), (0, 0, -1), 0.45, 0.14, 0.08)
    finalize_mesh("Raft_HualiHull", bm_wood, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.5)

    bm_cel = bmesh.new()
    for sx in (-1.38, 1.38):
        merge_bm(bm_cel, make_box_bm((0.28, 3.22, 0.014), (sx, 0.0, -0.005), bevel=0.003))
    for sy in (-1.48, 1.48):
        merge_bm(bm_cel, make_box_bm((3.04, 0.28, 0.014), (0.0, sy, -0.005), bevel=0.003))
    finalize_mesh("Raft_CeladonInlay", bm_cel, get_mat(mats, "Mat_Celadon"), smooth=True, weighted_normal=False, uv_scale=0.9)

    bm_deck = make_box_bm((2.48, 2.68, 0.014), (0.0, 0.0, -0.004), bevel=0.003)
    finalize_mesh("Raft_XuanDeck", bm_deck, get_mat(mats, "Mat_XuanPaper"), smooth=True, weighted_normal=False, uv_scale=0.45)

    bm_brass = bmesh.new()
    bm_glow = bmesh.new()
    for sx in (-1.56, 1.56):
        for sy in (-1.66, 1.66):
            merge_bm(bm_brass, make_box_bm((0.28, 0.28, 0.15), (sx, sy, -0.02), bevel=0.015))
            merge_bm(bm_brass, make_box_bm((0.20, 0.20, 0.08), (sx, sy, 0.06), bevel=0.012))
            # 4 slender lantern corner posts instead of solid central core
            for ox in (-0.075, 0.075):
                for oy in (-0.075, 0.075):
                    merge_bm(bm_brass, make_box_bm((0.026, 0.026, 0.30), (sx + ox, sy + oy, 0.25), bevel=0.0))
            tmp_cap = bmesh.new()
            bmesh.ops.create_cone(tmp_cap, cap_ends=True, segments=4, radius1=0.22, radius2=0.032, depth=0.115)
            bmesh.ops.rotate(tmp_cap, verts=tmp_cap.verts, cent=(0, 0, 0), matrix=Euler((0, 0, math.pi / 4)).to_matrix())
            bmesh.ops.translate(tmp_cap, verts=tmp_cap.verts, vec=(sx, sy, 0.462))
            merge_bm(bm_brass, tmp_cap)
            merge_bm(bm_glow, make_box_bm((0.15, 0.15, 0.22), (sx, sy, 0.28), bevel=0.01))
    for sy in (-1.76, 1.76):
        merge_bm(bm_brass, make_box_bm((2.68, 0.08, 0.13), (0.0, sy, -0.06), bevel=0.012))
    finalize_mesh("Raft_BronzeLanterns", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)
    finalize_mesh("Raft_LanternGlow", bm_glow, get_mat(mats, "Mat_LanternGlow"), smooth=True, weighted_normal=False, uv_scale=1.2)

    save_blend("mech_shuttle_raft.blend")


# ===========================================================================
# 4. MECH_SEAL_PISTON — Veined White-Jade & Antique Cinnabar Imperial Seal Pillar (v5)
#    Exact: (2.80 x 2.80 x 3.20 m), origin (0,0,0), flat top deck strictly Z=+1.60m (<=2,400 tris)
# ===========================================================================
def build_mech_seal_piston():
    mats = reset_scene_with_materials()

    bm_ver = bmesh.new()
    merge_bm(bm_ver, make_box_bm((2.78, 2.78, 0.20), (0.0, 0.0, -1.50), bevel=0.028))
    merge_bm(bm_ver, make_box_bm((2.56, 2.56, 0.56), (0.0, 0.0, -1.12), bevel=0.024))
    merge_bm(bm_ver, make_box_bm((2.42, 2.42, 0.10), (0.0, 0.0, 1.33), bevel=0.014))
    finalize_mesh("Piston_VermilionStamp", bm_ver, get_mat(mats, "Mat_LacquerFiligree", "Mat_Cinnabar"), smooth=True, weighted_normal=True, uv_scale=0.55)

    bm_jade = bmesh.new()
    merge_bm(bm_jade, make_box_bm((2.18, 2.18, 2.16), (0.0, 0.0, 0.22), bevel=0.06, segments=2))
    # Stepped jade neck molding below flat walkable crown (top strictly at Z=+1.60m!)
    merge_bm(bm_jade, make_box_bm((2.46, 2.46, 0.12), (0.0, 0.0, 1.34), bevel=0.02))
    merge_bm(bm_jade, make_box_bm((2.72, 2.72, 0.20), (0.0, 0.0, 1.50), bevel=0.022))
    for sx in (-1.05, 1.05):
        for sy in (-1.05, 1.05):
            merge_bm(bm_jade, make_box_bm((0.22, 0.22, 2.08), (sx, sy, 0.22), bevel=0.02))
    finalize_mesh("Piston_WhiteJadeColumn", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=True, uv_scale=0.5)

    bm_cyan = bmesh.new()
    for rot_z, cx, cy in [(0, 0, 1.10), (0, 0, -1.10), (math.pi / 2, 1.10, 0), (math.pi / 2, -1.10, 0)]:
        merge_bm(bm_cyan, make_box_bm((1.36, 0.04, 1.60), (cx, cy, 0.22), rot=(0, 0, rot_z), bevel=0.012))
    finalize_mesh("Piston_CyanRelief", bm_cyan, get_mat(mats, "Mat_CyanJade"), smooth=True, weighted_normal=True, uv_scale=0.7)

    # Heavy Beveled Antique Bronze Clamping Collar, Vertical Straps & Rivets (matching ortho BR!)
    bm_br = bmesh.new()
    merge_bm(bm_br, make_box_bm((2.78, 2.78, 0.16), (0.0, 0.0, -0.84), bevel=0.02))
    for rot_z, cx, cy in [(0, 0, 1.31), (0, 0, -1.31), (math.pi / 2, 1.31, 0), (math.pi / 2, -1.31, 0)]:
        merge_bm(bm_br, make_box_bm((0.36, 0.12, 0.68), (cx, cy, -1.16), rot=(0, 0, rot_z), bevel=0.015))
        # Raised circular bronze bolt rivet near top of each vertical strap
        merge_bm(bm_br, make_box_bm((0.14, 0.16, 0.14), (cx, cy, -0.98), rot=(0, 0, rot_z), bevel=0.03))
    for sx in (-1.22, 1.22):
        for sy in (-1.22, 1.22):
            merge_bm(bm_br, make_box_bm((0.28, 0.28, 0.16), (sx, sy, 1.32), bevel=0.018))
    for rot_z, cx, cy in [(0, 0, 0.98), (0, 0, -0.98), (math.pi / 2, 0.98, 0), (math.pi / 2, -0.98, 0)]:
        merge_bm(bm_br, make_box_bm((2.04, 0.08, 0.010), (cx, cy, 1.595), rot=(0, 0, rot_z), bevel=0.0))
    finalize_mesh("Piston_BronzeHardware", bm_br, get_mat(mats, "Mat_BronzeDark", "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.9)

    save_blend("mech_seal_piston.blend")


# ===========================================================================
# 5. ENV_GRAND_SCREEN — 4-Panel Song Openwork Huali/Rosewood & Silk Folding Screen (v5)
#    Exact: (16.0 x 1.80 x 12.0 m), origin Z=0, Ming cloud brackets + pierced medallion transom (<=3,200 tris)
# ===========================================================================
def build_env_grand_screen():
    mats = reset_scene_with_materials()

    bm_wood = bmesh.new()
    bm_silk = bmesh.new()
    bm_paint = bmesh.new()
    bm_brass = bmesh.new()

    fold_ang = math.radians(14.0)
    panel_w = 4.12
    panel_h = 12.00
    thick = 0.26
    step_x = panel_w * math.cos(fold_ang)
    panels = [
        (-1.5 * step_x, 0.0,  fold_ang),
        (-0.5 * step_x, 0.0, -fold_ang),
        ( 0.5 * step_x, 0.0,  fold_ang),
        ( 1.5 * step_x, 0.0, -fold_ang),
    ]

    for idx, (cx, cy, yaw) in enumerate(panels):
        ca, sa = math.cos(yaw), math.sin(yaw)

        def add_p(bm_t, size, lx, ly, lz, bevel=0.0):
            wx = cx + lx * ca - ly * sa
            wy = cy + lx * sa + ly * ca
            merge_bm(bm_t, make_box_bm(size, (wx, wy, lz), rot=(0, 0, yaw), bevel=bevel))

        for sx in (-panel_w * 0.5 + 0.14, panel_w * 0.5 - 0.14):
            add_p(bm_wood, (0.28, thick, panel_h), sx, 0.0, panel_h * 0.5, bevel=0.0)
            add_p(bm_brass, (0.31, thick + 0.04, 0.44), sx, 0.0, 0.22, bevel=0.0)
            add_p(bm_brass, (0.31, thick + 0.04, 0.34), sx, 0.0, panel_h - 0.17, bevel=0.0)

        for rz, rh in [(0.62, 0.30), (2.68, 0.26), (10.15, 0.26), (11.85, 0.30)]:
            add_p(bm_wood, (panel_w - 0.32, thick, rh), 0.0, 0.0, rz, bevel=0.0)

        # Ming cloud corner brackets under the kick rail & transom rail!
        for s_end in (-1.0, 1.0):
            ex = s_end * (panel_w * 0.5 - 0.28)
            wx0, wy0 = cx + ex * ca, cy + ex * sa
            dir_u = (-s_end * ca, -s_end * sa, 0.0)
            add_ming_cloud_bracket(bm_wood, (wx0, wy0, 0.48), dir_u, (0, 0, -1), 0.65, 0.38, 0.14)
            add_ming_cloud_bracket(bm_wood, (wx0, wy0, 10.02), dir_u, (0, 0, -1), 0.52, 0.42, 0.12)

        # Intricate Song Openwork Pierced Lattice Transom (z = 10.28..11.70m, matching diorama!)
        for lx in (-1.18, -0.58, 0.58, 1.18):
            add_p(bm_wood, (0.09, 0.13, 1.44), lx, 0.0, 11.00)
        for tz in (10.66, 11.34):
            add_p(bm_wood, (panel_w - 0.54, 0.13, 0.08), 0.0, 0.0, tz)
        # Central pierced octagonal Song medallion ring in transom
        add_lathe_to_bm(bm_wood, [(0.42, -0.07), (0.48, -0.07), (0.48, 0.07), (0.42, 0.07)], segs=8,
                        center=(cx, cy, 11.00), rot=(math.pi / 2, 0.0, yaw))

        # Recessed molded lower waist apron + silk inset
        add_p(bm_wood, (panel_w - 0.52, 0.14, 1.76), 0.0, 0.0, 1.66)
        add_p(bm_silk, (panel_w - 0.96, 0.17, 1.22), 0.0, 0.0, 1.66)

        # Tall Song Misty-Mountain Landscape Silk Panel (1024px screen_landscape_silk.jpg)
        add_p(bm_paint, (panel_w - 0.54, 0.09, 7.20), 0.0, 0.0, 6.42)
        for mz in (3.06, 9.78):
            add_p(bm_silk, (panel_w - 0.52, 0.11, 0.42), 0.0, 0.0, mz)

        if idx < 3:
            hx = cx + (panel_w * 0.5) * ca
            hy = cy + (panel_w * 0.5) * sa
            for hz in (2.20, 6.40, 10.40):
                merge_bm(bm_brass, make_box_bm((0.18, 0.30, 0.44), (hx, hy, hz), bevel=0.01))

    finalize_mesh("Screen_RosewoodFrame", bm_wood, get_mat(mats, "Mat_Rosewood"), smooth=True, weighted_normal=True, uv_scale=0.28)
    finalize_mesh("Screen_SilkBrocade", bm_silk, get_mat(mats, "Mat_SilkBrocade"), smooth=False, weighted_normal=False, uv_scale=0.35)
    finalize_mesh("Screen_LandscapePanels", bm_paint, get_mat(mats, "Mat_ScreenLandscape", "Mat_ScrollPainting"), smooth=False, weighted_normal=False, uv_scale=0.14)
    finalize_mesh("Screen_BronzeHinges", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.7)

    save_blend("env_grand_screen.blend")


# ===========================================================================
# 6. ENV_ARCH_BRIDGE — Museum-Grade Carved Song Wooden Arch Bridge (v5)
#    Exact: (4.20 x 9.00 x 2.00 m), origin Z=0, net lane 3.60m, crown Z=+1.15m (<=3,400 tris)
#    Matches v4_title_keyart_ref.png & v4_grand_study_diorama.png:
#      - 18 individual curved beveled Huali timber deck planks
#      - Twin deep structural curved Rosewood arch ribs + underside tie joists
#      - Thick tapered lotus-finial balustrade posts (莲头望柱) with bronze collar caps
#      - Pierced Ming lattice railings (透雕棂格栏板) between every pair of posts
#      - Ming cloud corner brackets (卷云牙条) bracing arch heels & abutments!
# ===========================================================================
def build_env_arch_bridge():
    mats = reset_scene_with_materials()

    bm_deck = bmesh.new()
    bm_rail = bmesh.new()
    bm_brass = bmesh.new()

    span_y = 8.96
    deck_w = 3.60
    rail_x = 1.94
    arch_h = 0.98  # base 0.17 + 0.98 = 1.15m crown top!

    def arch_z(y_val):
        t = y_val / (span_y * 0.5)
        return 0.17 + arch_h * max(0.0, math.cos(t * math.pi * 0.5) ** 1.12)

    def arch_slope(y_val):
        dy = 0.05
        return math.atan2(arch_z(y_val + dy) - arch_z(y_val - dy), 2.0 * dy)

    # A. 18 Individual Curved Wooden Deck Planks following the smooth arch (clean shadow gaps, <=3,300 tris total!)
    n_planks = 18
    plank_pitch = (span_y - 0.36) / n_planks
    for i in range(n_planks):
        py = -span_y * 0.5 + 0.18 + (i + 0.5) * plank_pitch
        pz = arch_z(py)
        pitch_ang = arch_slope(py)
        merge_bm(bm_deck, make_box_bm((deck_w, plank_pitch - 0.036, 0.11), (0.0, py, pz - 0.055), rot=(pitch_ang, 0, 0), bevel=0.0))

    # B. Twin Deep Structural Curved Arch Ribs (双拱承重肋梁) + Cross-Tie Joists underneath planks
    n_seg = 12
    for rx_rib in (-1.52, 1.52, -rail_x, rail_x):
        hw = 0.10 if abs(rx_rib) < 1.8 else 0.12
        rib_d = 0.28 if abs(rx_rib) < 1.8 else 0.24
        z_off = -0.22 if abs(rx_rib) < 1.8 else -0.04
        rings = []
        for i in range(n_seg + 1):
            y = -span_y * 0.5 + (i / n_seg) * span_y
            zc = arch_z(y) + z_off
            z_lo = max(0.0, zc - rib_d * 0.5)
            z_hi = max(z_lo + 0.08, zc + rib_d * 0.5)
            rings.append([
                bm_rail.verts.new((rx_rib - hw, y, z_lo)),
                bm_rail.verts.new((rx_rib + hw, y, z_lo)),
                bm_rail.verts.new((rx_rib + hw, y, z_hi)),
                bm_rail.verts.new((rx_rib - hw, y, z_hi)),
            ])
        for i in range(n_seg):
            r0, r1 = rings[i], rings[i + 1]
            for k in range(4):
                nk = (k + 1) % 4
                bm_rail.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
        bm_rail.faces.new(rings[0][::-1])
        bm_rail.faces.new(rings[-1])

    # Curved Upper Handrails, Mid Lattice Rails & Lower Skirt Rails
    for sx in (-rail_x, rail_x):
        for hw, z_off, hh in [(0.085, 0.68, 0.095), (0.052, 0.44, 0.055), (0.052, 0.22, 0.055)]:
            rings = []
            for i in range(n_seg + 1):
                y = -span_y * 0.5 + (i / n_seg) * span_y
                zc = arch_z(y) + z_off
                rings.append([
                    bm_rail.verts.new((sx - hw, y, zc - hh * 0.5)),
                    bm_rail.verts.new((sx + hw, y, zc - hh * 0.5)),
                    bm_rail.verts.new((sx + hw, y, zc + hh * 0.5)),
                    bm_rail.verts.new((sx - hw, y, zc + hh * 0.5)),
                ])
            for i in range(n_seg):
                r0, r1 = rings[i], rings[i + 1]
                for k in range(4):
                    nk = (k + 1) % 4
                    bm_rail.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
            bm_rail.faces.new(rings[0][::-1])
            bm_rail.faces.new(rings[-1])

    # C. 7 Pairs of Thick Sculpted Lotus-Finial Balustrade Posts (莲头望柱) + Pierced Lattice Mullions!
    post_ys = [-span_y * 0.46 + (k / 6.0) * (span_y * 0.92) for k in range(7)]
    for k, py in enumerate(post_ys):
        pz = arch_z(py)
        is_end = k in (0, 6)
        post_h = 0.80 if is_end else 0.72
        post_w = 0.20 if is_end else 0.16
        z_bot = max(0.0, pz - 0.10)
        z_top = min(1.84, z_bot + post_h)  # finials reach strictly <= 2.00m!
        for sx in (-rail_x, rail_x):
            merge_bm(bm_rail, make_box_bm((post_w, post_w, z_top - z_bot), (sx, py, 0.5 * (z_bot + z_top)), bevel=0.0))
            merge_bm(bm_rail, make_box_bm((post_w + 0.04, post_w + 0.04, 0.05), (sx, py, z_top - 0.02), bevel=0.0))
            add_lathe_to_bm(bm_brass, [(0.068, 0.0), (0.098, 0.055), (0.072, 0.105), (0.018, 0.155)], segs=6,
                            center=(sx, py, z_top))
        # Pierced Ming lattice vertical balusters & decorative fretwork struts in each bay!
        if k < 6:
            y_mid = 0.5 * (py + post_ys[k + 1])
            for frac in (0.30, 0.50, 0.70):
                my = py + frac * (post_ys[k + 1] - py)
                mz = arch_z(my)
                for sx in (-rail_x, rail_x):
                    merge_bm(bm_rail, make_box_bm((0.052, 0.052, 0.50), (sx, my, mz + 0.44), bevel=0.0))
            # Pierced horizontal fret bars inside bay matching v4_title_keyart_ref
            zm = arch_z(y_mid)
            sl = arch_slope(y_mid)
            for sx in (-rail_x, rail_x):
                merge_bm(bm_rail, make_box_bm((0.058, 0.56, 0.052), (sx, y_mid, zm + 0.56), rot=(sl, 0, 0), bevel=0.0))

    # D. Grounded Bridge Abutment Footings + Ming Cloud Corner Brackets (卷云牙条)
    for sy in (-4.22, 4.22):
        merge_bm(bm_rail, make_box_bm((4.20, 0.56, 0.24), (0.0, sy, 0.12), bevel=0.018))
        sgn_y = -1.0 if sy > 0 else 1.0
        for sx in (-rail_x, rail_x):
            add_ming_cloud_bracket(bm_rail, (sx, sy + sgn_y * 0.26, 0.28), (0, sgn_y, 0), (0, 0, -1), 0.72, 0.24, 0.12)
    for sx in (-2.08, 2.08):
        merge_bm(bm_brass, make_box_bm((0.05, 0.80, 0.26), (sx, 0.0, arch_z(0.0) - 0.05), bevel=0.01))

    finalize_mesh("Bridge_HualiDeck", bm_deck, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.45)
    finalize_mesh("Bridge_RosewoodRails", bm_rail, get_mat(mats, "Mat_Rosewood"), smooth=False, weighted_normal=False, uv_scale=0.55)
    finalize_mesh("Bridge_BronzeFinials", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)

    save_blend("env_arch_bridge.blend")


# ===========================================================================
# 7. ENV_CURIO_SHELF — Multi-Tier Song Bogu-Jia (博古架) + Ming Cloud Brackets (v5)
#    Exact: (9.60 x 2.20 x 11.0 m), origin Z=0 (<=3,600 tris)
# ===========================================================================
def build_env_curio_shelf():
    mats = reset_scene_with_materials()

    bm_wood = bmesh.new()
    W, D, H = 9.20, 2.00, 10.80
    # Lower storage cabinet plinth with beveled panel doors & 4 legs
    merge_bm(bm_wood, make_box_bm((W, D, 1.65), (0.0, 0.0, 1.28), bevel=0.03))
    for sx in (-4.25, 4.25):
        for sy in (-0.75, 0.75):
            merge_bm(bm_wood, make_box_bm((0.46, 0.42, 0.50), (sx, sy, 0.25), bevel=0.02))
    # Molded recessed door frames on front of lower cabinet
    for cx in (-2.95, -1.00, 1.00, 2.95):
        merge_bm(bm_wood, make_box_bm((1.72, 0.08, 1.24), (cx, D * 0.5 + 0.02, 1.28), bevel=0.015))
    # 4 tall beveled corner posts + stepped crown cornice (9.60 x 2.20 x 11.00m!)
    for sx in (-W * 0.5 + 0.15, W * 0.5 - 0.15):
        for sy in (-D * 0.5 + 0.15, D * 0.5 - 0.15):
            merge_bm(bm_wood, make_box_bm((0.28, 0.28, H - 2.05), (sx, sy, 2.05 + (H - 2.05) * 0.5), bevel=0.02))
    merge_bm(bm_wood, make_box_bm((9.60, 2.20, 0.36), (0.0, 0.0, 10.82), bevel=0.03))

    shelves = [
        (-2.75, 4.25, 3.55), ( 1.65, 3.70, 5.40),
        (-1.45, 6.45, 6.00), ( 3.05, 5.80, 2.85),
        (-2.95, 8.65, 3.15), ( 1.45, 8.20, 5.80),
    ]
    for sx, sz, sw in shelves:
        merge_bm(bm_wood, make_box_bm((sw, D - 0.10, 0.18), (sx, 0.0, sz), bevel=0.018))

    dividers = [
        (-1.05, 2.10, 4.25), ( 1.58, 3.70, 6.45),
        (-1.42, 6.45, 8.65), ( 1.65, 8.20, 10.64),
        (-2.78, 4.25, 6.45),
    ]
    for dx, z0, z1 in dividers:
        merge_bm(bm_wood, make_box_bm((0.18, D - 0.12, z1 - z0), (dx, 0.0, 0.5 * (z0 + z1)), bevel=0.015))

    # Carved Ming Cloud Corner Spandrel Brackets (卷云牙条) at shelf junctions & top cornice!
    bracket_specs = [
        (-4.30, 10.64,  1, 0.72, 0.58), ( 4.30, 10.64, -1, 0.72, 0.58),
        (-4.30,  8.56,  1, 0.56, 0.44), ( 4.30,  8.11, -1, 0.56, 0.44),
        (-4.30,  4.16,  1, 0.56, 0.44), ( 4.30,  5.71, -1, 0.56, 0.44),
        (-1.33,  6.36,  1, 0.52, 0.42), ( 1.49,  3.61, -1, 0.52, 0.42),
    ]
    for bx, bz, sgn_x, bw, bh in bracket_specs:
        add_ming_cloud_bracket(bm_wood, (bx, D * 0.5 - 0.14, bz), (sgn_x, 0, 0), (0, 0, -1), bw, bh, 0.12)

    finalize_mesh("CurioShelf_Rosewood", bm_wood, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.25)

    # A. 5 Ru-Ware Celadon Vases & Tea Bowls
    bm_cel = bmesh.new()
    add_lathe_to_bm(bm_cel, [(0.38, 0.0), (0.64, 0.58), (0.56, 1.18), (0.24, 1.72), (0.32, 1.95)], segs=12, center=(-3.35, 0.0, 4.34))
    add_lathe_to_bm(bm_cel, [(0.42, 0.0), (0.74, 0.48), (0.70, 0.98), (0.38, 1.26), (0.44, 1.42)], segs=12, center=(3.05, 0.0, 5.89))
    add_lathe_to_bm(bm_cel, [(0.28, 0.0), (0.48, 0.42), (0.38, 1.10), (0.44, 1.52)], segs=12, center=(-3.40, 0.0, 8.74))
    add_lathe_to_bm(bm_cel, [(0.26, 0.0), (0.46, 0.34), (0.50, 0.56)], segs=12, center=(-2.20, 0.08, 8.74))
    add_lathe_to_bm(bm_cel, [(0.30, 0.0), (0.52, 0.40), (0.46, 0.84), (0.28, 1.02)], segs=12, center=(2.90, 0.0, 2.12))
    finalize_mesh("CurioShelf_CeladonVases", bm_cel, get_mat(mats, "Mat_Celadon"), smooth=True, weighted_normal=False, uv_scale=0.55)

    # B. Veined White-Jade Bi Disc & Jade Mountain Brush-Rest
    bm_jade = bmesh.new()
    add_lathe_to_bm(bm_jade, [(0.62, -0.09), (0.66, 0.0), (0.62, 0.09)], segs=12, center=(-0.05, 0.0, 7.30), rot=(math.pi / 2, 0, 0))
    merge_bm(bm_jade, make_box_bm((1.18, 0.28, 0.58), (2.65, 0.0, 4.08), bevel=0.03))
    finalize_mesh("CurioShelf_JadeCurios", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=False, uv_scale=0.7)

    # C. Antique Bronze Cabinet Lock Escutcheon, Ding Cauldron & Archaic Ewer
    bm_br = bmesh.new()
    add_lathe_to_bm(bm_br, [(0.44, -0.04), (0.44, 0.06)], segs=12, center=(0.0, 1.05, 1.28), rot=(math.pi / 2, 0, 0))
    add_lathe_to_bm(bm_br, [(0.34, 0.28), (0.62, 0.66), (0.58, 1.12), (0.66, 1.24)], segs=12, center=(0.08, 0.0, 8.29))
    for i in range(3):
        a = i * (2 * math.pi / 3)
        merge_bm(bm_br, make_box_bm((0.14, 0.14, 0.42), (0.08 + math.cos(a) * 0.38, math.sin(a) * 0.38, 8.50), bevel=0.015))
    add_lathe_to_bm(bm_br, [(0.36, 0.0), (0.58, 0.42), (0.46, 0.86), (0.24, 1.06)], segs=12, center=(0.25, 0.0, 3.79))
    finalize_mesh("CurioShelf_BronzeAccents", bm_br, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.7)

    # D. Rolled Xuan Scrolls & Staggered Beveled Indigo Books
    bm_scroll = bmesh.new()
    for sx, sz in [(-2.85, 2.38), (-2.25, 2.38), (2.95, 8.52), (3.45, 8.52)]:
        add_lathe_to_bm(bm_scroll, [(0.21, -0.78), (0.21, 0.78)], segs=10, center=(sx, 0.0, sz), rot=(math.pi / 2, 0, 0))
    finalize_mesh("CurioShelf_Scrolls", bm_scroll, get_mat(mats, "Mat_XuanPaper"), smooth=True, weighted_normal=False, uv_scale=0.6)

    bm_books = bmesh.new()
    for bi in range(4):
        merge_bm(bm_books, make_box_bm((1.38, 1.04, 0.22), (-2.22 + bi * 0.04, 0.0, 6.66 + bi * 0.25), rot=(0, 0, (bi - 1.5) * 0.04), bevel=0.012))
    finalize_mesh("CurioShelf_IndigoBooks", bm_books, get_mat(mats, "Mat_IndigoCloth"), smooth=False, weighted_normal=False, uv_scale=0.6)

    save_blend("env_curio_shelf.blend")


# ===========================================================================
# 8. ENV_PAGODA_CENSER — Deep Aged Bronze Multi-Tier Upturned-Eave Pagoda Censer (v5)
#    Exact: (4.60 x 4.60 x 9.50 m), origin Z=0 (<=3,800 tris)
#    Matches v4_grand_study_diorama.png & v4_title_keyart_ref.png:
#      - Deep patinated aged bronze (Mat_BronzeDark) + verdigris patina (Mat_BronzePatina)
#      - Sculpted beast-claw pedestal feet + bulbous cauldron hearth with twin dragon-ear handles
#      - 3-tier dramatically upturned concave flying pagoda eaves with 8 curved corner ridge ribs!
#      - Pierced smoke-lattice octagonal windows revealing warm glowing Mat_EmberCore firebox!
# ===========================================================================
def build_env_pagoda_censer():
    mats = reset_scene_with_materials()

    bm_dark = bmesh.new()
    bm_pat = bmesh.new()
    bm_trim = bmesh.new()
    bm_glow = bmesh.new()

    # A. Carved Dark-Bronze Pedestal with 4 Sculpted Beast-Claw Feet (Z = 0.00..1.30m)
    add_lathe_to_bm(bm_dark, [(1.98, 0.24), (2.10, 0.44), (1.76, 0.62), (1.72, 0.96), (1.94, 1.12), (1.84, 1.32), (0.0, 1.32)], segs=8)
    add_lathe_to_bm(bm_pat, [(1.80, 0.64), (1.82, 0.94), (1.72, 0.94)], segs=8)
    for k in range(4):
        ang = k * (math.pi / 2.0) + math.pi / 4.0
        ca, sa = math.cos(ang), math.sin(ang)
        merge_bm(bm_dark, make_box_bm((0.46, 0.42, 0.56), (ca * 1.90, sa * 1.90, 0.28), rot=(0, 0, ang), bevel=0.02))
        merge_bm(bm_trim, make_box_bm((0.52, 0.48, 0.16), (ca * 2.00, sa * 2.00, 0.08), rot=(0, 0, ang), bevel=0.0))

    # B. Bulbous Lower Archaic Bronze Cauldron Chamber + Twin Upturned Dragon-Ear Handles (Z = 1.32..2.85m)
    cauld_prof = [
        (1.48, 1.30), (1.74, 1.62), (1.86, 2.04), (1.76, 2.48), (1.56, 2.74), (1.64, 2.86), (1.44, 2.88),
    ]
    add_lathe_to_bm(bm_dark, cauld_prof, segs=10)
    add_lathe_to_bm(bm_pat, [(1.88, 1.90), (1.90, 2.24), (1.80, 2.26)], segs=10)
    for sx in (-1.0, 1.0):
        merge_bm(bm_dark, make_box_bm((0.42, 0.26, 0.44), (sx * 1.98, 0.0, 2.26), rot=(0, -sx * 0.25, 0), bevel=0.0))
        merge_bm(bm_trim, make_box_bm((0.26, 0.22, 0.48), (sx * 2.16, 0.0, 2.66), rot=(0, -sx * 0.45, 0), bevel=0.0))
    for k in range(4):
        ang = k * (math.pi / 2.0) + math.pi / 4.0
        merge_bm(bm_glow, make_box_bm((0.48, 0.16, 0.42), (math.cos(ang) * 1.76, math.sin(ang) * 1.76, 2.08),
                                      rot=(0, 0, ang + math.pi / 2.0), bevel=0.0))

    # C. 3-Tier Octagonal Pagoda Superstructure with Pierced Smoke Lattices & Concave Upturned Flying Eaves!
    tiers = [
        (2.86, 1.48, 1.40, 2.26, 0.72),
        (4.92, 1.24, 1.12, 1.90, 0.64),
        (6.66, 1.02, 0.84, 1.50, 0.56),
    ]
    for zb, ch, br, er, rh in tiers:
        add_lathe_to_bm(bm_pat, [(br * 1.12, zb), (br * 1.12, zb + 0.22), (br * 0.96, zb + 0.22)], segs=8)
        for k in range(8):
            ang = k * (math.pi / 4.0)
            ca, sa = math.cos(ang), math.sin(ang)
            merge_bm(bm_dark, make_box_bm((0.13, 0.13, ch), (ca * br, sa * br, zb + ch * 0.5), rot=(0, 0, ang), bevel=0.0))
            ang_m = ang + math.pi / 8.0
            cm, sm = math.cos(ang_m), math.sin(ang_m)
            rm = br * 0.92
            merge_bm(bm_dark, make_box_bm((0.06, 0.06, ch * 0.86), (cm * rm, sm * rm, zb + ch * 0.52), rot=(0, 0, ang_m), bevel=0.0))
            merge_bm(bm_dark, make_box_bm((br * 0.66, 0.06, 0.06), (cm * rm, sm * rm, zb + ch * 0.56), rot=(0, 0, ang_m + math.pi / 2.0), bevel=0.0))

        add_lathe_to_bm(bm_glow, [(br * 0.72, zb + 0.18), (br * 0.72, zb + ch - 0.12)], segs=8)

        # Concave Upturned Pagoda Flying Eaves (反宇飞檐) in deep aged bronze + verdigris roof valleys!
        z_r0 = zb + ch - 0.06
        roof_prof = [
            (er * 1.00, z_r0 + 0.18),
            (er * 0.95, z_r0 + 0.03),
            (er * 0.78, z_r0 + rh * 0.30),
            (er * 0.56, z_r0 + rh * 0.68),
            (br * 0.80, z_r0 + rh),
        ]
        add_lathe_to_bm(bm_dark, roof_prof, segs=8)
        add_lathe_to_bm(bm_pat, [(er * 0.90, z_r0 + 0.10), (er * 0.76, z_r0 + rh * 0.34), (er * 0.62, z_r0 + rh * 0.58)], segs=8)

        # 8 Raised Corner Ridge Ribs hugging the exact 3D slope from roof apex down to upturned eave tips!
        for k in range(8):
            ang = k * (math.pi / 4.0)
            ca, sa = math.cos(ang), math.sin(ang)
            p_top = Vector((ca * (br * 0.80), sa * (br * 0.80), z_r0 + rh + 0.02))
            p_mid = Vector((ca * (er * 0.82), sa * (er * 0.82), z_r0 + rh * 0.28 + 0.02))
            p_tip = Vector((ca * (er * 1.02), sa * (er * 1.02), z_r0 + 0.24))
            for a_pt, b_pt, rw, rh_b in [(p_top, p_mid, 0.08, 0.09), (p_mid, p_tip, 0.075, 0.095)]:
                dvec = b_pt - a_pt
                mid_p = (a_pt + b_pt) * 0.5
                rot_e = dvec.to_track_quat("X", "Z").to_euler()
                merge_bm(bm_trim, make_box_bm((dvec.length, rw, rh_b), mid_p, rot=rot_e, bevel=0.0))

    # D. Ringed Lotus Pagoda Spire Finial (相轮宝顶, strictly top Z = 9.50m!)
    spire_prof = [
        (0.52, 8.20), (0.60, 8.34), (0.34, 8.52), (0.40, 8.66),
        (0.26, 8.82), (0.30, 8.94), (0.16, 9.14), (0.21, 9.26), (0.03, 9.50),
    ]
    add_lathe_to_bm(bm_trim, spire_prof, segs=10)

    finalize_mesh("Pagoda_BronzeBody", bm_dark, get_mat(mats, "Mat_BronzeDark"), smooth=False, weighted_normal=False, uv_scale=0.45)
    finalize_mesh("Pagoda_VerdigrisPatina", bm_pat, get_mat(mats, "Mat_BronzePatina"), smooth=False, weighted_normal=False, uv_scale=0.55)
    finalize_mesh("Pagoda_BronzeRidges", bm_trim, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.75)
    finalize_mesh("Pagoda_EmberCore", bm_glow, get_mat(mats, "Mat_EmberCore", "Mat_GoldEmber"), smooth=False, weighted_normal=False, uv_scale=1.0)

    save_blend("env_pagoda_censer.blend")


if __name__ == "__main__":
    build_mech_seesaw_scale()
    build_mech_windmill_sweeper()
    build_mech_shuttle_raft()
    build_mech_seal_piston()
    build_env_grand_screen()
    build_env_arch_bridge()
    build_env_curio_shelf()
    build_env_pagoda_censer()
    print("[STAGE4-V5] All 8 museum-grade Ballance & Grand Study Hall models upgraded.")
