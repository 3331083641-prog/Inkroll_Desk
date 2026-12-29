"""
build_study_environment.py — Blender 5.2.2 Song-Ming Scholar's Study Diorama Assets
Strictly links shared materials from assets/blender_source/materials_library.blend:
  1. env_pendulum_gantry.blend     (Rosewood & bronze overhead dragon-gate frame for pendulums & bells)
  2. env_celadon_washer.blend      (Ru-ware celadon fluted brush washer bowl with water & resting brushes)
  3. env_paper_mountains.blend     (Origami folded Xuan/Kraft paper landscape hills + bamboo shoots)
  4. env_mini_bonsai.blend         (Zisha clay pot + gnarled scholar pine & Lingbi rock bonsai)
  5. env_desk_lantern.blend        (Warm glowing Xuan-paper & rosewood miniature desk lantern)
  6. env_hanging_brush_stand.blend (Tall carved rosewood stand with 4 suspended calligraphy brushes)
  7. env_tea_set.blend             (Song Dynasty celadon tea ewer & twin tea bowls on wooden tray)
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


def finalize_mesh(name, bm, mat, smooth=True, weighted_normal=True, uv_scale=0.7):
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


def make_box_bm(size, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.03):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=size)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
    if any(abs(a) > 1e-5 for a in rot):
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=center)
    return bm


def merge_bm(dst, src):
    me = bpy.data.meshes.new("_tmp_m")
    src.to_mesh(me)
    src.free()
    dst.from_mesh(me)
    bpy.data.meshes.remove(me)


def add_lathe_to_bm(bm, profile_rz, segs=16, center=(0, 0, 0), rot=(0, 0, 0), fluting=0.0, flutes=12):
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


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[ENV] Saved {path}")


def add_ming_cloud_bracket(bm, corner_pos, dir_u, dir_v, width, height, thickness):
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


# 1. OVERHEAD ROSEWOOD & BRONZE GANTRY FRAME (for Pendulum Blades & Hanging Bell!)
#    Origin at base (0,0,0); crossbeam axle sits at z = 4.50m (Blender Z -> Three.js Y = 4.50m)
def build_pendulum_gantry():
    mats = reset_scene_with_materials()
    bm_wood = bmesh.new()
    span_x = 2.15  # clear inner width = 4.0m (well outside 1.45m bronze ruler!)
    beam_z = 4.52

    for sx in (-1.0, 1.0):
        px = sx * span_x
        # Splayed trestle base & carved pillar
        merge_bm(bm_wood, make_box_bm((0.55, 1.35, 0.18), (px, 0.0, 0.09), bevel=0.03))
        merge_bm(bm_wood, make_box_bm((0.38, 0.85, 0.16), (px, 0.0, 0.24), bevel=0.025))
        merge_bm(bm_wood, make_box_bm((0.22, 0.22, beam_z), (px, 0.0, beam_z * 0.5 + 0.15), bevel=0.025))
        # Curved Ming cloud spandrel brackets (卷云牙条) under top crossbeam corners
        add_ming_cloud_bracket(bm_wood, (sx * (span_x - 0.10), 0.0, beam_z - 0.11), (-sx, 0, 0), (0, 0, -1), 0.62, 0.56, 0.14)
        add_ming_cloud_bracket(bm_wood, (sx * (span_x + 0.10), 0.0, beam_z - 0.11), ( sx, 0, 0), (0, 0, -1), 0.36, 0.34, 0.14)
        # Upturned cloud eave tips
        merge_bm(bm_wood, make_box_bm((0.46, 0.28, 0.20), (sx * (span_x + 0.34), 0.0, beam_z + 0.14), rot=(0, -sx * 0.35, 0), bevel=0.03))

    # Main top crossbeam & upper decorative lintel
    merge_bm(bm_wood, make_box_bm((span_x * 2 + 0.70, 0.28, 0.24), (0.0, 0.0, beam_z), bevel=0.035))
    merge_bm(bm_wood, make_box_bm((span_x * 2 + 0.20, 0.18, 0.16), (0.0, 0.0, beam_z + 0.26), bevel=0.025))
    finalize_mesh("Gantry_Rosewood", bm_wood, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.5)

    # Central antique bronze pivot housing & pillar foot cuffs
    bm_br = bmesh.new()
    merge_bm(bm_br, make_box_bm((0.58, 0.38, 0.36), (0.0, 0.0, beam_z), bevel=0.03))
    for sx in (-1.0, 1.0):
        merge_bm(bm_br, make_box_bm((0.28, 0.28, 0.24), (sx * span_x, 0.0, 0.42), bevel=0.02))
    finalize_mesh("Gantry_Bronze", bm_br, mats["Mat_AncientBronze"], smooth=True, weighted_normal=True, uv_scale=1.0)
    save_blend("env_pendulum_gantry.blend")


# 2. SONG RU-WARE CELADON FLUTED BRUSH WASHER BOWL + RESTING CALLIGRAPHY BRUSHES
def build_celadon_washer():
    mats = reset_scene_with_materials()
    bm_bowl = bmesh.new()
    profile = [
        (0.68, 0.00), (0.72, 0.08), (1.06, 0.36), (1.22, 0.68),
        (1.16, 0.88), (1.08, 0.90), (1.02, 0.82), (0.94, 0.46), (0.58, 0.14), (0.0, 0.12),
    ]
    add_lathe_to_bm(bm_bowl, profile, segs=24, fluting=0.035, flutes=12)
    finalize_mesh("Washer_CeladonBowl", bm_bowl, mats["Mat_Celadon"], smooth=True, weighted_normal=False, uv_scale=0.8)

    # Shimmering pale ink-tinted water disc inside washer
    bm_water = bmesh.new()
    bmesh.ops.create_cone(bm_water, cap_ends=True, segments=20, radius1=1.02, radius2=1.02, depth=0.03)
    bmesh.ops.translate(bm_water, verts=bm_water.verts, vec=(0.0, 0.0, 0.66))
    finalize_mesh("Washer_Water", bm_water, mats["Mat_WaterInk"], smooth=True, weighted_normal=False, uv_scale=0.8)

    # Two slender bamboo calligraphy brushes resting across the bowl rim
    bm_shaft = bmesh.new()
    bm_tip = bmesh.new()
    for off_x, yaw, tilt in [(-0.18, 0.25, 0.26), (0.16, 0.42, 0.22)]:
        add_lathe_to_bm(bm_shaft, [(0.045, -1.1), (0.052, 0.95)], segs=8, center=(off_x, 0.1, 0.96), rot=(math.pi / 2 - tilt, 0, yaw))
        add_lathe_to_bm(bm_tip, [(0.050, 0.95), (0.042, 1.12), (0.006, 1.32)], segs=8, center=(off_x, 0.1, 0.96), rot=(math.pi / 2 - tilt, 0, yaw))
    finalize_mesh("Washer_BrushShafts", bm_shaft, mats["Mat_BambooGold"], smooth=True, weighted_normal=False, uv_scale=1.2)
    finalize_mesh("Washer_BrushTips", bm_tip, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=1.2)
    save_blend("env_celadon_washer.blend")


# 3. SONG "QIANLI JIANGSHAN" BLUE-GREEN & KRAFT LAYERED ORIGAMI MOUNTAIN SCREEN + CLIFF PAVILION
#    v4 Artisan Upgrade: footed stepped rosewood plinth, 3-tier mineral blue-green crags,
#    folded Xuan-paper cloud mist ribbons, detailed cliffside pavilion & jointed bamboo!
def build_paper_mountains():
    mats = reset_scene_with_materials()

    # Carved rosewood mountain-rest base tray (紫檀束腰山形笔格底座) with 4 corner feet
    bm_base = bmesh.new()
    merge_bm(bm_base, make_box_bm((3.32, 1.24, 0.10), (0.0, 0.0, 0.11), bevel=0.025))
    merge_bm(bm_base, make_box_bm((3.10, 1.04, 0.06), (0.0, 0.0, 0.05), bevel=0.015))
    for sx in (-1.46, 1.46):
        for sy in (-0.48, 0.48):
            merge_bm(bm_base, make_box_bm((0.26, 0.22, 0.08), (sx, sy, 0.04), bevel=0.015))
    finalize_mesh("Env_MountainBase", bm_base, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.8)

    # Warm Ochre-Kraft foreground foothills (绝不泛白)
    bm_kraft = bmesh.new()
    for cx, cy, rx, ry, h in [
        (-1.14, 0.14, 0.72, 0.48, 0.76),
        (-0.18, 0.24, 0.64, 0.42, 0.60),
        ( 0.42, 0.18, 0.72, 0.45, 0.68),
        ( 1.20, 0.10, 0.66, 0.44, 0.72),
    ]:
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=6, radius1=1.0, radius2=0.05, depth=h)
        for v in tmp.verts:
            v.co.x = v.co.x * rx + cx
            v.co.y = v.co.y * ry + cy
            v.co.z += h * 0.5 + 0.13
        merge_bm(bm_kraft, tmp)
    finalize_mesh("Env_OrigamiFoothills", bm_kraft, mats["Mat_PaperKraft"], smooth=False, weighted_normal=False, uv_scale=0.9)

    # Song Blue-Green Malachite (石青石绿) main towering origami mountain peaks
    bm_cyan = bmesh.new()
    for cx, cy, rx, ry, h in [
        (-0.56, -0.06, 0.94, 0.58, 1.56),
        ( 0.12, -0.14, 0.78, 0.50, 1.38),
        ( 0.66, -0.04, 0.86, 0.56, 1.24),
    ]:
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=6, radius1=1.0, radius2=0.04, depth=h)
        for v in tmp.verts:
            v.co.x = v.co.x * rx + cx
            v.co.y = v.co.y * ry + cy
            v.co.z += h * 0.5 + 0.13
        merge_bm(bm_cyan, tmp)
    finalize_mesh("Env_OrigamiBlueGreenPeaks", bm_cyan, mats["Mat_CyanJade"], smooth=False, weighted_normal=False, uv_scale=0.9)

    # Folded Xuan-Paper Cloud Mist Ribbons drifting across the mountain waist!
    bm_cloud = bmesh.new()
    for cx, cy, cz, sx, sy, rotz in [
        (-0.82, 0.34, 0.58, 0.82, 0.18, 0.08),
        ( 0.08, 0.36, 0.72, 0.96, 0.16, -0.05),
        ( 0.92, -0.28, 0.66, 0.74, 0.16, 0.12),
    ]:
        merge_bm(bm_cloud, make_box_bm((sx, sy, 0.055), (cx, cy, cz), rot=(0, 0, rotz), bevel=0.015))
    finalize_mesh("Env_PaperClouds", bm_cloud, mats["Mat_XuanPaper"], smooth=False, weighted_normal=False, uv_scale=1.2)

    # Detailed Miniature Vermilion Cliffside Song Pavilion (悬崖红亭) with terrace & tiered eaves!
    bm_pav = bmesh.new()
    merge_bm(bm_pav, make_box_bm((0.38, 0.34, 0.05), (0.90, 0.24, 0.65), bevel=0.008))
    for px, py in [(0.76, 0.12), (1.04, 0.12), (0.76, 0.36), (1.04, 0.36)]:
        merge_bm(bm_pav, make_box_bm((0.032, 0.032, 0.24), (px, py, 0.78), bevel=0.0))
    for rz, r1, r2, rh in [(0.92, 0.30, 0.12, 0.10), (1.02, 0.18, 0.025, 0.11)]:
        tmp_roof = bmesh.new()
        bmesh.ops.create_cone(tmp_roof, cap_ends=True, segments=4, radius1=r1, radius2=r2, depth=rh)
        bmesh.ops.rotate(tmp_roof, verts=tmp_roof.verts, cent=(0, 0, 0), matrix=Euler((0, 0, math.pi / 4)).to_matrix())
        bmesh.ops.translate(tmp_roof, verts=tmp_roof.verts, vec=(0.90, 0.24, rz))
        merge_bm(bm_pav, tmp_roof)
    finalize_mesh("Env_CliffPavilion", bm_pav, mats["Mat_Cinnabar"], smooth=False, weighted_normal=False, uv_scale=1.2)

    # Crisp emerald bamboo stalks & paper leaves beside the folded hills
    bm_bam = bmesh.new()
    for bx, by, bh, tilt in [(-1.46, 0.12, 1.24, -0.12), (-1.28, -0.10, 0.96, 0.08), (1.42, -0.06, 1.12, 0.14)]:
        add_lathe_to_bm(bm_bam, [(0.044, 0.12), (0.038, bh * 0.5), (0.024, bh)], segs=6, center=(bx, by, 0.0), rot=(0, tilt, 0))
        merge_bm(bm_bam, make_box_bm((0.32, 0.07, 0.015), (bx + 0.15, by, bh * 0.76), rot=(0.2, -0.35, 0.3), bevel=0.0))
        merge_bm(bm_bam, make_box_bm((0.28, 0.06, 0.015), (bx - 0.13, by, bh * 0.92), rot=(-0.2, 0.40, -0.3), bevel=0.0))
    finalize_mesh("Env_OrigamiBamboo", bm_bam, mats["Mat_Bamboo"], smooth=False, weighted_normal=False, uv_scale=1.2)
    save_blend("env_paper_mountains.blend")


# 4. MINIATURE ZISHA PINE & SCHOLAR ROCK BONSAI (v4 Artisan Upgrade: rosewood stand, Taihu crag & 6 cloud pads!)
def build_mini_bonsai():
    mats = reset_scene_with_materials()

    # Carved Rosewood Low Slotted Display Plinth underneath the Zisha pot
    bm_stand = bmesh.new()
    merge_bm(bm_stand, make_box_bm((2.82, 2.04, 0.08), (0.0, 0.0, 0.10), bevel=0.02))
    for sx in (-1.22, 1.22):
        for sy in (-0.84, 0.84):
            merge_bm(bm_stand, make_box_bm((0.26, 0.26, 0.08), (sx, sy, 0.04), bevel=0.015))
    finalize_mesh("Bonsai_WoodStand", bm_stand, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.8)

    # Rectangular Zisha clay pot with molded lip, recessed side frame trim & 4 corner feet
    bm_pot = bmesh.new()
    merge_bm(bm_pot, make_box_bm((2.50, 1.75, 0.44), (0.0, 0.0, 0.38), bevel=0.04))
    merge_bm(bm_pot, make_box_bm((2.70, 1.94, 0.10), (0.0, 0.0, 0.60), bevel=0.025))
    merge_bm(bm_pot, make_box_bm((2.20, 1.80, 0.22), (0.0, 0.0, 0.38), bevel=0.015))
    for sx in (-1.05, 1.05):
        for sy in (-0.70, 0.70):
            merge_bm(bm_pot, make_box_bm((0.32, 0.32, 0.08), (sx, sy, 0.15), bevel=0.015))
    finalize_mesh("Bonsai_ZishaPot", bm_pot, mats["Mat_ZishaClay"], smooth=True, weighted_normal=True, uv_scale=0.7)

    # Multi-crag Taihu scholar's rock arrangement inside tray
    bm_rock = bmesh.new()
    for rloc, rsc in [((0.58, 0.0, 0.88), (0.42, 0.34, 0.66)), ((0.88, -0.22, 0.74), (0.28, 0.24, 0.38))]:
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=1, radius=1.0)
        for v in tmp.verts:
            v.co.x = v.co.x * rsc[0] + rloc[0]
            v.co.y = v.co.y * rsc[1] + rloc[1]
            v.co.z = max(0.55, v.co.z * rsc[2] + rloc[2])
        merge_bm(bm_rock, tmp)
    finalize_mesh("Bonsai_ScholarRock", bm_rock, mats["Mat_InkStone"], smooth=False, weighted_normal=False, uv_scale=1.0)

    # Gnarled twisted scholar's pine trunk, root buttresses & 3 forked boughs
    bm_trunk = bmesh.new()
    pts = [
        (Vector((-0.38, 0.0, 0.58)), 0.21),
        (Vector((-0.54, 0.06, 1.02)), 0.15),
        (Vector((-0.24, -0.04, 1.46)), 0.115),
        (Vector(( 0.18, 0.05, 1.82)), 0.085),
        (Vector(( 0.56, 0.02, 1.96)), 0.052),
    ]
    rings = []
    for p, r in pts:
        rings.append([bm_trunk.verts.new(p + Vector((math.cos(i * math.pi / 3) * r, math.sin(i * math.pi / 3) * r, 0))) for i in range(6)])
    for ri in range(len(rings) - 1):
        for i in range(6):
            ni = (i + 1) % 6
            bm_trunk.faces.new((rings[ri][i], rings[ri][ni], rings[ri + 1][ni], rings[ri + 1][i]))
    bm_trunk.faces.new(rings[0][::-1])
    bm_trunk.faces.new(rings[-1])
    # Flared root buttresses & forked side branches
    for rx, ry, rz in [(-0.56, 0.12, 0.64), (-0.22, -0.14, 0.64)]:
        merge_bm(bm_trunk, make_box_bm((0.36, 0.12, 0.14), (rx, ry, rz), rot=(0.2, 0.4, 0.3), bevel=0.02))
    merge_bm(bm_trunk, make_box_bm((0.72, 0.10, 0.10), (-0.68, 0.04, 1.42), rot=(0, -0.22, 0.1), bevel=0.02))
    merge_bm(bm_trunk, make_box_bm((0.52, 0.085, 0.085), (0.04, -0.26, 1.66), rot=(0.25, 0.12, -0.6), bevel=0.015))
    finalize_mesh("Bonsai_PineTrunk", bm_trunk, mats["Mat_HualiWood"], smooth=False, weighted_normal=False, uv_scale=0.9)

    # 6 Layered terraced pine cloud foliage pads + moss cushions
    bm_fol = bmesh.new()
    for center, sc in [
        ((-0.94, 0.05, 1.54), (0.60, 0.50, 0.23)),
        ((-0.52, 0.14, 1.72), (0.48, 0.40, 0.20)),
        ((-0.14, -0.06, 1.90), (0.64, 0.54, 0.25)),
        (( 0.22, -0.44, 1.78), (0.44, 0.38, 0.18)),
        (( 0.62, 0.04, 2.08), (0.74, 0.58, 0.27)),
        (( 0.08, 0.20, 0.66), (0.88, 0.56, 0.12)),
    ]:
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=1, radius=1.0)
        bmesh.ops.scale(tmp, verts=tmp.verts, vec=sc)
        bmesh.ops.translate(tmp, verts=tmp.verts, vec=center)
        merge_bm(bm_fol, tmp)
    finalize_mesh("Bonsai_Foliage", bm_fol, mats["Mat_FoliagePine"], smooth=False, weighted_normal=False, uv_scale=1.0)
    save_blend("env_mini_bonsai.blend")


# 5. WARM GLOWING ROSEWOOD & XUAN-PAPER MINIATURE DESK LANTERN (matching scene_02_censer.png!)
def build_desk_lantern():
    mats = reset_scene_with_materials()
    bm_frame = bmesh.new()
    # Base plinth & 4 corner posts
    merge_bm(bm_frame, make_box_bm((0.76, 0.76, 0.10), (0.0, 0.0, 0.05), bevel=0.02))
    for sx in (-0.28, 0.28):
        for sy in (-0.28, 0.28):
            merge_bm(bm_frame, make_box_bm((0.065, 0.065, 0.84), (sx, sy, 0.50), bevel=0.01))
    # Pitched Song pavilion roof cap
    tmp_roof = bmesh.new()
    bmesh.ops.create_cone(tmp_roof, cap_ends=True, segments=4, radius1=0.66, radius2=0.10, depth=0.28)
    bmesh.ops.rotate(tmp_roof, verts=tmp_roof.verts, cent=(0, 0, 0), matrix=Euler((0, 0, math.pi / 4)).to_matrix())
    bmesh.ops.translate(tmp_roof, verts=tmp_roof.verts, vec=(0.0, 0.0, 1.04))
    merge_bm(bm_frame, tmp_roof)
    finalize_mesh("Lantern_Frame", bm_frame, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=1.0)

    # Warm glowing translucent Xuan paper core
    bm_glow = make_box_bm((0.50, 0.50, 0.76), (0.0, 0.0, 0.50), bevel=0.02)
    finalize_mesh("Lantern_PaperGlow", bm_glow, mats["Mat_LanternGlow"], smooth=True, weighted_normal=False, uv_scale=1.2)
    save_blend("env_desk_lantern.blend")


# 6. TALL HANGING CALLIGRAPHY BRUSH STAND WITH 4 SUSPENDED BRUSHES (matching ui_hud_mockup.png!)
def build_hanging_brush_stand():
    mats = reset_scene_with_materials()
    bm_wood = bmesh.new()
    merge_bm(bm_wood, make_box_bm((3.20, 0.96, 0.18), (0.0, 0.0, 0.09), bevel=0.03))
    for sx in (-1.28, 1.28):
        merge_bm(bm_wood, make_box_bm((0.16, 0.16, 3.30), (sx, 0.0, 1.74), bevel=0.02))
        merge_bm(bm_wood, make_box_bm((0.28, 0.65, 0.18), (sx, 0.0, 0.24), bevel=0.02))
        sgn = 1.0 if sx > 0 else -1.0
        add_ming_cloud_bracket(bm_wood, (sgn * 1.20, 0.0, 3.26), (-sgn, 0, 0), (0, 0, -1), 0.42, 0.36, 0.10)
    merge_bm(bm_wood, make_box_bm((3.40, 0.20, 0.20), (0.0, 0.0, 3.36), bevel=0.03))
    merge_bm(bm_wood, make_box_bm((2.60, 0.10, 0.12), (0.0, 0.0, 0.62), bevel=0.015))
    finalize_mesh("BrushStand_Rosewood", bm_wood, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.6)

    bm_shaft = bmesh.new()
    bm_tip = bmesh.new()
    for bx, blen, brad in [(-0.78, 1.95, 0.068), (-0.26, 1.78, 0.058), (0.26, 1.62, 0.050), (0.78, 1.46, 0.044)]:
        z_top = 3.24
        add_lathe_to_bm(bm_shaft, [(brad * 0.6, 0.0), (brad, -blen)], segs=8, center=(bx, 0.0, z_top))
        add_lathe_to_bm(bm_tip, [(brad * 1.05, -blen), (brad * 0.9, -blen - 0.16), (0.008, -blen - 0.38)], segs=8, center=(bx, 0.0, z_top))
    finalize_mesh("BrushStand_Shafts", bm_shaft, mats["Mat_BambooGold"], smooth=True, weighted_normal=False, uv_scale=1.0)
    finalize_mesh("BrushStand_Tips", bm_tip, mats["Mat_InkWet"], smooth=True, weighted_normal=False, uv_scale=1.0)
    save_blend("env_hanging_brush_stand.blend")


# 7. SONG CELADON TEA EWER & TWIN TEA BOWLS ON CARVED WOODEN TRAY
def build_tea_set():
    mats = reset_scene_with_materials()
    bm_tray = make_box_bm((2.40, 1.65, 0.12), (0.0, 0.0, 0.06), bevel=0.03)
    finalize_mesh("TeaSet_Tray", bm_tray, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.7)

    bm_cel = bmesh.new()
    # Graceful Song ewer teapot at (-0.52, 0, 0.12)
    ewer_prof = [
        (0.28, 0.0), (0.46, 0.32), (0.44, 0.66), (0.22, 0.88),
        (0.26, 1.04), (0.20, 1.08), (0.14, 1.18), (0.04, 1.24),
    ]
    add_lathe_to_bm(bm_cel, ewer_prof, segs=16, center=(-0.52, 0.0, 0.12))
    # Spout & handle
    merge_bm(bm_cel, make_box_bm((0.10, 0.10, 0.56), (-0.06, 0.0, 0.72), rot=(0, 0.55, 0), bevel=0.02))
    merge_bm(bm_cel, make_box_bm((0.09, 0.09, 0.52), (-0.98, 0.0, 0.68), rot=(0, -0.32, 0), bevel=0.02))

    # Two Song celadon tea bowls
    bowl_prof = [(0.16, 0.0), (0.34, 0.22), (0.36, 0.34), (0.32, 0.34), (0.26, 0.16), (0.0, 0.10)]
    add_lathe_to_bm(bm_cel, bowl_prof, segs=14, center=(0.48, 0.34, 0.12))
    add_lathe_to_bm(bm_cel, bowl_prof, segs=14, center=(0.62, -0.36, 0.12))
    finalize_mesh("TeaSet_Celadon", bm_cel, mats["Mat_Celadon"], smooth=True, weighted_normal=False, uv_scale=0.9)
    save_blend("env_tea_set.blend")


# 8. SONG RU-WARE CELADON TUBULAR-EAR VASE WITH RED PLUM BLOSSOMS (汝窑贯耳瓶插红梅)
#    v4 Artisan Upgrade: 5-legged openwork carved rosewood high stand, twin Song arrow-vase ears & fuller plum bough!
def build_porcelain_vase():
    mats = reset_scene_with_materials()
    bm_stand = bmesh.new()
    # Openwork 5-legged Song rosewood circular display stand (花梨镂空五足几)
    add_lathe_to_bm(bm_stand, [(0.52, 0.22), (0.58, 0.28), (0.50, 0.34), (0.0, 0.34)], segs=16)
    add_lathe_to_bm(bm_stand, [(0.44, 0.05), (0.48, 0.09), (0.44, 0.11), (0.40, 0.07)], segs=16)
    for i in range(5):
        ang = i * (2 * math.pi / 5)
        ca, sa = math.cos(ang), math.sin(ang)
        merge_bm(bm_stand, make_box_bm((0.09, 0.09, 0.28), (ca * 0.48, sa * 0.48, 0.14), rot=(0.12 * sa, -0.12 * ca, ang), bevel=0.015))
    finalize_mesh("Vase_RosewoodStand", bm_stand, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=0.9)

    bm_vase = bmesh.new()
    vase_prof = [
        (0.42, 0.34), (0.68, 0.76), (0.64, 1.18), (0.32, 1.58),
        (0.21, 1.96), (0.26, 2.28), (0.22, 2.32), (0.16, 1.92), (0.0, 1.40),
    ]
    add_lathe_to_bm(bm_vase, vase_prof, segs=18)
    # Classic Song Dynasty twin tubular arrow-vase ears (贯耳) flanking the slender neck!
    for sx in (-1.0, 1.0):
        add_lathe_to_bm(bm_vase, [(0.068, 1.84), (0.072, 2.16), (0.056, 2.16)], segs=10, center=(sx * 0.28, 0.0, 0.0))
        merge_bm(bm_vase, make_box_bm((0.12, 0.06, 0.07), (sx * 0.21, 0.0, 2.00), bevel=0.01))
    finalize_mesh("Vase_CeladonBody", bm_vase, mats["Mat_Celadon"], smooth=True, weighted_normal=False, uv_scale=0.8)

    # Angular gnarled dark plum branches rising gracefully out of vase mouth
    bm_twig = bmesh.new()
    twig_segs = [
        ((0.0, 0.0, 2.22), (-0.18, 0.08, 2.78), 0.045),
        ((-0.18, 0.08, 2.78), (-0.60, 0.18, 3.28), 0.032),
        ((-0.18, 0.08, 2.78), (0.36, -0.10, 3.34), 0.030),
        ((0.36, -0.10, 3.34), (0.76, 0.05, 3.60), 0.020),
        ((-0.18, 0.08, 2.78), (-0.08, -0.22, 3.22), 0.024),
    ]
    for p0, p1, thick in twig_segs:
        v0, v1 = Vector(p0), Vector(p1)
        mid = (v0 + v1) * 0.5
        ln = (v1 - v0).length
        rot = (v1 - v0).to_track_quat("Z", "Y").to_euler()
        merge_bm(bm_twig, make_box_bm((thick, thick, ln), mid, rot=rot, bevel=0.0))
    finalize_mesh("Vase_PlumBranch", bm_twig, mats["Mat_Rosewood"], smooth=False, weighted_normal=False, uv_scale=1.0)

    # Origami Red Plum Blossoms + golden stamen cores
    bm_plum = bmesh.new()
    bm_gold = bmesh.new()
    blossom_locs = [
        (-0.36, 0.14, 3.02), (-0.62, 0.20, 3.30), (-0.44, 0.22, 3.16),
        (-0.08, -0.24, 3.24), (-0.16, -0.14, 3.06),
        (0.16, -0.04, 3.12), (0.38, -0.11, 3.36), (0.62, 0.00, 3.52), (0.78, 0.06, 3.62),
    ]
    for bx, by, bz in blossom_locs:
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=1, radius=0.11)
        bmesh.ops.scale(tmp, verts=tmp.verts, vec=(1.0, 0.55, 1.0))
        bmesh.ops.translate(tmp, verts=tmp.verts, vec=(bx, by, bz))
        merge_bm(bm_plum, tmp)
        merge_bm(bm_gold, make_box_bm((0.05, 0.08, 0.05), (bx, by + 0.04, bz), bevel=0.0))
    finalize_mesh("Vase_PlumBlossoms", bm_plum, mats["Mat_PlumBlossom"], smooth=False, weighted_normal=False, uv_scale=1.4)
    finalize_mesh("Vase_PlumStamens", bm_gold, mats["Mat_GoldEmber"], smooth=False, weighted_normal=False, uv_scale=1.4)
    save_blend("env_porcelain_vase.blend")


# 9. PARTIALLY UNFURLED SONG LANDSCAPE HANDSCROLL & CELADON-JADE PAPERWEIGHT (半展山水画卷配青玉镇纸)
def build_scholar_scroll_prop():
    mats = reset_scene_with_materials()
    # Unfurled central Song ink-landscape painting sheet (3.0 x 1.8m)
    bm_sheet = make_box_bm((2.80, 1.70, 0.035), (0.0, 0.0, 0.02), bevel=0.006)
    finalize_mesh("Handscroll_Painting", bm_sheet, mats["Mat_ScrollPainting"], smooth=True, weighted_normal=False, uv_scale=0.35)

    # Celadon silk brocade mounting margins
    bm_silk = bmesh.new()
    for sy in (-0.92, 0.92):
        merge_bm(bm_silk, make_box_bm((2.84, 0.16, 0.04), (0.0, sy, 0.022), bevel=0.006))
    finalize_mesh("Handscroll_SilkBorder", bm_silk, mats["Mat_SilkBrocade"], smooth=True, weighted_normal=False, uv_scale=0.8)

    # Left thick rolled scroll cylinder & right wooden end-stave with white jade knobs
    bm_roll = bmesh.new()
    add_lathe_to_bm(bm_roll, [(0.19, -1.02), (0.19, 1.02)], segs=16, center=(-1.48, 0.0, 0.19), rot=(math.pi / 2, 0, 0))
    finalize_mesh("Handscroll_RollPaper", bm_roll, mats["Mat_XuanPaper"], smooth=True, weighted_normal=True, uv_scale=0.8)

    bm_caps = bmesh.new()
    for sy in (-1.0, 1.0):
        add_lathe_to_bm(bm_caps, [(0.09, 0.0), (0.11, 0.16), (0.05, 0.22)], segs=12, center=(-1.48, sy * 1.02, 0.19), rot=(-sy * math.pi / 2, 0, 0))
    merge_bm(bm_caps, make_box_bm((0.08, 2.18, 0.08), (1.44, 0.0, 0.05), bevel=0.015))
    finalize_mesh("Handscroll_WoodStaves", bm_caps, mats["Mat_Rosewood"], smooth=True, weighted_normal=True, uv_scale=1.0)

    # Carved Celadon-Jade Paperweight Bar resting diagonally across the scroll
    bm_jade = bmesh.new()
    merge_bm(bm_jade, make_box_bm((0.24, 1.18, 0.12), (0.48, 0.08, 0.09), rot=(0, 0, 0.14), bevel=0.025))
    merge_bm(bm_jade, make_box_bm((0.18, 0.24, 0.16), (0.48, 0.08, 0.19), rot=(0, 0, 0.14), bevel=0.025))
    finalize_mesh("Handscroll_JadeWeight", bm_jade, mats["Mat_CyanJade"], smooth=True, weighted_normal=True, uv_scale=1.0)
    save_blend("env_scholar_scroll_prop.blend")


if __name__ == "__main__":
    build_pendulum_gantry()
    build_celadon_washer()
    build_paper_mountains()
    build_mini_bonsai()
    build_desk_lantern()
    build_hanging_brush_stand()
    build_tea_set()
    build_porcelain_vase()
    build_scholar_scroll_prop()
    print("[STAGE3-ENV v3] All 9 Song study diorama models built.")
