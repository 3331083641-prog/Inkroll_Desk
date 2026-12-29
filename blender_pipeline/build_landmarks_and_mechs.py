"""
build_landmarks_and_mechs.py — Blender 5.2.2 Museum-Grade Landmarks, Books, Censer & Track Modules (v5)
Strictly loads shared 1024px PBR materials from assets/blender_source/materials_library.blend.
Upgrades:
  - landmark_inkstone.blend: Carved Song cloud-dragon brow relief, stepped moldings, deep mirror-wet ink pool,
    Huali cradle base with Ming cloud corner brackets (卷云牙条) & antique bronze corner clasps (<=3,600 tris)
  - prop_book_platform.blend: 8 individually beveled, staggered (+-2..5 deg) thread-bound Song books with indigo
    cloth covers, recessed cream layered page blocks, 4-hole white silk binding & vertical title slips (<=3,200 tris)
  - landmark_censer.blend: Deep aged bronze + verdigris patina, 3 beast-claw feet, twin dragon-ear ring handles,
    pierced multi-tier Boshan mountain lid & glowing Mat_EmberCore firebox (<=3,800 tris)
  - landmark_brush_rack.blend: Strict 1.35m clearance + Ming cloud spandrel brackets (卷云牙条) + veined white jade
  - landmark_jade_seal.blend: Sinuous 12-station coiled veined-jade dragon knob + Ming cloud Sumeru rosewood dais
  - prop_tea_tray.blend: Stepped Huali rails, Ming cloud corner brackets, riveted brass corners & flush bamboo slats
  - Preserves exact origins, bounding envelopes & clearances for all 11 landmark/track/mechanism assets!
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


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[BUILD v5] Saved {path}")


def make_box_bm(size, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.03, segments=1):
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


def add_ming_cloud_bracket(bm, corner_pos, dir_u, dir_v, width, height, thickness):
    """
    Sculpts an authentic curved Ming cloud-scroll corner spandrel bracket (卷云牙条).
    corner_pos: 3D apex where horizontal rail meets vertical post/leg.
    dir_u: unit vector along the horizontal rail.
    dir_v: unit vector pointing DOWN along the post/leg.
    """
    u = Vector(dir_u).normalized()
    v = Vector(dir_v).normalized()
    n = u.cross(v).normalized()
    c = Vector(corner_pos)

    pts_2d = [
        (0.00, 0.00),
        (1.00, 0.00),
        (0.98, 0.22),
        (0.76, 0.26),
        (0.60, 0.44),
        (0.36, 0.54),
        (0.26, 0.80),
        (0.00, 1.00),
    ]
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


# ---------------------------------------------------------------------------
# 1. LANDMARK: DUAN INKSTONE ON CARVED HUALI CRADLE BASE (4.48 x 3.48 x 0.66m, <=3,600 tris)
#    v5 Museum Upgrade: Sculpted Song cloud-dragon brow relief (云龙砚额), stepped chamfered rim,
#    deep recessed concave ink pool with mirror-wet Mat_InkWet sheen, Huali cradle with Ming cloud
#    corner brackets (卷云牙条) & patinated bronze Ruyi clasps! Matches v4_title_keyart_ref.png!
# ---------------------------------------------------------------------------
def build_inkstone():
    mats = reset_scene_with_materials()

    # A. Carved Huali/Rosewood Waisted Cradle Frame (束腰花梨砚匣) + Ming Cloud Apron Brackets
    bm_wood = bmesh.new()
    merge_bm(bm_wood, make_box_bm((4.48, 3.48, 0.11), (0.0, 0.0, 0.135), bevel=0.028))
    merge_bm(bm_wood, make_box_bm((4.22, 3.22, 0.055), (0.0, 0.0, 0.068), bevel=0.012))  # recessed waist
    for sx in (-1.94, 1.94):
        for sy in (-1.44, 1.44):
            merge_bm(bm_wood, make_box_bm((0.50, 0.50, 0.085), (sx, sy, 0.0425), bevel=0.018))
    # Stepped beveled cradle perimeter holding the Duan stone tightly
    for sx in (-2.17, 2.17):
        merge_bm(bm_wood, make_box_bm((0.15, 3.48, 0.16), (sx, 0.0, 0.23), bevel=0.025))
    for sy in (-1.67, 1.67):
        merge_bm(bm_wood, make_box_bm((4.48, 0.15, 0.16), (0.0, sy, 0.23), bevel=0.025))
    # Ming cloud corner spandrel brackets tucked between corner feet and cradle apron
    for sy in (-1.62, 1.62):
        add_ming_cloud_bracket(bm_wood, (-1.70, sy, 0.095), (1, 0, 0), (0, 0, -1), 0.52, 0.09, 0.07)
        add_ming_cloud_bracket(bm_wood, ( 1.70, sy, 0.095), (-1, 0, 0), (0, 0, -1), 0.52, 0.09, 0.07)
    for sx in (-2.12, 2.12):
        add_ming_cloud_bracket(bm_wood, (sx, -1.20, 0.095), (0, 1, 0), (0, 0, -1), 0.44, 0.09, 0.07)
        add_ming_cloud_bracket(bm_wood, (sx,  1.20, 0.095), (0, -1, 0), (0, 0, -1), 0.44, 0.09, 0.07)
    finalize_mesh("Inkstone_RosewoodBase", bm_wood, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.55)

    # B. Antique Bronze Ruyi Corner Clasps + Gilded Plaque on Resting Huizhou Inkstick
    bm_br = bmesh.new()
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            merge_bm(bm_br, make_box_bm((0.44, 0.11, 0.19), (sx * 2.04, sy * 1.715, 0.21), bevel=0.014))
            merge_bm(bm_br, make_box_bm((0.11, 0.44, 0.19), (sx * 2.215, sy * 1.54, 0.21), bevel=0.014))
    merge_bm(bm_br, make_box_bm((0.92, 0.20, 0.016), (1.06, 1.38, 0.652), rot=(0, 0, -0.06), bevel=0.004))
    finalize_mesh("Inkstone_BronzeMounts", bm_br, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)

    # C. Sculpted 20x16 Duan Inkstone Body: Stepped Molded Outer Rim, Deep Concave Well & Cloud-Dragon Brow Relief!
    bm = bmesh.new()
    nx, ny = 20, 16
    sx, sy, h_base, h_top = 4.18, 3.18, 0.17, 0.57
    top_grid, bot_grid = [], []
    for j in range(ny + 1):
        tr, br = [], []
        vn = (j / ny) * 2.0 - 1.0
        for i in range(nx + 1):
            un = (i / nx) * 2.0 - 1.0
            # Rounded super-ellipse corner chamfer matching Song Duan inkstone in v4_title_keyart_ref
            r_corner = (abs(un) ** 5 + abs(vn) ** 5) ** 0.2
            shrink = 1.0 - 0.045 * max(0.0, r_corner - 0.82)
            x = un * (sx * 0.5) * shrink
            y = vn * (sy * 0.5) * shrink

            # Outer stepped beveled molding lip
            edge_d = max(abs(un), abs(vn))
            z_top = h_top
            if edge_d > 0.91:
                z_top -= (edge_d - 0.91) / 0.09 * 0.055  # crisp chamfered outer shoulder
            elif edge_d > 0.83:
                z_top += 0.016  # raised stepped inner lip molding (起线子口)

            # Deep carved ink hall (砚堂) + crescent deep ink pool (墨池) toward vn = +0.25..+0.58
            in_basin_x = abs(un) / 0.78
            in_basin_y = (vn + 0.10) / 0.72
            rad_ell = math.hypot(in_basin_x, in_basin_y)
            if rad_ell < 1.0 and vn < 0.62:
                # Smoothly stepped basin wall descending into a gently sloped grinding deck + deep well
                wall = 0.5 * (1.0 + math.cos(rad_ell * math.pi))
                # Deeper concave pool toward upper-center (vn ~ 0.15..0.52)
                pool_y = max(0.0, 1.0 - ((vn - 0.30) / 0.34) ** 2)
                pool_x = max(0.0, 1.0 - (un / 0.66) ** 2)
                deep_pool = 0.135 * (pool_x ** 0.75) * (pool_y ** 0.85)
                z_top = h_top - (0.14 * (wall ** 0.7) + deep_pool)
            elif vn >= 0.58 and abs(un) < 0.84:
                # High-relief Song Cloud-Dragon Brow Carving (浮雕卷云蟠龙砚额)!
                brow_fade = math.sin(min(1.0, max(0.0, (vn - 0.58) / 0.36)) * math.pi)
                x_fade = math.cos(min(1.0, abs(un) / 0.84) * math.pi * 0.5)
                swirl1 = 0.5 + 0.5 * math.cos(un * math.pi * 6.0 + math.sin(vn * 10.0) * 1.2)
                swirl2 = 0.5 + 0.5 * math.sin(un * math.pi * 11.0 - vn * 14.0)
                z_top = h_top + 0.020 + brow_fade * x_fade * (0.048 * swirl1 + 0.022 * swirl2)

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

    # Sculpted 3D Relief Song Cloud-Dragon Brow Carving (高浮雕卷云蟠龙砚额) along back brow!
    # Continuous sinuous relief dragon + flanking cloud scrolls catching crisp grazing light!
    dragon_brow = [
        (-1.45, 1.18, 0.34, 0.16, 0.058,  0.26),
        (-1.12, 1.30, 0.38, 0.18, 0.068, -0.16),
        (-0.74, 1.24, 0.42, 0.18, 0.072,  0.22),
        (-0.36, 1.32, 0.38, 0.18, 0.078, -0.18),
        ( 0.00, 1.26, 0.30, 0.26, 0.088,  0.00),  # central sculpted dragon head / flaming pearl boss
        ( 0.38, 1.32, 0.38, 0.18, 0.078,  0.18),
        ( 0.76, 1.24, 0.42, 0.18, 0.072, -0.22),
        ( 1.14, 1.28, 0.36, 0.17, 0.066,  0.16),
        (-1.26, 1.02, 0.28, 0.14, 0.052,  0.42),
        (-0.56, 1.06, 0.32, 0.14, 0.056, -0.28),
        ( 0.56, 1.06, 0.32, 0.14, 0.056,  0.28),
        ( 1.26, 1.02, 0.28, 0.14, 0.052, -0.42),
    ]
    for cx, cy, rx, ry, rz, yaw in dragon_brow:
        merge_bm(bm, make_box_bm((rx, ry, rz), (cx, cy, h_top + 0.048), rot=(0, 0, yaw), bevel=0.020))
    # Stepped inner stone framing bead outlining the rectangular ink basin
    for sy_b in (-1.34, 0.92):
        merge_bm(bm, make_box_bm((3.46, 0.09, 0.036), (0.0, sy_b, h_top + 0.015), bevel=0.008))
    for sx_b in (-1.70, 1.70):
        merge_bm(bm, make_box_bm((0.09, 2.34, 0.036), (sx_b, -0.21, h_top + 0.015), bevel=0.008))

    finalize_mesh("Inkstone_Body", bm, get_mat(mats, "Mat_InkStone"), smooth=True, weighted_normal=False, uv_scale=0.5)

    # D. Deep Recessed Mirror-Wet Pine-Soot Ink Pool (Mat_InkWet) + Resting Huizhou Inkstick
    bm_pool = bmesh.new()
    # Mirror-flat wet ink pool sitting cleanly inside the carved crescent ink well (zero intersecting hole!)
    bmesh.ops.create_cone(bm_pool, cap_ends=True, segments=26, radius1=1.34, radius2=1.34, depth=0.036)
    bmesh.ops.scale(bm_pool, verts=bm_pool.verts, vec=(1.04, 0.56, 1.0))
    bmesh.ops.translate(bm_pool, verts=bm_pool.verts, vec=(0.0, 0.42, 0.448))
    # Subtle glossy wet ink glaze film across center grinding hall
    tmp_glaze = bmesh.new()
    bmesh.ops.create_cone(tmp_glaze, cap_ends=True, segments=20, radius1=0.92, radius2=0.92, depth=0.016)
    bmesh.ops.scale(tmp_glaze, verts=tmp_glaze.verts, vec=(1.12, 0.72, 1.0))
    bmesh.ops.translate(tmp_glaze, verts=tmp_glaze.verts, vec=(0.0, -0.18, 0.442))
    merge_bm(bm_pool, tmp_glaze)
    # Resting pine-soot inkstick safely along back-right brow edge
    merge_bm(bm_pool, make_box_bm((1.14, 0.28, 0.105), (1.06, 1.38, 0.618), rot=(0, 0, -0.06), bevel=0.018))
    finalize_mesh("Inkstone_Pool", bm_pool, get_mat(mats, "Mat_InkWet"), smooth=True, weighted_normal=False, uv_scale=0.95)

    save_blend("landmark_inkstone.blend")


# ---------------------------------------------------------------------------
# 2. LANDMARK: ROSEWOOD BRUSH RACK LOW ARCHWAY GATE (STRICT clearance height 1.35m!)
#    v5 Upgrade: Authentic curved Ming cloud spandrel brackets (卷云牙条) strictly at |X|>=1.54m,
#    carved stepped moldings, veined white-jade octagonal medallion & patinated bronze shoes!
# ---------------------------------------------------------------------------
def build_brush_rack():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    clearance_z = 1.35
    beam_h = 0.24
    beam_d = 0.26

    # Main carved rosewood crossbeam (bottom strictly at z = 1.35m!)
    merge_bm(bm, make_box_bm((4.56, beam_d, beam_h), (0.0, 0.0, clearance_z + beam_h * 0.5), bevel=0.035))
    # Stepped crown molding lip & Song openwork gallery lintel strictly ABOVE z = 1.59m!
    merge_bm(bm, make_box_bm((4.40, 0.20, 0.06), (0.0, 0.0, clearance_z + beam_h + 0.03), bevel=0.012))
    merge_bm(bm, make_box_bm((4.26, 0.16, 0.10), (0.0, 0.0, clearance_z + beam_h + 0.17), bevel=0.02))
    for rx in (-1.75, -1.05, -0.35, 0.35, 1.05, 1.75):
        merge_bm(bm, make_box_bm((0.08, 0.11, 0.14), (rx, 0.0, clearance_z + beam_h + 0.09), bevel=0.01))

    for sx in (-1.0, 1.0):
        # Sculpted upturned dragon-cloud scroll eaves at beam ends
        merge_bm(bm, make_box_bm((0.40, beam_d * 0.88, 0.20), (sx * 2.34, 0.0, clearance_z + beam_h + 0.04), rot=(0, -sx * 0.22, 0), bevel=0.032))
        merge_bm(bm, make_box_bm((0.24, beam_d * 0.76, 0.18), (sx * 2.50, 0.0, clearance_z + beam_h + 0.16), rot=(0, -sx * 0.45, 0), bevel=0.028))
        merge_bm(bm, make_box_bm((0.14, 0.18, 0.12), (sx * 2.46, 0.0, clearance_z + beam_h + 0.26), rot=(0, sx * 0.3, 0), bevel=0.02))

        # S-curved cabriole pillar legs at |x| ~ 1.88m (central lane 100% open!)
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
        merge_bm(bm, make_box_bm((0.50, 1.10, 0.13), (sx * 1.90, 0.0, 0.065), bevel=0.028))
        merge_bm(bm, make_box_bm((0.36, 0.74, 0.12), (sx * 1.90, 0.0, 0.17), bevel=0.024))
        for sy in (-0.50, 0.50):
            merge_bm(bm, make_box_bm((0.34, 0.18, 0.16), (sx * 1.90, sy, 0.14), bevel=0.025))

        # Authentic Curved Ming Cloud Spandrel Brackets (卷云牙条) tucked strictly at |x| >= 1.54m!
        add_ming_cloud_bracket(bm, (sx * 1.82, 0.0, clearance_z + 0.01), (-sx, 0, 0), (0, 0, -1), 0.28, 0.34, 0.13)
        add_ming_cloud_bracket(bm, (sx * 1.98, 0.0, clearance_z + 0.01), ( sx, 0, 0), (0, 0, -1), 0.28, 0.30, 0.13)
        # Lower Ming cloud foot-brace brackets along trestle base
        for sy in (-1.0, 1.0):
            add_ming_cloud_bracket(bm, (sx * 1.90, sy * 0.12, 0.20), (0, sy, 0), (0, 0, 1), 0.32, 0.26, 0.12)

    # 5 sculpted brush-rest saddles along upper ridge
    for px in (-1.40, -0.70, 0.0, 0.70, 1.40):
        merge_bm(bm, make_box_bm((0.20, 0.20, 0.12), (px, 0.0, clearance_z + beam_h + 0.25), bevel=0.028))

    finalize_mesh("Landmark_BrushRack", bm, get_mat(mats, "Mat_Rosewood"), smooth=True, weighted_normal=True, uv_scale=0.8)

    bm_jade = bmesh.new()
    add_lathe_to_bm(bm_jade, [(0.22, -0.155), (0.24, -0.13), (0.24, 0.13), (0.22, 0.155)], segs=8,
                    center=(0.0, 0.0, clearance_z + beam_h * 0.5), rot=(math.pi / 2, 0, 0))
    for sx in (-1.64, 1.64):
        add_lathe_to_bm(bm_jade, [(0.048, -0.44), (0.052, -0.52)], segs=8, center=(sx, 0.18, clearance_z + 0.02))
    finalize_mesh("BrushRack_JadePlaque", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=True, uv_scale=1.2)

    bm_bronze = bmesh.new()
    add_lathe_to_bm(bm_bronze, [(0.26, -0.145), (0.27, 0.0), (0.26, 0.145)], segs=8,
                    center=(0.0, 0.0, clearance_z + beam_h * 0.5), rot=(math.pi / 2, 0, 0))
    for sx in (-1.0, 1.0):
        for sy in (-0.50, 0.50):
            merge_bm(bm_bronze, make_box_bm((0.36, 0.12, 0.10), (sx * 1.90, sy * 1.04, 0.05), bevel=0.015))
        add_lathe_to_bm(bm_bronze, [(0.025, 0.0), (0.03, -0.10), (0.044, -0.44)], segs=8, center=(sx * 1.64, 0.18, clearance_z + 0.02))
    finalize_mesh("BrushRack_BronzeAccents", bm_bronze, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=False, uv_scale=1.0)

    bm_hair = bmesh.new()
    for sx in (-1.64, 1.64):
        add_lathe_to_bm(bm_hair, [(0.044, 0.0), (0.048, -0.08), (0.025, -0.19), (0.004, -0.26)], segs=8, center=(sx, 0.18, clearance_z - 0.50))
    finalize_mesh("BrushRack_HangingTips", bm_hair, get_mat(mats, "Mat_InkWet"), smooth=True, weighted_normal=False, uv_scale=1.0)

    save_blend("landmark_brush_rack.blend")


# ---------------------------------------------------------------------------
# 3. LANDMARK: ANTIQUE PATINATED BRONZE BOSHAN MOUNTAIN CENSER (dia 2.0m, h 2.60m, <=3,800 tris)
#    v5 Museum Upgrade: Deep aged bronze (Mat_BronzeDark) + verdigris patina (Mat_BronzePatina)
#    + burnished bronze highlights (Mat_AncientBronze), sculpted beast-claw tripod feet,
#    twin dragon-ear ring handles, pierced layered Boshan crag smoke-lattice lid & glowing Mat_EmberCore!
# ---------------------------------------------------------------------------
def build_censer():
    mats = reset_scene_with_materials()
    bm_dark = bmesh.new()
    bm_gold = bmesh.new()
    bm_pat = bmesh.new()
    segs = 16

    # Carved lotus-petal drip pedestal dish (仰莲承盘) at z = 0..0.15m
    dish_prof = [(0.86, 0.00), (0.96, 0.05), (0.98, 0.13), (0.88, 0.15), (0.76, 0.07), (0.0, 0.06)]
    add_lathe_to_bm(bm_dark, dish_prof, segs=segs)
    add_lathe_to_bm(bm_gold, [(0.95, 0.11), (0.99, 0.135), (0.93, 0.15)], segs=segs)

    # Main archaic bronze cauldron chalice with lotus collar & flared mouth molding
    lathe = [
        (0.56, 0.06), (0.52, 0.14), (0.38, 0.24), (0.27, 0.38),
        (0.36, 0.48), (0.26, 0.58), (0.40, 0.74), (0.74, 0.94),
        (0.89, 1.16), (0.91, 1.28), (0.84, 1.38), (0.72, 1.34), (0.62, 1.20),
    ]
    add_lathe_to_bm(bm_dark, lathe, segs=segs)

    # 3 Sculpted Cabriole Beast-Claw Tripod Feet (兽爪三足) with Taotie Knee Masks
    for i in range(3):
        ang = i * (2 * math.pi / 3)
        ca, sa = math.cos(ang), math.sin(ang)
        # Taotie beast-head upper knee boss (burnished highlight bronze)
        merge_bm(bm_gold, make_box_bm((0.26, 0.28, 0.24), (ca * 0.72, sa * 0.72, 0.88), rot=(0, 0, ang), bevel=0.032))
        # Curved muscular cabriole leg shaft (deep aged bronze)
        merge_bm(bm_dark, make_box_bm((0.18, 0.21, 0.54), (ca * 0.67, sa * 0.67, 0.48), rot=(0.18 * sa, -0.18 * ca, ang), bevel=0.028))
        # 3 sculpted splayed beast-claw toes gripping the drip pan at Z = 0.08..0.18m!
        for toe_off in (-0.28, 0.0, 0.28):
            ta = ang + toe_off
            merge_bm(bm_dark, make_box_bm((0.16, 0.08, 0.11), (ca * 0.70 + math.cos(ta) * 0.10, sa * 0.70 + math.sin(ta) * 0.10, 0.12), rot=(0, 0, ta), bevel=0.018))

    # Twin Ornate Upturned Dragon-Ear Handles with Suspended Rings (双龙耳衔环)
    for sx in (-1.0, 1.0):
        merge_bm(bm_dark, make_box_bm((0.28, 0.16, 0.22), (sx * 0.94, 0.0, 1.24), bevel=0.028))
        merge_bm(bm_gold, make_box_bm((0.14, 0.14, 0.20), (sx * 1.06, 0.0, 1.38), rot=(0, -sx * 0.35, 0), bevel=0.022))
        tmp_r = bmesh.new()
        r_maj, r_min = 0.17, 0.030
        ring_loops = []
        for a_i in range(10):
            a = a_i * (2 * math.pi / 10)
            c_pt = Vector((sx * 1.02, math.cos(a) * r_maj, 1.04 + math.sin(a) * r_maj))
            n_rad = Vector((0, math.cos(a), math.sin(a)))
            n_perp = Vector((1, 0, 0))
            ring_loops.append([
                tmp_r.verts.new(c_pt + (n_rad * math.cos(b * 2 * math.pi / 6) + n_perp * math.sin(b * 2 * math.pi / 6)) * r_min)
                for b in range(6)
            ])
        for a_i in range(10):
            na = (a_i + 1) % 10
            for b in range(6):
                nb = (b + 1) % 6
                tmp_r.faces.new((ring_loops[a_i][b], ring_loops[na][b], ring_loops[na][nb], ring_loops[a_i][nb]))
        merge_bm(bm_gold, tmp_r)

    # Pierced Smoke-Vent Gallery Collar Ring around lid base (Z = 1.34..1.52m)
    for k in range(8):
        ang = k * (math.pi / 4.0)
        merge_bm(bm_dark, make_box_bm((0.10, 0.10, 0.24), (math.cos(ang) * 0.72, math.sin(ang) * 0.72, 1.44), rot=(0, 0, ang), bevel=0.01))
    add_lathe_to_bm(bm_gold, [(0.82, 1.34), (0.86, 1.38), (0.78, 1.40)], segs=16)

    def add_peak_to(target_bm, cx, cy, cz, rx, ry, h, twist=0.0):
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=6, radius1=1.0, radius2=0.05, depth=h)
        for v in tmp.verts:
            zf = (v.co.z + h * 0.5) / h
            v.co.x = v.co.x * rx + math.sin(zf * 3.2 + twist) * 0.042
            v.co.y = v.co.y * ry + math.cos(zf * 3.2 + twist) * 0.042
            v.co.z += cz + h * 0.5
            v.co.x += cx
            v.co.y += cy
        merge_bm(target_bm, tmp)

    # Multi-tier Pierced Song Boshan Immortal Mountain Peaks (deep aged bronze + verdigris patina crags!)
    for i in range(6):
        ang = i * (2 * math.pi / 6) + 0.30
        add_peak_to(bm_dark, math.cos(ang) * 0.34, math.sin(ang) * 0.34, 1.48, 0.23, 0.20, 0.78, twist=i + 2)
    add_peak_to(bm_dark, 0.0, 0.0, 1.56, 0.27, 0.27, 0.94, twist=0.5)
    # Burnished antique bronze lotus pearl finial atop central peak
    add_lathe_to_bm(bm_gold, [(0.045, 2.45), (0.085, 2.52), (0.020, 2.60)], segs=10)

    # Verdigris Patinated Recessed Waist Relief Band & Outer Lower Mountain Crag Ring
    add_lathe_to_bm(bm_pat, [(0.88, 1.08), (0.92, 1.20), (0.90, 1.30), (0.84, 1.30)], segs=16)
    add_lathe_to_bm(bm_pat, [(0.84, 0.07), (0.89, 0.13), (0.82, 0.13)], segs=16)
    for i in range(8):
        ang = i * (2 * math.pi / 8)
        add_peak_to(bm_pat, math.cos(ang) * 0.58, math.sin(ang) * 0.58, 1.36, 0.22, 0.19, 0.56, twist=i)

    finalize_mesh("Censer_BronzeBody", bm_dark, get_mat(mats, "Mat_BronzeDark"), smooth=False, weighted_normal=False, uv_scale=0.85)
    finalize_mesh("Censer_BronzeTrim", bm_gold, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)
    finalize_mesh("Censer_PatinaBand", bm_pat, get_mat(mats, "Mat_BronzePatina"), smooth=False, weighted_normal=False, uv_scale=1.1)

    # Glowing Warm Incense Ember Core (Mat_EmberCore -> selective v5 Bloom!)
    bm_glow = bmesh.new()
    bmesh.ops.create_icosphere(bm_glow, subdivisions=2, radius=0.42)
    bmesh.ops.translate(bm_glow, verts=bm_glow.verts, vec=(0.0, 0.0, 1.58))
    for i in range(6):
        ang = i * (2 * math.pi / 6)
        merge_bm(bm_glow, make_box_bm((0.15, 0.15, 0.22), (math.cos(ang) * 0.44, math.sin(ang) * 0.44, 1.56), rot=(0, 0, ang), bevel=0.02))
    finalize_mesh("Censer_EmberCore", bm_glow, get_mat(mats, "Mat_EmberCore", "Mat_GoldEmber"), smooth=True, weighted_normal=False, uv_scale=1.0)

    save_blend("landmark_censer.blend")


# ---------------------------------------------------------------------------
# 4. LANDMARK: WHITE JADE COILED-DRAGON IMPERIAL SEAL GOAL DAIS (<=3,200 tris)
#    v5 Upgrade: Sinuous 12-station veined white-jade dragon knob (蟠龙玉钮) with sculpted jaws,
#    antlers, whiskers & gripping claws; Sumeru rosewood dais with Ming cloud brackets (卷云牙条)!
# ---------------------------------------------------------------------------
def build_jade_seal():
    mats = reset_scene_with_materials()

    # Two-tier Palace Sumeru Rosewood Dais (宫廷束腰须弥座) + Ming Cloud Corner Apron Brackets
    bm_base = bmesh.new()
    merge_bm(bm_base, make_box_bm((3.34, 3.34, 0.15), (0.0, 0.0, 0.075), bevel=0.036))
    merge_bm(bm_base, make_box_bm((3.02, 3.02, 0.12), (0.0, 0.0, 0.20), bevel=0.02))
    merge_bm(bm_base, make_box_bm((2.86, 2.86, 0.20), (0.0, 0.0, 0.35), bevel=0.038))
    # 8 Ming cloud spandrel brackets decorating the Sumeru waist corners
    for sy in (-1.48, 1.48):
        add_ming_cloud_bracket(bm_base, (-1.28, sy, 0.27), (1, 0, 0), (0, 0, -1), 0.48, 0.12, 0.09)
        add_ming_cloud_bracket(bm_base, ( 1.28, sy, 0.27), (-1, 0, 0), (0, 0, -1), 0.48, 0.12, 0.09)
    for sx in (-1.48, 1.48):
        add_ming_cloud_bracket(bm_base, (sx, -1.28, 0.27), (0, 1, 0), (0, 0, -1), 0.48, 0.12, 0.09)
        add_ming_cloud_bracket(bm_base, (sx,  1.28, 0.27), (0, -1, 0), (0, 0, -1), 0.48, 0.12, 0.09)
    finalize_mesh("JadeSeal_Dais", bm_base, get_mat(mats, "Mat_Rosewood"), smooth=True, weighted_normal=True, uv_scale=0.6)

    # Antique Bronze Ruyi Corner Mounts + Sumeru Fretwork Strips + Tassel Bead Cap
    bm_br = bmesh.new()
    for sx in (-1.56, 1.56):
        for sy in (-1.56, 1.56):
            merge_bm(bm_br, make_box_bm((0.36, 0.36, 0.22), (sx, sy, 0.11), bevel=0.02))
    for rot_z, cx, cy in [(0, 0, 1.53), (0, 0, -1.53), (math.pi / 2, 1.53, 0), (math.pi / 2, -1.53, 0)]:
        merge_bm(bm_br, make_box_bm((1.72, 0.04, 0.075), (cx, cy, 0.20), rot=(0, 0, rot_z), bevel=0.008))
    add_lathe_to_bm(bm_br, [(0.08, 0.56), (0.11, 0.62), (0.07, 0.68)], segs=8, center=(0.90, 0.90, 0.0))
    finalize_mesh("JadeSeal_BronzeCorners", bm_br, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)

    # Rich Deep Crimson (#B92A22) Cinnabar Stamp Cushion + Double-Strand Imperial Silk Tassel
    bm_pad = make_box_bm((2.28, 2.28, 0.06), (0.0, 0.0, 0.47), bevel=0.024)
    tassel_pts = [
        (0.00, 0.02, 1.32, 0.068), (0.32, 0.32, 1.26, 0.062), (0.72, 0.68, 1.18, 0.058),
        (0.84, 0.80, 0.94, 0.058), (0.88, 0.86, 0.72, 0.068), (0.92, 0.92, 0.50, 0.112), (1.06, 0.88, 0.48, 0.092),
    ]
    for px, py, pz, r in tassel_pts:
        merge_bm(bm_pad, make_box_bm((r * 2.1, r * 1.8, r * 2.0), (px, py, pz), rot=(0.2, 0.2, 0.78), bevel=0.015))
    finalize_mesh("JadeSeal_CinnabarPad", bm_pad, get_mat(mats, "Mat_Cinnabar"), smooth=True, weighted_normal=True, uv_scale=1.0)

    # Celadon-Jade Carved Cloud Relief Panels & 9 Dorsal Dragon Spine Crests
    bm_cyan = bmesh.new()
    for rot_z, cx, cy in [(0, 0, 0.808), (0, 0, -0.808), (math.pi / 2, 0.808, 0), (math.pi / 2, -0.808, 0)]:
        merge_bm(bm_cyan, make_box_bm((1.18, 0.04, 0.44), (cx, cy, 0.86), rot=(0, 0, rot_z), bevel=0.012))
    for fin_pos in [
        (-0.48, -0.26, 1.40), (-0.46, -0.06, 1.56), (-0.34, 0.16, 1.78),
        (-0.14,  0.22, 1.94), ( 0.08,  0.04, 2.04), ( 0.30, -0.14, 1.88),
        ( 0.42,  0.08, 1.72), ( 0.24,  0.34, 1.96), ( 0.08,  0.42, 2.14),
    ]:
        merge_bm(bm_cyan, make_box_bm((0.044, 0.13, 0.14), fin_pos, rot=(0.26, 0, 0.2), bevel=0.01))
    finalize_mesh("JadeSeal_CyanInlay", bm_cyan, get_mat(mats, "Mat_CyanJade"), smooth=True, weighted_normal=True, uv_scale=0.9)

    # Veined Mutton-Fat White Nephrite Jade Seal Block + Sinuous 12-Station Coiled Song Dragon (蟠龙钮)!
    bm_jade = bmesh.new()
    merge_bm(bm_jade, make_box_bm((1.62, 1.62, 0.72), (0.0, 0.0, 0.86), bevel=0.06, segments=2))
    merge_bm(bm_jade, make_box_bm((1.36, 1.36, 0.12), (0.0, 0.0, 1.25), bevel=0.03))

    dragon_pts = [
        (Vector((-0.52, -0.44, 1.28)), 0.055),  # curled tail tip
        (Vector((-0.44, -0.32, 1.34)), 0.092),
        (Vector((-0.52, -0.04, 1.50)), 0.136),
        (Vector((-0.34,  0.22, 1.72)), 0.158),
        (Vector((-0.06,  0.16, 1.92)), 0.172),
        (Vector(( 0.22, -0.10, 1.84)), 0.164),
        (Vector(( 0.42, -0.06, 1.64)), 0.152),
        (Vector(( 0.44,  0.18, 1.62)), 0.148),
        (Vector(( 0.26,  0.34, 1.82)), 0.156),
        (Vector(( 0.06,  0.44, 2.04)), 0.184),  # imperial dragon head cranium
        (Vector(( 0.03,  0.64, 2.02)), 0.142),  # sculpted upper snout
        (Vector(( 0.02,  0.76, 1.98)), 0.095),  # upturned dragon nose tip
    ]
    d_rings = []
    for p, rad in dragon_pts:
        rv = []
        for i in range(10):
            ang = i * (2 * math.pi / 10)
            spine_spike = 1.24 if i == 2 else 1.0
            rv.append(bm_jade.verts.new(p + Vector((math.cos(ang) * rad, math.sin(ang) * rad * 0.76, math.sin(ang) * rad * spine_spike))))
        d_rings.append(rv)
    for ri in range(len(d_rings) - 1):
        r0, r1 = d_rings[ri], d_rings[ri + 1]
        for i in range(10):
            ni = (i + 1) % 10
            bm_jade.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm_jade.faces.new(d_rings[0][::-1])
    bm_jade.faces.new(d_rings[-1])

    # Lower dragon jaw, brow ridge, swept imperial antlers, cheek mane & whiskers
    merge_bm(bm_jade, make_box_bm((0.14, 0.24, 0.065), (0.03, 0.62, 1.88), rot=(-0.18, 0, 0), bevel=0.015))
    merge_bm(bm_jade, make_box_bm((0.14, 0.22, 0.08), (0.04, 0.56, 2.13), rot=(0.15, 0, 0), bevel=0.016))
    for sx in (-1.0, 1.0):
        merge_bm(bm_jade, make_box_bm((0.055, 0.34, 0.055), (0.04 + sx * 0.11, 0.28, 2.20), rot=(0.48, 0, sx * 0.30), bevel=0.014))
        merge_bm(bm_jade, make_box_bm((0.28, 0.04, 0.04), (0.02 + sx * 0.19, 0.65, 1.96), rot=(0, 0.18 * sx, sx * 0.35), bevel=0.008))
    # Four muscular gripping dragon legs
    for lx, ly in [(-0.38, 0.26), (0.38, 0.26), (-0.36, -0.26), (0.36, -0.26)]:
        merge_bm(bm_jade, make_box_bm((0.16, 0.19, 0.36), (lx, ly, 1.39), rot=(0.2, -lx * 0.4, 0), bevel=0.03))

    finalize_mesh("JadeSeal_Jade", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=True, uv_scale=0.8)
    save_blend("landmark_jade_seal.blend")


# ---------------------------------------------------------------------------
# 5. MECHANISM: PAPER-CUTTER PENDULUM BLADE (Origin strictly at top hinge (0,0,0))
# ---------------------------------------------------------------------------
def build_cutter_blade():
    mats = reset_scene_with_materials()
    bm_arm = make_box_bm((0.14, 0.22, 3.10), (0.0, 0.0, -1.60), bevel=0.028)
    finalize_mesh("Cutter_Arm", bm_arm, get_mat(mats, "Mat_Rosewood"), smooth=True, weighted_normal=True, uv_scale=0.8)

    bm_br = bmesh.new()
    add_lathe_to_bm(bm_br, [(0.24, -0.24), (0.24, 0.24)], segs=14, rot=(0, math.pi / 2, 0))
    merge_bm(bm_br, make_box_bm((0.46, 0.32, 0.28), (0.0, 0.0, -3.08), bevel=0.035))
    for rx in (-0.36, 0.0, 0.36):
        merge_bm(bm_br, make_box_bm((0.08, 0.16, 0.08), (rx, 0.0, -3.22), bevel=0.015))
    finalize_mesh("Cutter_BronzeBolster", bm_br, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)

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
    finalize_mesh("Cutter_SteelBlade", bm_blade, get_mat(mats, "Mat_SteelBlade"), smooth=False, weighted_normal=False, uv_scale=1.2)
    save_blend("mech_cutter_blade.blend")


# ---------------------------------------------------------------------------
# 6. MECHANISM: SONG TEMPLE BRONZE BELL (Origin at top ring (0,0,0))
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
    for sx in (-0.11, 0.11):
        merge_bm(bm, make_box_bm((0.06, 0.14, 0.18), (sx, 0.0, -0.10), rot=(0, sx * 1.8, 0), bevel=0.015))
    for row_z, rad in [(-0.48, 0.315), (-0.58, 0.33)]:
        for k in range(9):
            ang = k * (2 * math.pi / 9)
            merge_bm(bm, make_box_bm((0.045, 0.045, 0.045), (math.cos(ang) * rad, math.sin(ang) * rad, row_z), rot=(0, 0, ang), bevel=0.0))
    add_lathe_to_bm(bm, [(0.025, -0.28), (0.025, -0.82), (0.11, -0.89), (0.08, -0.96)], segs=10)
    finalize_mesh("Mech_BronzeBell", bm, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.2)
    save_blend("mech_bronze_bell.blend")


# ---------------------------------------------------------------------------
# 7. TRACK MODULE: CALLIGRAPHY BRUSH RAIL (L = 8.0m)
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
    finalize_mesh("BrushRail_Shaft", bm, get_mat(mats, "Mat_Rosewood"), smooth=True, weighted_normal=True, uv_scale=0.5)

    bm_fer = bmesh.new()
    f_st = [(3.08, 0.24), (3.22, 0.255), (3.30, 0.23)]
    fr = [[bm_fer.verts.new((math.cos(i * 2 * math.pi / segs) * r, y, math.sin(i * 2 * math.pi / segs) * r)) for i in range(segs)] for y, r in f_st]
    for ri in range(len(fr) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm_fer.faces.new((fr[ri][i], fr[ri + 1][i], fr[ri + 1][ni], fr[ri][ni]))
    bm_fer.faces.new(fr[0])
    bm_fer.faces.new(fr[-1][::-1])
    finalize_mesh("BrushRail_JadeCollar", bm_fer, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=True, uv_scale=1.0)

    bm_tip = bmesh.new()
    t_st = [(3.28, 0.21), (3.56, 0.19), (3.86, 0.11), (4.16, 0.015)]
    tr = [[bm_tip.verts.new((math.cos(i * 2 * math.pi / 14) * r, y, math.sin(i * 2 * math.pi / 14) * r)) for i in range(14)] for y, r in t_st]
    for ri in range(len(tr) - 1):
        for i in range(14):
            ni = (i + 1) % 14
            bm_tip.faces.new((tr[ri][i], tr[ri + 1][i], tr[ri + 1][ni], tr[ri][ni]))
    bm_tip.faces.new(tr[0])
    bm_tip.faces.new(tr[-1][::-1])
    finalize_mesh("BrushRail_HairTip", bm_tip, get_mat(mats, "Mat_InkWet"), smooth=True, weighted_normal=False, uv_scale=1.0)
    save_blend("prop_book_brush_tmp.blend") if False else save_blend("prop_brush_rail.blend")


# ---------------------------------------------------------------------------
# 8. TRACK MODULE: STACK OF 8 STAGGERED THREAD-BOUND SONG BOOKS (prop_book_platform.blend, <=3,200 tris)
#    v5 Museum Upgrade matching v4_grand_study_diorama.png:
#    - 8 individually beveled volumes staggered by +-2..5 deg yaw & subtle XY offset
#    - Indigo cloth covers (Mat_IndigoCloth) + brocade accent volumes (Mat_SilkBrocade)
#    - Recessed cream layered Xuan page blocks (Mat_XuanPaper) with stepped page seams
#    - 4-hole white silk binding stitches (四眼白丝装订线) + vertical white title slips (题签)!
#    - Top volume strictly flat & centered at Z = 1.20m for rock-solid gameplay rolling!
# ---------------------------------------------------------------------------
def build_book_platform():
    mats = reset_scene_with_materials()
    bm_cover = bmesh.new()
    bm_brocade = bmesh.new()
    bm_pages = bmesh.new()
    bm_stitch = bmesh.new()

    # 8 volumes * 0.15m = strictly 1.20m height (preserves 1:1 bbox envelope with v4!)
    # (dx, dy, yaw_deg, w_scale, l_scale, use_brocade_accent)
    vol_specs = [
        ( 0.02, -0.02,  2.4, 1.00, 1.00, False),
        (-0.05,  0.04, -3.2, 0.99, 0.99, False),
        ( 0.06, -0.03,  4.1, 0.98, 1.00, True),
        (-0.03, -0.05, -2.1, 1.00, 0.98, False),
        ( 0.05,  0.04,  3.6, 0.99, 0.99, False),
        (-0.06,  0.02, -4.4, 0.98, 1.00, True),
        ( 0.03, -0.03,  2.2, 0.99, 0.99, False),
        ( 0.00,  0.00,  0.0, 1.00, 1.00, False),  # Top volume strictly level & aligned at Z=1.20m!
    ]
    h_vol = 0.150
    base_w, base_l = 4.86, 3.86

    for idx, (dx, dy, yaw_deg, ws, ls, is_broc) in enumerate(vol_specs):
        z0 = idx * h_vol
        zc = z0 + h_vol * 0.5
        bw = base_w * ws
        bl = base_l * ls
        yaw = math.radians(yaw_deg)
        ca, sa = math.cos(yaw), math.sin(yaw)

        def add_local(bm_t, size, lx, ly, lz, bevel=0.0):
            wx = dx + lx * ca - ly * sa
            wy = dy + lx * sa + ly * ca
            merge_bm(bm_t, make_box_bm(size, (wx, wy, lz), rot=(0, 0, yaw), bevel=bevel))

        target_cov = bm_brocade if is_broc else bm_cover
        # Crisp beveled bottom & top cloth covers + wrapped left spine (exact flush height h_vol!)
        add_local(target_cov, (bw, bl, 0.026), 0.0, 0.0, z0 + 0.013, bevel=0.006)
        add_local(target_cov, (bw, bl, 0.026), 0.0, 0.0, z0 + h_vol - 0.013, bevel=0.006)
        add_local(target_cov, (0.28, bl, h_vol - 0.004), -bw * 0.5 + 0.14, 0.0, zc, bevel=0.008)

        # Two-tier recessed cream Xuan page block (subtle stepped page-edge lamination groove!)
        add_local(bm_pages, (bw - 0.14, bl - 0.12, 0.044), 0.06, 0.0, z0 + 0.049, bevel=0.0)
        add_local(bm_pages, (bw - 0.18, bl - 0.15, 0.016), 0.06, 0.0, zc, bevel=0.0)
        add_local(bm_pages, (bw - 0.14, bl - 0.12, 0.044), 0.06, 0.0, z0 + h_vol - 0.049, bevel=0.0)

        # 4-hole white silk thread binding stitches (四眼白丝线装) wrapping left spine edge!
        for sy in (-bl * 0.36, -bl * 0.12, bl * 0.12, bl * 0.36):
            add_local(bm_stitch, (0.34, 0.040, h_vol + 0.002), -bw * 0.5 + 0.16, sy, zc, bevel=0.0)
        # Spine vertical connecting thread seam
        add_local(bm_stitch, (0.024, bl * 0.74, h_vol + 0.002), -bw * 0.5 + 0.31, 0.0, zc, bevel=0.0)

        # Vertical White Paper Title Slip (书名题签) on top-right/front cover & spine side edge
        if idx == 7:
            # Flush top-cover Song vertical title slip with dark border frame (<= Z=1.203m!)
            add_local(bm_cover, (0.58, 1.62, 0.006), 1.32, 0.82, z0 + h_vol + 0.002, bevel=0.0)
            add_local(bm_stitch, (0.48, 1.52, 0.009), 1.32, 0.82, z0 + h_vol + 0.003, bevel=0.0)
        elif idx in (1, 4):
            # Subtle white paper slip bookmark tab peeking along fore-edge
            add_local(bm_stitch, (0.14, 0.52, 0.018), bw * 0.5 - 0.02, 0.65 if idx == 1 else -0.75, zc, bevel=0.0)

    finalize_mesh("Book_IndigoCover", bm_cover, get_mat(mats, "Mat_IndigoCloth"), smooth=False, weighted_normal=False, uv_scale=0.55)
    finalize_mesh("Book_BrocadeVolumes", bm_brocade, get_mat(mats, "Mat_SilkBrocade"), smooth=False, weighted_normal=False, uv_scale=0.65)
    finalize_mesh("Book_XuanPages", bm_pages, get_mat(mats, "Mat_XuanPaper"), smooth=False, weighted_normal=False, uv_scale=0.7)
    finalize_mesh("Book_SilkStitchAndSlip", bm_stitch, get_mat(mats, "Mat_BookTitleSlip", "Mat_XuanPaper"), smooth=False, weighted_normal=False, uv_scale=1.0)
    save_blend("prop_book_platform.blend")


# ---------------------------------------------------------------------------
# 9. TRACK MODULE: MAGNETIC BRONZE RULER (1.36 x 9.00 x 0.18m)
# ---------------------------------------------------------------------------
def build_bronze_ruler():
    mats = reset_scene_with_materials()
    bm = make_box_bm((1.36, 9.00, 0.18), (0.0, 0.0, 0.0), bevel=0.030)
    for sx in (-0.61, 0.61):
        merge_bm(bm, make_box_bm((0.09, 8.88, 0.035), (sx, 0.0, 0.10), bevel=0.01))
    finalize_mesh("BronzeRuler_Body", bm, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.45)

    bm_pat = make_box_bm((1.06, 8.76, 0.012), (0.0, 0.0, 0.091), bevel=0.004)
    finalize_mesh("BronzeRuler_Inlay", bm_pat, get_mat(mats, "Mat_BronzePatina"), smooth=True, weighted_normal=False, uv_scale=0.6)

    bm_ticks = bmesh.new()
    for ti in range(-16, 17):
        w = 0.44 if ti % 2 == 0 else 0.26
        merge_bm(bm_ticks, make_box_bm((w, 0.032, 0.018), (-0.48 + w * 0.5, ti * 0.26, 0.098), bevel=0.0))
    finalize_mesh("BronzeRuler_Ticks", bm_ticks, get_mat(mats, "Mat_AncientBronze"), smooth=False, weighted_normal=False, uv_scale=1.0)
    save_blend("prop_bronze_ruler.blend")


# ---------------------------------------------------------------------------
# 10. TRACK MODULE: HUALI TEA TRAY SLIDE (4.80 x 10.00 x 0.62m)
#     v5 Upgrade: Fine stepped edge moldings, Ming cloud corner brackets (卷云牙条), riveted brass corners!
# ---------------------------------------------------------------------------
def build_tea_tray():
    mats = reset_scene_with_materials()
    bm = bmesh.new()
    merge_bm(bm, make_box_bm((4.80, 10.00, 0.24), (0.0, 0.0, -0.12), bevel=0.036))
    for sx in (-2.28, 2.28):
        merge_bm(bm, make_box_bm((0.28, 10.00, 0.46), (sx, 0.0, 0.15), bevel=0.035))
        # Stepped outer molding bead along side rails
        merge_bm(bm, make_box_bm((0.08, 9.40, 0.10), (sx + (0.14 if sx > 0 else -0.14), 0.0, 0.30), bevel=0.015))
    # Ming cloud spandrel apron brackets under the tray flanks
    for sx in (-2.34, 2.34):
        for sy in (-4.4, 0.0, 4.4):
            add_ming_cloud_bracket(bm, (sx, sy, -0.22), (0, 1 if sy <= 0 else -1, 0), (0, 0, -1), 0.72, 0.14, 0.10)
    finalize_mesh("TeaTray_Wood", bm, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.35)

    bm_slat = bmesh.new()
    for sy in range(-4, 5):
        merge_bm(bm_slat, make_box_bm((3.64, 0.09, 0.012), (0.0, sy * 1.0, 0.004), bevel=0.003))
    finalize_mesh("TeaTray_BambooInlay", bm_slat, get_mat(mats, "Mat_BambooGold"), smooth=True, weighted_normal=False, uv_scale=0.8)

    bm_br = bmesh.new()
    for sx in (-2.30, 2.30):
        for sy in (-4.72, 4.72):
            merge_bm(bm_br, make_box_bm((0.36, 0.62, 0.50), (sx, sy, 0.16), bevel=0.02))
    finalize_mesh("TeaTray_BronzeTrim", bm_br, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.8)
    save_blend("prop_tea_tray.blend")


# ---------------------------------------------------------------------------
# 11. TRACK MODULE: SCROLL ROLLER END-STAVE
# ---------------------------------------------------------------------------
def build_scroll_roller():
    mats = reset_scene_with_materials()
    bm_p = bmesh.new()
    add_lathe_to_bm(bm_p, [(0.33, -2.25), (0.33, 2.25)], segs=18, rot=(0, math.pi / 2, 0))
    finalize_mesh("ScrollRoller_Paper", bm_p, get_mat(mats, "Mat_XuanPaper"), smooth=True, weighted_normal=True, uv_scale=0.5)

    bm_silk = bmesh.new()
    for sx in (-1.95, 1.95):
        add_lathe_to_bm(bm_silk, [(0.338, -0.28), (0.338, 0.28)], segs=18, center=(sx, 0, 0), rot=(0, math.pi / 2, 0))
    finalize_mesh("ScrollRoller_SilkBands", bm_silk, get_mat(mats, "Mat_SilkBrocade"), smooth=True, weighted_normal=True, uv_scale=1.0)

    bm_cap = bmesh.new()
    bm_jade = bmesh.new()
    for sx in (-1.0, 1.0):
        add_lathe_to_bm(bm_cap, [(0.20, -0.20), (0.17, 0.16)], segs=14, center=(sx * 2.46, 0, 0), rot=(0, sx * math.pi / 2, 0))
        add_lathe_to_bm(bm_jade, [(0.17, 0.0), (0.22, 0.08), (0.16, 0.22), (0.04, 0.26)], segs=14, center=(sx * 2.62, 0, 0), rot=(0, sx * math.pi / 2, 0))
    finalize_mesh("ScrollRoller_Caps", bm_cap, get_mat(mats, "Mat_Rosewood"), smooth=True, weighted_normal=True, uv_scale=1.0)
    finalize_mesh("ScrollRoller_JadeKnobs", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=True, uv_scale=1.0)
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
    print("[STAGE3-B v5] All 11 upgraded museum-grade landmarks & track modules built.")
