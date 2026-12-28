"""
render_missing_concepts.py — Blender 5.2.2 Studio 40-deg Concept Renders
Renders scene_01_inkstone.png and scene_03_escape.png (1344x756) using the real
built Blender 5.2.2 assets + materials_library.blend + warm golden afternoon lighting,
matching scene_02_censer.png and the Art Bible.
"""
import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler

ROOT = r"D:\Inkroll_Desk"
SRC_DIR = os.path.join(ROOT, "assets", "blender_source")
CONCEPT_DIR = os.path.join(ROOT, "assets", "concept_art")
MAT_LIB = os.path.join(SRC_DIR, "materials_library.blend")


def setup_studio(cam_loc, cam_target):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(MAT_LIB, link=False) as (df, dt):
        dt.materials = list(df.materials)
    mats = {m.name: m for m in bpy.data.materials}

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1344
    scene.render.resolution_y = 756
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.25

    # Warm Song afternoon study backdrop
    world = bpy.data.worlds.new("StudyWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.28, 0.23, 0.18, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    # Slanted golden afternoon window sunlight + cool celadon sky fill
    sun_d = bpy.data.lights.new("SunKey", type="SUN")
    sun_d.energy = 4.2
    sun_d.color = (1.0, 0.90, 0.72)
    sun_d.angle = math.radians(3.5)
    sun = bpy.data.objects.new("SunKey", sun_d)
    scene.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(48), math.radians(-22), math.radians(38))

    fill_d = bpy.data.lights.new("SkyFill", type="AREA")
    fill_d.energy = 280.0
    fill_d.size = 12.0
    fill_d.color = (0.76, 0.86, 0.90)
    fill = bpy.data.objects.new("SkyFill", fill_d)
    scene.collection.objects.link(fill)
    fill.location = (-8.0, 4.0, 10.0)
    fill.rotation_euler = (math.radians(25), math.radians(-35), 0.0)

    # Oversized Huali wood scholar's desk base
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=(40.0, 46.0, 1.0))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0.0, -10.0, -0.52))
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x * 0.12, l.vert.co.y * 0.12)
    me = bpy.data.meshes.new("DeskSlab")
    bm.to_mesh(me)
    bm.free()
    desk = bpy.data.objects.new("DeskSlab", me)
    scene.collection.objects.link(desk)
    desk.data.materials.append(mats["Mat_HualiWood"])

    # Camera (~40 deg elevated)
    cam_d = bpy.data.cameras.new("ConceptCam")
    cam_d.lens = 38.0
    cam = bpy.data.objects.new("ConceptCam", cam_d)
    scene.collection.objects.link(cam)
    cam.location = Vector(cam_loc)
    direction = Vector(cam_target) - Vector(cam_loc)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    return mats


def append_asset(stem, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    path = os.path.join(SRC_DIR, f"{stem}.blend")
    with bpy.data.libraries.load(path, link=False) as (df, dt):
        dt.objects = list(df.objects)
    parent = bpy.data.objects.new(f"Inst_{stem}", None)
    bpy.context.scene.collection.objects.link(parent)
    parent.location = loc
    parent.rotation_euler = rot
    parent.scale = scale
    for o in dt.objects:
        if o is not None:
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.parent = parent
    return parent


def add_slab(name, size, loc, mat, rot=(0, 0, 0), uv_scale=0.3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=size)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.02, segments=1, affect="EDGES", clamp_overlap=True)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x * uv_scale, l.vert.co.y * uv_scale)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    return obj


def render_scene_01():
    mats = setup_studio((10.5, 5.5, 9.2), (0.0, -6.5, 0.7))
    # Unfurled Xuan paper scroll road
    add_slab("ScrollTrack1", (4.4, 14.5, 0.08), (0.0, -8.5, 0.04), mats["Mat_XuanPaper"])
    append_asset("prop_scroll_roller", (0.0, -1.6, 0.34))
    append_asset("prop_scroll_roller", (0.0, -15.6, 0.34))
    append_asset("landmark_inkstone", (0.0, 0.4, 0.0))
    append_asset("landmark_brush_rack", (0.0, -13.2, 0.08))
    append_asset("landmark_jade_seal", (0.0, -18.5, 0.0), scale=(0.95, 0.95, 0.95))

    # Hero ink ball + paper cat + stuck coins & bamboo on scroll
    append_asset("hero_ink_ball", (0.15, -7.2, 0.58))
    append_asset("hero_paper_cat", (0.15, -7.2, 1.07), rot=(0, 0, math.pi))
    append_asset("prop_coin", (0.58, -7.0, 0.65), rot=(0.6, 0.9, 0.3))
    append_asset("prop_bamboo_stick", (-0.32, -7.45, 0.68), rot=(0.2, 0.5, 0.8))

    # Scattered coins, cinnabar blocks, celadon beads, bamboo sticks
    for p in [(-1.1, -4.2, 0.12), (0.95, -5.0, 0.12), (-0.4, -9.4, 0.12), (1.15, -10.5, 0.12)]:
        append_asset("prop_coin", p, rot=(0.1, 0.0, 0.6))
    for p in [(-0.9, -11.4, 0.18), (0.8, -11.8, 0.18)]:
        append_asset("prop_cinnabar", p, rot=(0, 0, 0.4))
    append_asset("prop_celadon_bead", (1.2, -3.4, 0.18))
    append_asset("prop_bamboo_stick", (-1.15, -6.4, 0.12), rot=(0, 0, 0.5))

    out = os.path.join(CONCEPT_DIR, "scene_01_inkstone.png")
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print(f"[CONCEPT] Rendered {out}")


def render_scene_03():
    mats = setup_studio((12.5, 4.0, 10.5), (0.0, -10.0, 0.8))
    # Tilted tea tray slide -> bronze ruler narrow bridge -> pendulum blades -> bell -> jade seal
    append_asset("prop_tea_tray", (0.0, -1.0, 1.35), rot=(math.radians(-10), 0, 0))
    append_asset("prop_bronze_ruler", (0.0, -10.8, 0.45))
    append_asset("mech_cutter_blade", (-0.1, -9.2, 4.8), rot=(0, math.radians(18), 0))
    append_asset("mech_cutter_blade", (0.1, -12.6, 4.8), rot=(0, math.radians(-22), 0))
    append_asset("prop_book_platform", (0.0, -17.2, -0.5))
    append_asset("mech_bronze_bell", (2.6, -20.2, 4.2), rot=(0, math.radians(-12), 0))
    # Raised/lowering Xuan drawbridge
    add_slab("XuanBridge", (2.4, 4.2, 0.09), (0.0, -21.3, 0.72), mats["Mat_XuanPaper"], rot=(math.radians(-8), 0, 0))
    append_asset("landmark_jade_seal", (0.0, -25.2, 0.1))

    # Hero ink ball with magnets & coins racing across bronze ruler!
    append_asset("hero_ink_ball", (0.0, -10.5, 1.05))
    append_asset("hero_paper_cat", (0.0, -10.5, 1.54), rot=(0, 0, math.pi))
    append_asset("prop_magnet_shard", (-0.42, -10.3, 1.15), rot=(0.3, 0.5, 0.2))
    append_asset("prop_coin", (0.44, -10.6, 1.12), rot=(0.8, 0.4, 0.1))
    append_asset("prop_celadon_bead", (-0.8, -2.5, 1.65))
    append_asset("prop_magnet_shard", (0.7, -3.5, 1.50))
    for p in [(-0.9, -16.8, 0.78), (0.8, -17.4, 0.78), (0.0, -18.0, 0.78)]:
        append_asset("prop_coin", p)

    out = os.path.join(CONCEPT_DIR, "scene_03_escape.png")
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print(f"[CONCEPT] Rendered {out}")


if __name__ == "__main__":
    render_scene_01()
    render_scene_03()
