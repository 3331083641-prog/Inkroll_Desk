"""
export_glb_draco.py — Blender 5.2.2 Automated QA & Draco Level-6 GLB Batch Exporter
Iterates every model .blend in assets/blender_source/ (excluding materials_library.blend),
applies scale/rotation (preserving deliberate pivot Origins!), validates outward normals &
triangle budgets, exports Draco Level-6 GLB to public/models/, and writes docs/blender_asset_audit.json.
"""
import os
import json
import bpy
import bmesh
from mathutils import Vector

ROOT = r"D:\Inkroll_Desk"
SRC_DIR = os.path.join(ROOT, "assets", "blender_source")
OUT_DIR = os.path.join(ROOT, "public", "models")
AUDIT_PATH = os.path.join(ROOT, "docs", "blender_asset_audit.json")
os.makedirs(OUT_DIR, exist_ok=True)

BUDGETS = {
    "prop_coin": 500,
    "prop_cinnabar": 500,
    "prop_paper_crane": 500,
    "prop_bamboo_stick": 500,
    "prop_celadon_bead": 500,
    "prop_magnet_shard": 500,
    "hero_ink_ball": 1500,
    "hero_mount_gold_ink": 1500,
    "hero_mount_sesame_cake": 1500,
    "hero_mount_celadon_globe": 1500,
    "hero_paper_cat": 3000,
    "landmark_inkstone": 2500,
    "landmark_brush_rack": 2500,
    "landmark_censer": 2500,
    "landmark_jade_seal": 2500,
    "mech_cutter_blade": 1500,
    "mech_bronze_bell": 1500,
    "prop_brush_rail": 1500,
    "prop_book_platform": 2000,
    "prop_bronze_ruler": 1500,
    "prop_tea_tray": 1500,
    "prop_scroll_roller": 1200,
    "env_pendulum_gantry": 1500,
    "env_celadon_washer": 1500,
    "env_paper_mountains": 1200,
    "env_mini_bonsai": 1500,
    "env_desk_lantern": 1000,
    "env_hanging_brush_stand": 1500,
    "env_tea_set": 1500,
    "env_porcelain_vase": 1500,
    "env_scholar_scroll_prop": 1200,
    "mech_seesaw_scale": 1400,
    "mech_windmill_sweeper": 1600,
    "mech_shuttle_raft": 1600,
    "mech_seal_piston": 1600,
    "env_grand_screen": 1800,
    "env_arch_bridge": 1800,
    "env_curio_shelf": 2000,
    "env_pagoda_censer": 2000,
}


def inspect_and_export(blend_path):
    stem = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    total_tris = 0
    total_verts = 0
    bb_min = Vector((1e9, 1e9, 1e9))
    bb_max = Vector((-1e9, -1e9, -1e9))
    mesh_names = []

    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            mesh_names.append(obj.name)
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            # Apply rotation & scale ONLY — preserve exact intentional pivot Origins!
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

            # Verify outward normals via bmesh
            bm = bmesh.new()
            bm.from_mesh(obj.data)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(obj.data)
            bm.free()

            # Compute post-modifier evaluated tri count & world bounding box
            depsgraph = bpy.context.evaluated_depsgraph_get()
            eval_obj = obj.evaluated_get(depsgraph)
            eval_mesh = eval_obj.to_mesh()
            eval_mesh.calc_loop_triangles()
            total_tris += len(eval_mesh.loop_triangles)
            total_verts += len(eval_mesh.vertices)
            for corner in eval_obj.bound_box:
                wc = eval_obj.matrix_world @ Vector(corner)
                bb_min.x = min(bb_min.x, wc.x)
                bb_min.y = min(bb_min.y, wc.y)
                bb_min.z = min(bb_min.z, wc.z)
                bb_max.x = max(bb_max.x, wc.x)
                bb_max.y = max(bb_max.y, wc.y)
                bb_max.z = max(bb_max.z, wc.z)
            eval_obj.to_mesh_clear()
            obj.select_set(False)

    out_glb = os.path.join(OUT_DIR, f"{stem}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=False,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=80,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=12,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=10,
        export_yup=True,
    )
    size_bytes = os.path.getsize(out_glb)
    budget = BUDGETS.get(stem, 2500)
    dims = bb_max - bb_min
    rec = {
        "name": stem,
        "glb": f"public/models/{stem}.glb",
        "meshes": mesh_names,
        "tris": total_tris,
        "budget_tris": budget,
        "within_budget": total_tris <= budget,
        "verts": total_verts,
        "size_kb": round(size_bytes / 1024.0, 2),
        "bbox_m": [round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)],
        "bbox_min_m": [round(bb_min.x, 3), round(bb_min.y, 3), round(bb_min.z, 3)],
        "bbox_max_m": [round(bb_max.x, 3), round(bb_max.y, 3), round(bb_max.z, 3)],
    }
    status = "OK" if rec["within_budget"] else "OVER_BUDGET"
    print(f"[EXPORT] {stem:22s} | {total_tris:4d}/{budget:4d} tris ({status:11s}) | {rec['size_kb']:6.1f} KB | bbox={rec['bbox_m']}")
    return rec


def main():
    blends = sorted(
        f for f in os.listdir(SRC_DIR)
        if f.endswith(".blend") and f != "materials_library.blend"
    )
    audit = []
    total_bytes = 0
    for f in blends:
        rec = inspect_and_export(os.path.join(SRC_DIR, f))
        audit.append(rec)
        total_bytes += int(rec["size_kb"] * 1024)

    summary = {
        "blender_version": bpy.app.version_string,
        "draco_level": 6,
        "model_count": len(audit),
        "total_glb_kb": round(total_bytes / 1024.0, 2),
        "total_glb_mb": round(total_bytes / (1024.0 * 1024.0), 3),
        "all_within_budget": all(r["within_budget"] for r in audit),
        "models": audit,
    }
    with open(AUDIT_PATH, "w", encoding="utf-8") as fp:
        json.dump(summary, fp, indent=2, ensure_ascii=False)
    print(f"\n[SUMMARY] {len(audit)} Draco GLBs exported | Total: {summary['total_glb_mb']} MB ({summary['total_glb_kb']} KB) | All within tri budget: {summary['all_within_budget']}")


if __name__ == "__main__":
    main()
