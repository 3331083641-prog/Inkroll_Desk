"""
setup_palette.py — Blender 5.2.2 Unified Museum-Grade Song-Ming Material Library (v5)
Creates assets/blender_source/materials_library.blend containing calibrated Song-Ming
Principled BSDF materials wired to our crisp 1024px seamless Albedo + Normal + Roughness
textures, with physical Coat Weight (clearcoat) on lacquer wood, wet ink, celadon glaze & jade.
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
    coat_rough=0.14,
    sheen=0.0,
    subsurface=0.0,
    alpha=1.0,
    emission_hex=None,
    emission_strength=0.0,
    albedo_file=None,
    normal_file=None,
    normal_strength=0.6,
    roughness_file=None,
    tint_mix=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    if alpha < 0.999:
        mat.surface_render_method = "BLENDED"
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (560, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (200, 0)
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
        tex.location = (-380, 220)
        tex.image = load_tex(albedo_file, "sRGB")
        if tint_mix > 0.0:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.location = (-80, 220)
            mix.inputs["Factor"].default_value = tint_mix
            mix.inputs["B"].default_value = base_col
            nt.links.new(tex.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        else:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    if roughness_file and os.path.exists(os.path.join(TEX_DIR, roughness_file)):
        rtex = nt.nodes.new("ShaderNodeTexImage")
        rtex.location = (-380, -10)
        rtex.image = load_tex(roughness_file, "Non-Color")
        nt.links.new(rtex.outputs["Color"], bsdf.inputs["Roughness"])

    if normal_file and os.path.exists(os.path.join(TEX_DIR, normal_file)):
        ntex = nt.nodes.new("ShaderNodeTexImage")
        ntex.location = (-380, -240)
        ntex.image = load_tex(normal_file, "Non-Color")
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-80, -240)
        nmap.inputs["Strength"].default_value = normal_strength
        nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    mat.use_fake_user = True
    return mat


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # 1. Warm Aged Huali & Deep Ming Zitan Rosewood (with clearcoat lacquer & pore roughness!)
    make_mat("Mat_HualiWood", "#6C3E22", roughness=0.38, coat=0.28, coat_rough=0.18,
             albedo_file="wood_huali_albedo.jpg", normal_file="wood_huali_normal.jpg", normal_strength=0.52,
             roughness_file="wood_huali_roughness.jpg")
    make_mat("Mat_Rosewood", "#442214", roughness=0.30, coat=0.40, coat_rough=0.14,
             albedo_file="wood_huali_albedo.jpg", normal_file="wood_huali_normal.jpg", normal_strength=0.42,
             roughness_file="wood_huali_roughness.jpg", tint_mix=0.58)
    make_mat("Mat_CarvedLattice", "#4B2618", roughness=0.32, coat=0.35, coat_rough=0.16,
             albedo_file="song_lattice_albedo.jpg", normal_file="song_lattice_normal.jpg", normal_strength=0.48)

    # 2. Museum Origami Xuan Paper, Handscroll Painting & Silk Screen
    make_mat("Mat_XuanPaper", "#F2ECE0", roughness=0.84, sheen=0.26,
             albedo_file="xuan_paper_albedo.jpg", normal_file="xuan_paper_normal.jpg", normal_strength=0.26)
    make_mat("Mat_PaperOrigami", "#F5F0E4", roughness=0.80, sheen=0.34,
             albedo_file="xuan_paper_albedo.jpg", normal_file="xuan_paper_normal.jpg", normal_strength=0.18)
    make_mat("Mat_BookTitleSlip", "#F6F0E0", roughness=0.86, sheen=0.20,
             normal_file="xuan_paper_normal.jpg", normal_strength=0.18)
    make_mat("Mat_ScrollPainting", "#EFE6D2", roughness=0.82, sheen=0.24,
             albedo_file="scroll_landscape_albedo.jpg", normal_file="xuan_paper_normal.jpg", normal_strength=0.24)
    make_mat("Mat_ScreenLandscape", "#DFCFAF", roughness=0.74, sheen=0.38,
             albedo_file="screen_landscape_silk.jpg", normal_file="xuan_paper_normal.jpg", normal_strength=0.20)
    make_mat("Mat_PaperKraft", "#9D7648", roughness=0.84, sheen=0.20,
             normal_file="xuan_paper_normal.jpg", normal_strength=0.24)
    # Subtle warm shadow-ivory inner paper fold for origami cat ears (matches v4_title_keyart_ref!)
    make_mat("Mat_CatInnerEar", "#DDD1BC", roughness=0.86, sheen=0.20,
             normal_file="xuan_paper_normal.jpg", normal_strength=0.20)

    # 3. Hand-Kneaded Glossy Wet Pine-Soot Ink & Duan Inkstone Slate
    make_mat("Mat_InkWet", "#141518", roughness=0.11, coat=0.96, coat_rough=0.05,
             albedo_file="ink_wet_albedo.jpg", normal_file="ink_wet_normal.jpg", normal_strength=0.58)
    make_mat("Mat_InkStone", "#242429", roughness=0.44, coat=0.18, coat_rough=0.24,
             normal_file="ink_wet_normal.jpg", normal_strength=0.28)
    make_mat("Mat_GraniteDark", "#2A2B30", roughness=0.56, coat=0.10, coat_rough=0.32,
             normal_file="bronze_patina_normal.jpg", normal_strength=0.38)
    make_mat("Mat_InkEye", "#111114", roughness=0.18, coat=0.55)

    # 4. Deep Antique Ming Cinnabar Lacquer & Crimson Silk (#B92A22 rich Museum Red, ZERO white-sheen pink washout!)
    make_mat("Mat_Cinnabar", "#9C1612", roughness=0.40, coat=0.14, coat_rough=0.22, sheen=0.0, subsurface=0.0)
    make_mat("Mat_LacquerFiligree", "#8B1914", roughness=0.26, coat=0.52, coat_rough=0.12, metallic=0.05,
             albedo_file="lacquer_filigree_albedo.jpg", normal_file="lacquer_filigree_normal.jpg", normal_strength=0.32)
    make_mat("Mat_PlumBlossom", "#9E221D", roughness=0.52, sheen=0.0, subsurface=0.0)

    # 5. Patinated Embossed Antique Bronze, Burnished Brass & Aged Verdigris
    make_mat("Mat_AncientBronze", "#8B7244", roughness=0.34, metallic=0.86, coat=0.14, coat_rough=0.22,
             albedo_file="bronze_patina_albedo.jpg", normal_file="bronze_patina_normal.jpg", normal_strength=0.48)
    make_mat("Mat_BronzeDark", "#463923", roughness=0.40, metallic=0.82, coat=0.12, coat_rough=0.24,
             albedo_file="bronze_patina_albedo.jpg", normal_file="bronze_patina_normal.jpg", normal_strength=0.56, tint_mix=0.62)
    make_mat("Mat_BronzePatina", "#3C5649", roughness=0.56, metallic=0.40,
             albedo_file="bronze_patina_albedo.jpg", normal_file="bronze_patina_normal.jpg", normal_strength=0.50, tint_mix=0.68)
    make_mat("Mat_SteelBlade", "#CBD4DC", roughness=0.16, metallic=0.95)

    # 6. Authentic Ru-Ware Celadon Glaze & Veined Mutton-Fat White Nephrite Jade
    make_mat("Mat_Celadon", "#87A098", roughness=0.12, coat=0.92, coat_rough=0.05,
             albedo_file="celadon_crackle_albedo.jpg", normal_file="celadon_crackle_normal.jpg", normal_strength=0.36)
    make_mat("Mat_WhiteJade", "#EAE4D6", roughness=0.16, coat=0.70, coat_rough=0.08, subsurface=0.28,
             albedo_file="jade_vein_albedo.jpg", emission_hex="#EFECE2", emission_strength=0.012)
    make_mat("Mat_CyanJade", "#4E786E", roughness=0.22, coat=0.56, coat_rough=0.10, subsurface=0.20,
             albedo_file="jade_vein_albedo.jpg", tint_mix=0.68)
    make_mat("Mat_JadeGlow", "#7BE4BE", roughness=0.14, coat=0.82, coat_rough=0.06,
             emission_hex="#68E6B8", emission_strength=1.85)

    # 7. Scholar Bamboo, Black Pine Foliage, Zisha Clay, Indigo Books & Silk Brocade
    make_mat("Mat_Bamboo", "#6C7D52", roughness=0.46, coat=0.16, sheen=0.08)
    make_mat("Mat_BambooGold", "#A9925A", roughness=0.40, coat=0.18,
             albedo_file="bamboo_mat_albedo.jpg", normal_file="bamboo_mat_normal.jpg", normal_strength=0.30, tint_mix=0.35)
    make_mat("Mat_FoliagePine", "#354F32", roughness=0.72, sheen=0.16)
    make_mat("Mat_ZishaClay", "#543127", roughness=0.64, coat=0.08)
    make_mat("Mat_IndigoCloth", "#2B3D56", roughness=0.82, sheen=0.36,
             normal_file="xuan_paper_normal.jpg", normal_strength=0.34)
    make_mat("Mat_SilkBrocade", "#738B8A", roughness=0.58, sheen=0.46, coat=0.10)

    # 8. Lodestone, Embers, Warm Lantern Glow & Ink Water
    make_mat("Mat_Lodestone", "#272F3D", roughness=0.48, metallic=0.54)
    make_mat("Mat_LodestoneVein", "#529CE8", roughness=0.22, metallic=0.30,
             emission_hex="#4692F2", emission_strength=1.45)
    make_mat("Mat_EmberCore", "#F6A038", roughness=0.26, emission_hex="#FF8A2B", emission_strength=2.4)
    make_mat("Mat_GoldEmber", "#F2A942", roughness=0.26, emission_hex="#FFAE3D", emission_strength=2.3)
    make_mat("Mat_LanternGlow", "#FFF0C8", roughness=0.45, emission_hex="#FFC66B", emission_strength=2.2)
    make_mat("Mat_WaterInk", "#4E6669", roughness=0.07, coat=0.95, alpha=0.84)

    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"[PALETTE v5] Saved shared material library: {OUT_BLEND} ({len(bpy.data.materials)} materials)")


if __name__ == "__main__":
    main()
