"""
build_v5_puzzles_and_furniture.py — Blender 5.2.2 Brand-New v5 Puzzle Mechanisms & Ming Study Furniture (5 GLBs)
Strictly conforms to docs/06_v5_engine_and_puzzle_plan.md Section II.3 exact dimensions, pivot origins,
child mesh naming contracts & triangle budgets:
  1. mech_pressure_plate.blend   — Three.js (2.60 x 0.22 x 2.60 m), origin bottom center Y=0,
                                   required child meshes: `Plate_Frame`, `Plate_Disc`, `Plate_RingGlow` (<=2,200 tris)
  2. mech_puzzle_block.blend     — Three.js (0.96 x 0.96 x 0.96 m), origin strictly cube center (0,0,0) (<=1,800 tris)
  3. mech_turntable_bagua.blend  — Three.js (5.20 x 0.28 x 5.20 m), R=2.60m, origin strictly top walkable deck center Y=0,
                                   body strictly Y in [-0.28, 0.00] (<=2,400 tris)
  4. mech_wind_valve.blend       — Three.js (1.10 x 2.20 x 1.10 m), origin base bottom Y=0,
                                   required child meshes: `Valve_Base` & `Valve_Vane` with vane pivot at (0, 1.75, 0) (<=2,200 tris)
  5. env_ming_desk_set.blend     — Three.js (6.00 x 3.40 x 4.20 m), origin floor Y=0,
                                   Ming Huali side desk (drawers, bronze pulls, cloud brackets) + 2 Ming official's-hat
                                   armchairs + celadon tea bowls/scroll (<=3,500 tris)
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


def apply_box_uv(bm, scale=0.7):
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


def finalize_multi_mesh(name, bm, mat_list, smooth=True, weighted_normal=True, uv_scale=0.7):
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
    return obj


def finalize_mesh(name, bm, mat, smooth=True, weighted_normal=True, uv_scale=0.7):
    return finalize_multi_mesh(name, bm, [mat] if mat else [], smooth=smooth, weighted_normal=weighted_normal, uv_scale=uv_scale)


def add_box_to_bm(bm, size, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, segments=1, mat_idx=0):
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, verts=tmp.verts, vec=size)
    if bevel > 0:
        bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=segments, affect="EDGES", clamp_overlap=True)
    if any(abs(a) > 1e-5 for a in rot):
        bmesh.ops.rotate(tmp, verts=tmp.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(tmp, verts=tmp.verts, vec=center)
    for f in tmp.faces:
        f.material_index = mat_idx
    me = bpy.data.meshes.new("_tmp_v5p")
    tmp.to_mesh(me)
    tmp.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def add_lathe_to_bm(bm, profile_rz, segs=16, center=(0, 0, 0), rot=(0, 0, 0), mat_idx=0, ang_offset=0.0):
    tmp = bmesh.new()
    rings = []
    for r, z in profile_rz:
        rings.append([
            tmp.verts.new((math.cos(i * 2 * math.pi / segs + ang_offset) * r,
                           math.sin(i * 2 * math.pi / segs + ang_offset) * r, z))
            for i in range(segs)
        ])
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            f = tmp.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.material_index = mat_idx
    if profile_rz[0][0] > 1e-4:
        tmp.faces.new(rings[0][::-1]).material_index = mat_idx
    if profile_rz[-1][0] > 1e-4:
        tmp.faces.new(rings[-1]).material_index = mat_idx
    if any(abs(a) > 1e-5 for a in rot):
        bmesh.ops.rotate(tmp, verts=tmp.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(tmp, verts=tmp.verts, vec=center)
    me = bpy.data.meshes.new("_tmp_lathe")
    tmp.to_mesh(me)
    tmp.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def add_hollow_ring_to_bm(bm, r_in, r_out, z_bot, z_top, segs=24, mat_idx=0, ang_offset=0.0):
    tmp = bmesh.new()
    bi, bo, ti, to = [], [], [], []
    for i in range(segs):
        a = i * (2 * math.pi / segs) + ang_offset
        ca, sa = math.cos(a), math.sin(a)
        bi.append(tmp.verts.new((ca * r_in,  sa * r_in,  z_bot)))
        bo.append(tmp.verts.new((ca * r_out, sa * r_out, z_bot)))
        ti.append(tmp.verts.new((ca * r_in,  sa * r_in,  z_top)))
        to.append(tmp.verts.new((ca * r_out, sa * r_out, z_top)))
    for i in range(segs):
        ni = (i + 1) % segs
        for quad in [
            (ti[i], to[i], to[ni], ti[ni]),
            (bo[i], bi[i], bi[ni], bo[ni]),
            (bo[i], bo[ni], to[ni], to[i]),
            (bi[ni], bi[i], ti[i], ti[ni]),
        ]:
            tmp.faces.new(quad).material_index = mat_idx
    me = bpy.data.meshes.new("_tmp_ring")
    tmp.to_mesh(me)
    tmp.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def add_ming_cloud_bracket(bm, corner_pos, dir_u, dir_v, width, height, thickness, mat_idx=0):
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
    tmp.faces.new(front).material_index = mat_idx
    tmp.faces.new(back[::-1]).material_index = mat_idx
    m = len(pts_2d)
    for i in range(m):
        ni = (i + 1) % m
        tmp.faces.new((front[i], back[i], back[ni], front[ni])).material_index = mat_idx
    bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
    me = bpy.data.meshes.new("_tmp_cb")
    tmp.to_mesh(me)
    tmp.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[BUILD v5-NEW] Saved {path}")


# ===========================================================================
# 1. MECH_PRESSURE_PLATE — Bagua Counterweight Bronze Pressure Plate
#    Exact: Three.js (2.60 x 0.22 x 2.60 m) / Blender (2.60 x 2.60 x 0.22 m), <= 2,200 tris
#    Origin (0, 0, 0) at bottom center Z=0.00m; depressible disc top strictly Z=+0.220m!
#    REQUIRED CHILD MESHES: `Plate_Frame`, `Plate_Disc`, `Plate_RingGlow`
# ===========================================================================
def build_mech_pressure_plate():
    mats = reset_scene_with_materials()
    # Flat-to-flat 2.60m octagon -> vertex radius R = 1.30 / cos(pi/8) = 1.4071m
    c8 = math.cos(math.pi / 8.0)
    r_outer = 1.30 / c8
    r_lip = 1.18 / c8
    r_inner = 1.07 / c8

    # 1) `Plate_Frame`: Beveled Zitan rosewood outer ramped bezel (Z=0.00..0.14m) + 8 bronze corner clasps
    bm_frame = bmesh.new()
    # Smoothly ramped octagonal outer casing so rolling ball climbs effortlessly without snagging!
    tmp = bmesh.new()
    segs = 8
    ang0 = math.pi / 8.0
    prof = [
        (r_outer, 0.000), (r_lip, 0.135), (r_inner, 0.135), (r_inner, 0.028), (r_outer * 0.96, 0.000),
    ]
    rings = []
    for rad, z in prof:
        rings.append([tmp.verts.new((math.cos(i * 2 * math.pi / segs + ang0) * rad,
                                     math.sin(i * 2 * math.pi / segs + ang0) * rad, z)) for i in range(segs)])
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            tmp.faces.new((r0[i], r0[ni], r1[ni], r1[i])).material_index = 0
    me = bpy.data.meshes.new("_tmp_pf")
    tmp.to_mesh(me); tmp.free()
    bm_frame.from_mesh(me); bpy.data.meshes.remove(me)
    # Recessed dark bronze floor plate inside the frame socket (Z=0.00..0.032)
    add_lathe_to_bm(bm_frame, [(r_inner * 0.99, 0.000), (r_inner * 0.99, 0.032)], segs=8, mat_idx=1, ang_offset=ang0)
    # 8 antique bronze corner clasps wrapping the octagonal vertices
    for k in range(8):
        ang = k * (math.pi / 4.0) + ang0
        ca, sa = math.cos(ang), math.sin(ang)
        add_box_to_bm(bm_frame, (0.20, 0.14, 0.125), (ca * (r_lip * 0.99), sa * (r_lip * 0.99), 0.072),
                      rot=(0, 0, ang), bevel=0.012, mat_idx=1)
    finalize_multi_mesh("Plate_Frame", bm_frame, [get_mat(mats, "Mat_Rosewood"), get_mat(mats, "Mat_AncientBronze")],
                        smooth=False, weighted_normal=False, uv_scale=0.65)

    # 2) `Plate_Disc`: Depressible Octagonal Patinated Bronze Bagua Scale Disc (top strictly Z=+0.220m!)
    bm_disc = bmesh.new()
    r_disc = 1.035 / c8
    add_lathe_to_bm(bm_disc, [(r_disc, 0.040), (r_disc, 0.195), (r_disc * 0.97, 0.214), (0.0, 0.214)],
                    segs=8, mat_idx=0, ang_offset=ang0)
    # Recessed circular inner Huali wood calibration plate flush at Z=0.216m
    add_lathe_to_bm(bm_disc, [(0.74, 0.212), (0.74, 0.216)], segs=16, mat_idx=2)
    # Central bronze Taiji balance boss + 8 Bagua trigram bars flush strictly <= Z=0.220m!
    add_lathe_to_bm(bm_disc, [(0.24, 0.214), (0.22, 0.220)], segs=16, mat_idx=1)
    for k in range(8):
        ang = k * (math.pi / 4.0)
        ca, sa = math.cos(ang), math.sin(ang)
        # 3 concentric trigram bars (alternating solid / broken Yin-Yang Bagua strokes!)
        for row_i, rad_b in enumerate((0.40, 0.50, 0.60)):
            is_broken = ((k + row_i) % 2 == 1)
            if is_broken:
                for off_t in (-0.085, 0.085):
                    px = ca * rad_b - sa * off_t
                    py = sa * rad_b + ca * off_t
                    add_box_to_bm(bm_disc, (0.042, 0.105, 0.008), (px, py, 0.216), rot=(0, 0, ang), mat_idx=1)
            else:
                add_box_to_bm(bm_disc, (0.042, 0.275, 0.008), (ca * rad_b, sa * rad_b, 0.216), rot=(0, 0, ang), mat_idx=1)
    finalize_multi_mesh("Plate_Disc", bm_disc,
                        [get_mat(mats, "Mat_BronzeDark"), get_mat(mats, "Mat_AncientBronze"), get_mat(mats, "Mat_HualiWood")],
                        smooth=False, weighted_normal=False, uv_scale=0.8)

    # 3) `Plate_RingGlow`: Luminous Jade/Gilded Weight Ring flush at top Z = 0.220m (Bloom target!)
    bm_glow = bmesh.new()
    add_hollow_ring_to_bm(bm_glow, 0.77, 0.93, 0.212, 0.220, segs=24, mat_idx=0)
    finalize_mesh("Plate_RingGlow", bm_glow, get_mat(mats, "Mat_JadeGlow"), smooth=True, weighted_normal=False, uv_scale=1.0)

    save_blend("mech_pressure_plate.blend")


# ===========================================================================
# 2. MECH_PUZZLE_BLOCK — Heavy Xuan-Iron & Riveted Bronze Counterweight Push-Block
#    Exact: Three.js (0.96 x 0.96 x 0.96 m) / Blender (0.96 x 0.96 x 0.96 m), <= 1,800 tris
#    Origin STRICTLY at geometric cube center (0, 0, 0): bbox strictly [-0.48, +0.48]^3!
# ===========================================================================
def build_mech_puzzle_block():
    mats = reset_scene_with_materials()
    bm = bmesh.new()

    # Core beveled dark Xuan-iron / Duan stone monolith (0.932m -> armor trim spans strictly to +-0.480m!)
    add_box_to_bm(bm, (0.932, 0.932, 0.932), (0, 0, 0), bevel=0.034, segments=1, mat_idx=0)

    # 12 Antique-Bronze Structural Edge Straps framing all edges strictly to +-0.480m
    e = 0.436
    for s1 in (-e, e):
        for s2 in (-e, e):
            add_box_to_bm(bm, (0.960, 0.088, 0.088), (0.0, s1, s2), bevel=0.0, mat_idx=1)
            add_box_to_bm(bm, (0.088, 0.960, 0.088), (s1, 0.0, s2), bevel=0.0, mat_idx=1)
            add_box_to_bm(bm, (0.088, 0.088, 0.960), (s1, s2, 0.0), bevel=0.0, mat_idx=1)

    # 8 Corner Reinforced Dark-Bronze Armor Gusset Caps strictly within +-0.480m
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                add_box_to_bm(bm, (0.16, 0.16, 0.16), (sx * 0.400, sy * 0.400, sz * 0.400), bevel=0.012, mat_idx=2)

    # 4 Side Recessed Bronze Beast-Mask Ring Knockers (青铜铺首衔环) flush within +-0.478m!
    for rot_z, nx, ny in [(0, 0, 1), (math.pi, 0, -1), (-math.pi / 2, 1, 0), (math.pi / 2, -1, 0)]:
        ca, sa = math.cos(rot_z), math.sin(rot_z)
        # Escutcheon backplate & sculpted taotie lion-mask boss
        add_box_to_bm(bm, (0.44, 0.032, 0.44), (nx * 0.460, ny * 0.460, 0.0), rot=(0, 0, rot_z), bevel=0.008, mat_idx=2)
        add_box_to_bm(bm, (0.20, 0.044, 0.18), (nx * 0.456, ny * 0.456, 0.08), rot=(0, 0, rot_z), bevel=0.012, mat_idx=1)
        # Hanging circular bronze pull ring (segmented octagon) tucked inside +-0.476m
        r_ring = 0.115
        for k in range(8):
            a0 = k * (math.pi / 4.0)
            lx = math.cos(a0) * r_ring
            lz = -0.06 + math.sin(a0) * r_ring
            wx = nx * 0.462 + lx * ca
            wy = ny * 0.462 + lx * sa
            add_box_to_bm(bm, (0.095, 0.026, 0.026), (wx, wy, lz), rot=(0, a0 + math.pi / 2, rot_z), mat_idx=1)

    # Top Face Shallow-Relief Seal Script Emblem "镇" framed in recessed gold bezel (strictly Z <= +0.480m!)
    for (cx, cy, sx, sy) in [
        (0.0,  0.24, 0.52, 0.038), (0.0, -0.24, 0.52, 0.038),
        (0.24, 0.0,  0.038, 0.52), (-0.24, 0.0, 0.038, 0.52),
        # Stylized seal-script strokes for "镇" (left gold radical + right true radical)
        (-0.11,  0.12, 0.14, 0.032), (-0.11, 0.0, 0.032, 0.24), (-0.11, -0.04, 0.12, 0.030), (-0.11, -0.14, 0.14, 0.032),
        ( 0.09,  0.14, 0.18, 0.030), ( 0.09,  0.02, 0.16, 0.14), ( 0.09, -0.12, 0.20, 0.032),
    ]:
        add_box_to_bm(bm, (sx, sy, 0.022), (cx, cy, 0.468), mat_idx=1)

    finalize_multi_mesh("PuzzleBlock_Cube", bm,
                        [get_mat(mats, "Mat_GraniteDark"), get_mat(mats, "Mat_AncientBronze"), get_mat(mats, "Mat_BronzeDark")],
                        smooth=False, weighted_normal=False, uv_scale=1.1)
    save_blend("mech_puzzle_block.blend")


# ===========================================================================
# 3. MECH_TURNTABLE_BAGUA — Rotating Carved Bagua Luopan Compass Turntable
#    Exact: Three.js (5.20 x 0.28 x 5.20 m), R=2.60m, <= 2,400 tris
#    Origin STRICTLY at TOP WALKABLE DECK CENTER (0, 0, 0), body Z in [-0.28, 0.00]!
# ===========================================================================
def build_mech_turntable_bagua():
    mats = reset_scene_with_materials()

    # A. Rich Huali Wood Circular Drum (Z = -0.280..-0.012m -> crisp 10-12mm non-coplanar clearance below brass/jade!)
    bm_wood = bmesh.new()
    add_lathe_to_bm(bm_wood, [(2.32, -0.280), (2.48, -0.240), (2.52, -0.032), (2.48, -0.012), (0.0, -0.012)], segs=24)
    finalize_mesh("Turntable_HualiDrum", bm_wood, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.32)

    # B. Outer Patinated Bronze Gear-Tooth Bezel Ring (strictly R = 2.60m -> 5.20m dia, Z in [-0.24, -0.014]!)
    bm_gear = bmesh.new()
    add_hollow_ring_to_bm(bm_gear, 2.46, 2.55, -0.235, -0.014, segs=24, mat_idx=0)
    for k in range(24):
        ang = k * (2 * math.pi / 24.0)
        ca, sa = math.cos(ang), math.sin(ang)
        add_box_to_bm(bm_gear, (0.11, 0.15, 0.19), (ca * 2.545, sa * 2.545, -0.120), rot=(0, 0, ang), bevel=0.0, mat_idx=0)
    finalize_mesh("Turntable_BronzeGearRim", bm_gear, get_mat(mats, "Mat_BronzeDark"), smooth=False, weighted_normal=False, uv_scale=0.65)

    # C. Raised Gilt-Brass Luopan Compass Concentric Rings, 8 Spokes & Bagua Trigrams (Z = -0.014..-0.002m, ZERO Z-fighting!)
    bm_inlay = bmesh.new()
    for r_in, r_out in [(2.24, 2.38), (1.58, 1.66), (0.94, 1.02), (0.0, 0.42)]:
        if r_in < 1e-4:
            add_lathe_to_bm(bm_inlay, [(r_out, -0.014), (r_out, -0.002)], segs=20)
        else:
            add_hollow_ring_to_bm(bm_inlay, r_in, r_out, -0.014, -0.002, segs=24)
    for k in range(8):
        ang = k * (math.pi / 4.0)
        ca, sa = math.cos(ang), math.sin(ang)
        add_box_to_bm(bm_inlay, (1.84, 0.065, 0.012), (ca * 1.38, sa * 1.38, -0.008), rot=(0, 0, ang))
        # Bagua 3-line trigram bars inlaid cleanly between R=1.10 and R=1.48!
        ang_mid = ang + math.pi / 8.0
        cm, sm = math.cos(ang_mid), math.sin(ang_mid)
        for ri, rb in enumerate((1.14, 1.28, 1.42)):
            if (k + ri) % 2 == 0:
                add_box_to_bm(bm_inlay, (0.065, 0.44, 0.012), (cm * rb, sm * rb, -0.008), rot=(0, 0, ang_mid))
            else:
                for ot in (-0.13, 0.13):
                    add_box_to_bm(bm_inlay, (0.065, 0.17, 0.012), (cm * rb - sm * ot, sm * rb + cm * ot, -0.008), rot=(0, 0, ang_mid))
    finalize_mesh("Turntable_BrassCompass", bm_inlay, get_mat(mats, "Mat_AncientBronze"), smooth=False, weighted_normal=False, uv_scale=0.8)

    # D. 4 Cardinal Jade Compass Pointer Inlays (Z = -0.014..0.000m -> strictly Y <= 0.000m, 2mm above brass spokes!)
    bm_jade = bmesh.new()
    for k in range(4):
        ang = k * (math.pi / 2.0)
        ca, sa = math.cos(ang), math.sin(ang)
        add_box_to_bm(bm_jade, (0.36, 0.18, 0.014), (ca * 1.94, sa * 1.94, -0.007), rot=(0, 0, ang + math.pi / 4.0))
    finalize_mesh("Turntable_JadePointers", bm_jade, get_mat(mats, "Mat_CyanJade"), smooth=False, weighted_normal=False, uv_scale=1.0)

    save_blend("mech_turntable_bagua.blend")


# ===========================================================================
# 4. MECH_WIND_VALVE — Dragon-Head Bronze Wind Valve Banner Switch
#    Exact: Three.js (1.10 x 2.20 x 1.10 m) / Blender (1.10 x 1.10 x 2.20 m), <= 2,200 tris
#    Origin at base bottom center (0, 0, 0).
#    REQUIRED CHILD MESHES:
#      - `Valve_Base` (origin (0,0,0), stone plinth + bronze dragon column Z in [0, 1.45])
#      - `Valve_Vane` (PIVOT STRICTLY AT (0, 0, 1.75) in Blender -> (0, 1.75, 0) in Three.js!)
# ===========================================================================
def build_mech_wind_valve():
    mats = reset_scene_with_materials()
    c8 = math.cos(math.pi / 8.0)

    # 1) `Valve_Base` (origin at (0, 0, 0), carved Sumeru stone base + patinated bronze dragon column Z=0..1.48m)
    bm_base = bmesh.new()
    # Octagonal Sumeru carved stone plinth (strictly 1.10 x 1.10m flat-to-flat -> r = 0.55 / c8)
    r_base = 0.55 / c8
    add_lathe_to_bm(bm_base, [
        (r_base, 0.00), (r_base, 0.12), (r_base * 0.84, 0.18),
        (r_base * 0.82, 0.30), (r_base * 0.90, 0.36), (0.0, 0.36),
    ], segs=8, mat_idx=0, ang_offset=math.pi / 8.0)

    # Patinated antique bronze column with sculpted dragon collar rings & top swivel bearing cup (Z=0.36..1.46m)
    add_lathe_to_bm(bm_base, [
        (0.32, 0.36), (0.28, 0.46), (0.19, 0.56), (0.16, 0.88),
        (0.22, 0.96), (0.16, 1.04), (0.17, 1.32), (0.25, 1.40), (0.22, 1.46), (0.0, 1.46),
    ], segs=12, mat_idx=1)
    # 4 sculpted bronze dragon-cloud ear buttresses around column waist + verdigris collar ring
    add_lathe_to_bm(bm_base, [(0.23, 0.91), (0.25, 0.96), (0.22, 1.01)], segs=12, mat_idx=3)
    for k in range(4):
        ang = k * (math.pi / 2.0)
        ca, sa = math.cos(ang), math.sin(ang)
        add_box_to_bm(bm_base, (0.18, 0.09, 0.24), (ca * 0.24, sa * 0.24, 0.58), rot=(0, 0, ang), bevel=0.016, mat_idx=2)
        add_box_to_bm(bm_base, (0.14, 0.08, 0.18), (ca * 0.22, sa * 0.22, 1.30), rot=(0, -0.25, ang), bevel=0.014, mat_idx=2)

    finalize_multi_mesh("Valve_Base", bm_base,
                        [get_mat(mats, "Mat_InkStone"), get_mat(mats, "Mat_BronzeDark"),
                         get_mat(mats, "Mat_AncientBronze"), get_mat(mats, "Mat_BronzePatina")],
                        smooth=False, weighted_normal=False, uv_scale=0.9)

    # 2) `Valve_Vane` — PIVOT STRICTLY AT (0.0, 0.0, 1.75) in Blender -> (0.0, 1.75, 0.0) in Three.js!
    #    Local Z spans [-0.32, +0.45] -> world Z in [1.43, 2.20], horizontal span strictly <= 1.10m!
    bm_vane = bmesh.new()
    # Bronze swivel axle inserting into Valve_Base cup (local Z = -0.32..+0.34)
    add_lathe_to_bm(bm_vane, [(0.065, -0.32), (0.085, -0.26), (0.060, 0.34)], segs=10, mat_idx=1)
    # Ming crimson lacquer banner frame (deep #B92A22) spanning X in [-0.54, +0.54] (= 1.08m <= 1.10m!)
    add_box_to_bm(bm_vane, (0.98, 0.072, 0.44), (0.0, 0.0, 0.0), bevel=0.012, mat_idx=0)
    # Carved Rosewood top & bottom frame bars with upturned Ming scroll ears
    for sz in (-0.23, 0.23):
        add_box_to_bm(bm_vane, (1.08, 0.105, 0.068), (0.0, 0.0, sz), bevel=0.012, mat_idx=2)
    for sx in (-0.51, 0.51):
        add_box_to_bm(bm_vane, (0.068, 0.105, 0.50), (sx, 0.0, 0.0), bevel=0.012, mat_idx=2)
    # Prominent Gilt-Bronze Bullseye Target Mirror (centered squarely at local (0,0,0) = world Y=1.75m!)
    add_lathe_to_bm(bm_vane, [(0.24, -0.078), (0.26, -0.052), (0.26, 0.052), (0.24, 0.078)],
                    segs=16, rot=(math.pi / 2, 0, 0), mat_idx=1)
    # Glowing Ember/Gold Bullseye Ring on both front & back faces so players spot the target instantly!
    add_lathe_to_bm(bm_vane, [(0.16, -0.086), (0.16, 0.086)], segs=16, rot=(math.pi / 2, 0, 0), mat_idx=3)
    add_lathe_to_bm(bm_vane, [(0.085, -0.092), (0.085, 0.092)], segs=12, rot=(math.pi / 2, 0, 0), mat_idx=1)
    # Dragon-pearl bronze crown finial strictly reaching local Z = +0.45m (world Z = 2.20m!)
    add_lathe_to_bm(bm_vane, [(0.10, 0.26), (0.14, 0.31), (0.09, 0.37), (0.025, 0.45)], segs=10, mat_idx=1)

    vane_obj = finalize_multi_mesh("Valve_Vane", bm_vane,
                                   [get_mat(mats, "Mat_Cinnabar"), get_mat(mats, "Mat_AncientBronze"),
                                    get_mat(mats, "Mat_Rosewood"), get_mat(mats, "Mat_EmberCore", "Mat_GoldEmber")],
                                   smooth=False, weighted_normal=False, uv_scale=1.1)
    vane_obj.location = (0.0, 0.0, 1.75)

    save_blend("mech_wind_valve.blend")


# ===========================================================================
# 5. ENV_MING_DESK_SET — Ming Huali Side Desk (Drawers & Cloud Brackets) + 2 Official's-Hat Chairs
#    Exact: Three.js (6.00 x 3.40 x 4.20 m) / Blender (6.00 x 4.20 x 3.40 m), origin Z=0 (<=3,500 tris)
#    Directly modeled from v4_grand_study_diorama.png foreground & side Ming study furniture!
# ===========================================================================
def add_ming_armchair(bm_wood, bm_seat, cx, cy, yaw_rad):
    """Sculpts an authentic Ming Four-Post Official's-Hat Armchair (四出头官帽椅, H = 3.40m!)."""
    ca, sa = math.cos(yaw_rad), math.sin(yaw_rad)

    def place(bm_t, size, lx, ly, lz, rot_local=(0, 0, 0), bevel=0.015):
        wx = cx + lx * ca - ly * sa
        wy = cy + lx * sa + ly * ca
        r_mat = Euler((0, 0, yaw_rad)).to_matrix() @ Euler(rot_local).to_matrix()
        add_box_to_bm(bm_t, size, (wx, wy, lz), rot=r_mat.to_euler(), bevel=bevel)

    def place_bracket(lx, ly, lz, ldu, ldv, w, h, t):
        wx = cx + lx * ca - ly * sa
        wy = cy + lx * sa + ly * ca
        du = (ldu[0] * ca - ldu[1] * sa, ldu[0] * sa + ldu[1] * ca, ldu[2])
        add_ming_cloud_bracket(bm_wood, (wx, wy, lz), du, ldv, w, h, t)

    # Seat height Z=1.34m, width 1.62m (X), depth 1.38m (Y), backrest facing -Y (front is -Y facing desk!)
    sx_leg, sy_leg = 0.72, 0.60
    seat_z = 1.34

    # 4 Tapered Ming chair legs (front legs up to armrests Z=2.14m, rear posts up to headrest Z=3.24m!)
    for sx in (-sx_leg, sx_leg):
        place(bm_wood, (0.12, 0.12, 2.12), sx, -sy_leg, 1.06, bevel=0.0)
        place(bm_wood, (0.12, 0.12, 3.22), sx,  sy_leg, 1.61, bevel=0.0)

    # Authentic stepped Ming foot stretchers (front footrest lower at Z=0.34, sides at 0.48, back at 0.58)
    place(bm_wood, (1.44, 0.11, 0.09), 0.0, -sy_leg, 0.34, bevel=0.0)
    place(bm_wood, (1.44, 0.09, 0.08), 0.0,  sy_leg, 0.58, bevel=0.0)
    for sx in (-sx_leg, sx_leg):
        place(bm_wood, (0.09, 1.20, 0.09), sx, 0.0, 0.48, bevel=0.0)

    # Beveled seat frame rails + woven bamboo-mat seat inset (Mat_BambooGold)
    place(bm_wood, (1.64, 1.38, 0.14), 0.0, 0.0, seat_z, bevel=0.018)
    place(bm_seat, (1.30, 1.06, 0.025), 0.0, 0.0, seat_z + 0.068, bevel=0.0)
    # Ming cloud spandrel apron brackets under seat front & sides!
    for sx in (-1.0, 1.0):
        place_bracket(sx * 0.66, -sy_leg, seat_z - 0.06, (-sx, 0, 0), (0, 0, -1), 0.38, 0.24, 0.07)
        place_bracket(sx * sx_leg, -0.54, seat_z - 0.06, (0, 1, 0), (0, 0, -1), 0.32, 0.20, 0.07)

    # Protruding curved Ming Official's-Hat Yoke Headrest (搭脑, top strictly Z = 3.40m!)
    place(bm_wood, (1.92, 0.16, 0.14), 0.0, sy_leg + 0.02, 3.28, bevel=0.020)
    for sx in (-1.0, 1.0):
        place(bm_wood, (0.24, 0.14, 0.12), sx * 0.94, sy_leg + 0.02, 3.31, rot_local=(0, -sx * 0.20, 0), bevel=0.0)

    # Graceful S-Curved Central Backrest Splat (S形靠背板)
    place(bm_wood, (0.46, 0.08, 0.72), 0.0, sy_leg - 0.03, 1.72, rot_local=(-0.10, 0, 0), bevel=0.0)
    place(bm_wood, (0.44, 0.08, 0.72), 0.0, sy_leg + 0.02, 2.38, rot_local=( 0.08, 0, 0), bevel=0.0)
    place(bm_wood, (0.46, 0.08, 0.60), 0.0, sy_leg + 0.03, 2.96, rot_local=(-0.05, 0, 0), bevel=0.0)

    # Protruding Armrests (扶手) + S-Curved Side Braces (联帮棍)
    for sx in (-sx_leg, sx_leg):
        place(bm_wood, (0.13, 1.54, 0.10), sx, -0.06, 2.14, bevel=0.0)
        place(bm_wood, (0.08, 0.08, 0.76), sx,  0.02, 1.74, rot_local=(0.14, 0, 0), bevel=0.0)


def build_env_ming_desk_set():
    mats = reset_scene_with_materials()

    bm_wood = bmesh.new()
    bm_dark = bmesh.new()
    bm_seat = bmesh.new()
    bm_brass = bmesh.new()
    bm_cel = bmesh.new()
    bm_paper = bmesh.new()
    bm_books = bmesh.new()

    # --- A. Ming Huali Side Desk (5.92 x 2.06 x 2.22m, centered at Y = -1.04m -> rear -2.07m, front -0.01m) ---
    dy = -1.04
    desk_h = 2.22
    # Thick mitered beveled tabletop
    add_box_to_bm(bm_wood, (5.94, 2.06, 0.16), (0.0, dy, desk_h - 0.08), bevel=0.028)
    # Recessed Song waist & drawer apron box (Z = 1.58..2.06m)
    add_box_to_bm(bm_wood, (5.46, 1.78, 0.48), (0.0, dy, 1.82), bevel=0.02)
    # 4 Tapered Ming Desk Legs grounded at Z=0.00!
    for sx in (-2.68, 2.68):
        for sy in (-0.82, 0.82):
            add_box_to_bm(bm_wood, (0.22, 0.22, desk_h - 0.14), (sx, dy + sy, (desk_h - 0.14) * 0.5), bevel=0.024)
            add_box_to_bm(bm_brass, (0.24, 0.24, 0.14), (sx, dy + sy, 0.07), bevel=0.012)  # brass foot cuffs
    # Lower perimeter stretchers + left/right open book-storage shelves (matching v4_grand_study_diorama!)
    for sx in (-2.68, 2.68):
        add_box_to_bm(bm_wood, (0.14, 1.64, 0.11), (sx, dy, 0.44), bevel=0.014)
        add_box_to_bm(bm_wood, (0.14, 1.64, 0.11), (sx, dy, 1.02), bevel=0.014)
    add_box_to_bm(bm_wood, (5.36, 0.12, 0.11), (0.0, dy - 0.82, 0.44), bevel=0.014)
    add_box_to_bm(bm_wood, (1.45, 1.64, 0.09), (-1.94, dy, 0.48), bevel=0.012)
    add_box_to_bm(bm_wood, (1.45, 1.64, 0.09), ( 1.94, dy, 0.48), bevel=0.012)

    # 2 Molded Rosewood Drawer Fronts facing +Y (toward chairs) + Antique Bronze Bat-Shaped Pulls!
    for dx in (-1.35, 1.35):
        add_box_to_bm(bm_dark, (2.28, 0.07, 0.36), (dx, dy + 0.90, 1.82), bevel=0.015)
        add_box_to_bm(bm_brass, (0.34, 0.05, 0.14), (dx, dy + 0.95, 1.82), bevel=0.01)
        add_box_to_bm(bm_brass, (0.12, 0.08, 0.10), (dx, dy + 0.98, 1.78), bevel=0.01)

    # Carved Ming Cloud Corner Spandrel Brackets (卷云牙条) under desk apron at all 4 legs!
    for sy_off in (-0.82, 0.82):
        add_ming_cloud_bracket(bm_wood, (-2.57, dy + sy_off, 1.59), ( 1, 0, 0), (0, 0, -1), 0.68, 0.38, 0.11)
        add_ming_cloud_bracket(bm_wood, ( 2.57, dy + sy_off, 1.59), (-1, 0, 0), (0, 0, -1), 0.68, 0.38, 0.11)
    for sx in (-2.68, 2.68):
        add_ming_cloud_bracket(bm_wood, (sx, dy - 0.71, 1.59), (0,  1, 0), (0, 0, -1), 0.46, 0.32, 0.11)
        add_ming_cloud_bracket(bm_wood, (sx, dy + 0.71, 1.59), (0, -1, 0), (0, 0, -1), 0.46, 0.32, 0.11)

    # --- B. Two Ming Four-Post Official's-Hat Armchairs (四出头官帽椅, H=3.40m, Y <= +2.08m!) ---
    add_ming_armchair(bm_wood, bm_seat, -1.48, 1.06, math.radians(-12.0))
    add_ming_armchair(bm_wood, bm_seat,  1.48, 1.06, math.radians( 12.0))

    # --- C. Desktop Scholar Props: Celadon Tea Bowls, Celadon Tea Jar, Rolled Scrolls & Stacked Indigo Books ---
    # Small tea tray + 2 Ru-ware celadon bowls + lidded celadon tea caddy on left side of desk
    add_box_to_bm(bm_dark, (1.42, 0.96, 0.07), (-1.65, dy + 0.10, desk_h + 0.035), bevel=0.015)
    bowl_p = [(0.14, 0.0), (0.28, 0.16), (0.30, 0.26), (0.24, 0.26), (0.18, 0.10), (0.0, 0.08)]
    add_lathe_to_bm(bm_cel, bowl_p, segs=12, center=(-1.98, dy + 0.22, desk_h + 0.07))
    add_lathe_to_bm(bm_cel, bowl_p, segs=12, center=(-1.32, dy + 0.26, desk_h + 0.07))
    jar_p = [(0.18, 0.0), (0.32, 0.24), (0.30, 0.48), (0.18, 0.58), (0.22, 0.64), (0.06, 0.70)]
    add_lathe_to_bm(bm_cel, jar_p, segs=12, center=(-1.64, dy - 0.18, desk_h + 0.07))

    # Partially unfurled scroll + rolled twin Xuan scrolls on center-right of desk
    add_box_to_bm(bm_paper, (1.68, 0.92, 0.022), (0.58, dy + 0.04, desk_h + 0.011))
    add_lathe_to_bm(bm_paper, [(0.11, -0.52), (0.11, 0.52)], segs=10, center=(-0.24, dy + 0.04, desk_h + 0.11), rot=(math.pi / 2, 0, 0))
    add_lathe_to_bm(bm_dark,  [(0.06, -0.62), (0.06, 0.62)], segs=8,  center=(-0.24, dy + 0.04, desk_h + 0.11), rot=(math.pi / 2, 0, 0))
    add_lathe_to_bm(bm_paper, [(0.09, -0.56), (0.09, 0.56)], segs=10, center=( 2.10, dy - 0.10, desk_h + 0.09), rot=(math.pi / 2, 0, 0.16))
    add_lathe_to_bm(bm_paper, [(0.09, -0.56), (0.09, 0.56)], segs=10, center=( 2.34, dy - 0.14, desk_h + 0.09), rot=(math.pi / 2, 0, 0.12))

    # Stacked Indigo Thread-Bound Books neatly tucked on lower left & right desk shelves
    for bi in range(4):
        add_box_to_bm(bm_books, (1.06, 0.84, 0.13), (-1.94 + bi * 0.03, dy, 0.59 + bi * 0.14), rot=(0, 0, (bi - 1.5) * 0.04), bevel=0.0)
    for bi in range(3):
        add_box_to_bm(bm_books, (1.02, 0.82, 0.13), ( 1.94 - bi * 0.03, dy, 0.59 + bi * 0.14), rot=(0, 0, (bi - 1.0) * -0.05), bevel=0.0)

    finalize_mesh("MingDesk_HualiFrame", bm_wood, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.32)
    finalize_mesh("MingDesk_RosewoodTrim", bm_dark, get_mat(mats, "Mat_Rosewood"), smooth=True, weighted_normal=True, uv_scale=0.45)
    finalize_mesh("MingDesk_WovenSeats", bm_seat, get_mat(mats, "Mat_BambooGold"), smooth=False, weighted_normal=False, uv_scale=0.8)
    finalize_mesh("MingDesk_BronzeHardware", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.9)
    finalize_mesh("MingDesk_CeladonTea", bm_cel, get_mat(mats, "Mat_Celadon"), smooth=True, weighted_normal=False, uv_scale=0.8)
    finalize_mesh("MingDesk_Scrolls", bm_paper, get_mat(mats, "Mat_XuanPaper"), smooth=True, weighted_normal=False, uv_scale=0.6)
    finalize_mesh("MingDesk_IndigoBooks", bm_books, get_mat(mats, "Mat_IndigoCloth"), smooth=False, weighted_normal=False, uv_scale=0.6)

    save_blend("env_ming_desk_set.blend")


if __name__ == "__main__":
    build_mech_pressure_plate()
    build_mech_puzzle_block()
    build_mech_turntable_bagua()
    build_mech_wind_valve()
    build_env_ming_desk_set()
    print("[STAGE5-V5] All 5 brand-new v5 puzzle & Ming furniture assets built.")
