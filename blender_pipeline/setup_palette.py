"""
setup_palette.py — Blender 5.2.2 Unified Shared Material Library (v2 Deep Polish)
Creates assets/blender_source/materials_library.blend containing 24 Song-Ming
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
    alpha=1.0,
    emission_hex=None,
    emission_strength=0.0,
    albedo_file=None,
    normal_file=None,
    normal_strength=0.6,
    tint_mix=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    if alpha < 0.999:
        mat.surface_render_method = "BLENDED"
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
    bsdf.inputs["Alpha"].default_value = alpha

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

    # Core wood, Xuan paper, wet ink, cinnabar, bronze, celadon, bamboo, jade
    make_mat("Mat_HualiWood", "#6A442E", roughness=0.40, coat=0.18, coat_rough=0.20,
             albedo_file="wood_huali_albedo.jpg", normal_file="wood_huali_normal.jpg", normal_strength=0.45)
    make_mat("Mat_Rosewood", "#3D1F18", roughness=0.28, coat=0.34, coat_rough=0.14,
             albedo_file="wood_huali_albedo.jpg", normal_file="wood_huali_normal.jpg", normal_strength=0.32, tint_mix=0.68)
    make_mat("Mat_XuanPaper", "#F4ECD8", roughness=0.82, sheen=0.28,
             albedo_file="xuan_paper_albedo.jpg", normal_file="xuan_paper_normal.jpg", normal_strength=0.30)
    make_mat("Mat_ScrollPainting", "#F3EAD7", roughness=0.80, sheen=0.26,
             albedo_file="scroll_landscape_albedo.jpg", normal_file="xuan_paper_normal.jpg", normal_strength=0.28)
    make_mat("Mat_PaperKraft", "#B38A58", roughness=0.84, sheen=0.22)
    make_mat("Mat_PlumBlossom", "#D84A44", roughness=0.58, sheen=0.30, subsurface=0.14)
    make_mat("Mat_CatInnerEar", "#E39B88", roughness=0.78, sheen=0.25)
    make_mat("Mat_InkWet", "#18191D", roughness=0.14, coat=0.88, coat_rough=0.08,
             albedo_file="ink_wet_albedo.jpg", normal_file="ink_wet_normal.jpg", normal_strength=0.50)
    make_mat("Mat_Cinnabar", "#CC3D29", roughness=0.46, coat=0.16, sheen=0.18, subsurface=0.10)
    make_mat("Mat_AncientBronze", "#B38E50", roughness=0.30, metallic=0.86, coat=0.12)
    make_mat("Mat_BronzeDark", "#5E4B2F", roughness=0.46, metallic=0.74)
    make_mat("Mat_BronzePatina", "#567568", roughness=0.58, metallic=0.42)
    make_mat("Mat_Celadon", "#93B5B9", roughness=0.14, coat=0.86, coat_rough=0.06,
             albedo_file="celadon_crackle_albedo.jpg", normal_file="celadon_crackle_normal.jpg", normal_strength=0.38)
    make_mat("Mat_Bamboo", "#73946B", roughness=0.44, coat=0.14, sheen=0.08)
    make_mat("Mat_BambooGold", "#C8AB6E", roughness=0.40, coat=0.16)
    make_mat("Mat_FoliagePine", "#4D6F4B", roughness=0.68, sheen=0.18)
    make_mat("Mat_ZishaClay", "#683C31", roughness=0.62, coat=0.08)
    make_mat("Mat_WhiteJade", "#E4EEE7", roughness=0.18, coat=0.58, coat_rough=0.10, subsurface=0.26,
             emission_hex="#EBF5EE", emission_strength=0.015)
    make_mat("Mat_CyanJade", "#538B7E", roughness=0.24, coat=0.48, subsurface=0.20)
    make_mat("Mat_SteelBlade", "#D4DCE4", roughness=0.15, metallic=0.95)
    make_mat("Mat_Lodestone", "#2B3445", roughness=0.48, metallic=0.52)
    make_mat("Mat_LodestoneVein", "#5DA8F0", roughness=0.22, metallic=0.30,
             emission_hex="#4D9BFF", emission_strength=1.45)
    make_mat("Mat_InkStone", "#32303A", roughness=0.42, coat=0.16)
    make_mat("Mat_IndigoCloth", "#2F4768", roughness=0.80, sheen=0.38)
    make_mat("Mat_SilkBrocade", "#7D9EA2", roughness=0.56, sheen=0.48, coat=0.10)
    make_mat("Mat_InkEye", "#111114", roughness=0.12, coat=0.72)
    make_mat("Mat_GoldEmber", "#F7B955", roughness=0.28, emission_hex="#FFB84D", emission_strength=2.6)
    make_mat("Mat_LanternGlow", "#FFF1D0", roughness=0.45, emission_hex="#FFC978", emission_strength=2.1)
    make_mat("Mat_WaterInk", "#5F7A7E", roughness=0.08, coat=0.95, alpha=0.84)

    # v4 Song-Ming Artisanal Materials (carved lattice rosewood, gold-filigree vermilion lacquer, silk screen painting)
    make_mat("Mat_CarvedLattice", "#46231A", roughness=0.32, coat=0.30, coat_rough=0.16,
             albedo_file="song_lattice_albedo.jpg", normal_file="song_lattice_normal.jpg", normal_strength=0.52)
    make_mat("Mat_LacquerFiligree", "#C53A26", roughness=0.30, coat=0.42, coat_rough=0.12, metallic=0.14,
             albedo_file="lacquer_filigree_albedo.jpg", normal_file="lacquer_filigree_normal.jpg", normal_strength=0.45)
    make_mat("Mat_ScreenLandscape", "#EBDDC0", roughness=0.72, sheen=0.42,
             albedo_file="screen_landscape_silk.jpg", normal_file="xuan_paper_normal.jpg", normal_strength=0.20)

    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"[PALETTE v4] Saved shared material library: {OUT_BLEND} ({len(bpy.data.materials)} materials)")


if __name__ == "__main__":
    main()
