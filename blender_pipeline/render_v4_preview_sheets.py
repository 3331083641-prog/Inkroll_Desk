"""
render_v4_preview_sheets.py — Blender 5.2.2 Pass 1 (Whitebox Clay) & Pass 2 (Textured PBR) Contact Sheets
Renders a crisp 2x4 showcase contact sheet of all 8 brand-new v4 Ballance obstacle & grand-study hall models
plus a secondary inset row of key upgraded core models, outputting:
  - Pass 1 (`--mode whitebox`): assets/concept_art/v4_whitebox_preview.png (clean studio matte clay override!)
  - Pass 2 (`--mode textured`): assets/concept_art/v4_textured_preview.png (full Song-Ming PBR materials!)
Uses EEVEE on D: drive only (zero C: temp writes).
"""
import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Euler

ROOT = r"D:\Inkroll_Desk"
SRC_DIR = os.path.join(ROOT, "assets", "blender_source")
CONCEPT_DIR = os.path.join(ROOT, "assets", "concept_art")
os.makedirs(CONCEPT_DIR, exist_ok=True)


def parse_mode():
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1 :]
        if "--mode" in args:
            idx = args.index("--mode")
            if idx + 1 < len(args):
                return args[idx + 1].strip().lower()
    return "whitebox"


def create_clay_material():
    mat = bpy.data.materials.new(name="Studio_WhiteboxClay")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.78, 0.74, 0.68, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.54
    bsdf.inputs["Specular IOR Level"].default_value = 0.42
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_backdrop_material(is_whitebox):
    mat = bpy.data.materials.new(name="Studio_Floor")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    if is_whitebox:
        bsdf.inputs["Base Color"].default_value = (0.28, 0.29, 0.31, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.88
    else:
        bsdf.inputs["Base Color"].default_value = (0.24, 0.16, 0.11, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.52
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_plinth_material(is_whitebox):
    mat = bpy.data.materials.new(name="Studio_Plinth")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    if is_whitebox:
        bsdf.inputs["Base Color"].default_value = (0.40, 0.41, 0.44, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.75
    else:
        bsdf.inputs["Base Color"].default_value = (0.42, 0.34, 0.26, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.55
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def append_normalized_asset(stem, slot_center, target_max_dim=2.45, yaw_deg=-28.0, clay_mat=None):
    """Appends a .blend asset, fits it proportionally inside a showcase cell, and grounds its bottom on Z=0.08."""
    path = os.path.join(SRC_DIR, f"{stem}.blend")
    with bpy.data.libraries.load(path, link=False) as (df, dt):
        dt.objects = list(df.objects)

    parent = bpy.data.objects.new(f"Cell_{stem}", None)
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
            if clay_mat is not None:
                o.data.materials.clear()
                o.data.materials.append(clay_mat)

    bpy.context.view_layer.update()
    # Compute local bounding box across all appended meshes
    bmin = Vector((1e9, 1e9, 1e9))
    bmax = Vector((-1e9, -1e9, -1e9))
    deps = bpy.context.evaluated_depsgraph_get()
    for o in meshes:
        eo = o.evaluated_get(deps)
        for c in eo.bound_box:
            wc = eo.matrix_world @ Vector(c)
            bmin.x = min(bmin.x, wc.x)
            bmin.y = min(bmin.y, wc.y)
            bmin.z = min(bmin.z, wc.z)
            bmax.x = max(bmax.x, wc.x)
            bmax.y = max(bmax.y, wc.y)
            bmax.z = max(bmax.z, wc.z)

    dims = bmax - bmin
    max_d = max(dims.x, dims.y, dims.z, 0.01)
    scale = target_max_dim / max_d
    center_xy = Vector(((bmin.x + bmax.x) * 0.5, (bmin.y + bmax.y) * 0.5, bmin.z))

    # Wrap in an outer turntable Empty so rotation happens cleanly around normalized center
    holder = bpy.data.objects.new(f"Holder_{stem}", None)
    bpy.context.scene.collection.objects.link(holder)
    parent.parent = holder
    parent.scale = (scale, scale, scale)
    parent.location = (-center_xy.x * scale, -center_xy.y * scale, -center_xy.z * scale)

    holder.location = (slot_center[0], slot_center[1], 0.08)
    holder.rotation_euler = (0.0, 0.0, math.radians(yaw_deg))
    return holder


def render_sheet(mode="whitebox"):
    is_wb = mode == "whitebox"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.05 if is_wb else 0.32

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        if is_wb:
            bg.inputs["Color"].default_value = (0.24, 0.26, 0.28, 1.0)
            bg.inputs["Strength"].default_value = 0.55
        else:
            bg.inputs["Color"].default_value = (0.28, 0.24, 0.20, 1.0)
            bg.inputs["Strength"].default_value = 0.90

    # Studio 3-point lighting for crystal-clear bevel & silhouette inspection
    sun_d = bpy.data.lights.new("KeySun", type="SUN")
    sun_d.energy = 3.8 if is_wb else 4.2
    sun_d.color = (1.0, 0.95, 0.88) if is_wb else (1.0, 0.92, 0.78)
    sun_d.angle = math.radians(3.5)
    sun = bpy.data.objects.new("KeySun", sun_d)
    scene.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(46), math.radians(-30), math.radians(38))

    fill_d = bpy.data.lights.new("FillArea", type="AREA")
    fill_d.energy = 140.0 if is_wb else 320.0
    fill_d.size = 16.0
    fill_d.color = (0.76, 0.85, 0.96) if is_wb else (0.78, 0.88, 0.94)
    fill = bpy.data.objects.new("FillArea", fill_d)
    scene.collection.objects.link(fill)
    fill.location = (-12.0, -10.0, 12.0)
    fill.rotation_euler = (math.radians(45), math.radians(-30), 0.0)

    rim_d = bpy.data.lights.new("RimSun", type="SUN")
    rim_d.energy = 1.6 if is_wb else 1.5
    rim_d.color = (1.0, 0.92, 0.80)
    rim = bpy.data.objects.new("RimSun", rim_d)
    scene.collection.objects.link(rim)
    rim.rotation_euler = (math.radians(-48), math.radians(18), math.radians(-145))

    clay_mat = create_clay_material() if is_wb else None
    floor_mat = create_backdrop_material(is_wb)
    plinth_mat = create_plinth_material(is_wb)

    # Studio backdrop floor
    bm_f = bmesh.new()
    bmesh.ops.create_cube(bm_f, size=1.0)
    bmesh.ops.scale(bm_f, verts=bm_f.verts, vec=(36.0, 26.0, 0.2))
    bmesh.ops.translate(bm_f, verts=bm_f.verts, vec=(0.0, 0.0, -0.10))
    me_f = bpy.data.meshes.new("StudioFloor")
    bm_f.to_mesh(me_f)
    bm_f.free()
    obj_f = bpy.data.objects.new("StudioFloor", me_f)
    scene.collection.objects.link(obj_f)
    obj_f.data.materials.append(floor_mat)

    # 3 rows x 4 cols showcase grid:
    # Row 0 (back):  4 Grand Study Diorama Buildings (screen, arch_bridge, curio_shelf, pagoda_censer)
    # Row 1 (mid):   4 Brand-New Ballance Mechanisms (seesaw, windmill_sweeper, shuttle_raft, seal_piston)
    # Row 2 (front): 4 Upgraded Core Hero/Landmarks (hero_paper_cat, landmark_brush_rack, landmark_censer, landmark_jade_seal)
    grid_items = [
        # Back row (Y = +4.6)
        ("env_grand_screen",      (-6.0,  4.6), 2.75,  -16.0),
        ("env_arch_bridge",       (-2.0,  4.6), 2.65,  -35.0),
        ("env_curio_shelf",       ( 2.0,  4.6), 2.55,  -22.0),
        ("env_pagoda_censer",     ( 6.0,  4.6), 2.75,  -20.0),
        # Middle row (Y = 0.0) — 4 New Ballance Mechanisms!
        ("mech_seesaw_scale",     (-6.0,  0.0), 2.75,  -32.0),
        ("mech_windmill_sweeper", (-2.0,  0.0), 2.55,  -24.0),
        ("mech_shuttle_raft",     ( 2.0,  0.0), 2.45,  -32.0),
        ("mech_seal_piston",      ( 6.0,  0.0), 1.85,  -30.0),
        # Front row (Y = -4.2) — Upgraded Hero & Core Landmarks!
        ("hero_paper_cat",        (-6.0, -4.2), 1.75, -142.0),
        ("landmark_brush_rack",   (-2.0, -4.2), 2.35,  -24.0),
        ("landmark_censer",       ( 2.0, -4.2), 2.05,  -22.0),
        ("landmark_jade_seal",    ( 6.0, -4.2), 2.05,  -32.0),
    ]

    for stem, (gx, gy), max_dim, yaw in grid_items:
        bm_p = bmesh.new()
        bmesh.ops.create_cone(bm_p, cap_ends=True, segments=24, radius1=1.42, radius2=1.38, depth=0.08)
        bmesh.ops.translate(bm_p, verts=bm_p.verts, vec=(gx, gy, 0.04))
        me_p = bpy.data.meshes.new(f"Plinth_{stem}")
        bm_p.to_mesh(me_p)
        bm_p.free()
        obj_p = bpy.data.objects.new(f"Plinth_{stem}", me_p)
        scene.collection.objects.link(obj_p)
        obj_p.data.materials.append(plinth_mat)

        append_normalized_asset(stem, (gx, gy), target_max_dim=max_dim, yaw_deg=yaw, clay_mat=clay_mat)

    cam_d = bpy.data.cameras.new("SheetCam")
    cam_d.lens = 52.0
    cam = bpy.data.objects.new("SheetCam", cam_d)
    scene.collection.objects.link(cam)
    cam.location = Vector((0.0, -21.2, 15.6))
    direction = Vector((0.0, 0.2, 0.85)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    out_name = "v4_whitebox_preview.png" if is_wb else "v4_textured_preview.png"
    out_path = os.path.join(CONCEPT_DIR, out_name)
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[PREVIEW] Rendered {out_path} ({os.path.getsize(out_path) // 1024} KB)")


if __name__ == "__main__":
    render_sheet(parse_mode())
