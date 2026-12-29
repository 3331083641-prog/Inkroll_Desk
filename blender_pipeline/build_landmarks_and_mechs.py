"""
build_landmarks_and_mechs.py — Blender 5.2.2 Core Landmarks, Rails & Dynamic Mechanisms (v2 Deep Polish)
Strictly loads shared materials from assets/blender_source/materials_library.blend.
Upgrades geometric detail, multi-material accents, rosewood bases, dragon sculptures, and bronze reliefs
while strictly preserving exact gameplay clearances (1.35m brush rack gate) and hinge Origins!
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
    with bpy.data.libraries.load(MAT_LIB, link=False) as (data_from, data_to):
        data_to.materials = list(data_from.materials)
    return {m.name: m for m in bpy.data.materials}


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


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[BUILD v2] Saved {path}")


def make_box_bm(size, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.04, segments=1):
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
    me = bpy.data.meshes.new("_tmp_merge")
    src.to_mesh(me)
    src.free()
    dst.from_mesh(me)
    bpy.data.meshes.remove(me)


def add_lathe_to_bm(bm, profile_rz, segs=16, center=(0, 0, 0), rot=(0, 0, 0)):
    tmp = bmesh.new()
    rings = []
    for r, z in profile_rz:
        rings.append([tmp.verts.new((math.cos(i * 2 * math.pi / segs) * r, math.sin(i * 2 * math.pi / segs) * r, z)) for i in range(segs)])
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


# ---------------------------------------------------------------------------
# 1. LANDMARK: DUAN INKSTONE ON CARVED ROSEWOOD CRADLE BASE (4.48 x 3.48 x 0.62m)
#    v4 Artisan Upgrade: Song waisted rosewood joinery, antique bronze corner Ruyi clasps,
#    stepped ink-grinding hall & resting gilded Huizhou pine-soot inkstick on far brow!
# ---------------------------------------------------------------------------
def build_inkstone():
    mats = reset_scene_with_materials()

    # Carved Rosewood Fitted Cradle Box (束腰紫檀砚匣) with 4 corner cloud feet & recessed waist
    bm_wood = bmesh.new()
    merge_bm(bm_wood, make_box_bm((4.48, 3.48, 0.12), (0.0, 0.0, 0.12), bevel=0.03))
    # Recessed Song waist (束腰)
    merge_bm(bm_wood, make_box_bm((4.24, 3.24, 0.05), (0.0, 0.0, 0.065), bevel=0.012))
    for sx in (-1.92, 1.92):
        for sy in (-1.42, 1.42):
            merge_bm(bm_wood, make_box_bm((0.52, 0.52, 0.08), (sx, sy, 0.04), bevel=0.02))
    # Raised beveled perimeter cradle lip holding the Duan stone
    for sx in (-2.17, 2.17):
        merge_bm(bm_wood, make_box_bm((0.15, 3.46, 0.14), (sx, 0.0, 0.22), bevel=0.025))
    for sy in (-1.67, 1.67):
        merge_bm(bm_wood, make_box_bm((4.46, 0.15, 0.14), (0.0, sy, 0.22), bevel=0.025))
    finalize_mesh("Inkstone_RosewoodBase", bm_wood, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.5)

    # 4 Antique Bronze Ruyi Corner Clasps + Resting Gilded Inkstick Plaque
    bm_br = bmesh.new()
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            merge_bm(bm_br, make_box_bm((0.42, 0.12, 0.18), (sx * 2.04, sy * 1.71, 0.20), bevel=0.015))
            merge_bm(bm_br, make_box_bm((0.12, 0.42, 0.18), (sx * 2.21, sy * 1.54, 0.20), bevel=0.015))
    # Gilded inscription plaque on resting pine-soot inkstick along back-right brow
    merge_bm(bm_br, make_box_bm((0.96, 0.22, 0.018), (1.02, 1.38, 0.652), rot=(0, 0, -0.08), bevel=0.004))
    finalize_mesh("Inkstone_BronzeMounts", bm_br, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=1.0)

    # Smooth sculpted 16x14 Duan slate stone slab with curved cloud-brow & crescent ink well
    bm = bmesh.new()
    nx, ny = 16, 14
    sx, sy, h_base, h_top = 4.16, 3.16, 0.16, 0.56
    top_grid, bot_grid = [], []
    for j in range(ny + 1):
        tr, br = [], []
        vn = (j / ny) * 2.0 - 1.0
        for i in range(nx + 1):
            un = (i / nx) * 2.0 - 1.0
            r_corner = (abs(un) ** 4 + abs(vn) ** 4) ** 0.25
            x = un * (sx * 0.5) * (1.0 - 0.04 * max(0.0, r_corner - 0.8))
            y = vn * (sy * 0.5) * (1.0 - 0.04 * max(0.0, r_corner - 0.8))

            rad_ell = math.hypot(un / 0.78, (vn + 0.04) / 0.74)
            z_top = h_top
            if rad_ell < 1.0:
                t = 0.5 * (1.0 + math.cos(rad_ell * math.pi))
                well_extra = 0.11 * max(0.0, math.sin(max(0.0, (vn - 0.05) / 0.72) * math.pi))
                # Subtle stepped ink-hall ledge around grinding deck
                z_top = h_top - (0.16 * t + well_extra * t)
            elif vn > 0.72 and abs(un) < 0.78:
                # Sculpted auspicious Ruyi cloud-scroll relief bosses along back brow (雕云砚额)
                cloud = 0.044 * (0.5 + 0.5 * math.cos(un * math.pi * 4.5))
                z_top = h_top + cloud

            tr.append(bm.verts.new((x, y, z_top)))
            br.append(bm.verts.new((x * 0.97, y * 0.97, h_base)))
        top_grid.append(tr)
        bot_grid.append(br)

    for j in range(ny):
        for i in range(nx):
            bm.faces.new((top_grid[j][i], top_grid[j][i + 1], top_grid[j + 1][i + 1], top_grid[j + 1][i]))
            bm.faces.new((bot_grid[j][i + 1], bot_grid[j][i], bot_grid[j + 1][i], bot_grid[j + 1][i + 1]))
    for i in range(nx):
        bm.faces.new((bot_grid[0][i], bot_grid[0][i + 1], top_grid[0][i + 1], top_grid[0][i]))
        bm.faces.new((top_grid[ny][i], top_grid[ny][i + 1], bot_grid[ny][i + 1], bot_grid[ny][i]))
    for j in range(ny):
        bm.faces.new((top_grid[j][0], top_grid[j + 1][0], bot_grid[j + 1][0], bot_grid[j][0]))
        bm.faces.new((bot_grid[j][nx], bot_grid[j + 1][nx], top_grid[j + 1][nx], top_grid[j][nx]))

    finalize_mesh("Inkstone_Body", bm, mats["Mat_InkStone"], smooth=True, weighted_normal=False, uv_scale=0.45)

    # Glossy wet pine-soot ink pool nestled smoothly inside the carved well + resting inkstick bar
    bm_pool = bmesh.new()
    bmesh.ops.create_cone(bm_pool, cap_ends=True, segments=22, radius1=1.35, radius2=1.35, depth=0.024)
    bmesh.ops.scale(bm_pool, verts=bm_pool.verts, vec=(1.04, 0.64, 1.0))
    bmesh.ops.translate(bm_pool, verts=bm_pool.verts, vec=(0.0, 0.34, 0.375))
    # Resting pine-soot Huizhou inkstick perched safely on far-right brow rim (outside spawn basin!)
    merge_bm(bm_pool, make_box_bm((1.22, 0.32, 0.11), (1.02, 1.38, 0.60), rot=(0, 0, -0.08), bevel=0.02))
    finalize_mesh("Inkstone_Pool", bm_pool, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=0.9)

    save_blend("landmark_inkstone.blend")


# ---------------------------------------------------------------------------
# 2. LANDMARK: ROSEWOOD BRUSH RACK LOW ARCHWAY GATE (STRICT clearance height 1.35m!)
#    v4 Artisan Upgrade: 8-station scrolled cabriole legs, openwork upper Song gallery rail,
#    coiled volute scroll feet, octagonal jade medallion bezel & bronze shoe caps!
# ---------------------------------------------------------------------------
def build_brush_rack():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    clearance_z = 1.35
    beam_h = 0.24
    beam_d = 0.26

    # Main carved rosewood crossbeam (bottom strictly at z = 1.35m!)
    merge_bm(bm, make_box_bm((4.52, beam_d, beam_h), (0.0, 0.0, clearance_z + beam_h * 0.5), bevel=0.035))
    # Upper Song openwork gallery lintel strictly ABOVE z = 1.59m!
    merge_bm(bm, make_box_bm((4.24, 0.15, 0.10), (0.0, 0.0, clearance_z + beam_h + 0.16), bevel=0.02))
    for rx in (-1.75, -1.05, -0.35, 0.35, 1.05, 1.75):
        merge_bm(bm, make_box_bm((0.08, 0.11, 0.14), (rx, 0.0, clearance_z + beam_h + 0.07), bevel=0.01))

    for sx in (-1.0, 1.0):
        # Sculpted upturned dragon-cloud scroll eaves at beam ends
        merge_bm(bm, make_box_bm((0.40, beam_d * 0.88, 0.20), (sx * 2.34, 0.0, clearance_z + beam_h + 0.04), rot=(0, -sx * 0.22, 0), bevel=0.035))
        merge_bm(bm, make_box_bm((0.24, beam_d * 0.76, 0.18), (sx * 2.50, 0.0, clearance_z + beam_h + 0.16), rot=(0, -sx * 0.45, 0), bevel=0.03))
        # Tiny curled volute tip
        merge_bm(bm, make_box_bm((0.14, 0.18, 0.12), (sx * 2.46, 0.0, clearance_z + beam_h + 0.26), rot=(0, sx * 0.3, 0), bevel=0.02))

        # Smoother 8-station S-curved cabriole pillar legs at |x| ~ 1.88m (central lane 100% open!)
        leg_pts = [
            (sx * 1.90, 0.0, 0.10, 0.25, 0.27),
            (sx * 2.02, 0.0, 0.26, 0.22, 0.24),
            (sx * 2.00, 0.0, 0.48, 0.19, 0.22),
            (sx * 1.88, 0.0, 0.70, 0.18, 0.22),
            (sx * 1.81, 0.0, 0.92, 0.18, 0.22),
            (sx * 1.85, 0.0, 1.14, 0.20, 0.23),
            (sx * 1.90, 0.0, 1.38, 0.24, 0.25),
        ]
        rings = []
        for lx, ly, lz, wx, wy in leg_pts:
            rings.append([
                bm.verts.new((lx - wx * 0.5, ly - wy * 0.5, lz)),
                bm.verts.new((lx + wx * 0.5, ly - wy * 0.5, lz)),
                bm.verts.new((lx + wx * 0.5, ly + wy * 0.5, lz)),
                bm.verts.new((lx - wx * 0.5, ly + wy * 0.5, lz)),
            ])
        for ri in range(len(rings) - 1):
            r0, r1 = rings[ri], rings[ri + 1]
            for k in range(4):
                nk = (k + 1) % 4
                bm.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])

        # Stepped splayed trestle feet + coiled scroll volute toes
        merge_bm(bm, make_box_bm((0.50, 1.08, 0.13), (sx * 1.90, 0.0, 0.065), bevel=0.03))
        merge_bm(bm, make_box_bm((0.36, 0.72, 0.12), (sx * 1.90, 0.0, 0.17), bevel=0.025))
        for sy in (-0.50, 0.50):
            merge_bm(bm, make_box_bm((0.34, 0.18, 0.16), (sx * 1.90, sy, 0.14), bevel=0.028))

        # Carved Song cloud-scroll spandrel brackets (雀替) tucked strictly at |x| >= 1.54m!
        merge_bm(bm, make_box_bm((0.34, 0.14, 0.22), (sx * 1.66, 0.0, clearance_z - 0.10), bevel=0.025))
        merge_bm(bm, make_box_bm((0.18, 0.12, 0.20), (sx * 1.76, 0.0, clearance_z - 0.25), bevel=0.02))

    # 5 sculpted brush-rest saddles along upper ridge
    for px in (-1.40, -0.70, 0.0, 0.70, 1.40):
        merge_bm(bm, make_box_bm((0.20, 0.20, 0.12), (px, 0.0, clearance_z + beam_h + 0.24), bevel=0.03))

    finalize_mesh("Landmark_BrushRack", bm, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.8)

    # Central Octagonal White Jade Medallion Plaque + Jade Hanging Brush Ferrules
    bm_jade = bmesh.new()
    add_lathe_to_bm(bm_jade, [(0.22, -0.155), (0.24, -0.13), (0.24, 0.13), (0.22, 0.155)], segs=8,
                    center=(0.0, 0.0, clearance_z + beam_h * 0.5), rot=(math.pi / 2, 0, 0))
    for sx in (-1.64, 1.64):
        add_lathe_to_bm(bm_jade, [(0.048, -0.44), (0.052, -0.52)], segs=8, center=(sx, 0.18, clearance_z + 0.02))
    finalize_mesh("BrushRack_JadePlaque", bm_jade, mats["Mat_WhiteJade"], smooth=True, weighted_normal=True, uv_scale=1.2)

    # Antique Bronze Bezel Frame, Foot Shoe Caps & Outer Hanging Brush Shafts
    bm_bronze = bmesh.new()
    add_lathe_to_bm(bm_bronze, [(0.26, -0.145), (0.27, 0.0), (0.26, 0.145)], segs=8,
                    center=(0.0, 0.0, clearance_z + beam_h * 0.5), rot=(math.pi / 2, 0, 0))
    for sx in (-1.0, 1.0):
        for sy in (-0.50, 0.50):
            merge_bm(bm_bronze, make_box_bm((0.36, 0.12, 0.10), (sx * 1.90, sy * 1.04, 0.05), bevel=0.015))
        add_lathe_to_bm(bm_bronze, [(0.025, 0.0), (0.03, -0.10), (0.044, -0.44)], segs=8, center=(sx * 1.64, 0.18, clearance_z + 0.02))
    finalize_mesh("BrushRack_BronzeAccents", bm_bronze, mats["Mat_AncientBronze"], smooth=True, weighted_normal=False, uv_scale=1.0)

    bm_hair = bmesh.new()
    for sx in (-1.64, 1.64):
        add_lathe_to_bm(bm_hair, [(0.044, 0.0), (0.048, -0.08), (0.025, -0.19), (0.004, -0.26)], segs=8, center=(sx, 0.18, clearance_z - 0.50))
    finalize_mesh("BrushRack_HangingTips", bm_hair, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=1.0)

    save_blend("landmark_brush_rack.blend")


# ---------------------------------------------------------------------------
# 3. LANDMARK: ORNATE TWIN-EAR ANTIQUE BRONZE BOSHAN MOUNTAIN CENSER (dia 1.9m, h 2.52m)
#    v4 Artisan Upgrade: crisp lotus-collar stem, faceted Boshan fairy-mountain peaks with
#    ridge crests & smoke cave arches, twin dragon-ring handles, strictly <= 2,400 tris!
# ---------------------------------------------------------------------------
def build_censer():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    segs = 14

    # Carved octagonal-feel lotus-petal drip pedestal dish (仰莲承盘) at z = 0..0.15m
    dish_prof = [(0.84, 0.00), (0.94, 0.06), (0.96, 0.14), (0.86, 0.15), (0.76, 0.07), (0.0, 0.06)]
    add_lathe_to_bm(bm, dish_prof, segs=segs)

    # Main censer chalice body with crisp mid-stem lotus collar & flared lip molding
    lathe = [
        (0.58, 0.06), (0.55, 0.14), (0.40, 0.24), (0.28, 0.38),
        (0.35, 0.48), (0.26, 0.58), (0.36, 0.74), (0.70, 0.96),
        (0.86, 1.18), (0.89, 1.30), (0.83, 1.40), (0.72, 1.36), (0.62, 1.22),
    ]
    add_lathe_to_bm(bm, lathe, segs=segs)

    # 3 sculpted cabriole beast-paw tripod legs + taotie shoulder masks
    for i in range(3):
        ang = i * (2 * math.pi / 3)
        ca, sa = math.cos(ang), math.sin(ang)
        merge_bm(bm, make_box_bm((0.24, 0.28, 0.26), (ca * 0.70, sa * 0.70, 0.86), rot=(0, 0, ang), bevel=0.03))
        merge_bm(bm, make_box_bm((0.18, 0.22, 0.56), (ca * 0.65, sa * 0.65, 0.45), rot=(0.18 * sa, -0.18 * ca, ang), bevel=0.03))
        merge_bm(bm, make_box_bm((0.25, 0.29, 0.12), (ca * 0.71, sa * 0.71, 0.12), rot=(0, 0, ang), bevel=0.02))

    # Twin ornate bronze dragon-ear handles with suspended loose rings
    for sx in (-1.0, 1.0):
        merge_bm(bm, make_box_bm((0.28, 0.18, 0.24), (sx * 0.93, 0.0, 1.22), bevel=0.03))
        tmp_r = bmesh.new()
        r_maj, r_min = 0.18, 0.034
        ring_loops = []
        for a_i in range(8):
            a = a_i * (2 * math.pi / 8)
            c_pt = Vector((sx * 1.02, math.cos(a) * r_maj, 1.04 + math.sin(a) * r_maj))
            n_rad = Vector((0, math.cos(a), math.sin(a)))
            n_perp = Vector((1, 0, 0))
            ring_loops.append([
                tmp_r.verts.new(c_pt + (n_rad * math.cos(b * 2 * math.pi / 6) + n_perp * math.sin(b * 2 * math.pi / 6)) * r_min)
                for b in range(6)
            ])
        for a_i in range(8):
            na = (a_i + 1) % 8
            for b in range(6):
                nb = (b + 1) % 6
                tmp_r.faces.new((ring_loops[a_i][b], ring_loops[na][b], ring_loops[na][nb], ring_loops[a_i][nb]))
        merge_bm(bm, tmp_r)

    def add_peak_to(target_bm, cx, cy, cz, rx, ry, h, twist=0.0):
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=6, radius1=1.0, radius2=0.05, depth=h)
        for v in tmp.verts:
            zf = (v.co.z + h * 0.5) / h
            v.co.x = v.co.x * rx + math.sin(zf * 3.0 + twist) * 0.038
            v.co.y = v.co.y * ry + math.cos(zf * 3.0 + twist) * 0.038
            v.co.z += cz + h * 0.5
            v.co.x += cx
            v.co.y += cy
        merge_bm(target_bm, tmp)

    # Golden bronze inner Boshan peaks & soaring central immortal summit + phoenix finial
    for i in range(6):
        ang = i * (2 * math.pi / 6) + 0.32
        add_peak_to(bm, math.cos(ang) * 0.32, math.sin(ang) * 0.32, 1.46, 0.23, 0.21, 0.80, twist=i + 2)
    add_peak_to(bm, 0.0, 0.0, 1.56, 0.27, 0.27, 0.94, twist=0.5)
    # Tiny sculpted mountain-top pearl finial
    add_lathe_to_bm(bm, [(0.04, 2.46), (0.075, 2.52), (0.015, 2.60)], segs=8)

    finalize_mesh("Censer_BronzeBody", bm, mats["Mat_AncientBronze"], smooth=False, weighted_normal=False, uv_scale=0.8)

    # Verdigris patinated outer ring of 8 stepped lower mountain crags + waist relief band + dish inlay
    bm_pat = bmesh.new()
    add_lathe_to_bm(bm_pat, [(0.87, 1.13), (0.90, 1.24), (0.875, 1.32), (0.82, 1.32)], segs=14)
    add_lathe_to_bm(bm_pat, [(0.84, 0.07), (0.88, 0.135), (0.82, 0.135)], segs=14)
    for i in range(8):
        ang = i * (2 * math.pi / 8)
        add_peak_to(bm_pat, math.cos(ang) * 0.56, math.sin(ang) * 0.56, 1.32, 0.23, 0.20, 0.58, twist=i)
    finalize_mesh("Censer_PatinaBand", bm_pat, mats["Mat_BronzePatina"], smooth=False, weighted_normal=False, uv_scale=1.1)

    # Glowing golden incense ember core + 6 openwork cave-mouth firelight vents
    bm_glow = bmesh.new()
    bmesh.ops.create_icosphere(bm_glow, subdivisions=2, radius=0.44)
    bmesh.ops.translate(bm_glow, verts=bm_glow.verts, vec=(0.0, 0.0, 1.60))
    for i in range(6):
        ang = i * (2 * math.pi / 6)
        merge_bm(bm_glow, make_box_bm((0.16, 0.16, 0.22), (math.cos(ang) * 0.45, math.sin(ang) * 0.45, 1.58), rot=(0, 0, ang), bevel=0.025))
    finalize_mesh("Censer_EmberCore", bm_glow, mats["Mat_GoldEmber"], smooth=True, weighted_normal=False, uv_scale=1.0)

    save_blend("landmark_censer.blend")


# ---------------------------------------------------------------------------
# 4. LANDMARK: WHITE JADE COILED-DRAGON IMPERIAL SEAL GOAL DAIS
#    v4 Artisan Upgrade: Palace Sumeru waisted rosewood dais, antique bronze frieze strips,
#    double-strand vermilion imperial tassel, sculpted horned dragon snout & 7 jade spine crests!
# ---------------------------------------------------------------------------
def build_jade_seal():
    mats = reset_scene_with_materials()

    # Two-tier Palace Sumeru Rosewood Dais (宫廷束腰须弥座)
    bm_base = bmesh.new()
    merge_bm(bm_base, make_box_bm((3.32, 3.32, 0.16), (0.0, 0.0, 0.08), bevel=0.04))
    merge_bm(bm_base, make_box_bm((3.04, 3.04, 0.10), (0.0, 0.0, 0.20), bevel=0.02))  # recessed Sumeru waist
    merge_bm(bm_base, make_box_bm((2.82, 2.82, 0.20), (0.0, 0.0, 0.34), bevel=0.04))
    finalize_mesh("JadeSeal_Dais", bm_base, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.6)

    # Antique Bronze Ruyi Corner Mounts + 4 Sumeru Waist Fretwork Plates + Tassel Cap
    bm_br = bmesh.new()
    for sx in (-1.56, 1.56):
        for sy in (-1.56, 1.56):
            merge_bm(bm_br, make_box_bm((0.36, 0.36, 0.22), (sx, sy, 0.11), bevel=0.02))
    for rot_z, cx, cy in [(0, 0, 1.53), (0, 0, -1.53), (math.pi / 2, 1.53, 0), (math.pi / 2, -1.53, 0)]:
        merge_bm(bm_br, make_box_bm((1.72, 0.04, 0.075), (cx, cy, 0.20), rot=(0, 0, rot_z), bevel=0.008))
    # Gilded bronze bead cap atop the silk tassel tuft
    add_lathe_to_bm(bm_br, [(0.08, 0.56), (0.11, 0.62), (0.07, 0.68)], segs=8, center=(0.90, 0.90, 0.0))
    finalize_mesh("JadeSeal_BronzeCorners", bm_br, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=1.0)

    # Vermilion cinnabar stamp cushion bed + sculpted double-strand imperial silk tassel!
    bm_pad = make_box_bm((2.28, 2.28, 0.06), (0.0, 0.0, 0.465), bevel=0.025)
    tassel_pts = [
        (0.00,  0.02, 1.32, 0.07),
        (0.32,  0.32, 1.26, 0.065),
        (0.72,  0.68, 1.18, 0.06),
        (0.84,  0.80, 0.94, 0.06),
        (0.88,  0.86, 0.72, 0.07),
        (0.92,  0.92, 0.50, 0.115),
        (1.06,  0.88, 0.48, 0.095),
    ]
    for px, py, pz, r in tassel_pts:
        merge_bm(bm_pad, make_box_bm((r * 2.1, r * 1.8, r * 2.0), (px, py, pz), rot=(0.2, 0.2, 0.78), bevel=0.015))
    finalize_mesh("JadeSeal_CinnabarPad", bm_pad, mats["Mat_Cinnabar"], smooth=True, weighted_normal=True, uv_scale=1.0)

    # Celadon-Jade carved cloud-relief side panels & 7 dorsal dragon spine crests
    bm_cyan = bmesh.new()
    for rot_z, cx, cy in [(0, 0, 0.808), (0, 0, -0.808), (math.pi / 2, 0.808, 0), (math.pi / 2, -0.808, 0)]:
        merge_bm(bm_cyan, make_box_bm((1.18, 0.038, 0.42), (cx, cy, 0.85), rot=(0, 0, rot_z), bevel=0.01))
    for fin_pos in [
        (-0.46, -0.14, 1.48), (-0.42, 0.08, 1.66), (-0.20, 0.24, 1.90),
        (0.04, 0.06, 2.06), (0.28, -0.12, 1.90), (0.40, 0.10, 1.72), (0.22, 0.34, 1.96),
    ]:
        merge_bm(bm_cyan, make_box_bm((0.045, 0.14, 0.15), fin_pos, rot=(0.25, 0, 0.2), bevel=0.01))
    finalize_mesh("JadeSeal_CyanInlay", bm_cyan, mats["Mat_CyanJade"], smooth=True, weighted_normal=True, uv_scale=0.9)

    # Translucent Mutton-Fat White Jade square seal block + Coiled Song Dragon (蟠龙钮)
    bm_jade = bmesh.new()
    merge_bm(bm_jade, make_box_bm((1.60, 1.60, 0.72), (0.0, 0.0, 0.85), bevel=0.065, segments=2))
    merge_bm(bm_jade, make_box_bm((1.30, 1.30, 0.11), (0.0, 0.0, 1.24), bevel=0.03))

    dragon_pts = [
        (Vector((-0.44, -0.38, 1.26)), 0.085),
        (Vector((-0.52, -0.06, 1.46)), 0.138),
        (Vector((-0.32,  0.24, 1.72)), 0.162),
        (Vector(( 0.00,  0.10, 1.93)), 0.178),
        (Vector(( 0.30, -0.16, 1.77)), 0.162),
        (Vector(( 0.46,  0.08, 1.56)), 0.152),
        (Vector(( 0.26,  0.34, 1.80)), 0.158),
        (Vector(( 0.04,  0.45, 2.05)), 0.190),  # sculpted imperial dragon head
        (Vector(( 0.02,  0.70, 1.98)), 0.122),  # dragon snout
    ]
    d_rings = []
    for p, rad in dragon_pts:
        rv = []
        for i in range(8):
            ang = i * (2 * math.pi / 8)
            spine_spike = 1.28 if i == 2 else 1.0
            rv.append(bm_jade.verts.new(p + Vector((math.cos(ang) * rad, math.sin(ang) * rad * 0.74, math.sin(ang) * rad * spine_spike))))
        d_rings.append(rv)
    for ri in range(len(d_rings) - 1):
        r0, r1 = d_rings[ri], d_rings[ri + 1]
        for i in range(8):
            ni = (i + 1) % 8
            bm_jade.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm_jade.faces.new(d_rings[0][::-1])
    bm_jade.faces.new(d_rings[-1])

    # Four gripping clawed legs
    for lx, ly in [(-0.38, 0.26), (0.38, 0.26), (-0.36, -0.26), (0.36, -0.26)]:
        merge_bm(bm_jade, make_box_bm((0.16, 0.19, 0.36), (lx, ly, 1.38), rot=(0.2, -lx * 0.4, 0), bevel=0.03))

    # Swept imperial dragon horns, mane crest & flowing whiskers
    merge_bm(bm_jade, make_box_bm((0.12, 0.22, 0.08), (0.04, 0.56, 2.13), rot=(0.15, 0, 0), bevel=0.015))
    for sx in (-1.0, 1.0):
        merge_bm(bm_jade, make_box_bm((0.06, 0.32, 0.06), (0.04 + sx * 0.11, 0.28, 2.19), rot=(0.48, 0, sx * 0.30), bevel=0.015))
        merge_bm(bm_jade, make_box_bm((0.26, 0.04, 0.04), (0.02 + sx * 0.18, 0.64, 1.95), rot=(0, 0.2 * sx, sx * 0.35), bevel=0.008))

    finalize_mesh("JadeSeal_Jade", bm_jade, mats["Mat_WhiteJade"], smooth=True, weighted_normal=True, uv_scale=0.8)
    save_blend("landmark_jade_seal.blend")


# ---------------------------------------------------------------------------
# 5. MECHANISM: PAPER-CUTTER PENDULUM BLADE (Origin strictly at top hinge (0,0,0))
# ---------------------------------------------------------------------------
def build_cutter_blade():
    mats = reset_scene_with_materials()

    bm_arm = bmesh.new()
    merge_bm(bm_arm, make_box_bm((0.14, 0.22, 3.10), (0.0, 0.0, -1.60), bevel=0.028))
    finalize_mesh("Cutter_Arm", bm_arm, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.8)

    # Ornate bronze hinge drum & dragon-bolster blade clamp
    bm_br = bmesh.new()
    add_lathe_to_bm(bm_br, [(0.24, -0.24), (0.24, 0.24)], segs=14, rot=(0, math.pi / 2, 0))
    merge_bm(bm_br, make_box_bm((0.46, 0.32, 0.28), (0.0, 0.0, -3.08), bevel=0.035))
    for rx in (-0.36, 0.0, 0.36):
        merge_bm(bm_br, make_box_bm((0.08, 0.16, 0.08), (rx, 0.0, -3.22), bevel=0.015))
    finalize_mesh("Cutter_BronzeBolster", bm_br, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=1.0)

    # Gleaming crescent steel guillotine blade (z = -3.14..-3.85, width 1.38m)
    bm_blade = bmesh.new()
    segs = 14
    top_f, top_b, mid_f, mid_b, bot_edge = [], [], [], [], []
    for i in range(segs + 1):
        t = (i / segs) * 2.0 - 1.0
        x = t * 0.70
        z_top = -3.12 - 0.08 * (t * t)
        z_mid = -3.56 + 0.14 * (t * t)
        z_bot = -3.85 + 0.24 * (t * t)
        th = 0.052 * (1.0 - 0.32 * abs(t))
        top_f.append(bm_blade.verts.new((x,  th, z_top)))
        top_b.append(bm_blade.verts.new((x, -th, z_top)))
        mid_f.append(bm_blade.verts.new((x,  th * 0.72, z_mid)))
        mid_b.append(bm_blade.verts.new((x, -th * 0.72, z_mid)))
        bot_edge.append(bm_blade.verts.new((x, 0.0, z_bot)))
    for i in range(segs):
        bm_blade.faces.new((top_f[i], top_f[i + 1], mid_f[i + 1], mid_f[i]))
        bm_blade.faces.new((mid_f[i], mid_f[i + 1], bot_edge[i + 1], bot_edge[i]))
        bm_blade.faces.new((top_b[i + 1], top_b[i], mid_b[i], mid_b[i + 1]))
        bm_blade.faces.new((mid_b[i + 1], mid_b[i], bot_edge[i], bot_edge[i + 1]))
        bm_blade.faces.new((top_b[i], top_b[i + 1], top_f[i + 1], top_f[i]))
    bm_blade.faces.new((top_b[0], top_f[0], mid_f[0], bot_edge[0], mid_b[0]))
    bm_blade.faces.new((top_f[-1], top_b[-1], mid_b[-1], bot_edge[-1], mid_f[-1]))
    finalize_mesh("Cutter_SteelBlade", bm_blade, mats["Mat_SteelBlade"], smooth=False, weighted_normal=False, uv_scale=1.2)

    save_blend("mech_cutter_blade.blend")


# ---------------------------------------------------------------------------
# 6. MECHANISM: SONG TEMPLE BRONZE BELL WITH ACOUSTIC STUDS (Origin at top ring (0,0,0))
# ---------------------------------------------------------------------------
def build_bronze_bell():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    segs = 18
    profile = [
        (0.08,  0.00), (0.15, -0.08), (0.11, -0.15),
        (0.25, -0.22), (0.29, -0.36), (0.32, -0.38), (0.30, -0.42),
        (0.34, -0.66), (0.38, -0.70), (0.36, -0.74),
        (0.42, -0.92), (0.41, -0.97), (0.34, -0.97),
        (0.28, -0.74), (0.21, -0.30), (0.04, -0.24),
    ]
    add_lathe_to_bm(bm, profile, segs=segs)

    # Twin-dragon suspension arch (蒲牢钮) at top + 18 acoustic bronze bosses (乳丁) around bell waist!
    for sx in (-0.11, 0.11):
        merge_bm(bm, make_box_bm((0.06, 0.14, 0.18), (sx, 0.0, -0.10), rot=(0, sx * 1.8, 0), bevel=0.015))
    for row_z, rad in [(-0.48, 0.315), (-0.58, 0.33)]:
        for k in range(9):
            ang = k * (2 * math.pi / 9)
            merge_bm(bm, make_box_bm((0.045, 0.045, 0.045), (math.cos(ang) * rad, math.sin(ang) * rad, row_z), rot=(0, 0, ang), bevel=0.0))

    # Hanging bronze clapper rod & striker ball
    add_lathe_to_bm(bm, [(0.025, -0.28), (0.025, -0.82), (0.11, -0.89), (0.08, -0.96)], segs=10)

    finalize_mesh("Mech_BronzeBell", bm, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=1.2)
    save_blend("mech_bronze_bell.blend")


# ---------------------------------------------------------------------------
# 7. UPGRADED TRACK MODULES (Brush Rail, Song Books, Bronze Ruler, Tea Tray, Scroll Roller)
# ---------------------------------------------------------------------------
def build_brush_rail():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    segs = 16
    stations = [(-4.00, 0.15), (-3.92, 0.215), (-1.8, 0.22), (0.0, 0.22), (1.8, 0.22), (3.08, 0.225)]
    rings = [[bm.verts.new((math.cos(i * 2 * math.pi / segs) * r, y, math.sin(i * 2 * math.pi / segs) * r)) for i in range(segs)] for y, r in stations]
    for ri in range(len(rings) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[ri][i], rings[ri + 1][i], rings[ri + 1][ni], rings[ri][ni]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    finalize_mesh("BrushRail_Shaft", bm, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.5)

    # White jade & bronze ferrule collar (笔斗玉箍)
    bm_fer = bmesh.new()
    f_st = [(3.08, 0.24), (3.22, 0.255), (3.30, 0.23)]
    fr = [[bm_fer.verts.new((math.cos(i * 2 * math.pi / segs) * r, y, math.sin(i * 2 * math.pi / segs) * r)) for i in range(segs)] for y, r in f_st]
    for ri in range(len(fr) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm_fer.faces.new((fr[ri][i], fr[ri + 1][i], fr[ri + 1][ni], fr[ri][ni]))
    bm_fer.faces.new(fr[0])
    bm_fer.faces.new(fr[-1][::-1])
    finalize_mesh("BrushRail_JadeCollar", bm_fer, mats["Mat_WhiteJade"], smooth=True, weighted_normal=True, uv_scale=1.0)

    bm_tip = bmesh.new()
    t_st = [(3.28, 0.21), (3.56, 0.19), (3.86, 0.11), (4.16, 0.015)]
    tr = [[bm_tip.verts.new((math.cos(i * 2 * math.pi / 14) * r, y, math.sin(i * 2 * math.pi / 14) * r)) for i in range(14)] for y, r in t_st]
    for ri in range(len(tr) - 1):
        for i in range(14):
            ni = (i + 1) % 14
            bm_tip.faces.new((tr[ri][i], tr[ri + 1][i], tr[ri + 1][ni], tr[ri][ni]))
    bm_tip.faces.new(tr[0])
    bm_tip.faces.new(tr[-1][::-1])
    finalize_mesh("BrushRail_HairTip", bm_tip, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=1.0)
    save_blend("prop_brush_rail.blend")


def build_book_platform():
    mats = reset_scene_with_materials()
    bm_cover = bmesh.new()
    bm_pages = bmesh.new()
    bm_stitch = bmesh.new()
    bm_gold = bmesh.new()
    for idx in range(3):
        z0 = idx * 0.40
        sh = (idx - 1) * 0.06
        merge_bm(bm_pages, make_box_bm((4.86, 3.84, 0.30), (sh, 0.0, z0 + 0.20), bevel=0.02))
        merge_bm(bm_cover, make_box_bm((5.02, 4.02, 0.058), (sh, 0.0, z0 + 0.029), bevel=0.016))
        merge_bm(bm_cover, make_box_bm((5.02, 4.02, 0.058), (sh, 0.0, z0 + 0.371), bevel=0.016))
        merge_bm(bm_cover, make_box_bm((0.36, 4.02, 0.39), (sh - 2.34, 0.0, z0 + 0.20), bevel=0.025))
        for sy in (-1.45, -0.50, 0.50, 1.45):
            merge_bm(bm_stitch, make_box_bm((0.42, 0.048, 0.415), (sh - 2.28, sy, z0 + 0.20), bevel=0.008))
        # Protective silk corner wraps on right fore-edge corners
        for sy in (-1.86, 1.86):
            merge_bm(bm_gold, make_box_bm((0.32, 0.32, 0.41), (sh + 2.36, sy, z0 + 0.20), bevel=0.015))

    # Top title slip (书签题笺) with double border
    merge_bm(bm_gold, make_box_bm((0.64, 1.72, 0.018), (1.35, 0.85, 1.206), bevel=0.004))
    merge_bm(bm_stitch, make_box_bm((0.54, 1.62, 0.024), (1.35, 0.85, 1.210), bevel=0.004))

    finalize_mesh("Book_IndigoCover", bm_cover, mats["Mat_IndigoCloth"], smooth=True, weighted_normal=True, uv_scale=0.5)
    finalize_mesh("Book_XuanPages", bm_pages, mats["Mat_XuanPaper"], smooth=True, weighted_normal=True, uv_scale=0.6)
    finalize_mesh("Book_SilkStitch", bm_stitch, mats["Mat_XuanPaper"], smooth=False, weighted_normal=False, uv_scale=1.0)
    finalize_mesh("Book_BrocadeCorners", bm_gold, mats["Mat_SilkBrocade"], smooth=True, weighted_normal=True, uv_scale=1.0)
    save_blend("prop_book_platform.blend")


def build_bronze_ruler():
    mats = reset_scene_with_materials()
    bm = make_box_bm((1.36, 9.00, 0.18), (0.0, 0.0, 0.0), bevel=0.032)
    for sx in (-0.61, 0.61):
        merge_bm(bm, make_box_bm((0.09, 8.88, 0.035), (sx, 0.0, 0.10), bevel=0.01))
    finalize_mesh("BronzeRuler_Body", bm, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=0.45)

    bm_pat = make_box_bm((1.06, 8.76, 0.012), (0.0, 0.0, 0.091), bevel=0.004)
    finalize_mesh("BronzeRuler_Inlay", bm_pat, mats["Mat_BronzePatina"], smooth=True, weighted_normal=False, uv_scale=0.6)

    bm_ticks = bmesh.new()
    for ti in range(-16, 17):
        w = 0.44 if ti % 2 == 0 else 0.26
        merge_bm(bm_ticks, make_box_bm((w, 0.032, 0.018), (-0.48 + w * 0.5, ti * 0.26, 0.098), bevel=0.0))
    finalize_mesh("BronzeRuler_Ticks", bm_ticks, mats["Mat_AncientBronze"], smooth=False, weighted_normal=False, uv_scale=1.0)
    save_blend("prop_bronze_ruler.blend")


def build_tea_tray():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    merge_bm(bm, make_box_bm((4.80, 10.00, 0.24), (0.0, 0.0, -0.12), bevel=0.04))
    for sx in (-2.28, 2.28):
        merge_bm(bm, make_box_bm((0.28, 10.00, 0.46), (sx, 0.0, 0.15), bevel=0.04))
    finalize_mesh("TeaTray_Wood", bm, mats["Mat_HualiWood"], smooth=True, weighted_normal=True, uv_scale=0.35)

    # Recessed bamboo drainage slats flush at z=0.005 so rolling stays buttery smooth!
    bm_slat = bmesh.new()
    for sy in range(-4, 5):
        merge_bm(bm_slat, make_box_bm((3.60, 0.08, 0.012), (0.0, sy * 1.0, 0.004), bevel=0.003))
    finalize_mesh("TeaTray_BambooInlay", bm_slat, mats["Mat_BambooGold"], smooth=True, weighted_normal=False, uv_scale=0.8)

    bm_br = bmesh.new()
    for sx in (-2.30, 2.30):
        for sy in (-4.75, 4.75):
            merge_bm(bm_br, make_box_bm((0.35, 0.58, 0.50), (sx, sy, 0.16), bevel=0.022))
    finalize_mesh("TeaTray_BronzeTrim", bm_br, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=0.8)
    save_blend("prop_tea_tray.blend")


def build_scroll_roller():
    mats = reset_scene_with_materials()
    bm_p = bmesh.new()
    add_lathe_to_bm(bm_p, [(0.33, -2.25), (0.33, 2.25)], segs=18, rot=(0, math.pi / 2, 0))
    finalize_mesh("ScrollRoller_Paper", bm_p, mats["Mat_XuanPaper"], smooth=True, weighted_normal=True, uv_scale=0.5)

    # Celadon silk brocade border collars at both edges of scroll
    bm_silk = bmesh.new()
    for sx in (-1.95, 1.95):
        add_lathe_to_bm(bm_silk, [(0.338, -0.28), (0.338, 0.28)], segs=18, center=(sx, 0, 0), rot=(0, math.pi / 2, 0))
    finalize_mesh("ScrollRoller_SilkBands", bm_silk, mats["Mat_SilkBrocade"], smooth=True, weighted_normal=True, uv_scale=1.0)

    bm_cap = bmesh.new()
    bm_jade = bmesh.new()
    for sx in (-1.0, 1.0):
        add_lathe_to_bm(bm_cap, [(0.20, -0.20), (0.17, 0.16)], segs=14, center=(sx * 2.46, 0, 0), rot=(0, sx * math.pi / 2, 0))
        add_lathe_to_bm(bm_jade, [(0.17, 0.0), (0.22, 0.08), (0.16, 0.22), (0.04, 0.26)], segs=14, center=(sx * 2.62, 0, 0), rot=(0, sx * math.pi / 2, 0))
    finalize_mesh("ScrollRoller_Caps", bm_cap, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=1.0)
    finalize_mesh("ScrollRoller_JadeKnobs", bm_jade, mats["Mat_WhiteJade"], smooth=True, weighted_normal=True, uv_scale=1.0)
    save_blend("prop_scroll_roller.blend")


if __name__ == "__main__":
    build_inkstone()
    build_brush_rack()
    build_censer()
    build_jade_seal()
    build_cutter_blade()
    build_bronze_bell()
    build_brush_rail()
    build_book_platform()
    build_bronze_ruler()
    build_tea_tray()
    build_scroll_roller()
    print("[STAGE3-B v2] All upgraded landmarks & mechanisms built.")
