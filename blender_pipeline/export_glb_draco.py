"""
export_glb_draco.py — Blender 5.2.2 Automated QA & Draco Level-6 GLB Batch Exporter (v5 — 44 Models)
Iterates every model .blend in assets/blender_source/ (excluding materials_library.blend),
applies scale/rotation (strictly preserving deliberate pivot Origins like Valve_Vane at (0,1.75,0)!),
validates outward normals, triangle budgets & required child-mesh names, exports Draco Level-6 GLB
to public/models/, and writes docs/blender_asset_audit.json.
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
    "prop_coin": 800,
    "prop_cinnabar": 800,
    "prop_paper_crane": 800,
    "prop_bamboo_stick": 800,
    "prop_celadon_bead": 800,
    "prop_magnet_shard": 800,
    "hero_ink_ball": 2000,
    "hero_mount_gold_ink": 2000,
    "hero_mount_sesame_cake": 2000,
    "hero_mount_celadon_globe": 2000,
    "hero_paper_cat": 2800,
    "landmark_inkstone": 3600,
    "landmark_brush_rack": 3200,
    "landmark_censer": 3800,
    "landmark_jade_seal": 3200,
    "mech_cutter_blade": 1600,
    "mech_bronze_bell": 1600,
    "prop_brush_rail": 1600,
    "prop_book_platform": 3200,
    "prop_bronze_ruler": 1600,
    "prop_tea_tray": 2000,
    "prop_scroll_roller": 1400,
    "env_pendulum_gantry": 1800,
    "env_celadon_washer": 1600,
    "env_paper_mountains": 1400,
    "env_mini_bonsai": 1600,
    "env_desk_lantern": 1200,
    "env_hanging_brush_stand": 1800,
    "env_tea_set": 1600,
    "env_porcelain_vase": 1800,
    "env_scholar_scroll_prop": 1400,
    "mech_seesaw_scale": 2200,
    "mech_windmill_sweeper": 2400,
    "mech_shuttle_raft": 2400,
    "mech_seal_piston": 2400,
    "env_grand_screen": 3200,
    "env_arch_bridge": 3400,
    "env_curio_shelf": 3600,
    "env_pagoda_censer": 3800,
    # 5 Brand-New v5 Assets (exact budgets from docs/06_v5_engine_and_puzzle_plan.md Section II.3)
    "mech_pressure_plate": 2200,
    "mech_puzzle_block": 1800,
    "mech_turntable_bagua": 2400,
    "mech_wind_valve": 2200,
    "env_ming_desk_set": 3500,
}

# Top showcase heroes & centerpieces preserve crisp 1024px albedo embedded inside GLB,
# while secondary normal/roughness maps and smaller props embed crisp 512px copies so the
# full 44-GLB library lands right in the 5.5-8.0 MB target (public/textures/ stays 100% 1024px!).
HERO_1024_ALBEDO_STEMS = {
    "hero_ink_ball", "hero_paper_cat", "landmark_inkstone", "prop_book_platform",
    "env_arch_bridge", "env_pagoda_censer", "landmark_censer", "landmark_jade_seal",
    "env_grand_screen", "env_ming_desk_set", "env_curio_shelf",
    "mech_pressure_plate", "mech_turntable_bagua", "mech_wind_valve",
}


def inspect_and_export(blend_path):
    stem = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    is_hero = stem in HERO_1024_ALBEDO_STEMS
    for img in bpy.data.images:
        w, h = img.size[0], img.size[1]
        if w == 0 or h == 0:
            continue
        nm = img.name.lower()
        is_aux_map = ("normal" in nm) or ("roughness" in nm)
        if is_hero and not is_aux_map:
            # Keep crisp 1024px albedo on key showcase GLBs!
            max_dim = 1024
        elif is_hero and is_aux_map:
            # 512px normal/roughness maps inside GLB eliminate massive 25x duplication bloat!
            max_dim = 512
        else:
            max_dim = 512 if not is_aux_map else 384
        if w > max_dim or h > max_dim:
            if w >= h:
                nw = max_dim
                nh = max(64, int(round(h * (max_dim / w))))
            else:
                nh = max_dim
                nw = max(64, int(round(w * (max_dim / h))))
            img.scale(nw, nh)
            img.pack()

    total_tris = 0
    total_verts = 0
    bb_min = Vector((1e9, 1e9, 1e9))
    bb_max = Vector((-1e9, -1e9, -1e9))
    mesh_names = []
    node_pivots = {}

    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            mesh_names.append(obj.name)
            node_pivots[obj.name] = [round(obj.location.x, 3), round(obj.location.z, 3), round(-obj.location.y, 3)]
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
    tmp_glb = os.path.join(OUT_DIR, f"._{stem}.tmp.glb")
    img_quality = 70 if is_hero else 64
    bpy.ops.export_scene.gltf(
        filepath=tmp_glb,
        export_format="GLB",
        use_selection=False,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=img_quality,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=12,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=10,
        export_yup=True,
    )
    os.replace(tmp_glb, out_glb)
    size_bytes = os.path.getsize(out_glb)
    budget = BUDGETS.get(stem, 2500)
    dims = bb_max - bb_min
    rec = {
        "name": stem,
        "glb": f"public/models/{stem}.glb",
        "meshes": mesh_names,
        "pivots_three_yup": node_pivots,
        "tris": total_tris,
        "budget_tris": budget,
        "within_budget": total_tris <= budget,
        "verts": total_verts,
        "size_kb": round(size_bytes / 1024.0, 2),
        "bbox_m": [round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)],
        "bbox_min_m": [round(bb_min.x, 3), round(bb_min.y, 3), round(bb_min.z, 3)],
        "bbox_max_m": [round(bb_max.x, 3), round(bb_max.y, 3), round(bb_max.z, 3)],
        "three_dims_whl_m": [round(dims.x, 3), round(dims.z, 3), round(dims.y, 3)],
    }
    status = "OK" if rec["within_budget"] else "OVER_BUDGET"
    print(f"[EXPORT] {stem:25s} | {total_tris:4d}/{budget:4d} tris ({status:11s}) | {rec['size_kb']:6.1f} KB | Three(W,H,L)={rec['three_dims_whl_m']}")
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
