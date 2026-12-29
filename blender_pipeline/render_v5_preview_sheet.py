r"""
render_v5_preview_sheet.py — Blender 5.2.2 Museum-Grade v5 Textured Preview Contact Sheet & Hero Close-Up
Renders:
  1. v5_textured_preview.png       (1920x1280 4x4 grid of all key upgraded v5 models & 5 new v5 assets)
  2. v5_hero_closeup_preview.png   (1600x900 tight museum close-up diorama echoing v4_title_keyart_ref.png!)
Writes outputs strictly to D:\Inkroll_Desk\assets\concept_art\ (caller may copy to artifact dir for Swarm UI).
"""
import os
import math
import bpy
import bmesh
from mathutils import Vector

ROOT = r"D:\Inkroll_Desk"
SRC_DIR = os.path.join(ROOT, "assets", "blender_source")
CONCEPT_DIR = os.path.join(ROOT, "assets", "concept_art")
TEX_DIR = os.path.join(ROOT, "public", "textures")
os.makedirs(CONCEPT_DIR, exist_ok=True)


def make_wood_floor_mat():
    mat = bpy.data.materials.new("Preview_WoodFloor")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.42
    bsdf.inputs["Coat Weight"].default_value = 0.25
    bsdf.inputs["Coat Roughness"].default_value = 0.22
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_c = nt.nodes.new("ShaderNodeTexCoord")
    mapp = nt.nodes.new("ShaderNodeMapping")
    mapp.inputs["Scale"].default_value = (6.0, 4.5, 1.0)
    nt.links.new(tex_c.outputs["UV"], mapp.inputs["Vector"])

    alb_path = os.path.join(TEX_DIR, "wood_floor_albedo.jpg")
    if os.path.exists(alb_path):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(alb_path, check_existing=True)
        t.image.colorspace_settings.name = "sRGB"
        nt.links.new(mapp.outputs["Vector"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])

    nrm_path = os.path.join(TEX_DIR, "wood_floor_normal.jpg")
    if os.path.exists(nrm_path):
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = bpy.data.images.load(nrm_path, check_existing=True)
        tn.image.colorspace_settings.name = "Non-Color"
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.45
        nt.links.new(mapp.outputs["Vector"], tn.inputs["Vector"])
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_plinth_mat():
    mat = bpy.data.materials.new("Preview_Plinth")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.36, 0.29, 0.22, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.62
    return mat


def setup_studio_scene(res_x, res_y, exposure=0.28):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = exposure

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.22, 0.18, 0.14, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    sun_d = bpy.data.lights.new("WarmWindowSun", type="SUN")
    sun_d.energy = 4.6
    sun_d.color = (1.0, 0.90, 0.72)
    sun_d.angle = math.radians(3.0)
    sun = bpy.data.objects.new("WarmWindowSun", sun_d)
    scene.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(44), math.radians(-28), math.radians(36))

    fill_d = bpy.data.lights.new("SoftFill", type="AREA")
    fill_d.energy = 280.0
    fill_d.size = 18.0
    fill_d.color = (0.82, 0.89, 0.96)
    fill = bpy.data.objects.new("SoftFill", fill_d)
    scene.collection.objects.link(fill)
    fill.location = (-13.0, -11.0, 12.0)
    fill.rotation_euler = (math.radians(48), math.radians(-30), 0.0)

    rim_d = bpy.data.lights.new("GoldenRim", type="SUN")
    rim_d.energy = 1.75
    rim_d.color = (1.0, 0.88, 0.68)
    rim = bpy.data.objects.new("GoldenRim", rim_d)
    scene.collection.objects.link(rim)
    rim.rotation_euler = (math.radians(-42), math.radians(20), math.radians(-145))

    return scene


def append_asset_raw(stem):
    path = os.path.join(SRC_DIR, f"{stem}.blend")
    with bpy.data.libraries.load(path, link=False) as (df, dt):
        dt.objects = list(df.objects)
    parent = bpy.data.objects.new(f"Raw_{stem}", None)
    bpy.context.scene.collection.objects.link(parent)
    meshes = []
    for o in dt.objects:
        if o is None:
            continue
        bpy.context.scene.collection.objects.link(o)
        if o.parent is None:
            o.parent = parent
        if o.type == "MESH":
            meshes.append(o)
    return parent, meshes


def append_normalized(stem, slot_xy, target_max_dim=2.40, yaw_deg=-26.0, z_base=0.07):
    parent, meshes = append_asset_raw(stem)
    bpy.context.view_layer.update()
    bmin = Vector((1e9, 1e9, 1e9))
    bmax = Vector((-1e9, -1e9, -1e9))
    deps = bpy.context.evaluated_depsgraph_get()
    for o in meshes:
        eo = o.evaluated_get(deps)
        for c in eo.bound_box:
            wc = eo.matrix_world @ Vector(c)
            bmin.x = min(bmin.x, wc.x); bmin.y = min(bmin.y, wc.y); bmin.z = min(bmin.z, wc.z)
            bmax.x = max(bmax.x, wc.x); bmax.y = max(bmax.y, wc.y); bmax.z = max(bmax.z, wc.z)
    dims = bmax - bmin
    max_d = max(dims.x, dims.y, dims.z, 0.01)
    scale = target_max_dim / max_d
    center_xy = Vector(((bmin.x + bmax.x) * 0.5, (bmin.y + bmax.y) * 0.5, bmin.z))

    holder = bpy.data.objects.new(f"Holder_{stem}", None)
    bpy.context.scene.collection.objects.link(holder)
    parent.parent = holder
    parent.scale = (scale, scale, scale)
    parent.location = (-center_xy.x * scale, -center_xy.y * scale, -center_xy.z * scale)
    holder.location = (slot_xy[0], slot_xy[1], z_base)
    holder.rotation_euler = (0.0, 0.0, math.radians(yaw_deg))
    return holder


def render_4x4_sheet():
    scene = setup_studio_scene(1920, 1280, exposure=0.26)
    floor_mat = make_wood_floor_mat()
    plinth_mat = make_plinth_mat()

    bm_f = bmesh.new()
    bmesh.ops.create_grid(bm_f, x_segments=1, y_segments=1, size=24.0)
    uv_l = bm_f.loops.layers.uv.verify()
    for f in bm_f.faces:
        for lp in f.loops:
            lp[uv_l].uv = ((lp.vert.co.x + 24.0) / 48.0, (lp.vert.co.y + 24.0) / 48.0)
    me_f = bpy.data.meshes.new("WoodFloor")
    bm_f.to_mesh(me_f); bm_f.free()
    obj_f = bpy.data.objects.new("WoodFloor", me_f)
    scene.collection.objects.link(obj_f)
    obj_f.data.materials.append(floor_mat)

    # 4 rows x 4 cols = 16 hero showcase pedestals!
    # Row 0 (front, Y=-5.4): Hero Cat+InkBall duo, Duan Inkstone, 8-Book Stack, Arch Bridge
    # Row 1 (mid-f, Y=-1.8): 4 New v5 Puzzles (Pressure Plate, Puzzle Block, Bagua Turntable, Wind Valve)
    # Row 2 (mid-b, Y=+1.8): New Ming Desk Set, Pagoda Censer, Boshan Censer, Veined Jade Seal
    # Row 3 (back,  Y=+5.4): Grand Screen, Curio Shelf, Windmill Sweeper, Shuttle Raft
    grid_items = [
        # Row 0 (front)
        ("HERO_DUO",             (-5.7, -5.4), 2.05, -140.0),
        ("landmark_inkstone",    (-1.9, -5.4), 2.35,  -24.0),
        ("prop_book_platform",   ( 1.9, -5.4), 2.35,  -28.0),
        ("env_arch_bridge",      ( 5.7, -5.4), 2.60,  -34.0),
        # Row 1 (4 brand-new v5 puzzle mechs!)
        ("mech_pressure_plate",  (-5.7, -1.8), 2.35,  -20.0),
        ("mech_puzzle_block",    (-1.9, -1.8), 1.65,  -30.0),
        ("mech_turntable_bagua", ( 1.9, -1.8), 2.55,  -24.0),
        ("mech_wind_valve",      ( 5.7, -1.8), 2.45,  -26.0),
        # Row 2 (5th new v5 Ming desk set + upgraded censers & jade seal)
        ("env_ming_desk_set",    (-5.7,  1.8), 2.75,  -28.0),
        ("env_pagoda_censer",    (-1.9,  1.8), 2.85,  -22.0),
        ("landmark_censer",      ( 1.9,  1.8), 2.25,  -24.0),
        ("landmark_jade_seal",   ( 5.7,  1.8), 2.15,  -32.0),
        # Row 3 (Grand hall & Ballance mechs)
        ("env_grand_screen",     (-5.7,  5.4), 2.75,  -16.0),
        ("env_curio_shelf",      (-1.9,  5.4), 2.65,  -22.0),
        ("mech_windmill_sweeper",( 1.9,  5.4), 2.55,  -24.0),
        ("mech_shuttle_raft",    ( 5.7,  5.4), 2.45,  -30.0),
    ]

    for stem, (gx, gy), max_dim, yaw in grid_items:
        bm_p = bmesh.new()
        bmesh.ops.create_cone(bm_p, cap_ends=True, segments=28, radius1=1.42, radius2=1.38, depth=0.07)
        bmesh.ops.translate(bm_p, verts=bm_p.verts, vec=(gx, gy, 0.035))
        me_p = bpy.data.meshes.new(f"Plinth_{stem}")
        bm_p.to_mesh(me_p); bm_p.free()
        obj_p = bpy.data.objects.new(f"Plinth_{stem}", me_p)
        scene.collection.objects.link(obj_p)
        obj_p.data.materials.append(plinth_mat)

        if stem == "HERO_DUO":
            holder = bpy.data.objects.new("Holder_HeroDuo", None)
            scene.collection.objects.link(holder)
            ball_p, _ = append_asset_raw("hero_ink_ball")
            cat_p, _ = append_asset_raw("hero_paper_cat")
            ball_p.parent = holder
            cat_p.parent = holder
            ball_p.location = (0.0, 0.0, 0.50)
            cat_p.location = (0.0, 0.0, 0.96)
            sc = max_dim / 1.72
            holder.scale = (sc, sc, sc)
            holder.location = (gx, gy, 0.07)
            holder.rotation_euler = (0.0, 0.0, math.radians(yaw))
        else:
            append_normalized(stem, (gx, gy), target_max_dim=max_dim, yaw_deg=yaw, z_base=0.07)

    cam_d = bpy.data.cameras.new("SheetCam")
    cam_d.lens = 50.0
    cam = bpy.data.objects.new("SheetCam", cam_d)
    scene.collection.objects.link(cam)
    cam.location = Vector((0.0, -24.2, 18.0))
    direction = Vector((0.0, 0.0, 0.65)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    out_path = os.path.join(CONCEPT_DIR, "v5_textured_preview.png")
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[PREVIEW v5] Rendered {out_path} ({os.path.getsize(out_path) // 1024} KB)")


def render_hero_closeup():
    """Tight tabletop vignette echoing v4_title_keyart_ref.png for museum craft inspection!"""
    scene = setup_studio_scene(1600, 900, exposure=0.22)
    floor_mat = make_wood_floor_mat()

    bm_f = bmesh.new()
    bmesh.ops.create_grid(bm_f, x_segments=1, y_segments=1, size=10.0)
    uv_l = bm_f.loops.layers.uv.verify()
    for f in bm_f.faces:
        for lp in f.loops:
            lp[uv_l].uv = ((lp.vert.co.x + 10.0) / 10.0, (lp.vert.co.y + 10.0) / 10.0)
    me_f = bpy.data.meshes.new("DeskTop")
    bm_f.to_mesh(me_f); bm_f.free()
    obj_f = bpy.data.objects.new("DeskTop", me_f)
    scene.collection.objects.link(obj_f)
    obj_f.data.materials.append(floor_mat)

    # Center: Origami Paper Cat perched on Glossy Hand-Kneaded Ink Ball (1:1 true scale!)
    ball_p, _ = append_asset_raw("hero_ink_ball")
    ball_p.location = (0.28, 0.0, 0.50)
    cat_p, _ = append_asset_raw("hero_paper_cat")
    cat_p.location = (0.28, 0.0, 0.965)
    cat_p.rotation_euler = (0.0, 0.0, math.radians(-125.0))

    # Foreground left: Sculpted Song Cloud-Dragon Duan Inkstone (miniature tabletop scale)
    ink_p, _ = append_asset_raw("landmark_inkstone")
    ink_p.scale = (0.26, 0.26, 0.26)
    ink_p.location = (-0.82, -0.52, 0.0)
    ink_p.rotation_euler = (0.0, 0.0, math.radians(-20.0))

    # Mid-left: Carved Wooden Arch Bridge
    br_p, _ = append_asset_raw("env_arch_bridge")
    br_p.scale = (0.17, 0.17, 0.17)
    br_p.location = (-1.02, 0.42, 0.0)
    br_p.rotation_euler = (0.0, 0.0, math.radians(74.0))

    # Far-right: Deep Patinated Bronze Pagoda Censer (fully in frame!)
    pg_p, _ = append_asset_raw("env_pagoda_censer")
    pg_p.scale = (0.15, 0.15, 0.15)
    pg_p.location = (1.38, 0.46, 0.0)
    pg_p.rotation_euler = (0.0, 0.0, math.radians(-18.0))

    # Back-left: 8-Volume Thread-Bound Song Book Stack + Kaiyuan Coin foreground
    bk_p, _ = append_asset_raw("prop_book_platform")
    bk_p.scale = (0.20, 0.20, 0.20)
    bk_p.location = (-1.68, -0.06, 0.0)
    bk_p.rotation_euler = (0.0, 0.0, math.radians(18.0))

    coin_p, _ = append_asset_raw("prop_coin")
    coin_p.location = (-0.22, -0.78, 0.03)

    # Foreground right: New v5 Puzzle Block & Wind Valve preview
    pb_p, _ = append_asset_raw("mech_puzzle_block")
    pb_p.scale = (0.48, 0.48, 0.48)
    pb_p.location = (1.16, -0.58, 0.230)
    pb_p.rotation_euler = (0.0, 0.0, math.radians(-26.0))

    cam_d = bpy.data.cameras.new("HeroCam")
    cam_d.lens = 45.0
    cam = bpy.data.objects.new("HeroCam", cam_d)
    scene.collection.objects.link(cam)
    cam.location = Vector((0.05, -3.95, 1.85))
    direction = Vector((0.02, 0.05, 0.88)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    out_path = os.path.join(CONCEPT_DIR, "v5_hero_closeup_preview.png")
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[PREVIEW v5] Rendered {out_path} ({os.path.getsize(out_path) // 1024} KB)")


if __name__ == "__main__":
    render_4x4_sheet()
    render_hero_closeup()
