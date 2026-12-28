"""
setup_palette.py — Blender 5.2.2 Unified Shared Material Library
Creates assets/blender_source/materials_library.blend containing all 14 Song-Ming
scholar's desk Principled BSDF materials linked to our 512px seamless textures.
"""
import os
import bpy

ROOT = r"D:\Inkroll_Desk"
TEX_DIR = os.path.join(ROOT, "public", "textures")
OUT_BLEND = os.path.join(ROOT, "assets", "blender_source", "materials_library.blend")
os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)


def srgb_to_linear(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = [int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4)]
    def conv(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(r), conv(g), conv(b), 1.0)


def load_tex(filename, colorspace="sRGB"):
    path = os.path.join(TEX_DIR, filename)
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_mat(
    name,
    base_hex,
    roughness=0.5,
    metallic=0.0,
    coat=0.0,
    coat_rough=0.15,
    sheen=0.0,
    subsurface=0.0,
    emission_hex=None,
    emission_strength=0.0,
    albedo_file=None,
    normal_file=None,
    normal_strength=0.6,
    tint_mix=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (180, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    base_col = srgb_to_linear(base_hex)
    bsdf.inputs["Base Color"].default_value = base_col
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = coat_rough
    bsdf.inputs["Sheen Weight"].default_value = sheen
    bsdf.inputs["Subsurface Weight"].default_value = subsurface
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    if albedo_file and os.path.exists(os.path.join(TEX_DIR, albedo_file)):
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.location = (-360, 180)
        tex.image = load_tex(albedo_file, "sRGB")
        if tint_mix > 0.0:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.location = (-80, 180)
            mix.inputs["Factor"].default_value = tint_mix
            mix.inputs["B"].default_value = base_col
            nt.links.new(tex.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        else:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    if normal_file and os.path.exists(os.path.join(TEX_DIR, normal_file)):
        ntex = nt.nodes.new("ShaderNodeTexImage")
        ntex.location = (-360, -160)
        ntex.image = load_tex(normal_file, "Non-Color")
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-80, -160)
        nmap.inputs["Strength"].default_value = normal_strength
        nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    mat.use_fake_user = True
    return mat


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # 14 unified Song-Ming scholar desk materials
    make_mat("Mat_HualiWood", "#5A3A28", roughness=0.44, coat=0.14, coat_rough=0.22,
             albedo_file="wood_huali_albedo.jpg", normal_file="wood_huali_normal.jpg", normal_strength=0.45)
    make_mat("Mat_Rosewood", "#3D1F18", roughness=0.30, coat=0.28, coat_rough=0.16,
             albedo_file="wood_huali_albedo.jpg", normal_file="wood_huali_normal.jpg", normal_strength=0.35, tint_mix=0.65)
    make_mat("Mat_XuanPaper", "#F2EAD8", roughness=0.84, sheen=0.25,
             albedo_file="xuan_paper_albedo.jpg", normal_file="xuan_paper_normal.jpg", normal_strength=0.30)
    make_mat("Mat_InkWet", "#1A1B1E", roughness=0.20, coat=0.72, coat_rough=0.12,
             albedo_file="ink_wet_albedo.jpg", normal_file="ink_wet_normal.jpg", normal_strength=0.55)
    make_mat("Mat_Cinnabar", "#C83E2B", roughness=0.52, coat=0.12, sheen=0.18, subsurface=0.08)
    make_mat("Mat_AncientBronze", "#8C7042", roughness=0.36, metallic=0.84, coat=0.08)
    make_mat("Mat_BronzeDark", "#584830", roughness=0.48, metallic=0.76)
    make_mat("Mat_Celadon", "#8FAEB2", roughness=0.16, coat=0.82, coat_rough=0.08,
             albedo_file="celadon_crackle_albedo.jpg", normal_file="celadon_crackle_normal.jpg", normal_strength=0.40)
    make_mat("Mat_Bamboo", "#78926E", roughness=0.48, coat=0.10, sheen=0.08)
    make_mat("Mat_BambooGold", "#BFA46A", roughness=0.44, coat=0.12)
    make_mat("Mat_WhiteJade", "#E8F1EB", roughness=0.17, coat=0.55, coat_rough=0.10, subsurface=0.22,
             emission_hex="#EBF5EE", emission_strength=0.06)
    make_mat("Mat_SteelBlade", "#C6CED6", roughness=0.18, metallic=0.95)
    make_mat("Mat_Lodestone", "#2C3546", roughness=0.52, metallic=0.48,
             emission_hex="#4C82C4", emission_strength=0.18)
    make_mat("Mat_InkStone", "#2B2A31", roughness=0.48, coat=0.10)
    make_mat("Mat_IndigoCloth", "#314866", roughness=0.82, sheen=0.35)
    make_mat("Mat_InkEye", "#121215", roughness=0.15, coat=0.60)
    make_mat("Mat_GoldEmber", "#F4B452", roughness=0.30, emission_hex="#FFB954", emission_strength=2.2)

    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"[PALETTE] Saved shared material library: {OUT_BLEND} ({len(bpy.data.materials)} materials)")


if __name__ == "__main__":
    main()
