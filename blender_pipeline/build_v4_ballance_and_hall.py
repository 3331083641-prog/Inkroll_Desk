"""
build_v4_ballance_and_hall.py — Blender 5.2.2 Pass 1/2 Handcrafted Ballance Obstacles & Grand Study Hall Models
Strictly aligned to docs/05_ballance_level_and_art_plan.md exact dimensions, pivot origins, and <= 2,000 tri budgets!
Builds 8 Song-Ming museum-grade miniature 3D assets matching v4_grand_study_diorama.jpg & v4_ballance_obstacles_ortho:
  1. mech_seesaw_scale.blend       — Blender (3.00 x 8.00 x 0.42 m), origin (0,0,0) fulcrum axle, top deck at Z=+0.12m (<=1,400 tris)
  2. mech_windmill_sweeper.blend   — Blender (5.60 x 5.60 x 0.78 m), origin (0,0,0) bronze hub, 4 arms radius 2.80m (<=1,600 tris)
  3. mech_shuttle_raft.blend       — Blender (3.40 x 3.60 x 0.88 m), origin (0,0,0) top deck center strictly Z=0.00m (<=1,600 tris)
  4. mech_seal_piston.blend        — Blender (2.80 x 2.80 x 3.20 m), origin (0,0,0) geometric center, top Z=+1.60m, base Z=-1.60m (<=1,600 tris)
  5. env_grand_screen.blend        — Blender (16.0 x 1.80 x 12.0 m), origin (0,0,0) base center, 4 folded openwork panels (<=1,800 tris)
  6. env_arch_bridge.blend         — Blender (4.20 x 9.00 x 2.00 m), origin (0,0,0) base center, net lane 3.60m, crown Z=+1.15m (<=1,800 tris)
  7. env_curio_shelf.blend         — Blender (9.60 x 2.20 x 11.0 m), origin (0,0,0) base center, Song Bogu-jia + curios (<=2,000 tris)
  8. env_pagoda_censer.blend       — Blender (4.60 x 4.60 x 9.50 m), origin (0,0,0) base center, 3-tier bronze & celadon pagoda (<=2,000 tris)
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


def make_box_bm(size, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.025, segments=1):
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
    me = bpy.data.meshes.new("_tmp_v4")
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


def save_blend(filename):
    path = os.path.join(SRC_DIR, filename)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"[BUILD v4] Saved {path}")


# ===========================================================================
# 1. MECH_SEESAW_SCALE — Carved Rosewood & Antique Brass Balance Beam Plank
#    Spec: Three.js (3.00 x 0.42 x 8.00 m) / Blender (3.00 x 8.00 x 0.42 m), <= 1,400 tris
#    Matches v4_ballance_obstacles_ortho.jpg TL: split front/rear tapered low side guide rails
#    leaving central pivot notch open, brass end-caps with corner studs, and brass fulcrum saddle!
#    Origin STRICTLY at fulcrum axle center (0, 0, 0). Top driving deck strictly at Z = +0.12m.
# ===========================================================================
def build_mech_seesaw_scale():
    mats = reset_scene_with_materials()

    bm_wood = bmesh.new()
    # Core plank: X=2.84m, Y=7.56m, Z=0.24m (centered at Z=0 -> top at +0.12m, bottom at -0.12m)
    merge_bm(bm_wood, make_box_bm((2.84, 7.56, 0.24), (0.0, 0.0, 0.0), bevel=0.028))
    # Sculpted underside girder keel (bottom Z = -0.22m -> total height Z = -0.22..+0.20 = 0.42m)
    merge_bm(bm_wood, make_box_bm((1.56, 4.40, 0.10), (0.0, 0.0, -0.17), bevel=0.02))
    # Split left/right low tapered side guide curbs (gap at center Y in [-0.70, +0.70] matching ortho TL!)
    for sx in (-1.36, 1.36):
        for sy_sign in (-1.0, 1.0):
            merge_bm(bm_wood, make_box_bm((0.14, 2.86, 0.11), (sx, sy_sign * 2.18, 0.145), bevel=0.022))
    finalize_mesh("Seesaw_RosewoodBeam", bm_wood, get_mat(mats, "Mat_Rosewood"), smooth=True, weighted_normal=True, uv_scale=0.45)

    # Flush anti-slip Xuan-paper central scholar-scroll tread strip on upper deck (Z = +0.122m)
    bm_paper = make_box_bm((2.24, 7.12, 0.012), (0.0, 0.0, 0.120), bevel=0.003)
    finalize_mesh("Seesaw_XuanTread", bm_paper, get_mat(mats, "Mat_XuanPaper"), smooth=True, weighted_normal=False, uv_scale=0.55)

    # Antique Brass Pivot Axle Cylinder (passing straight through (0,0,0) along X, total width 3.00m!),
    # Fulcrum Saddle Ears, Weighted End-Cap Shoes (Y = +/-4.00m -> exact 8.00m length) & Rivets
    bm_brass = bmesh.new()
    add_lathe_to_bm(bm_brass, [(0.11, -1.46), (0.11, 1.46)], segs=12, rot=(0, math.pi / 2, 0))
    for sx in (-1.46, 1.46):
        add_lathe_to_bm(bm_brass, [(0.15, -0.02), (0.16, 0.01), (0.11, 0.04)], segs=10,
                        center=(sx, 0.0, 0.0), rot=(0, (1 if sx > 0 else -1) * math.pi / 2, 0))
    # Central brass fulcrum wrap collar + side pivot bearing lugs
    merge_bm(bm_brass, make_box_bm((2.92, 0.58, 0.27), (0.0, 0.0, -0.01), bevel=0.022))
    # Heavy brass end-cap shoes at Y = +/-3.86m (total length strictly 8.00m) + 4 decorative corner rivets
    for sy in (-3.86, 3.86):
        merge_bm(bm_brass, make_box_bm((2.92, 0.28, 0.27), (0.0, sy, 0.005), bevel=0.02))
    # Engraved brass balance calibration ticks along deck
    for ty in (-3.0, -2.0, -1.0, 1.0, 2.0, 3.0):
        w = 1.80 if abs(ty) == 2.0 else 1.04
        merge_bm(bm_brass, make_box_bm((w, 0.055, 0.014), (0.0, ty, 0.124), bevel=0.0))
    finalize_mesh("Seesaw_BrassHardware", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.8)

    # Central White-Jade equilibrium medallion flush at fulcrum deck center
    bm_jade = bmesh.new()
    add_lathe_to_bm(bm_jade, [(0.26, 0.120), (0.28, 0.132), (0.22, 0.138)], segs=10)
    finalize_mesh("Seesaw_JadeCenter", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=False, uv_scale=1.2)

    save_blend("mech_seesaw_scale.blend")


# ===========================================================================
# 2. MECH_WINDMILL_SWEEPER — Rotating Song-Ming Octagonal Bronze Hub + 4 Slatted Arms
#    Spec: Three.js (5.60 x 0.78 x 5.60 m) / Blender (5.60 x 5.60 x 0.78 m), <= 1,600 tris
#    Matches v4_ballance_obstacles_ortho.jpg TR: octagonal bronze gear hub + 4 pinwheel-offset
#    bamboo slatted Xuan-paper sails tipped in cinnabar lacquer!
#    Origin STRICTLY at hub center (0, 0, 0). Tip radius strictly 2.80m (dia 5.60m).
# ===========================================================================
def build_mech_windmill_sweeper():
    mats = reset_scene_with_materials()

    # Central Octagonal Patinated Bronze Gear Hub + Lotus Finial Cap (Z in [-0.34, +0.44] = 0.78m)
    bm_hub = bmesh.new()
    hub_prof = [
        (0.42, -0.34), (0.50, -0.24), (0.54, -0.10), (0.58, 0.00),
        (0.54,  0.14), (0.50,  0.24), (0.34,  0.32), (0.18, 0.37), (0.04, 0.44),
    ]
    add_lathe_to_bm(bm_hub, hub_prof, segs=8)
    # 8 octagonal gear teeth + 4 socket collars (crisp low-poly boxes, zero bevel bloat!)
    for k in range(8):
        ang = k * (math.pi / 4.0)
        merge_bm(bm_hub, make_box_bm((0.14, 0.12, 0.18), (math.cos(ang) * 0.58, math.sin(ang) * 0.58, 0.0),
                                     rot=(0, 0, ang), bevel=0.0))
    for k in range(4):
        ang = k * (math.pi / 2.0)
        merge_bm(bm_hub, make_box_bm((0.32, 0.22, 0.24), (math.cos(ang) * 0.62, math.sin(ang) * 0.62, 0.0),
                                     rot=(0, 0, ang), bevel=0.0))
    finalize_mesh("Sweeper_BronzeHub", bm_hub, get_mat(mats, "Mat_AncientBronze"), smooth=False, weighted_normal=False, uv_scale=0.9)

    # 4 Radial Bamboo Slatted Pinwheel Arms + Xuan-Paper Lattice Sails + Cinnabar Tips (R = 2.80m!)
    bm_arms = bmesh.new()
    bm_sails = bmesh.new()
    bm_tips = bmesh.new()

    arm_len = 2.12  # r = 0.56 .. 2.68m, plus cinnabar cap to strictly R = 2.80m
    for k in range(4):
        ang = k * (math.pi / 2.0)
        ca, sa = math.cos(ang), math.sin(ang)

        def place_local(bm_target, size, lx, ly, lz, bevel=0.0):
            wx = lx * ca - ly * sa
            wy = lx * sa + ly * ca
            merge_bm(bm_target, make_box_bm(size, (wx, wy, lz), rot=(0, 0, ang), bevel=bevel))

        # Main bamboo leading spar + parallel trailing pinwheel slat + upper/lower vertical vane bars
        place_local(bm_arms, (arm_len, 0.11, 0.11), 0.56 + arm_len * 0.5, 0.0, 0.0)
        place_local(bm_arms, (arm_len - 0.16, 0.055, 0.055), 0.64 + (arm_len - 0.16) * 0.5, 0.44, 0.0)
        place_local(bm_arms, (arm_len - 0.16, 0.048, 0.048), 0.64 + (arm_len - 0.16) * 0.5, 0.0,  0.165)
        place_local(bm_arms, (arm_len - 0.16, 0.048, 0.048), 0.64 + (arm_len - 0.16) * 0.5, 0.0, -0.165)
        # 4 bamboo lattice cross-ribs (clean pinwheel grid matching ortho TR!)
        for rx in (0.98, 1.54, 2.10, 2.64):
            place_local(bm_arms, (0.05, 0.48, 0.052), rx, 0.22, 0.0)
            place_local(bm_arms, (0.05, 0.055, 0.35), rx, 0.0, 0.0)

        # Dual-plane Xuan-paper lattice sails (horizontal pinwheel fan + vertical pusher vane!)
        place_local(bm_sails, (1.82, 0.40, 0.022), 1.78, 0.22, 0.012)
        place_local(bm_sails, (1.82, 0.022, 0.29), 1.78, 0.028, 0.0)

        # High-visibility Cinnabar lacquer end-cap bar + trailing edge highlight (reaches strictly R = 2.80m!)
        place_local(bm_tips, (0.14, 0.50, 0.38), 2.73, 0.18, 0.0)
        place_local(bm_tips, (1.92, 0.048, 0.065), 1.76, 0.46, 0.0)

    finalize_mesh("Sweeper_BambooArms", bm_arms, get_mat(mats, "Mat_Bamboo"), smooth=False, weighted_normal=False, uv_scale=1.0)
    finalize_mesh("Sweeper_XuanSails", bm_sails, get_mat(mats, "Mat_XuanPaper"), smooth=False, weighted_normal=False, uv_scale=1.0)
    finalize_mesh("Sweeper_CinnabarTips", bm_tips, get_mat(mats, "Mat_Cinnabar"), smooth=False, weighted_normal=False, uv_scale=1.2)

    save_blend("mech_windmill_sweeper.blend")


# ===========================================================================
# 3. MECH_SHUTTLE_RAFT — Floating Huali & Celadon-Inlaid Xuan Ferry Raft
#    Spec: Three.js (3.40 x 0.88 x 3.60 m) / Blender (3.40 x 3.60 x 0.88 m), <= 1,600 tris
#    Matches v4_ballance_obstacles_ortho.jpg BL: curved prow/stern boat hull profile,
#    Ru-ware celadon mosaic frame, flush Xuan center deck, brass corner brackets & 4 warm lanterns!
#    Origin STRICTLY at TOP DECK CENTER (0, 0, 0): hull Z=-0.36..0.00m, lanterns Z=0..+0.52m!
# ===========================================================================
def build_mech_shuttle_raft():
    mats = reset_scene_with_materials()

    # Carved Huali boat-platform hull with stepped curved prow/stern profile (top flush at Z=0.00m!)
    bm_wood = bmesh.new()
    # Main flush deck hull slab (Z = -0.18..0.00m)
    merge_bm(bm_wood, make_box_bm((3.24, 3.44, 0.18), (0.0, 0.0, -0.09), bevel=0.025))
    # Tapered lower boat hull chine (curved-boat stepped taper at Z = -0.36..-0.18m!)
    merge_bm(bm_wood, make_box_bm((2.86, 3.00, 0.12), (0.0, 0.0, -0.24), bevel=0.03))
    merge_bm(bm_wood, make_box_bm((2.46, 2.52, 0.08), (0.0, 0.0, -0.32), bevel=0.025))
    # Carved recessed rosewood gunwale moulding strips along flanks
    for sx in (-1.63, 1.63):
        merge_bm(bm_wood, make_box_bm((0.14, 2.94, 0.11), (sx, 0.0, 0.035), bevel=0.018))
    finalize_mesh("Raft_HualiHull", bm_wood, get_mat(mats, "Mat_HualiWood"), smooth=True, weighted_normal=True, uv_scale=0.5)

    # Ru-Ware Sky-Blue Celadon Border Inlay Tiles framing the Xuan ferry deck (flush at Z = 0.00m!)
    bm_cel = bmesh.new()
    for sx in (-1.38, 1.38):
        merge_bm(bm_cel, make_box_bm((0.28, 3.22, 0.014), (sx, 0.0, -0.005), bevel=0.003))
    for sy in (-1.48, 1.48):
        merge_bm(bm_cel, make_box_bm((3.04, 0.28, 0.014), (0.0, sy, -0.005), bevel=0.003))
    finalize_mesh("Raft_CeladonInlay", bm_cel, get_mat(mats, "Mat_Celadon"), smooth=True, weighted_normal=False, uv_scale=0.9)

    # Central 2.48m x 2.68m Xuan-paper anti-slip deck mat (strictly flush at Z = 0.00m!)
    bm_deck = make_box_bm((2.48, 2.68, 0.014), (0.0, 0.0, -0.004), bevel=0.003)
    finalize_mesh("Raft_XuanDeck", bm_deck, get_mat(mats, "Mat_XuanPaper"), smooth=True, weighted_normal=False, uv_scale=0.45)

    # 4 Ornate Antique Bronze Corner Brackets + Pavilion Lanterns strictly at X=+/-1.56, Y=+/-1.66 (Z<=+0.52m!)
    bm_brass = bmesh.new()
    bm_glow = bmesh.new()
    for sx in (-1.56, 1.56):
        for sy in (-1.66, 1.66):
            # L-shaped brass corner bumper guard plate matching ortho BL
            merge_bm(bm_brass, make_box_bm((0.26, 0.26, 0.14), (sx, sy, -0.02), bevel=0.015))
            merge_bm(bm_brass, make_box_bm((0.18, 0.18, 0.08), (sx, sy, 0.06), bevel=0.012))
            merge_bm(bm_brass, make_box_bm((0.06, 0.06, 0.34), (sx, sy, 0.24), bevel=0.008))
            tmp_cap = bmesh.new()
            bmesh.ops.create_cone(tmp_cap, cap_ends=True, segments=4, radius1=0.20, radius2=0.035, depth=0.11)
            bmesh.ops.rotate(tmp_cap, verts=tmp_cap.verts, cent=(0, 0, 0), matrix=Euler((0, 0, math.pi / 4)).to_matrix())
            bmesh.ops.translate(tmp_cap, verts=tmp_cap.verts, vec=(sx, sy, 0.465))
            merge_bm(bm_brass, tmp_cap)
            merge_bm(bm_glow, make_box_bm((0.16, 0.16, 0.18), (sx, sy, 0.34), bevel=0.012))
    # Bronze bow/stern docking trim bars reaching Y = +/-1.80m (exact 3.60m length!)
    for sy in (-1.76, 1.76):
        merge_bm(bm_brass, make_box_bm((2.68, 0.08, 0.13), (0.0, sy, -0.06), bevel=0.012))
    finalize_mesh("Raft_BronzeLanterns", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)
    finalize_mesh("Raft_LanternGlow", bm_glow, get_mat(mats, "Mat_LanternGlow"), smooth=True, weighted_normal=False, uv_scale=1.2)

    save_blend("mech_shuttle_raft.blend")


# ===========================================================================
# 4. MECH_SEAL_PISTON — Monumental Carved White-Jade & Vermilion Imperial Seal Pillar
#    Spec: Three.js (2.80 x 3.20 x 2.80 m) / Blender (2.80 x 2.80 x 3.20 m), <= 1,600 tris
#    Matches v4_ballance_obstacles_ortho.jpg BR: bold vermilion lacquer & vertical antique-bronze
#    strap mechanical guide collar at bottom, creamy white-jade square shaft with recessed cloud
#    reliefs, and FLAT walkable shallow-relief jade top cap strictly at Z = +1.60m!
#    Origin STRICTLY at geometric center (0, 0, 0).
# ===========================================================================
def build_mech_seal_piston():
    mats = reset_scene_with_materials()

    # Vermilion Lacquer Mechanical Base Collar & Imperial Stamp Face (Z = -1.60..-0.86m matching ortho BR!)
    bm_ver = bmesh.new()
    # Bottom stamp flange (Z = -1.60..-1.40m, X/Y = 2.78m)
    merge_bm(bm_ver, make_box_bm((2.78, 2.78, 0.20), (0.0, 0.0, -1.50), bevel=0.03))
    # Tall vermilion mechanical collar box (Z = -1.40..-0.86m)
    merge_bm(bm_ver, make_box_bm((2.56, 2.56, 0.56), (0.0, 0.0, -1.12), bevel=0.025))
    # Subtle vermilion accent groove just below the jade crown (Z = +1.28..+1.38m)
    merge_bm(bm_ver, make_box_bm((2.44, 2.44, 0.10), (0.0, 0.0, 1.33), bevel=0.015))
    finalize_mesh("Piston_VermilionStamp", bm_ver, get_mat(mats, "Mat_LacquerFiligree", "Mat_Cinnabar"), smooth=True, weighted_normal=True, uv_scale=0.55)

    # Tall Monumental Mutton-Fat White Jade Square Column (Z = -0.86..+1.60m)
    bm_jade = bmesh.new()
    # Core carved white-jade square pillar
    merge_bm(bm_jade, make_box_bm((2.16, 2.16, 2.18), (0.0, 0.0, 0.22), bevel=0.055, segments=2))
    # Flat walkable beveled jade crown cap (top strictly at Z = +1.60m so ink ball rests steady in lift mode!)
    merge_bm(bm_jade, make_box_bm((2.72, 2.72, 0.22), (0.0, 0.0, 1.49), bevel=0.025))
    # 4 corner carved pilasters
    for sx in (-1.04, 1.04):
        for sy in (-1.04, 1.04):
            merge_bm(bm_jade, make_box_bm((0.22, 0.22, 2.10), (sx, sy, 0.22), bevel=0.02))
    finalize_mesh("Piston_WhiteJadeColumn", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=True, uv_scale=0.5)

    # Recessed Archaic Cloud Relief Panels on 4 shaft faces (subtle Celadon-Jade inlay)
    bm_cyan = bmesh.new()
    for rot_z, cx, cy in [(0, 0, 1.09), (0, 0, -1.09), (math.pi / 2, 1.09, 0), (math.pi / 2, -1.09, 0)]:
        merge_bm(bm_cyan, make_box_bm((1.38, 0.045, 1.62), (cx, cy, 0.22), rot=(0, 0, rot_z), bevel=0.012))
    finalize_mesh("Piston_CyanRelief", bm_cyan, get_mat(mats, "Mat_CyanJade"), smooth=True, weighted_normal=True, uv_scale=0.7)

    # Antique Bronze Mechanical Collar Rim, Vertical Clamping Straps & Rivets (matching ortho BR!)
    bm_br = bmesh.new()
    # Heavy bronze guide-collar top rim around Z = -0.84m
    merge_bm(bm_br, make_box_bm((2.76, 2.76, 0.16), (0.0, 0.0, -0.84), bevel=0.02))
    # 4 vertical bronze clamping straps with central rivet bolts along vermilion collar faces
    for rot_z, cx, cy in [(0, 0, 1.31), (0, 0, -1.31), (math.pi / 2, 1.31, 0), (math.pi / 2, -1.31, 0)]:
        merge_bm(bm_br, make_box_bm((0.36, 0.12, 0.68), (cx, cy, -1.16), rot=(0, 0, rot_z), bevel=0.015))
    # 4 upper bronze crown corner brackets
    for sx in (-1.22, 1.22):
        for sy in (-1.22, 1.22):
            merge_bm(bm_br, make_box_bm((0.28, 0.28, 0.16), (sx, sy, 1.32), bevel=0.018))
    # Flush gold square border line inset on flat top deck (strictly <= Z = +1.60m!)
    for rot_z, cx, cy in [(0, 0, 0.98), (0, 0, -0.98), (math.pi / 2, 0.98, 0), (math.pi / 2, -0.98, 0)]:
        merge_bm(bm_br, make_box_bm((2.04, 0.08, 0.012), (cx, cy, 1.594), rot=(0, 0, rot_z), bevel=0.0))
    finalize_mesh("Piston_BronzeHardware", bm_br, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.9)

    save_blend("mech_seal_piston.blend")


# ===========================================================================
# 5. ENV_GRAND_SCREEN — Tall 4-Panel Song Openwork Rosewood & Landscape Silk Folding Screen
#    Spec: Three.js (16.0 x 12.0 x 1.80 m) / Blender (16.0 x 1.80 x 12.0 m), <= 1,800 tris
#    Origin at base center (0, 0, 0). 4 zigzag panels alternating +/-14 deg.
# ===========================================================================
def build_env_grand_screen():
    mats = reset_scene_with_materials()

    bm_wood = bmesh.new()
    bm_silk = bmesh.new()
    bm_paint = bmesh.new()
    bm_brass = bmesh.new()

    fold_ang = math.radians(14.0)
    panel_w = 4.12  # 4 * 4.12 * cos(14°) = 15.99m!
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

        # Outer tall vertical rosewood stiles + bronze foot & crown corner boots
        for sx in (-panel_w * 0.5 + 0.14, panel_w * 0.5 - 0.14):
            add_p(bm_wood, (0.28, thick, panel_h), sx, 0.0, panel_h * 0.5)
            add_p(bm_brass, (0.31, thick + 0.04, 0.42), sx, 0.0, 0.21)
            add_p(bm_brass, (0.31, thick + 0.04, 0.34), sx, 0.0, panel_h - 0.17)

        # Horizontal rails: kick rail (0.62), wainscot rail (2.68), transom rail (10.15), crown rail (11.85)
        for rz, rh in [(0.62, 0.30), (2.68, 0.26), (10.15, 0.26), (11.85, 0.30)]:
            add_p(bm_wood, (panel_w - 0.34, thick, rh), 0.0, 0.0, rz)

        # Upper Song Openwork Lattice Transom (z = 10.28..11.70m, clean crisp lattice!)
        for lx in (-1.05, 0.0, 1.05):
            add_p(bm_wood, (0.11, 0.14, 1.44), lx, 0.0, 11.00)
        add_p(bm_wood, (panel_w - 0.54, 0.14, 0.11), 0.0, 0.0, 11.00)
        merge_bm(bm_wood, make_box_bm((0.76, 0.15, 0.76), (cx, cy, 11.00), rot=(0, math.pi / 4, yaw), bevel=0.0))

        # Lower carved rosewood waist apron panel + silk brocade inset (z = 0.78..2.54m)
        add_p(bm_wood, (panel_w - 0.52, 0.14, 1.76), 0.0, 0.0, 1.66)
        add_p(bm_silk, (panel_w - 0.92, 0.17, 1.24), 0.0, 0.0, 1.66)

        # Main tall Song Misty-Mountain Landscape Silk Painting Panel (z = 2.82..10.02m)
        add_p(bm_paint, (panel_w - 0.54, 0.09, 7.20), 0.0, 0.0, 6.42)
        for mz in (3.06, 9.78):
            add_p(bm_silk, (panel_w - 0.52, 0.11, 0.42), 0.0, 0.0, mz)

        # Antique bronze folding hinges between panels
        if idx < 3:
            hx = cx + (panel_w * 0.5) * ca
            hy = cy + (panel_w * 0.5) * sa
            for hz in (2.20, 6.40, 10.40):
                merge_bm(bm_brass, make_box_bm((0.18, 0.30, 0.44), (hx, hy, hz), bevel=0.0))

    finalize_mesh("Screen_RosewoodFrame", bm_wood, get_mat(mats, "Mat_CarvedLattice", "Mat_Rosewood"), smooth=False, weighted_normal=False, uv_scale=0.22)
    finalize_mesh("Screen_SilkBrocade", bm_silk, get_mat(mats, "Mat_SilkBrocade"), smooth=False, weighted_normal=False, uv_scale=0.35)
    finalize_mesh("Screen_LandscapePanels", bm_paint, get_mat(mats, "Mat_ScreenLandscape", "Mat_ScrollPainting"), smooth=False, weighted_normal=False, uv_scale=0.14)
    finalize_mesh("Screen_BronzeHinges", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=False, weighted_normal=False, uv_scale=0.7)

    save_blend("env_grand_screen.blend")


# ===========================================================================
# 6. ENV_ARCH_BRIDGE — Graceful Miniature Song Wooden Arched Desk Bridge
#    Spec: Three.js (4.20 x 2.00 x 9.00 m) / Blender (4.20 x 9.00 x 2.00 m), <= 1,800 tris
#    Origin STRICTLY at base center (0, 0, 0) with zero vertices below Z = 0.00!
#    Net inner lane width = 3.60m, arch crown deck Z = +1.15m, post finials Z <= +2.00m.
# ===========================================================================
def build_env_arch_bridge():
    mats = reset_scene_with_materials()

    bm_deck = bmesh.new()
    bm_rail = bmesh.new()
    bm_brass = bmesh.new()

    span_y = 8.96
    deck_w = 3.62  # net lane clearance strictly 3.60m between inner railing faces!
    rail_x = 1.94  # outer edge 1.94 + 0.16 = 2.10m -> total width exactly 4.20m!
    n_seg = 10
    arch_h = 0.98  # base 0.17 + 0.98 = 1.15m arch crown top!

    def arch_z(y_val):
        t = y_val / (span_y * 0.5)
        return 0.17 + arch_h * max(0.0, math.cos(t * math.pi * 0.5) ** 1.12)

    # Continuous swept Huali timber arched deck (clean lofted arch, zero Z<0 overhang!)
    deck_rings = []
    for i in range(n_seg + 1):
        y = -span_y * 0.5 + (i / n_seg) * span_y
        zt = arch_z(y)
        zb = max(0.02, zt - 0.16)
        deck_rings.append([
            bm_deck.verts.new((-deck_w * 0.5, y, zb)),
            bm_deck.verts.new(( deck_w * 0.5, y, zb)),
            bm_deck.verts.new(( deck_w * 0.5, y, zt)),
            bm_deck.verts.new((-deck_w * 0.5, y, zt)),
        ])
    for i in range(n_seg):
        r0, r1 = deck_rings[i], deck_rings[i + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm_deck.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
    bm_deck.faces.new(deck_rings[0][::-1])
    bm_deck.faces.new(deck_rings[-1])

    # Swept continuous Rosewood arched girders, upper handrails & mid rails (zero bevel bloat!)
    for sx in (-rail_x, rail_x):
        for hw, z_off, hh in [(0.11, -0.02, 0.24), (0.075, 0.68, 0.09), (0.048, 0.34, 0.065)]:
            rings = []
            for i in range(n_seg + 1):
                y = -span_y * 0.5 + (i / n_seg) * span_y
                zc = arch_z(y) + z_off
                z_lo = max(0.0, zc - hh * 0.5)
                z_hi = zc + hh * 0.5
                rings.append([
                    bm_rail.verts.new((sx - hw, y, z_lo)),
                    bm_rail.verts.new((sx + hw, y, z_lo)),
                    bm_rail.verts.new((sx + hw, y, z_hi)),
                    bm_rail.verts.new((sx - hw, y, z_hi)),
                ])
            for i in range(n_seg):
                r0, r1 = rings[i], rings[i + 1]
                for k in range(4):
                    nk = (k + 1) % 4
                    bm_rail.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
            bm_rail.faces.new(rings[0][::-1])
            bm_rail.faces.new(rings[-1])

    # 7 pairs of carved lotus-column baluster posts + bronze lotus finials (grounded Z>=0, top <= 2.00m!)
    for k in range(7):
        py = -span_y * 0.46 + (k / 6.0) * (span_y * 0.92)
        pz = arch_z(py)
        is_end = k in (0, 6)
        post_h = 0.82 if is_end else 0.72
        post_w = 0.18 if is_end else 0.13
        z_bot = max(0.0, pz - 0.08)
        z_top = z_bot + post_h
        for sx in (-rail_x, rail_x):
            merge_bm(bm_rail, make_box_bm((post_w, post_w, z_top - z_bot), (sx, py, 0.5 * (z_bot + z_top)), bevel=0.0))
            add_lathe_to_bm(bm_brass, [(0.055, 0.0), (0.09, 0.05), (0.065, 0.10), (0.015, 0.15)], segs=6,
                            center=(sx, py, z_top))

    # Grounded carved bridge abutment footings strictly resting at Z = 0.00!
    for sy in (-4.22, 4.22):
        merge_bm(bm_rail, make_box_bm((4.18, 0.56, 0.24), (0.0, sy, 0.12), bevel=0.0))
    # Bronze ornamental keystone plaques at arch midpoint sides
    for sx in (-2.07, 2.07):
        merge_bm(bm_brass, make_box_bm((0.05, 0.72, 0.24), (sx, 0.0, arch_z(0.0) - 0.04), bevel=0.0))

    finalize_mesh("Bridge_HualiDeck", bm_deck, get_mat(mats, "Mat_HualiWood"), smooth=False, weighted_normal=False, uv_scale=0.4)
    finalize_mesh("Bridge_RosewoodRails", bm_rail, get_mat(mats, "Mat_Rosewood"), smooth=False, weighted_normal=False, uv_scale=0.5)
    finalize_mesh("Bridge_BronzeFinials", bm_brass, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=1.0)

    save_blend("env_arch_bridge.blend")


# ===========================================================================
# 7. ENV_CURIO_SHELF — Multi-Tier Song Bogu-Jia (博古架) Populated with Treasures
#    Spec: Three.js (9.60 x 11.0 x 2.20 m) / Blender (9.60 x 2.20 x 11.0 m), <= 2,000 tris
#    Origin at base center (0, 0, 0). Asymmetric Song shelves filled with celadon vases,
#    scroll bundles, indigo books & antique bronze Ding tripod!
# ===========================================================================
def build_env_curio_shelf():
    mats = reset_scene_with_materials()

    bm_wood = bmesh.new()
    W, D, H = 9.20, 2.00, 10.80
    # Lower storage cabinet plinth (Z = 0..2.10m) with 4 carved legs
    merge_bm(bm_wood, make_box_bm((W, D, 1.65), (0.0, 0.0, 1.28), bevel=0.0))
    for sx in (-4.25, 4.25):
        for sy in (-0.75, 0.75):
            merge_bm(bm_wood, make_box_bm((0.46, 0.42, 0.50), (sx, sy, 0.25), bevel=0.0))
    # 4 tall corner posts + crown cornice (9.60 x 2.20 x 11.00m!)
    for sx in (-W * 0.5 + 0.15, W * 0.5 - 0.15):
        for sy in (-D * 0.5 + 0.15, D * 0.5 - 0.15):
            merge_bm(bm_wood, make_box_bm((0.28, 0.28, H - 2.05), (sx, sy, 2.05 + (H - 2.05) * 0.5), bevel=0.0))
    merge_bm(bm_wood, make_box_bm((9.60, 2.20, 0.36), (0.0, 0.0, 10.82), bevel=0.0))

    # Asymmetric staggered Song Bogu-jia display shelves
    shelves = [
        (-2.75, 4.25, 3.55), ( 1.65, 3.70, 5.40),
        (-1.45, 6.45, 6.00), ( 3.05, 5.80, 2.85),
        (-2.95, 8.65, 3.15), ( 1.45, 8.20, 5.80),
    ]
    for sx, sz, sw in shelves:
        merge_bm(bm_wood, make_box_bm((sw, D - 0.10, 0.18), (sx, 0.0, sz), bevel=0.0))

    dividers = [
        (-1.05, 2.10, 4.25), ( 1.58, 3.70, 6.45),
        (-1.42, 6.45, 8.65), ( 1.65, 8.20, 10.64),
        (-2.78, 4.25, 6.45),
    ]
    for dx, z0, z1 in dividers:
        merge_bm(bm_wood, make_box_bm((0.18, D - 0.12, z1 - z0), (dx, 0.0, 0.5 * (z0 + z1)), bevel=0.0))

    finalize_mesh("CurioShelf_Rosewood", bm_wood, get_mat(mats, "Mat_CarvedLattice", "Mat_Rosewood"), smooth=False, weighted_normal=False, uv_scale=0.25)

    # A. 5 Ru-Ware Celadon Vases & Tea Bowls on shelves
    bm_cel = bmesh.new()
    add_lathe_to_bm(bm_cel, [(0.38, 0.0), (0.64, 0.58), (0.56, 1.18), (0.24, 1.72), (0.32, 1.95)], segs=10, center=(-3.35, 0.0, 4.34))
    add_lathe_to_bm(bm_cel, [(0.42, 0.0), (0.74, 0.48), (0.70, 0.98), (0.38, 1.26), (0.44, 1.42)], segs=10, center=(3.05, 0.0, 5.89))
    add_lathe_to_bm(bm_cel, [(0.28, 0.0), (0.48, 0.42), (0.38, 1.10), (0.44, 1.52)], segs=10, center=(-3.40, 0.0, 8.74))
    add_lathe_to_bm(bm_cel, [(0.26, 0.0), (0.46, 0.34), (0.50, 0.56)], segs=10, center=(-2.20, 0.08, 8.74))
    add_lathe_to_bm(bm_cel, [(0.30, 0.0), (0.52, 0.40), (0.46, 0.84), (0.28, 1.02)], segs=10, center=(2.90, 0.0, 2.12))
    finalize_mesh("CurioShelf_CeladonVases", bm_cel, get_mat(mats, "Mat_Celadon"), smooth=True, weighted_normal=False, uv_scale=0.55)

    # B. White-Jade Bi Disc & Jade Mountain Brush-Rest
    bm_jade = bmesh.new()
    add_lathe_to_bm(bm_jade, [(0.62, -0.09), (0.66, 0.0), (0.62, 0.09)], segs=10, center=(-0.05, 0.0, 7.30), rot=(math.pi / 2, 0, 0))
    merge_bm(bm_jade, make_box_bm((1.18, 0.28, 0.58), (2.65, 0.0, 4.08), bevel=0.0))
    finalize_mesh("CurioShelf_JadeCurios", bm_jade, get_mat(mats, "Mat_WhiteJade"), smooth=True, weighted_normal=False, uv_scale=0.7)

    # C. Antique Bronze Cabinet Lockplate, Ding Cauldron & Archaic Ewer
    bm_br = bmesh.new()
    add_lathe_to_bm(bm_br, [(0.42, -0.04), (0.42, 0.05)], segs=10, center=(0.0, 1.02, 1.28), rot=(math.pi / 2, 0, 0))
    add_lathe_to_bm(bm_br, [(0.34, 0.28), (0.62, 0.66), (0.58, 1.12), (0.66, 1.24)], segs=10, center=(0.08, 0.0, 8.29))
    for i in range(3):
        a = i * (2 * math.pi / 3)
        merge_bm(bm_br, make_box_bm((0.14, 0.14, 0.42), (0.08 + math.cos(a) * 0.38, math.sin(a) * 0.38, 8.50), bevel=0.0))
    add_lathe_to_bm(bm_br, [(0.36, 0.0), (0.58, 0.42), (0.46, 0.86), (0.24, 1.06)], segs=10, center=(0.25, 0.0, 3.79))
    finalize_mesh("CurioShelf_BronzeAccents", bm_br, get_mat(mats, "Mat_AncientBronze"), smooth=True, weighted_normal=True, uv_scale=0.7)

    # D. Rolled Xuan Scrolls & Stacked Indigo Thread-Bound Books
    bm_scroll = bmesh.new()
    for sx, sz in [(-2.85, 2.38), (-2.25, 2.38), (2.95, 8.52), (3.45, 8.52)]:
        add_lathe_to_bm(bm_scroll, [(0.21, -0.78), (0.21, 0.78)], segs=8, center=(sx, 0.0, sz), rot=(math.pi / 2, 0, 0))
    finalize_mesh("CurioShelf_Scrolls", bm_scroll, get_mat(mats, "Mat_XuanPaper"), smooth=True, weighted_normal=False, uv_scale=0.6)

    bm_books = bmesh.new()
    for bi in range(4):
        merge_bm(bm_books, make_box_bm((1.36, 1.02, 0.24), (-2.22 + bi * 0.05, 0.0, 6.66 + bi * 0.26), bevel=0.0))
    finalize_mesh("CurioShelf_IndigoBooks", bm_books, get_mat(mats, "Mat_IndigoCloth"), smooth=False, weighted_normal=False, uv_scale=0.6)

    save_blend("env_curio_shelf.blend")


# ===========================================================================
# 8. ENV_PAGODA_CENSER — Ornate Multi-Eave Bronze & Celadon Incense Pavilion Tower
#    Spec: Three.js (4.60 x 9.50 x 4.60 m) / Blender (4.60 x 4.60 x 9.50 m), <= 2,000 tris
#    Origin at octagonal stone pedestal base center (0, 0, 0).
# ===========================================================================
def build_env_pagoda_censer():
    mats = reset_scene_with_materials()

    # Carved Octagonal Inkstone Sumeru Pedestal Base (Z = 0..1.35m, dia ~4.3m)
    bm_stone = bmesh.new()
    add_lathe_to_bm(bm_stone, [(2.16, 0.0), (2.22, 0.36), (1.88, 0.52), (1.82, 0.92), (2.06, 1.08), (1.98, 1.35), (0.0, 1.35)], segs=8)
    finalize_mesh("Pagoda_SumeruStoneBase", bm_stone, get_mat(mats, "Mat_InkStone"), smooth=False, weighted_normal=False, uv_scale=0.35)

    # 3-Tier Octagonal Antique Bronze Flying-Eave Roofs, Corner Pillars & Lotus Spire (top strictly 9.50m!)
    bm_bronze = bmesh.new()
    tiers = [
        (1.35, 2.02, 1.52, 2.28, 0.84),
        (4.15, 1.62, 1.18, 1.84, 0.72),
        (6.42, 1.24, 0.86, 1.42, 0.62),
    ]
    for zb, ch, br, er, rh in tiers:
        for k in range(8):
            ang = k * (math.pi / 4.0)
            merge_bm(bm_bronze, make_box_bm((0.15, 0.15, ch), (math.cos(ang) * br, math.sin(ang) * br, zb + ch * 0.5),
                                            rot=(0, 0, ang), bevel=0.0))
        z_roof0 = zb + ch - 0.08
        roof_prof = [
            (er * 1.01, z_roof0 + 0.11),
            (er * 0.96, z_roof0),
            (er * 0.72, z_roof0 + rh * 0.45),
            (br * 0.82, z_roof0 + rh),
        ]
        add_lathe_to_bm(bm_bronze, roof_prof, segs=8)

    # Tall Bronze Incense Pagoda Lotus Spire Finial (相轮塔刹, Z = 8.20..9.50m!)
    spire_prof = [
        (0.46, 8.20), (0.54, 8.34), (0.30, 8.52), (0.36, 8.66),
        (0.24, 8.82), (0.28, 8.94), (0.15, 9.12), (0.19, 9.24), (0.03, 9.50),
    ]
    add_lathe_to_bm(bm_bronze, spire_prof, segs=8)
    finalize_mesh("Pagoda_BronzeEaves", bm_bronze, get_mat(mats, "Mat_AncientBronze"), smooth=False, weighted_normal=False, uv_scale=0.45)

    # Ru-Ware Sky-Blue Celadon Glazed Inner Octagonal Sanctuary Core & Balustrades
    bm_cel = bmesh.new()
    for zb, ch, br, er, rh in tiers:
        add_lathe_to_bm(bm_cel, [(br * 1.08, zb), (br * 1.08, zb + 0.32), (br * 0.96, zb + 0.32)], segs=8)
        add_lathe_to_bm(bm_cel, [(br * 0.84, zb + 0.06), (br * 0.84, zb + ch - 0.05)], segs=8)
    finalize_mesh("Pagoda_CeladonCore", bm_cel, get_mat(mats, "Mat_Celadon"), smooth=False, weighted_normal=False, uv_scale=0.55)

    # Warm Cinnabar-Ember Glowing Incense Core Windows on each story
    bm_glow = bmesh.new()
    for zb, ch, br, _, _ in tiers:
        for k in range(4):
            ang = k * (math.pi / 2.0) + math.pi / 8.0
            r_win = br * 0.86
            merge_bm(bm_glow, make_box_bm((0.36, 0.11, ch * 0.54), (math.cos(ang) * r_win, math.sin(ang) * r_win, zb + ch * 0.52),
                                          rot=(0, 0, ang + math.pi / 2.0), bevel=0.0))
    finalize_mesh("Pagoda_IncenseEmber", bm_glow, get_mat(mats, "Mat_GoldEmber"), smooth=False, weighted_normal=False, uv_scale=1.0)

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
    print("[STAGE4-V4] All 8 spec-aligned Ballance obstacle & grand study hall models built.")
