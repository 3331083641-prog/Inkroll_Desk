"""
build_landmarks_and_mechs.py — Blender 5.2.2 Core Landmarks, Rails & Dynamic Mechanisms
Strictly loads shared materials from assets/blender_source/materials_library.blend
and matches ortho_landmarks.png & scene_02_censer.png silhouettes + exact gameplay dimensions:
  - landmark_inkstone.blend    (4.2 x 3.2 x 0.65m carved Duan inkstone + glossy wet ink pool)
  - landmark_brush_rack.blend  (4.4m wide carved rosewood archway gate, STRICT inner clearance 1.35m!)
  - landmark_censer.blend      (dia 1.6m, h 2.4m bronze Boshan mountain censer with golden ember core)
  - landmark_jade_seal.blend   (3.2x3.2m rosewood dais + translucent white jade coiled-dragon imperial seal)
  - mech_cutter_blade.blend    (Origin strictly at top hinge (0,0,0), 3.6m arm + curved steel blade)
  - mech_bronze_bell.blend     (Origin strictly at top ring (0,0,0), 0.95m ornate hanging bronze bell)
  - prop_brush_rail.blend      (8.0m polished rosewood brush shaft rail + sculpted brush tip)
  - prop_book_platform.blend   (5.0 x 4.0 x 1.2m stacked Song indigo thread-bound books platform)
  - prop_bronze_ruler.blend    (9.0 x 1.35 x 0.18m antique bronze ruler narrow bridge with tick marks)
  - prop_tea_tray.blend        (10.0 x 4.8m lacquered Huali tea tray slide with raised guardrails)
  - prop_scroll_roller.blend   (5.0m Xuan paper scroll wooden end-roller with jade caps)
"""
import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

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
    print(f"[BUILD] Saved {path}")


def add_beveled_box(bm, size, center=(0, 0, 0), bevel=0.04, segments=1):
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    bmesh.ops.scale(bm, verts=verts, vec=size)
    edges = list({e for v in verts for e in v.link_edges})
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=segments, affect="EDGES", clamp_overlap=True)
    # Re-collect all newly created verts near cube
    bmesh.ops.translate(bm, verts=bm.verts[:] if len(bm.verts) == len(verts) else verts, vec=center)


def make_box_bm(size, center=(0, 0, 0), bevel=0.04, segments=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=size)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segments, affect="EDGES", clamp_overlap=True)
    bmesh.ops.translate(bm, verts=bm.verts, vec=center)
    return bm


def merge_bm(dst, src):
    me = bpy.data.meshes.new("_tmp_merge")
    src.to_mesh(me)
    src.free()
    dst.from_mesh(me)
    bpy.data.meshes.remove(me)


# ---------------------------------------------------------------------------
# 1. LANDMARK: DUAN INKSTONE (4.2 x 3.2 x 0.65m, sculpted low-poly rocky slab + wet ink pool)
# ---------------------------------------------------------------------------
def build_inkstone():
    mats = reset_scene_with_materials()
    # Chiseled rocky outer rim + recessed grinding deck (4.2 x 3.2 x 0.65m, top at z=0.45, pool at z=0.22)
    bm = bmesh.new()
    # Build grid 10x8 slab so we can carve the inner recessed basin cleanly
    nx, ny = 10, 8
    sx, sy, h = 4.2, 3.2, 0.56
    top_grid = []
    bot_grid = []
    for j in range(ny + 1):
        tr, br = [], []
        v_norm = (j / ny) * 2.0 - 1.0  # -1..1
        for i in range(nx + 1):
            u_norm = (i / nx) * 2.0 - 1.0
            x = u_norm * (sx * 0.5)
            y = v_norm * (sy * 0.5)
            # Subtle hand-chiseled low-poly stone edge perturbation
            edge_dist = max(abs(u_norm), abs(v_norm))
            chisel = 0.045 * math.sin(i * 1.9 + j * 1.3) if edge_dist > 0.85 else 0.0
            z_top = h + chisel * 0.4
            # Carve ink basin in interior (|u| < 0.78, |v| < 0.72)
            if abs(u_norm) < 0.76 and abs(v_norm) < 0.70:
                # Deeper pool on back half (y > 0.2), gentle grinding slope on front half
                depth = 0.24 if v_norm > 0.05 else 0.14 + 0.08 * (v_norm + 0.7)
                z_top = h - depth
            # Slight rocky taper at bottom
            bx = x * 0.94 + chisel
            by = y * 0.94 + chisel * 0.6
            tr.append(bm.verts.new((x + chisel, y + chisel * 0.6, z_top)))
            br.append(bm.verts.new((bx, by, 0.0)))
        top_grid.append(tr)
        bot_grid.append(br)

    for j in range(ny):
        for i in range(nx):
            bm.faces.new((top_grid[j][i], top_grid[j][i+1], top_grid[j+1][i+1], top_grid[j+1][i]))
            bm.faces.new((bot_grid[j][i+1], bot_grid[j][i], bot_grid[j+1][i], bot_grid[j+1][i+1]))
    # 4 perimeter stone walls
    for i in range(nx):
        bm.faces.new((bot_grid[0][i], bot_grid[0][i+1], top_grid[0][i+1], top_grid[0][i]))
        bm.faces.new((top_grid[ny][i], top_grid[ny][i+1], bot_grid[ny][i+1], bot_grid[ny][i]))
    for j in range(ny):
        bm.faces.new((top_grid[j][0], top_grid[j+1][0], bot_grid[j+1][0], bot_grid[j][0]))
        bm.faces.new((bot_grid[j][nx], bot_grid[j+1][nx], top_grid[j+1][nx], top_grid[j][nx]))

    finalize_mesh("Inkstone_Body", bm, mats["Mat_InkStone"], smooth=False, weighted_normal=False, uv_scale=0.45)

    # Glossy wet black ink pool sitting flat inside the carved basin
    bm_pool = bmesh.new()
    bmesh.ops.create_cone(bm_pool, cap_ends=True, segments=16, radius1=1.18, radius2=1.18, depth=0.025)
    bmesh.ops.scale(bm_pool, verts=bm_pool.verts, vec=(1.02, 0.58, 1.0))
    bmesh.ops.translate(bm_pool, verts=bm_pool.verts, vec=(0.0, 0.36, 0.355))
    finalize_mesh("Inkstone_Pool", bm_pool, mats["Mat_InkWet"], smooth=False, weighted_normal=False, uv_scale=0.8)

    save_blend("landmark_inkstone.blend")


# ---------------------------------------------------------------------------
# 2. LANDMARK: ROSEWOOD BRUSH RACK LOW ARCHWAY GATE
#    Width 4.4m, STRICT inner clearance height = 1.35m!
#    Faithfully matches ortho_landmarks.png S-curved scrolled rosewood legs & notched beam!
# ---------------------------------------------------------------------------
def build_brush_rack():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    clearance_z = 1.35
    beam_h = 0.24
    beam_d = 0.26

    # Top horizontal carved beam (bottom strictly at z = 1.35m -> top at z = 1.59m)
    merge_bm(bm, make_box_bm((4.40, beam_d, beam_h), (0.0, 0.0, clearance_z + beam_h * 0.5), bevel=0.03))
    # Decorative lower cornice apron right under beam ends (kept far to the sides so center 3.0m clearance stays strictly 1.35m!)
    for sx in (-1.0, 1.0):
        # Upturned cloud-scroll ear tips at both ends of beam
        merge_bm(bm, make_box_bm((0.36, beam_d * 0.88, 0.20), (sx * 2.30, 0.0, clearance_z + beam_h + 0.03), bevel=0.04))
        merge_bm(bm, make_box_bm((0.20, beam_d * 0.78, 0.16), (sx * 2.42, 0.0, clearance_z + beam_h + 0.13), bevel=0.03))

        # S-curved carved pillar legs positioned at |x| = 1.80..2.02 (inner passageway width = 3.4m, height = 1.35m!)
        leg_pts = [
            (sx * 1.90, 0.0, 0.06,  0.22, 0.24),
            (sx * 1.98, 0.0, 0.36,  0.20, 0.22),
            (sx * 1.82, 0.0, 0.72,  0.18, 0.22),
            (sx * 1.92, 0.0, 1.08,  0.20, 0.22),
            (sx * 1.88, 0.0, 1.37,  0.24, 0.24),
        ]
        rings = []
        for lx, ly, lz, wx, wy in leg_pts:
            rings.append([
                bm.verts.new((lx - wx*0.5, ly - wy*0.5, lz)),
                bm.verts.new((lx + wx*0.5, ly - wy*0.5, lz)),
                bm.verts.new((lx + wx*0.5, ly + wy*0.5, lz)),
                bm.verts.new((lx - wx*0.5, ly + wy*0.5, lz)),
            ])
        for ri in range(len(rings) - 1):
            r0, r1 = rings[ri], rings[ri + 1]
            for k in range(4):
                nk = (k + 1) % 4
                bm.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])

        # Broad stabilizing splayed rosewood feet (matching ortho_landmarks side view!)
        merge_bm(bm, make_box_bm((0.46, 0.92, 0.14), (sx * 1.90, 0.0, 0.07), bevel=0.03))
        merge_bm(bm, make_box_bm((0.36, 0.62, 0.12), (sx * 1.90, 0.0, 0.18), bevel=0.025))
        # Inner decorative scroll bracket near top corners
        merge_bm(bm, make_box_bm((0.32, 0.16, 0.22), (sx * 1.62, 0.0, clearance_z - 0.10), bevel=0.03))

    # Top brush-rest pegs along upper ridge
    for px in (-1.35, -0.70, 0.0, 0.70, 1.35):
        merge_bm(bm, make_box_bm((0.18, 0.18, 0.12), (px, 0.0, clearance_z + beam_h + 0.05), bevel=0.025))

    finalize_mesh("Landmark_BrushRack", bm, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.8)
    save_blend("landmark_brush_rack.blend")


# ---------------------------------------------------------------------------
# 3. LANDMARK: ANTIQUE BRONZE BOSHAN MOUNTAIN CENSER (dia 1.6m, height 2.4m)
#    Matches ortho_landmarks.png & scene_02_censer.png!
# ---------------------------------------------------------------------------
def build_censer():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    segs = 12  # crisp faceted octagonal/dodecagonal cast bronze aesthetic
    # Lathe profile (radius, z) from flared pedestal foot -> stem -> bowl -> rim
    lathe = [
        (0.58, 0.00), (0.56, 0.10), (0.34, 0.24),
        (0.24, 0.56), (0.30, 0.72), (0.64, 0.96),
        (0.80, 1.24), (0.82, 1.34), (0.76, 1.40),
        (0.68, 1.36), (0.60, 1.24),
    ]
    rings = []
    for r, z in lathe:
        rv = []
        for i in range(segs):
            ang = i * (2 * math.pi / segs)
            rv.append(bm.verts.new((math.cos(ang) * r, math.sin(ang) * r, z)))
        rings.append(rv)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])

    # Tiered overlapping sculpted mountain peaks (博山叠峰) forming the iconic lid up to z = 2.40m
    def add_peak(cx, cy, cz, rx, ry, h):
        ret = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=1.0, radius2=0.08, depth=h)
        vs = ret["verts"]
        for v in vs:
            v.co.x *= rx
            v.co.y *= ry
            v.co.z += cz + h * 0.5
            v.co.x += cx
            v.co.y += cy

    # Outer ring of 8 lower peaks
    for i in range(8):
        ang = i * (2 * math.pi / 8)
        add_peak(math.cos(ang)*0.48, math.sin(ang)*0.48, 1.32, 0.26, 0.22, 0.56)
    # Middle ring of 6 taller jagged peaks
    for i in range(6):
        ang = i * (2 * math.pi / 6) + 0.35
        add_peak(math.cos(ang)*0.28, math.sin(ang)*0.28, 1.48, 0.24, 0.22, 0.72)
    # Central summit peak reaching 2.40m
    add_peak(0.0, 0.0, 1.56, 0.26, 0.26, 0.86)

    finalize_mesh("Censer_BronzeBody", bm, mats["Mat_AncientBronze"], smooth=False, weighted_normal=False, uv_scale=0.8)

    # Glowing golden incense ember core inside censer peak openings
    bm_glow = bmesh.new()
    bmesh.ops.create_icosphere(bm_glow, subdivisions=2, radius=0.38)
    bmesh.ops.translate(bm_glow, verts=bm_glow.verts, vec=(0.0, 0.0, 1.62))
    finalize_mesh("Censer_EmberCore", bm_glow, mats["Mat_GoldEmber"], smooth=True, weighted_normal=False, uv_scale=1.0)

    save_blend("landmark_censer.blend")


# ---------------------------------------------------------------------------
# 4. LANDMARK: WHITE JADE IMPERIAL SEAL GOAL PLATFORM
#    3.2 x 3.2m rosewood dais + translucent white jade seal block + coiled dragon knob
# ---------------------------------------------------------------------------
def build_jade_seal():
    mats = reset_scene_with_materials()

    # Stepped dark rosewood stamp dais (3.2 x 3.2 x 0.44m)
    bm_base = bmesh.new()
    merge_bm(bm_base, make_box_bm((3.20, 3.20, 0.24), (0.0, 0.0, 0.12), bevel=0.05))
    merge_bm(bm_base, make_box_bm((2.64, 2.64, 0.20), (0.0, 0.0, 0.34), bevel=0.04))
    finalize_mesh("JadeSeal_Dais", bm_base, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.6)

    # Cinnabar red seal-pad ring framing the jade dais
    bm_pad = make_box_bm((2.16, 2.16, 0.05), (0.0, 0.0, 0.455), bevel=0.02)
    finalize_mesh("JadeSeal_CinnabarPad", bm_pad, mats["Mat_Cinnabar"], smooth=True, weighted_normal=True, uv_scale=1.0)

    # White Jade square seal body + sculpted low-poly coiled dragon knob (蟠螭钮)
    bm_jade = bmesh.new()
    merge_bm(bm_jade, make_box_bm((1.56, 1.56, 0.72), (0.0, 0.0, 0.84), bevel=0.06, segments=2))

    # Coiled dragon body arch (segmented sculpted octagonal tube curving in S-arch above seal)
    dragon_pts = [
        (Vector((-0.42, -0.35, 1.18)), 0.11),
        (Vector((-0.50, -0.05, 1.36)), 0.14),
        (Vector((-0.30,  0.22, 1.62)), 0.16),
        (Vector(( 0.00,  0.10, 1.82)), 0.17),
        (Vector(( 0.28, -0.14, 1.68)), 0.16),
        (Vector(( 0.44,  0.08, 1.48)), 0.15),
        (Vector(( 0.24,  0.34, 1.72)), 0.15),
        (Vector(( 0.04,  0.42, 1.94)), 0.17),  # dragon head
        (Vector(( 0.02,  0.60, 1.90)), 0.11),  # dragon snout
    ]
    d_rings = []
    for p, rad in dragon_pts:
        rv = []
        for i in range(6):
            ang = i * (2 * math.pi / 6)
            rv.append(bm_jade.verts.new(p + Vector((math.cos(ang)*rad, math.sin(ang)*rad*0.7, math.sin(ang)*rad))))
        d_rings.append(rv)
    for ri in range(len(d_rings) - 1):
        r0, r1 = d_rings[ri], d_rings[ri + 1]
        for i in range(6):
            ni = (i + 1) % 6
            bm_jade.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm_jade.faces.new(d_rings[0][::-1])
    bm_jade.faces.new(d_rings[-1])

    # Dragon twin horns / crest
    for sx in (-1.0, 1.0):
        ret = bmesh.ops.create_cone(bm_jade, cap_ends=True, segments=4, radius1=0.045, radius2=0.012, depth=0.22)
        bmesh.ops.rotate(bm_jade, verts=ret["verts"], cent=(0,0,0), matrix=Euler((math.radians(-35), sx*0.35, 0)).to_matrix())
        bmesh.ops.translate(bm_jade, verts=ret["verts"], vec=(0.04 + sx*0.09, 0.36, 2.08))

    finalize_mesh("JadeSeal_Jade", bm_jade, mats["Mat_WhiteJade"], smooth=True, weighted_normal=True, uv_scale=0.8)
    save_blend("landmark_jade_seal.blend")


# ---------------------------------------------------------------------------
# 5. MECHANISM: PAPER-CUTTER PENDULUM BLADE (Origin strictly at top hinge (0,0,0))
# ---------------------------------------------------------------------------
def build_cutter_blade():
    mats = reset_scene_with_materials()

    # Brass hinge hub at (0,0,0) + rosewood pendulum arm down to z = -3.4m
    bm_arm = bmesh.new()
    ret = bmesh.ops.create_cone(bm_arm, cap_ends=True, segments=12, radius1=0.22, radius2=0.22, depth=0.36)
    bmesh.ops.rotate(bm_arm, verts=ret["verts"], cent=(0,0,0), matrix=Euler((0, math.pi/2, 0)).to_matrix())
    merge_bm(bm_arm, make_box_bm((0.14, 0.22, 3.15), (0.0, 0.0, -1.62), bevel=0.025))
    # Decorative bronze blade collar
    merge_bm(bm_arm, make_box_bm((0.20, 0.34, 0.26), (0.0, 0.0, -3.10), bevel=0.03))
    finalize_mesh("Cutter_Arm", bm_arm, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.8)

    # Gleaming curved crescent/axe steel paper-cutter blade at bottom (z = -3.15 .. -3.85, width 1.3m along X)
    bm_blade = bmesh.new()
    segs = 10
    top_f, top_b, bot_edge = [], [], []
    for i in range(segs + 1):
        t = (i / segs) * 2.0 - 1.0  # -1..1
        x = t * 0.68
        z_top = -3.12 - 0.10 * (t * t)
        z_bot = -3.84 + 0.22 * (t * t)
        thick = 0.048 * (1.0 - 0.35 * abs(t))
        top_f.append(bm_blade.verts.new((x,  thick, z_top)))
        top_b.append(bm_blade.verts.new((x, -thick, z_top)))
        bot_edge.append(bm_blade.verts.new((x, 0.0, z_bot)))
    for i in range(segs):
        bm_blade.faces.new((top_f[i], top_f[i+1], bot_edge[i+1], bot_edge[i]))
        bm_blade.faces.new((top_b[i+1], top_b[i], bot_edge[i], bot_edge[i+1]))
        bm_blade.faces.new((top_b[i], top_b[i+1], top_f[i+1], top_f[i]))
    bm_blade.faces.new((top_b[0], top_f[0], bot_edge[0]))
    bm_blade.faces.new((top_f[-1], top_b[-1], bot_edge[-1]))
    finalize_mesh("Cutter_SteelBlade", bm_blade, mats["Mat_SteelBlade"], smooth=False, weighted_normal=False, uv_scale=1.2)

    save_blend("mech_cutter_blade.blend")


# ---------------------------------------------------------------------------
# 6. MECHANISM: HANGING BRONZE BELL (Origin strictly at top suspension ring (0,0,0))
# ---------------------------------------------------------------------------
def build_bronze_bell():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    segs = 16
    # Bell lathe hanging downward from z=0 to z=-0.95m, mouth dia 0.78m (r=0.39)
    profile = [
        (0.08,  0.00), (0.14, -0.08), (0.10, -0.14),
        (0.24, -0.22), (0.28, -0.36), (0.31, -0.38), (0.29, -0.42),
        (0.32, -0.66), (0.36, -0.70), (0.34, -0.74),
        (0.40, -0.92), (0.39, -0.96), (0.33, -0.96),
        (0.27, -0.74), (0.21, -0.30), (0.04, -0.24),
    ]
    rings = []
    for r, z in profile:
        rv = []
        for i in range(segs):
            ang = i * (2 * math.pi / segs)
            rv.append(bm.verts.new((math.cos(ang)*r, math.sin(ang)*r, z)))
        rings.append(rv)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r1[i], r1[ni], r0[ni]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])

    # Bell clapper sphere inside mouth
    ret_c = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.11)
    bmesh.ops.translate(bm, verts=ret_c["verts"], vec=(0.0, 0.0, -0.88))

    finalize_mesh("Mech_BronzeBell", bm, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=1.2)
    save_blend("mech_bronze_bell.blend")


# ---------------------------------------------------------------------------
# 7. TRACK MODULES: BRUSH RAIL, SONG BOOK PLATFORM, BRONZE RULER, TEA TRAY, SCROLL ROLLER
# ---------------------------------------------------------------------------
def build_brush_rail():
    """8.0m polished rosewood brush shaft along Y (centered at 0) with ferrule & calligraphy ink tip."""
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    segs = 14
    # Shaft from y=-4.0 to y=+3.2, radius 0.22m
    stations = [
        (-4.00, 0.14), (-3.92, 0.21), (-2.00, 0.22),
        ( 0.00, 0.22), ( 2.00, 0.22), ( 3.10, 0.23), (3.22, 0.25), (3.28, 0.21),
    ]
    rings = []
    for y, r in stations:
        rings.append([bm.verts.new((math.cos(i*2*math.pi/segs)*r, y, math.sin(i*2*math.pi/segs)*r)) for i in range(segs)])
    for ri in range(len(rings) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[ri][i], rings[ri+1][i], rings[ri+1][ni], rings[ri][ni]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    finalize_mesh("BrushRail_Shaft", bm, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.5)

    # Tapered ink-dipped brush hair tip from y=+3.28 to y=+4.15
    bm_tip = bmesh.new()
    t_st = [(3.28, 0.20), (3.55, 0.18), (3.85, 0.11), (4.15, 0.015)]
    tr = [[bm_tip.verts.new((math.cos(i*2*math.pi/12)*r, y, math.sin(i*2*math.pi/12)*r)) for i in range(12)] for y, r in t_st]
    for ri in range(len(tr) - 1):
        for i in range(12):
            ni = (i + 1) % 12
            bm_tip.faces.new((tr[ri][i], tr[ri+1][i], tr[ri+1][ni], tr[ri][ni]))
    bm_tip.faces.new(tr[0])
    bm_tip.faces.new(tr[-1][::-1])
    finalize_mesh("BrushRail_HairTip", bm_tip, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=1.0)
    save_blend("prop_brush_rail.blend")


def build_book_platform():
    """5.0 x 4.0 x 1.2m stack of 3 thread-bound Song Dynasty indigo books."""
    mats = reset_scene_with_materials()
    bm_cover = bmesh.new()
    bm_pages = bmesh.new()
    bm_stitch = bmesh.new()
    for idx in range(3):
        z0 = idx * 0.40
        yaw_shift = (idx - 1) * 0.05
        # Cream Xuan paper page block recessed slightly inside cover
        merge_bm(bm_pages, make_box_bm((4.86, 3.84, 0.30), (yaw_shift, 0.0, z0 + 0.20), bevel=0.02))
        # Indigo cloth top/bottom cover boards + spine
        merge_bm(bm_cover, make_box_bm((5.00, 4.00, 0.055), (yaw_shift, 0.0, z0 + 0.028), bevel=0.015))
        merge_bm(bm_cover, make_box_bm((5.00, 4.00, 0.055), (yaw_shift, 0.0, z0 + 0.372), bevel=0.015))
        merge_bm(bm_cover, make_box_bm((0.36, 4.00, 0.39), (yaw_shift - 2.34, 0.0, z0 + 0.20), bevel=0.02))
        # Four white silk binding stitches on spine
        for sy in (-1.4, -0.5, 0.5, 1.4):
            merge_bm(bm_stitch, make_box_bm((0.40, 0.05, 0.41), (yaw_shift - 2.28, sy, z0 + 0.20), bevel=0.008))
    # Cream paper book title slip on top cover
    merge_bm(bm_stitch, make_box_bm((0.55, 1.55, 0.02), (1.45, 0.85, 1.205), bevel=0.005))

    finalize_mesh("Book_IndigoCover", bm_cover, mats["Mat_IndigoCloth"], smooth=True, weighted_normal=True, uv_scale=0.5)
    finalize_mesh("Book_XuanPages", bm_pages, mats["Mat_XuanPaper"], smooth=True, weighted_normal=True, uv_scale=0.6)
    finalize_mesh("Book_SilkStitch", bm_stitch, mats["Mat_XuanPaper"], smooth=False, weighted_normal=False, uv_scale=1.0)
    save_blend("prop_book_platform.blend")


def build_bronze_ruler():
    """9.0m long x 1.35m wide x 0.18m thick antique bronze ruler bridge with engraved tick bars."""
    mats = reset_scene_with_materials()
    bm = make_box_bm((1.35, 9.00, 0.18), (0.0, 0.0, 0.0), bevel=0.03)
    # Raised decorative side border trims & measurement ticks
    for sx in (-0.61, 0.61):
        merge_bm(bm, make_box_bm((0.08, 8.84, 0.03), (sx, 0.0, 0.10), bevel=0.008))
    finalize_mesh("BronzeRuler_Body", bm, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=0.45)

    # Dark engraved scale lines across top face
    bm_ticks = bmesh.new()
    for ti in range(-8, 9):
        w = 0.42 if ti % 2 == 0 else 0.26
        merge_bm(bm_ticks, make_box_bm((w, 0.04, 0.015), (-0.42 + w*0.5, ti * 0.50, 0.095), bevel=0.003))
    finalize_mesh("BronzeRuler_Ticks", bm_ticks, mats["Mat_BronzeDark"], smooth=False, weighted_normal=False, uv_scale=1.0)
    save_blend("prop_bronze_ruler.blend")


def build_tea_tray():
    """10.0m long x 4.8m wide Huali lacquered tea tray slide with 0.38m raised side rims."""
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    # Flat lacquered floor slab (top at z = 0.0, thick 0.24m)
    merge_bm(bm, make_box_bm((4.80, 10.00, 0.24), (0.0, 0.0, -0.12), bevel=0.04))
    # Left & Right raised guardrails (0.38m above tray deck)
    for sx in (-2.28, 2.28):
        merge_bm(bm, make_box_bm((0.28, 10.00, 0.46), (sx, 0.0, 0.15), bevel=0.04))
    finalize_mesh("TeaTray_Wood", bm, mats["Mat_HualiWood"], smooth=True, weighted_normal=True, uv_scale=0.35)

    # Corner antique bronze bracket inlays
    bm_br = bmesh.new()
    for sx in (-2.30, 2.30):
        for sy in (-4.75, 4.75):
            merge_bm(bm_br, make_box_bm((0.34, 0.55, 0.50), (sx, sy, 0.16), bevel=0.02))
    finalize_mesh("TeaTray_BronzeTrim", bm_br, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=0.8)
    save_blend("prop_tea_tray.blend")


def build_scroll_roller():
    """Decorative Xuan scroll roller cylinder with rosewood & white jade end knobs (width 5.4m along X)."""
    mats = reset_scene_with_materials()
    bm_p = bmesh.new()
    ret = bmesh.ops.create_cone(bm_p, cap_ends=True, segments=16, radius1=0.34, radius2=0.34, depth=4.60)
    bmesh.ops.rotate(bm_p, verts=ret["verts"], cent=(0,0,0), matrix=Euler((0, math.pi/2, 0)).to_matrix())
    finalize_mesh("ScrollRoller_Paper", bm_p, mats["Mat_XuanPaper"], smooth=True, weighted_normal=True, uv_scale=0.5)

    bm_cap = bmesh.new()
    for sx in (-1.0, 1.0):
        r1 = bmesh.ops.create_cone(bm_cap, cap_ends=True, segments=12, radius1=0.18, radius2=0.18, depth=0.42)
        bmesh.ops.rotate(bm_cap, verts=r1["verts"], cent=(0,0,0), matrix=Euler((0, math.pi/2, 0)).to_matrix())
        bmesh.ops.translate(bm_cap, verts=r1["verts"], vec=(sx * 2.50, 0, 0))
    finalize_mesh("ScrollRoller_Caps", bm_cap, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=1.0)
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
    print("[STAGE3-B] All landmarks & mechanisms built.")
