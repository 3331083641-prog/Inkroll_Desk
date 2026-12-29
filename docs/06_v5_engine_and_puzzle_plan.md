# 《滚墨惊案》（Inkroll Desk）v5 渲染引擎升级、高工艺建模 PBR 规格与 20+ 益智机关全关卡蓝图

> 文档路径：`D:\Inkroll_Desk\docs\06_v5_engine_and_puzzle_plan.md`  
> 编写角色：Cleanup & Technical Research Architect (`@cleanup-research`)  
> 适用范围：同步指导 `@sculptor`（1024px PBR 贴图 + 全线精模雕琢 + 5 件 v5 新资产）、`@render-physics`（开源 WebGL 后处理/AO/Bloom/CSM 渲染管线 + 5 大益智机制 + 大书房建筑升级 + 回归锚点）与 `@puzzle-levels`（三关严格 ≥20 道多变益智立体关卡 20 / 21 / 23 + `audit_levels_v5.mjs` 零穿模/零卡死审计）。  
> 关联基准视觉参考图（已保留无损 `.png`，移除冗余 `.jpg` 副本）：
> - [v4_grand_study_diorama.png](file:///D:/Inkroll_Desk/assets/concept_art/v4_grand_study_diorama.png)（宏大宋明书房暖阳微缩立体场景 & 实木地板/桌椅/古籍堆/香塔工艺标杆）
> - [v4_title_keyart_ref.png](file:///D:/Inkroll_Desk/assets/concept_art/v4_title_keyart_ref.png)（折纸小狸奴锐利水晶切面、手揉高光生墨团、浮雕端砚、雕栏拱桥、暖窗光束标杆）
> - [v4_ballance_obstacles_ortho.png](file:///D:/Inkroll_Desk/assets/concept_art/v4_ballance_obstacles_ortho.png)（机关结构三视图参考）

---

## 一、开源 GitHub WebGL 渲染升级调研与三引擎选型复核（供 `@render-physics`）

### 1. 为什么坚持升级 `Vite 6 + Three.js r175 + Rapier WASM`，而非迁移 PlayCanvas / Babylon.js？

针对百度 S5 竞赛 H5 交付包硬红线（全相对路径、零外网 CDN、目标 ZIP `≤ 18 MB`，当前 v4 仅 `4.00 MB`），我们对三大免费开源 WebGL 3D 方案进行复核对比：

| 对比维度 | **Three.js r175 + 开源后处理套件（推荐定案）** | PlayCanvas Engine（MIT） | Babylon.js + Havok（Apache-2.0） |
| :--- | :--- | :--- | :--- |
| **核心引擎 Gzip 体积** | ~160–200 KB（核心）+ **~136 KB 增量后处理** | ~250–350 KB（核心）/ ~600–800 KB（全特性） | ~350–500 KB+（核心）/ 1.5–3.0 MB（全量+Havok） |
| **实时复合刚体子 Collider 焊接** | 已通过 **4/4 60Hz Rapier 回归（0 泄漏）**，零迁移风险 | 需彻底重写为 Ammo.js，复合刚体内存与稳定性弱于 Rapier | 需全盘重写 3,000+ 行物理/机制/React 状态桥 |
| **真实微缩 SSAO / Bloom / CSM 生态** | **`pmndrs/postprocessing` + `N8python/n8ao` + 官方 `CSM`/`RoomEnvironment`**，开箱即用 | SSAO 需手写自定义渲染管线，社区插件远少于 Three.js | 内置 `SSAO2RenderingPipeline` 重且与移动端 WebGL2 易掉帧 |
| **v5 最终 S5 ZIP 预估体积** | **~8.5 – 11.5 MB**（含 44 件高精 GLB + 1024px PBR + BGM，稳低于 18 MB） | ~10 – 13 MB（重工期极高） | ~13 – 17 MB（首屏解析耗时显著增加） |

**结论**：保持现有 Three.js r175 + Rapier WASM 核心，仅引入 **~136 KB gzipped** 的免费开源渲染升级库即可将画面从“基础单光塑料感”跃升至“暖阳定格微缩博物馆 Diorama 级”，同时零风险守护 60 FPS 与 `< 18 MB` 交付红线。

---

### 2. 四大 GitHub 开源渲染库逐项实测评估与精确接入方案

| 开源仓库 / NPM 包 | 体积（Min / Gzip） | Three.js `0.175.0` 兼容性 | 推荐结论与关键工程避坑 |
| :--- | :---: | :---: | :--- |
| **`pmndrs/postprocessing`** (`postprocessing`) | ~110 KB / **~31.9 KB** | **原生完美兼容** | **【必装】** 自动将 `BloomEffect`、`VignetteEffect`、`ToneMappingEffect`、`SMAAEffect` **合并为单个 `EffectPass` 全屏着色器**，显著少于 Three 原生多 Pass 的显存带宽消耗，稳守 60 FPS！ |
| **`N8python/n8ao`** (`n8ao`) | ~227 KB / **~104.2 KB**（0 依赖） | **完全兼容 r161–r175** | **【强烈推荐】** 专攻定格微缩立体感的灵魂利器！提供 `N8AOPostPass` 直插 `pmndrs/postprocessing` 的 `EffectComposer`，支持 **`halfRes: true`**（深度感知上采样，提速 2×–4× 且无边缘溢色黑晕）与**暖褐色着墨 AO (`color: 0x2d1a0e`)**，瞬间赋予古籍堆、红木榫卯、端砚凹槽、折纸猫折面真实接触阴影！ |
| **Three.js 官方内置 `CSM`** (`three/examples/jsm/csm/CSM.js`) | **0 KB 额外包**（已在 `node_modules/three` 本地核实存在） | **官方同版本 r175 原生匹配** | **【重要避坑】严禁安装旧第三方 npm 包 `three-csm`**（与 r170+ 材质着色器分块冲突会编译报错）。直接引入 `three/examples/jsm/csm/CSM.js` 做 3 级级联阴影（覆盖 `0–18m / 18–48m / 48–105m`），或采用跟随主球的紧缩高精定向阴影视锥（`2048×2048, d=24m, normalBias=0.025`）。若启用 `CSM`，须对所有 GLB/赛道/AI 材质统一调用 `csm.setupMaterial(mat)`。 |
| **`gkjohnson/three-mesh-bvh`** (`three-mesh-bvh`) | ~40 KB / ~12 KB | 兼容 r175 | **【按需免装】** 本项目物理碰撞 100% 走 Rust Rapier WASM（已内置高速 BVH），主渲染循环无高面数 JS 射线拾取瓶颈，v5 **免装**以精简首包体积。 |
| **Three.js 内置 `RoomEnvironment` + `MeshPhysicalMaterial`** | **0 KB 额外包** | 官方原生 r175 | **【必用零成本质变】** 升级 GLB 材质为 `MeshPhysicalMaterial` 开启清漆 `clearcoat`、宣纸柔绒 `sheen` 与 `anisotropy = 8`，叠加暖窗书房 PMREM 环境光，彻底消除塑料平光感！ |

---

### 3. `src/core/RenderPipeline.ts` 精确渲染参数规范（直接对标 `v4_grand_study_diorama.png` & `v4_title_keyart_ref.png`）

1. **安装命令**（由 `@render-physics` 执行，总新增 JS 仅 `~136 KB gzipped`）：
   ```bash
   npm install postprocessing n8ao
   ```
2. **Renderer 与 HDR 管线黄金配置**：
   - `WebGLRenderer`: `{ antialias: false, powerPreference: 'high-performance', stencil: false, depth: true }`（硬件 MSAA 与深度缓冲 AO 冲突，抗锯齿统一交由末尾 `SMAAEffect`！）
   - `renderer.outputColorSpace = THREE.SRGBColorSpace`
   - `renderer.toneMapping = THREE.NoToneMapping`（启用后处理时**必须关闭**原生 toneMapping，防止与 `ToneMappingEffect` 叠加发灰；若触发 WebGL 降级回退直出，再恢复 `THREE.ACESFilmicToneMapping`！）
   - `renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))`（移动端高分屏建议钳制 `<= 1.75` 保 60 FPS）
   - `EffectComposer`: `new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType })`
3. **Pass 顺序与精确参数**：
   - **Pass 1 · `RenderPass(scene, camera)`**（`N8AOPostPass` 依赖前置 `RenderPass`！）
   - **Pass 2 · `N8AOPostPass(scene, camera, width, height)`**：
     - `configuration.halfRes = true`（强推！保证 60 FPS 且保留锐利微缩缝隙阴影）
     - `configuration.screenSpaceRadius = false`（世界单位米制，近远缩放稳定）
     - `configuration.aoRadius = 1.15`（精准覆盖 0.5m 墨团底脚、书堆层隙与桌面家具脚）
     - `configuration.distanceFalloff = 0.92`
     - `configuration.intensity = 2.35`
     - `configuration.aoSamples = 12`、`configuration.denoiseSamples = 6`
     - `configuration.color = new THREE.Color(0x2d1a0e)`（**核心秘诀**：暖胡桃焦糖暗部，匹配参考图暖调微缩感，绝不发黑显脏！）
     - `configuration.gammaCorrection = false`（**必须设为 `false`**，由 Pass 3 统一输出！）
   - **Pass 3 · 单一合并 `EffectPass(camera, bloomEffect, vignetteEffect, toneMappingEffect, smaaEffect)`**：
     - **`BloomEffect`**：`mipmapBlur: true, luminanceThreshold: 0.92, luminanceSmoothing: 0.22, intensity: 0.28, radius: 0.62`（仅让 `emissiveIntensity >= 1.35` 的案头灯笼、香塔炭火、玉环压板、暖阳窗格与玉玺光晕轻柔泛光，绝不过曝宣纸赛道！）
     - **`VignetteEffect`**：`offset: 0.34, darkness: 0.32`（轻度电影暗角，聚焦中心滚球与书案）
     - **`ToneMappingEffect`**：`mode: ToneMappingMode.AGX`（高光暖金保色远优于传统 ACES，避免暖灯笼泛白！）
     - **`SMAAEffect`**：`preset: SMAAPreset.MEDIUM`（折纸猫锐棱与竹栏杆零锯齿）
4. **优雅降级与安全网**：
   - 初始化 `EffectComposer` / `N8AOPostPass` 全程包裹 `try/catch`；支持在 `RenderPipeline.ts` 自动监测若 WebGL2 浮点帧缓冲不可用或离屏文物海报拍照（`posterGenerator` 仍独立直出，不受主 composer 干扰！）时无缝切换原生 `renderer.render(scene, camera)`，确保 `0` 控制台报错！
5. **GLB 加载后 PBR 自动增强钩子（`enhancePBRMaterials`）**：
   - 遍历全部纹理统一设置 `tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())`；
   - 按材质名自动升级为 `THREE.MeshPhysicalMaterial`（保留原有 `map / normalMap / roughnessMap / color / emissive`）：
     - `Mat_InkWet`：`clearcoat: 1.0, clearcoatRoughness: 0.08, roughness: 0.14, envMapIntensity: 1.55`
     - `Mat_HualiWood / Mat_Rosewood`：`clearcoat: 0.48, clearcoatRoughness: 0.24, roughness: 0.34, envMapIntensity: 1.05`
     - `Mat_Celadon / Mat_WhiteJade`：`clearcoat: 0.85, clearcoatRoughness: 0.12, sheen: 0.22, envMapIntensity: 1.30`
     - `Mat_XuanPaper / Mat_PaperOrigami`：`sheen: 0.42, sheenRoughness: 0.78, sheenColor: new THREE.Color(0xfff4df), roughness: 0.84`
     - `Mat_LanternGlow / Mat_EmberCore / Mat_JadeGlow`：`emissiveIntensity: 1.85`（精确越过 `0.92` Bloom 阈值发光！）
6. **大书房场景升级包络与地面美学修复（`GameEngine.ts`）**：
   - **修复现有视觉最大短板**：当前 `11_v4_title_minimal.png` / `13_v4_ballance_mechanisms.png` 中高亮度浅黄竹席铺满全屏（`66×198m`），视觉嘈杂且弱化红木质感！v5 改为 **深沉温润明式拼木实木地板（`wood_floor_albedo/normal.jpg`）铺满大厅基底（`300m × 340m`, `Y = -9.6m`）**，仅在两侧书房桌椅区铺设雅致窄幅竹席地毯（与 `v4_grand_study_diorama.png` 一致！）；
   - **扩展三关全覆盖净空廊道**：主可玩安全域扩大至 **`X ∈ [-46, +46]`、`Z ∈ [+18, -245]`、`floor Y = -9.6m`**（默认 `fallY = -8.2m`），严禁任何低高度侧翼板侵入 `X ∈ [-42, +42]`！两侧外围 `|X| = 48~54m` 及远端 `Z = -256m` 沿全长布置窗格墙 + 暖金体积光束、四扇大屏风、多宝格博古架、香塔与新资产 **`env_ming_desk_set.glb`**（明式官帽椅与抽屉案桌组合）。

---

## 二、视觉差距逐项诊断 & v5 高工艺建模与 1024px PBR 规格书（供 `@sculptor`）

### 1. 现状实机/预览模型 vs 参考概念图（`v4_grand_study_diorama.png` / `v4_title_keyart_ref.png`）7 大差距诊断

通过逐帧比对当前实机截图（`11_v4_title_minimal.png`、`13_v4_ballance_mechanisms.png`、`v4_textured_preview.png`）与两张核心目标参考图，定位出 7 项必须在本轮攻克的工艺差距：

| 资产 / 维度 | 当前 v4 实机短板 | 参考图目标工艺水准 | v5 精雕重构指令 |
| :--- | :--- | :--- | :--- |
| **1. `hero_paper_cat.glb`（纸艺小狸奴）** | 躯干偏圆坨、贴黑豆圆眼、红巾呈厚重粉红条块，缺少折纸棱角高级感 | `v4_title_keyart_ref.png`：**博物馆级低多边形锐利折纸猫**！纯净微暖宣纸多面体菱形折面、深邃凹耳、修长优雅迈步前肢、飘逸深朱红丝绸双尾围巾 | 全面重构为锐利切面折纸拓扑（`Auto Smooth / Split Sharp Edges` 保留 crisp facet 棱光），微抬左前爪姿态，深朱砂（`#B92A22`）丝巾带自然风浪褶皱；**严格保留 `Cat_Body / Head / Tail / Scarf / ArmL / ArmR / FootL / FootR` 节点名与足底 Origin `Y=0`**（`≤ 2,800 tris`）。 |
| **2. `hero_ink_ball.glb`（生松烟墨团）** | 仅 320 三角面，边缘呈生硬多边形球且表面缺少手工揉捏微凹凸 | `v4_title_keyart_ref.png`：手工揉捏微锤纹、丰润湿黑大漆高光球体 | 升至 `1,600–2,000 tris`（高细分柔顺球体 + 微幅有机手捏高低起伏，半径严格保持 `R=0.50m`），配 `1024px ink_wet_normal.jpg` + `Coat Weight = 1.0`。 |
| **3. `landmark_inkstone.glb`（端砚起点）** | 实机 `11` 中砚台顶面像一块平灰板，缺少雕刻与墨池层次 | `v4_title_keyart_ref.png`：砚额精雕宋代卷云蟠龙浮雕、多层线脚收边、深凹镜面湿墨池与墨晕反光 | 在砚首增加立体卷云浮雕檐带、内斜凹墨堂、亮漆水墨液面（`Mat_InkWet`）与细刻花梨承托底框（`≤ 3,600 tris`）。 |
| **4. `prop_book_platform.glb`（线装古籍高台）** | 块体偏整体化，书脊层次与宣纸页缘颗粒感偏弱 | `v4_grand_study_diorama.png`：**8~10 册独立叠放微错位线装书**，靛蓝布面、乳白分层书页、白色竖排书名题签 (`题签`)、四眼白丝装订线！ | 拆分为 8 册独立倒角微旋（`±2°–5°`）叠放册体，逐册雕出内凹书口、乳白页纹、白色竖签与丝线装订孔；严守顶面碰撞包络平整可滚（`≤ 3,200 tris`）。 |
| **5. `env_arch_bridge.glb`（花梨雕栏拱桥）** | 桥面偏平、望柱栏杆偏细，近看缺少明式木作雕花 | `v4_title_keyart_ref.png` & `v4_grand_study_diorama.png`：独立弧排木桥板、双拱承重肋梁、莲头望柱与透雕云纹寻杖栏板、两端黄铜套帽 | 重建逐块桥面横板与弧拱肋梁、增粗望柱莲花宝顶与镂空棂格栏板、加装明式牙条角饰（`≤ 3,400 tris`）。 |
| **6. `env_pagoda_censer.glb` & `landmark_censer.glb`** | 屋檐偏亮黄块体，缺少古铜沧桑质感与飞檐细瓦 | `v4_grand_study_diorama.png` & `v4_title_keyart_ref.png`：深青铜古锈包浆、重檐反宇起翘屋脊、镂空香窗、兽首三足鼎、透红暖光炭芯 | 压暗青铜基底为深古铜绿锈（`bronze_patina_albedo/normal.jpg`），增强八角飞檐起翘与镂空窗格、底部三兽爪足与内嵌发光炭火（`≤ 3,800 tris`）。 |
| **7. 明式家具雕花牙条 & 1024px 纹理体系** | 512px 贴图在特写下木纹发糊；博古架/屏风/笔架直角略显生硬 | `v4_grand_study_diorama.png`：深暖胡桃花梨清晰直纹、明式家具**卷云牙条（云纹角撑）**、拼接木地板缝隙 | 全部核心纹理升至 **1024×1024**（含 `RoughnessMap`），为 `env_curio_shelf / env_grand_screen / landmark_brush_rack / landmark_jade_seal / prop_tea_tray / prop_coin` 增加明式卷云牙条、倒角线脚、立体蟠螭玉雕与铜钱方孔文字浮雕！ |

---

### 2. v5 1024px 宋明 PBR 纹理升级清单（总贴图体积控制在 `≤ 1.8 MB`）

| 纹理文件名（`public/textures/`） | 分辨率 | 通道 / 用途 | 视觉标准 |
| :--- | :---: | :--- | :--- |
| `wood_huali_albedo.jpg` / `_normal.jpg` / `_roughness.jpg` | `1024×1024` | Albedo + Normal + Roughness | 深暖红棕胡桃/老花梨山形直木纹，带大漆温润高光变化（绝非平涂褐色） |
| `wood_floor_albedo.jpg` / `_normal.jpg` | `1024×1024` | Albedo + Normal | **v5 新增！** 明式大书房交错拼接实木长条地板 + 微凹木缝，对标 `v4_grand_study_diorama.png` |
| `scroll_landscape_albedo.jpg` | `1024×2048` | Albedo | 清晰宋代水墨远山、烟云松枝、淡赭染底与朱砂鉴藏方印 |
| `xuan_paper_albedo.jpg` / `_normal.jpg` | `1024×1024` | Albedo + Normal | 暖乳白熟宣纸纤维肌理与细腻帘纹 |
| `ink_wet_albedo.jpg` / `_normal.jpg` | `1024×1024` | Albedo + Normal | 松烟乌墨微颗粒 + 手工揉捏柔和锤纹法线 |
| `celadon_crackle_albedo.jpg` / `_normal.jpg` | `1024×1024` | Albedo + Normal | 汝窑天青釉面与细腻冰裂开片网纹 |
| `bronze_patina_albedo.jpg` / `_normal.jpg` | `1024×1024` | Albedo + Normal | **v5 新增！** 商周/宋仿古青铜深褐色基底 + 局部铜绿包浆与回纹浅浮雕 |
| `jade_vein_albedo.jpg` | `1024×1024` | Albedo | **v5 新增！** 羊脂白玉柔和絮状冰纹，供白玉玉玺与白玉御印柱使用 |
| `bamboo_mat_albedo.jpg` / `_normal.jpg` | `1024×1024` | Albedo + Normal | 雅致低饱和温润古竹编织纹理（仅作局部地毯使用，避免高饱和刺眼） |

---

### 3. 五件全新 v5 益智机关与书房陈设 GLB 精确工程规格（对齐 `@sculptor` & `@render-physics`）

> 全局红线：`1 BU = 1 Meter`；Draco Level-6 全库 44 件 GLB 总大小目标 **`5.5 – 7.5 MB`**（百度 S5 总 ZIP 稳控 `≤ 12 MB`，远低于 `18 MB` 上限）；导出 `export_yup = True`（Blender `+X → Three +X`，`+Y → -Z`，`+Z → +Y`）。

| GLB 文件名 | 中文资产名 | Three.js 精确尺寸 `(W×H×L)` | 枢轴 Origin 与命名子网格约定（**极其关键！**） | 面数预算 | 核心雕刻结构与材质槽 |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`mech_pressure_plate.glb`** | 八卦衡重压板 | `2.60 × 0.22 × 2.60 m` | Origin `(0, 0, 0)` 在**底框落地底面中心**；压盘顶面静置 `Y = +0.22m`（代码踩下时子网格下移 `-0.10m` 至 `+0.12m`）。<br>**必含子网格**：`Plate_Frame`（静态底框）、`Plate_Disc`（可下沉八卦压盘）、`Plate_RingGlow`（发光青玉/鎏金重环） | `≤ 2,200` | 紫檀倒角八角嵌框 + 古铜包角；中央下沉式青铜八卦衡盘 + 同心发光青玉环（踩重达标变亮鎏金，精准触发 Bloom！）。 |
| **`mech_puzzle_block.glb`** | 玄铁铜箍压块 | `0.96 × 0.96 × 0.96 m` | Origin `(0, 0, 0)` **严格位于立方体几何中心**（1:1 严丝合缝匹配 Rapier `roundCuboid(0.45, 0.45, 0.45, 0.03)`，滚推零偏心穿模！） | `≤ 1,800` | 倒角暗玄石/端砚石块体 + 八角包边黄铜铆钉角铁 + 四面内凹青铜铺首衔环（狮头拉环）+ 顶面浅刻篆文“镇”字！ |
| **`mech_turntable_bagua.glb`** | 八卦罗盘转盘 | `5.20 × 0.28 × 5.20 m`（半径 `R = 2.60 m`） | Origin `(0, 0, 0)` **严格位于顶面可通行甲板几何中心 (`Y = 0.00 m`)**，盘体向下延伸 `Y ∈ [-0.28, 0.00]`（运行时按 `radius / 2.6` 水平等比缩放！） | `≤ 2,400` | 花梨圆盘主体 + 嵌金黄铜八卦干支刻度双环 + 外沿防滑青铜齿圈与四向低矮罗盘指针刻纹（顶面必须平整无高凸绊球！）。 |
| **`mech_wind_valve.glb`** | 龙首风阀令旗开关 | `1.10 × 2.20 × 1.10 m` | Origin `(0, 0, 0)` 在**基座底部中心 (`Y = 0`)**。<br>**必含子网格**：`Valve_Base`（雕花石座 + 青铜柱身，`Y ∈ [0, 1.45]`）、`Valve_Vane`（枢轴位于 `(0, 1.75, 0)`，被铜钱击中或撞击时绕 Y 轴旋转 `90°`！） | `≤ 2,200` | 八角石须弥底座 + 青铜盘龙立柱 + 顶部可旋转朱砂漆木框架令旗（带鎏金圆形靶心铜镜，玩家一眼识别“可射击/撞击”！）。 |
| **`env_ming_desk_set.glb`** | 明式官帽椅与书案边桌组 | `6.00 × 3.40 × 4.20 m` | Origin `(0, 0, 0)` 在**桌椅落地底面中心 (`Y = 0`)** | `≤ 3,500` | 严格参照 `v4_grand_study_diorama.png` 前景：1 张带卷云牙条与双抽屉铜拉手的明式花梨边案 + 2 把 S 形背板四出头明式官帽椅 + 桌面青瓷茶碗/卷轴，赋予大厅强烈真实明代书房生活感！ |

---

## 三、五大益智解谜核心机制设计与 Schema 协议（供 `@render-physics` & `@puzzle-levels`）

为彻底打破“纯躲障碍”的单调循环，v5 引入 **5 大可组合、迫使玩家动脑思考“粘附物理态转换（重/轻/圆/弹/磁/射）”的益智机关**，严格遵循零穿模、零卡死、零死锁铁律：

### 1. Schema 扩展契约（`src/levels/schema.ts`，100% 向后兼容）

```ts
export interface PressurePlateSpec {
  id: string;
  position: [number, number, number]; // 底面贴齐赛道 floorTopY
  radius?: number;                    // 默认 1.35 m
  requiredMass: number;               // 与 #36 schema 锁定标尺一致：空球=4.0, 铜钱=+2.6(1钱=6.6, 2钱=9.2, 3钱=11.8), 磁石=+1.8, 朱砂=+1.1, 玄铁推块=12.0；限时竞速门设 <=4.0(如 3.8)，2钱重压门设 8.5~9.0，3钱/推块门设 11.2!
  latch?: boolean;                    // true=踩达标永久解锁; false=离板复原(若配 timedSec 则限时保持)
  timedSec?: number;                  // 可选限时保持秒数 (如 5.8~6.5s，驱动“瓷珠修圆极速冲门”谜题!)
  targetType: 'gate' | 'bridge' | 'lift';
  targetPos: [number, number, number];
  targetSize: [number, number, number];
  targetRot?: [number, number, number];
  liftTravelY?: number;               // 默认 2.8 m
  hint?: string;
}

export interface PuzzleBlockSpec {
  id: string;
  spawn: [number, number, number];    // 块中心点 (floorTopY + size/2)
  size?: number;                      // 默认 0.96 m
  socketPos: [number, number, number];// 地槽中心 (y = floorTopY)
  socketRadius?: number;              // 默认 0.95 m
  targetType: 'gate' | 'bridge' | 'none';
  targetPos: [number, number, number];
  targetSize: [number, number, number];
  targetRot?: [number, number, number];
  hint?: string;
}

export interface TurntableSpec {
  id: string;
  center: [number, number, number];   // 顶面可通行甲板几何中心 (y = trackTopY)
  radius: number;                     // 默认 2.60 m
  height?: number;                    // 默认 0.28 m
  speed: number;                      // 角速度 rad/s (推荐 0.85~1.15)
  clockwise?: boolean;                // 默认 true
}

export interface SwitchSpec {
  id: string;
  position: [number, number, number]; // 底面贴齐赛道 floorTopY (靶心在 y+1.75)
  triggerBy: 'any' | 'projectile' | 'bump';
  action: 'reverse_wind' | 'disable_wind' | 'pause_piston' | 'open_gate' | 'extend_bridge';
  targetId?: string;                  // 联动单个 windZone / piston id
  targetIds?: string[];               // 可选批量联动多个机关 id
  targetPos?: [number, number, number];
  targetSize?: [number, number, number];
  targetRot?: [number, number, number];
  durationSec?: number;               // 若设定则持续该秒数后自动复位(如冻结印捣 8.5s)，省略则永久生效
  hint?: string;
}

// BellBridgeSpec 增强（向后兼容）：
export interface BellBridgeSpec {
  id: string;
  bellPivot: [number, number, number];
  extraBellPivots?: [number, number, number][]; // v5 多铃共鸣！全部击响方降桥
  bridgePivot: [number, number, number];
  bridgeSize: [number, number, number];
  bridgeAxis?: 'z' | 'x';
}
```

### 2. 五大机制核心益智循环与防死锁物理铁律

| 机制编号与名称 | 玩家动脑决策点（非简单躲避！） | 精确物理实现与零死锁保障 |
| :--- | :--- | :--- |
| **Puzzle 1 · 八卦衡重压板 (`pressurePlates`)** | **“先增重 → 瞬时瘦身”形态反转**：用 2~3 枚铜钱压开石门后，紧接着遇到 1.35m 矮门或博山热风井，必须果断甩掉铜钱切换轻态！ | 严格对齐 `#36` 已锁定配重标尺：**空球=`4.0`、铜钱=`+2.6`（2 铜钱=`9.2`）、磁石=`+1.8`、朱砂=`+1.1`、玄铁推块=`12.0`**（2 钱重压板设 `requiredMass: 8.8`，限时竞速板设 `requiredMass: 3.8`）。不够重时明确提示 `"配重不足！请沾黏铜钱或推入玄铁块"`；压盘使用浅薄斜边过渡，绝不绊球！ |
| **Puzzle 2 · 玄铁推块入槽 (`puzzleBlocks`)** | **空间推箱博弈**：观察路线绕开案灯/边界，用墨团控制推击角度把 `0.96m` 沉重压块稳稳送入八卦嵌槽，永久展开断崖长桥或解锁双锁门！ | 动态 `roundCuboid(0.45, 0.45, 0.45, 0.03)`，`CCD=true`、`lockRotations(true)`（防翻滚打转！）、高阻尼 `linearDamping=2.8`、低摩擦 `0.32`，触推丝滑跟手。**零死锁**：推块跌落 `y < spawn.y - 2.4` 时 `0.6s` 后自动金光复归 `spawn`；入槽距离 `< socketRadius` 后磁吸锁死并永久展开联动桥/降门！ |
| **Puzzle 3 · 八卦罗盘转盘 (`turntables`)** | **角动量切线导航**：旋转表面产生切向牵引 `v = ω × r`，玩家须预判旋转提前量、选内圈微调还是外圈顺切，甚至在双反向齿轮转盘间卡准切点换乘！ | 运动学 `cylinder` 碰撞体，顶面严守 `center.y`；接触包络内以 `0.65` 耦合权重注入切向引导速度，既有鲜明物理转盘手感，又保证随时可控脱离！ |
| **Puzzle 4 · 龙首风阀令旗开关 (`switches`)** | **环境规则改写**：强逆风冲不过？长按 `Space` 射出铜钱击转风阀令旗，把**强逆风直接反转为顺风加速带**！或射停巨型白玉印捣柱、关停高空横风！ | 碰撞体分底座 `cylinder` 与靶标触发区（`R=0.85m` 包围 `y+1.75`）；`triggerBy: 'projectile'` 开关自动接入 `getBellAimTargets()` 的 **`14° / 1.5m` 隐形磁吸纠偏**！**零死锁**：任何未解锁射击开关/铜铃发射台附近的铜钱若被射空掉崖，`2.8s` 自动原位补刷，绝不缺弹卡关！ |
| **Puzzle 5 · 双铃共鸣吊桥 + 限时瓷珠冲门** | **精确连射瞄准 + 瓷珠修圆竞速**：双悬铃须分别微调相机瞄准连敲（`1/2 → 2/2`）降长桥；限时压板（`timedSec: 5.8–6.5s`）须借天青瓷珠降阻修圆或 `[4] 汝窑天青球` 冲刺夺门！ | 限时门关闭前 `2s` 发出古筝加速嘀嗒提示；若玩家恰好滞留门体正下方，关闭检测自动轻推回安全侧并拒绝夹死（永不卡入碰撞体内部！）。 |

---

## 四、三大精品关卡 v5 严格 ≥20 道益智立体机关蓝图（20 / 21 / 23 道，供 `@puzzle-levels`）

> **全局防穿模与防越界硬约束（供 `scripts/audit_levels_v5.mjs` 自动校验）**：
> - **大书房净空包络**：`X ∈ [-42, +42]`、`Z ∈ [+12, -242]`、落地木地板 `Y = -9.6m`、三关统一 `fallY = -8.2m`（全部赛道须满足 `y_top >= -2.0m`，距 `fallY` 余量 `> 6.0m`）。
> - **接缝与高差硬规**：所有相邻直连轨道段水平重叠 `0.05–0.35m` 或间隙 `≤ 0.16m`、垂直台阶 `≤ 0.16m`；所有跨越断崖段必有明确承载机制（跷跷板 / 渡筏 / 升降梯 / 弹跳垫+保底道 / 热风井 / 联动桥 / 铜铃吊桥）。
> - **立体立交净高**：凡高空跨轨立交与底层赛道在 XZ 投影相交处，垂直净空严格 **`≥ 3.4 m`**（远超球+猫总高 `1.8m`）。
> - **多变节奏铁律**：严禁连续出现 2 个以上同类简单障碍，全三关每隔 **3–4 道机关**配备 1 处宽敞安全检查点。

---

### 第一回 · 《初出砚池》（`level_01.json` — **20 道多变益智机关 · 5 检查点 · 海拔 `Y ∈ [-0.62m, +6.42m]`**）

- **回归锚点保全**：**Test 1（`z=-5.8..-6.85` 四钱直道）与 Test 2（`z=-63.3..-69.5` 15° 熟宣爬坡）坐标 100% 沿用 v4 零改动！**
- **起终点与边界**：`spawn: [0, 1.35, 0]`，`fallY: -8.2`，`goal: [-8.5, 6.95, -215.5]`，`X ∈ [-12.0, +23.0]`，`Z ∈ [+2.4, -218.5]`。

| 编号 | 机关 / 益智谜题名称 | 机制类型 | 精确核心坐标与尺寸（世界坐标 `[x, y, z]`） | 动脑要点与零死锁设计 |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **四钱密阵熟宣直道** *(Test 1 锚点)* | `tracks` + `props` | `t1_scroll_main`: `[0, 0.0, -7.8]`, `[4.8, 0.36, 12.0]` (`y_top=0.18`); `l1_c1..c4` 于 `z=-5.80..-6.85` | 原样保留 Test 1 贴地全速 4 钱零弹飞验证 |
| **2** | **缓降坡 + 下沉竹算筹曲廊** | `tracks` + `bamboo` | `t1_dip_ramp`: `[0, -0.40, -16.8]`, `[4.4, 0.36, 6.4]`, `rot[-0.125,0,0]` → `t1_bamboo_valley`: `[0, -0.80, -22.6]`, `[4.2, 0.36, 5.8]` (`y_top=-0.62`) | 体验下潜俯冲加速与竹算筹偏心拄拐喜剧手感 |
| **3** | **双臂竹宣旋风车沉台** | `sweepers` | `t1_sweeper_plaza`: `[0, -0.80, -30.5]`, `[6.6, 0.36, 10.4]`; `sw_l1_1`: `pivot[0,-0.18,-30.5]`, `2臂`, `speed:1.05` | 掌握周期性扫臂窗口与切向冲量闪避 |
| — | **★ 检查点 1** | `checkpoints[0]` | `[0, 0.35, -34.6]`（配朱砂 `l1_cin1..3`） | 提示粘朱砂跃升断沟或走右侧木坡 |
| **4** | **朱砂跃升断沟（+保底窄木坡）** | `bouncePads` + bypass | 弹垫 `[0, -0.42, -36.1]`, `boostY:11.0, boostZ:-8.2` 跃至 `t1_chasm_landing` (`[0,0,-43.8]`, `y_top=0.18`); 右侧木坡 `[3.05,-0.40,-38.2]` | 高低跃升 `+0.80m`，无朱砂走右侧窄木坡保底 |
| **5** | **真实重力花梨铜衡跷跷板** | `seesaws` | `ss_l1_1`: `pivot[0, 0.06, -51.8]`, `[3.0, 0.24, 8.0]`, `axis:'x'`, `maxTilt:0.20` → `t1_slope_approach` (`z∈[-63.7,-55.9]`) | 真实重心力矩博弈，跨支点稳控切入爬坡台 |
| — | **★ 检查点 2** | `checkpoints[1]` | `[0, 1.15, -58.8]`（配铜钱 `l1_c5..c7` + 竹签 `l1_b4`） | **Test 2 同步起跑台** (`[0, 0.70, -62.5]`) |
| **6** | **15° 熟宣爬坡长道** *(Test 2 锚点)* | `tracks` | `t1_xuan_slope_15deg`: `[0, 0.82, -66.4]`, `[4.8, 0.36, 6.4]`, `rot[0.2618,0,0]`, `friction:0.96` (`y_top: 0.18→1.82`) | 原样保留 Test 2 极端偏心 `<3.0s` 登顶验证 |
| **7** | **【益智 A】八卦衡重压板石门** | **`pressurePlates`** | `t1_upper_gallery` (`[0,1.64,-76.2]`, `[5.2,0.36,13.8]`, `y_top=1.82`); `pp_l1_weight_gate` 于 `[0,1.82,-72.0]`, `requiredMass:8.8` (≥2铜钱), `latch:true`, `targetType:'gate'` 封于 `[0,2.92,-75.2]` (`[4.8,2.2,0.5]`) | 平台配 3 枚铜钱 (`l1_c8..c10`)；**必须先增重压开石门**！ |
| **8** | **1.35m 紫檀笔架矮门（先重后轻反转！）** | `lowGates` | `gate_brush_rack_01` 于 `[0, 1.82, -80.2]`, `halfWidth:2.05, clearanceHeight:1.35`; `landmark_brush_rack.glb` 同位 | **经典益智反转**：刚粘重压完门，5m 后立刻短按 `Space` 瘦身钻矮门！ |
| **9** | **90° 东折雕栏拱桥** | `tracks` + `bridge` | 折角台 `[2.2,1.64,-85.5]`, `[9.4,0.36,5.2]` → 东向拱桥 `[11.0,1.64,-85.5]`, `[8.4,0.36,3.4]` (`env_arch_bridge.glb`) | 90° 视角转向俯瞰书房大厅 |
| — | **★ 检查点 3** | `checkpoints[2]` | `[18.5, 2.80, -85.5]` on `t1_east_hub` (`[18.5,1.64,-85.5]`, `[6.8,0.36,6.8]`) | 进入推箱解谜庭院 |
| **10** | **【益智 B】玄铁推块入槽展桥** | **`puzzleBlocks`** | 庭院 `t1_block_yard` (`[18.5,1.64,-94.2]`, `[8.2,0.36,10.8]`, `y_top=1.82`); `pb_l1_bridge`: `spawn[16.5,2.32,-92.4]`, `socketPos[20.6,1.82,-96.8]`, `targetType:'bridge'`, `targetPos[18.5,1.68,-103.3]`, `targetSize[3.4,0.28,7.8]` | 动脑控角推进玄铁压块入槽，永久架起 7.8m 断崖木桥（掉落自动复归）！ |
| **11** | **悬空毛笔双轨（无风精控）** | `brush_pair` | `t1_rail_dock` (`[18.5,1.64,-109.2]`, `[5.2,0.36,4.6]`) → `t1_brush_rail_east`: `[18.5,1.72,-115.4]`, `[0.86,0.24,8.0]` (`z∈[-119.4,-111.4]`) | 精准双轨直通八卦转盘入口台 |
| **12** | **【益智 C】八卦罗盘旋转转盘 90° 切出** | **`turntables`** | 入口台 `[18.5,1.64,-121.6]` (`[5.0,0.36,4.6]`) → `tt_l1_bagua`: `center[18.5,1.82,-126.6]`, `radius:2.65`, `speed:0.92`, `clockwise:true` → 西向窄桥 `[11.4,1.64,-126.6]` (`[9.2,0.36,2.8]`) | 借旋转盘切向角动量精准 90° 西切上桥！ |
| — | **★ 检查点 4** | `checkpoints[3]` | `[3.5, 2.80, -126.6]` on `t1_valve_plaza` (`[3.5,1.64,-126.6]`, `[6.8,0.36,6.8]`, 配 4 枚可补刷铜钱 `l1_c11..c14`) | 提示长按 `Space` 射转前方龙首令旗 |
| **13** | **【益智 D】龙首风阀令旗停捣柱** | **`switches`** | `sw_l1_pause_piston`: `pos[0.6, 1.82, -133.2]`, `triggerBy:'projectile'`, `action:'pause_piston'`, `targetId:'piston_l1_guard'`, `durationSec:8.5` | 蓄力射出铜钱击转朱砂令旗，高悬冻结前方极速玉印捣柱 8.5s！ |
| **14** | **急拍白玉御印捣柱长廊** | `pistons` (`crusher`) | `t1_piston_corridor`: `[3.5,1.64,-135.4]`, `[4.8,0.36,11.2]`; `piston_l1_guard`: `base[3.5,1.86,-135.4]`, `[2.5,2.4,2.5]`, `travelY:2.8`, `speed:2.10` | 与 #13 强联动（亦可贴肩绕行，绝不死锁） |
| **15** | **天青宣纸渡筏越东涧** | `shuttles` | `sh_l1_ferry`: `start[3.5,1.82,-142.9]`, `end[3.5,1.82,-149.7]`, `[3.4,0.30,3.6]`, `speed:2.7`, `pauseSec:1.8` → 候梯台 `[3.5,1.64,-154.6]` (`[5.6,0.36,6.2]`) | 稳定随动横跨 10.6m 深涧 |
| **16** | **白玉御印跃层电梯（+4.6m 登云！）** | `pistons` (`lift`) | `piston_l1_lift`: `base[3.5, 1.82, -159.4]`, `[3.2, 0.40, 3.2]`, `travelY: 4.60`, `speed: 0.95`, `mode:'lift'` (`y_top: 1.82↔6.42m`) | 垂直跃升至 `+6.42m` 高空俯瞰大书房！ |
| — | **★ 检查点 5** | `checkpoints[4]` | `[3.5, 7.40, -164.0]` on `t1_cloud_hub` (`[3.5,6.24,-164.2]`, `[6.2,0.36,6.6]`, 配瓷珠 `l1_cel4..5`) | 准备限时瓷珠竞速冲门！ |
| **17** | **【益智 E】天青瓷珠限时竞速石门** | **`pressurePlates`** (`timedSec`) | `t1_sprint_lane`: `[3.5,6.24,-173.8]`, `[5.2,0.36,13.0]`; `pp_l1_timed_sprint`: `[3.5,6.42,-168.5]`, `requiredMass:3.8`, `latch:false`, `timedSec:6.5`, `targetPos[3.5,7.52,-178.6]` | 踩板开闸 6.5s，顺路粘天青瓷珠修圆提速一举冲过石门！ |
| **18** | **高空微倾 S 弯花梨走廊** | `tracks` (banked) | `t1_high_curve_1`: `[-1.5,6.24,-183.0]`, `[14.0,0.36,5.2]`, `rot[0,0,-0.055]` → `t1_high_curve_2`: `[-8.5,6.24,-189.2]`, `[5.6,0.36,10.0]`, `rot[0,0,0.05]` | 海拔 `+6.42m` 内倾高速切弯俯瞰全局 |
| **19** | **高空四臂旋风车广场** | `sweepers` | `t1_finale_plaza`: `[-8.5,6.24,-198.2]`, `[6.8,0.36,8.8]`; `sw_l1_2`: `pivot[-8.5,6.86,-198.2]`, `4臂`, `speed:-1.18`（出口配 4 铜钱 `l1_c15..18`） | 穿越四臂旋风车抵达悬崖击铃台 |
| **20** | **悬空青铜铃吊桥 → 白玉玉玺终台** | `bellBridges` | `bell_l1_finale`: `bellPivot[-8.5,9.24,-206.2]`, `bridgePivot[-8.5,6.42,-211.2]`, `[3.2,0.16,8.8]` → 终台 `[-8.5,6.21,-215.2]` (`[6.4,0.42,6.2]`, `goal[-8.5,6.95,-215.5]`) | 蓄力一炮破铃降桥，荣登第一回白玉玉玺！ |

---

### 第二回 · 《博山熏风》（`level_02.json` — **21 道多变益智机关 · 6 检查点 · 海拔 `Y ∈ [+0.21m, +9.20m]`**）

- **回归锚点保全**：**Test 3A（`z=-10.2` 强侧风悬空毛笔双轨定身）坐标 100% 沿用 v4 零改动！**
- **起终点与边界**：`spawn: [0, 1.35, 0]`，`fallY: -8.2`，`goal: [18.2, 9.75, -210.2]`，`X ∈ [-31.0, +24.5]`，`Z ∈ [+2.2, -213.5]`。

| 编号 | 机关 / 益智谜题名称 | 机制类型 | 精确核心坐标与尺寸（世界坐标 `[x, y, z]`） | 动脑要点与零死锁设计 |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **强侧风悬空毛笔双轨** *(Test 3A 锚点)* | `brush_pair` + `windZones` | `t2_brush_rail_1/2` (`z=-9.2,-16.8`, `y=0.08`) + `wind_cross_brush` (`force[+13.5,0,0]`) | 原样保留 Test 3A `[0, 0.84, -10.2]` 蓄力定身验证 |
| **2** | **侧风真实重力跷跷板** | `seesaws` + `windZones` | `ss_l2_1`: `pivot[0, 0.09, -30.4]`, `[2.8,0.24,8.0]`, `axis:'x'`; 侧风 `force[-9.5,0,0]` | 保持铜钱压重对抗反向侧风平稳过板 |
| **3** | **四臂宣纸风车庭院** | `sweepers` | `t2_windmill_court`: `[0, 0.0, -39.6]`, `[6.6, 0.42, 10.2]`; `sw_l2_1`: `4臂`, `speed:1.15` | 节奏穿越四臂风车抵检查点 1 |
| — | **★ 检查点 1** | `checkpoints[0]` | `[0, 1.15, -43.5]` | 提醒保留铜钱上渡筏 |
| **4** | **天青宣纸渡筏越深涧** | `shuttles` | `sh_l2_1`: `start[0,0.21,-46.6]` → `end[0,0.21,-55.0]`, `[3.4,0.30,3.6]` → `t2_switch_deck_1` (`[0,0,-60.5]`, `[7.2,0.42,7.4]`) | 渡涧后不要急着甩钱——先看前方衡重压板！ |
| **5** | **【益智 A】重压开热风闸 → 甩钱裹纸鹤** | **`pressurePlates`** | `pp_l2_thermal_gate`: `[0,0.21,-59.0]`, `requiredMass:8.8`, `latch:true`, `targetType:'gate'` 封于 `[0,1.35,-63.6]`（台左侧配 2 备用铜钱，后半台铺 6 纸鹤 `l2_p1..p6`） | **先重开闸 → 当场甩光铜钱换粘 2~3 只宣纸鹤**，物理态完整闭环！ |
| **6** | **博山香炉热风井·一重天** | `windZones` (`thermal`) | `landmark_censer` `[0,-0.25,-68.2]`; 热风 `force[0,26.0,0]` 升 `+3.7m` 落古籍台 `t2_book_terrace_1` (`[0,3.35,-74.6]`, `y_top=3.90`) | 乘热风登中层宋版古籍平台 |
| **7** | **【益智 B】龙首风阀反转强逆风为顺风！** | **`switches`** + `windZones` | 西向桥 `t2_headwind_bridge`: `[-9.0,3.68,-74.6]`, `[13.0,0.44,4.6]`, `wind_l2_headwind` (`force[+18.0,0,0]`); 龙首风阀 `sw_l2_flip_wind` 于 `[-6.5,3.90,-71.8]` (`projectile`, `reverse_wind`, 配 3 枚可补刷铜钱于 `[-1.5,4.18,-74.6]`) | **高光智取谜题**：硬顶 `+18` 逆风寸步难行，一发铜钱打转龙首令旗，瞬间变为 **`-18` 顺风涡轮通道**！ |
| **8** | **错相双白玉御印捣柱** | `pistons` (`crusher`) | `t2_crusher_west`: `[-19.5,3.68,-74.6]`, `[8.6,0.44,4.8]`; `piston_l2_1/2` 于 `x=-17.8, -21.4` (`phase: 0 / 3.14`) | 借顺风余速或稳步错拍穿过双玉印 |
| — | **★ 检查点 2** | `checkpoints[1]` | `[-26.5, 4.85, -74.6]` on `t2_west_hub` (`[-26.5,3.68,-74.6]`, `[6.2,0.44,6.2]`) | 90° 北折进入推块庭院 |
| **9** | **【益智 C】玄铁推块绕柱入槽展桥** | **`puzzleBlocks`** | `t2_block_plaza`: `[-26.5,3.68,-83.5]`, `[7.6,0.44,12.0]`; `pb_l2_bridge`: `spawn[-28.2,4.40,-81.0]`, `socketPos[-24.4,3.90,-87.4]`, `targetType:'bridge'`, `targetPos[-26.5,3.76,-93.0]`, `targetSize[3.6,0.28,7.4]` | 绕过中轴案灯将玄铁压块送入地槽，架桥直通双岔口 |
| **10** | **双线分岔：极速窄梁 vs 雕栏拱桥立式风车** | `tracks` + `sweepers` | 入口 `[-26.5,3.68,-99.2]`; 左快梁 `[-29.2,3.72,-109.2]` (`w=1.55` + 2 瓷珠); 右拱桥 `[-23.8,3.68,-109.2]` (`w=3.6` + `sw_l2_split` 立式 2 臂 `axis:'z'`) → 合流台 `[-26.5,3.68,-119.2]` | 高手窄道飙速 vs 稳健拱桥躲立式风车 |
| — | **★ 检查点 3** | `checkpoints[2]` | `[-26.5, 4.85, -119.2]`（配宣纸鹤 `l2_p7..p10` + 墨洼） | 甩重裹纸鹤，冲刺海拔 `+8.5m` 二重天！ |
| **11** | **重檐香塔热风井·二重天（+4.6m 登天城！）** | `windZones` (`thermal`) | `[-26.5, 7.6, -126.0]`, `force[0,27.8,0]`（旁矗宏伟 `env_pagoda_censer.glb`）→ 古籍天城 `t2_citadel_entry` (`[-26.5,7.92,-132.8]`, `y_top=8.50`) | 海拔飙升至 `+8.50m`，大书房全貌尽收眼底！ |
| **12** | **【益智 D】高空八卦罗盘转盘切入天轨** | **`turntables`** | `tt_l2_sky`: `center[-26.5, 8.50, -138.8]`, `radius:2.75`, `speed:1.05`, `clockwise:false` | 在 `+8.5m` 云端借八卦转盘精准对正前方毛笔双轨！ |
| **13** | **高空微风悬空毛笔天轨** | `brush_pair` + `windZones` | `t2_high_brush_1`: `[-26.5,8.38,-145.6]`, `[0.88,0.24,8.0]`, 侧风 `force[-8.5,0,0]` → 西北云台 `[-26.5,8.28,-152.2]` (`[5.8,0.44,5.6]`) | 高空双轨肾上腺素桥段（城台已配压重铜钱） |
| — | **★ 检查点 4** | `checkpoints[3]` | `[-26.5, 9.45, -152.2]` | 90° 东折进入高空竞速门与立交天桥 |
| **14** | **【益智 E】高空天青瓷珠限时极速石门** | **`pressurePlates`** (`timedSec`) | `t2_sky_sprint_x`: `[-16.8,8.28,-152.2]`, `[14.0,0.44,5.0]`; `pp_l2_speed_gate`: `[-22.5,8.50,-152.2]`, `requiredMass:3.8`, `timedSec:6.2`, `targetPos[-11.2,9.62,-152.2]`（沿途 3 颗瓷珠） | 踩板夺秒 + 沿线滚吃瓷珠降阻极速穿门！ |
| **15** | **高空跨轨立交雕栏拱桥（Overpass！）** | `tracks` + `bridge` | `t2_high_overpass_x`: `[-1.5,8.28,-152.2]`, `[17.0,0.44,4.2]` (`x∈[-10.0,+7.0]`, `env_arch_bridge.glb`) | `+8.5m` 凌空横跨中轴，俯瞰底层热风炉与整片明代大书房！ |
| **16** | **高空横向真实重力跷跷板** | `seesaws` | `ss_l2_sky`: `pivot[11.1, 8.38, -152.2]`, `[8.0,0.24,2.8]`, `axis:'z'`, `maxTilt:0.20` → 东北云台 `[18.2,8.28,-152.2]` (`[6.2,0.44,6.2]`) | 云端横向跷跷板，视觉落差高达 18m！ |
| — | **★ 检查点 5** | `checkpoints[4]` | `[18.2, 9.45, -152.2]`（配 6 枚可补刷铜钱 `l2_c8..13`） | 提示双铃共鸣谜题！ |
| **17** | **【益智 F】高空双青铜悬铃共鸣吊桥** | **`bellBridges`** (`extraBellPivots`) | `bell_l2_twin`: `bellPivot[15.8,11.3,-159.5]`, `extraBellPivots:[[20.6,11.3,-159.5]]`, `bridgePivot[18.2,8.50,-164.1]`, `[3.4,0.16,9.0]` | 须切换视角连敲左右双铃（`1/2 → 2/2`）方可降下云桥！ |
| **18** | **云端朱砂跃升断崖（+白玉电梯保底）** | `bouncePads` + `pistons` | 弹台 `[18.2,8.28,-167.6]` + 弹垫 `[18.2,8.62,-170.4]` 跃升 `+0.70m` 至 `t2_finale_approach` (`[18.2,8.98,-177.2]`, `y_top=9.20`); 东侧 `piston_l2_bypass` (`x=22.4`) 保底 | 弹性跃升最高层 `+9.20m` 天坛，保底电梯防卡死 |
| — | **★ 检查点 6** | `checkpoints[5]` | `[18.2, 10.15, -176.8]` | 终极三连考验 |
| **19** | **东天坛交错双四臂旋风车** | `sweepers` | `t2_finale_runway`: `[18.2,8.98,-187.0]`, `[6.8,0.44,13.6]`; `sw_l2_fin1/2` (`z=-184.2, -190.0`, 一顺一逆) | 经典 *Ballance* 反向双转盘走位 |
| **20** | **终局 1.35m 紫檀低门（决战瘦身）** | `lowGates` | `t2_finale_gate_deck`: `[18.2,8.98,-196.8]`, `[5.6,0.44,6.2]`; `gate_l2_final` 于 `[18.2,9.20,-195.8]`, `clearanceHeight:1.35` | 甩除多余铜钱/朱砂轻装钻过最后低门 |
| **21** | **高空窄道和风冲刺 → `+9.2m` 云城玉玺** | `tracks` + `windZones` | 窄道 `[18.2,8.98,-203.2]`, `[2.4,0.44,6.8]`（和风 `+X 7.0`）→ `t2_book_goal_deck`: `[18.2,8.62,-209.6]`, `[6.2,1.16,6.4]`, `goal[18.2,9.75,-210.2]` | 屏息收官冲入古籍云城白玉玉玺！ |

---

### 第三回 · 《惊案大逃亡》（`level_03.json` — **23 道多变益智机关 · 7 检查点 · 海拔 `Y ∈ [+0.38m, +8.25m]`**）

- **回归锚点同步**：**Test 3B（绝壁青铜铃吊桥 `bell_finale`）保持 100% 等价相对弹道矢量 `(Δx=+0.20, Δy=-2.29, Δz=+4.10)` 与 `yaw=0.113 rad`**！见第五节精确坐标同步表。
- **起终点与边界**：`spawn: [0, 3.25, 0]`，`fallY: -8.2`，`goal: [0, 8.25, -233.6]`，`X ∈ [-8.0, +25.5]`，`Z ∈ [+2.7, -236.5]`。

| 编号 | 机关 / 益智谜题名称 | 机制类型 | 精确核心坐标与尺寸（世界坐标 `[x, y, z]`） | 动脑要点与零死锁设计 |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **花梨漆茶盘极速俯冲滑道** | `tracks` (`prop_tea_tray`) | 起台 `[0,2.25,0.5]` → 滑道 `[0,1.32,-6.5]`, `rot[-0.195,0,0]`, `friction:0.35` → 缓冲台 `[0,0.22,-14.2]`（配瓷珠 + 磁石） | 高速俯冲粘磁石，为磁吸窄轨预热 |
| **2** | **双线分岔磁吸青铜镇尺** | `magneticZones` | 左右青铜尺 `x=±1.65, y=0.28, z=-21.5`, `[1.45,0.20,9.0]` → 合流台 `[0,0.22,-28.0]` | 磁吸抓地稳控双线任选 |
| **3** | **青铜镇尺 × 双裁纸刀摆锤** | `magneticZones` + `pendulums` | 青铜尺 `[0,0.28,-34.6]`, `[1.50,0.20,9.2]`; `cutter_01/02` (`z=-32.4,-36.8`) → 落地台 `[0,0.22,-41.8]` | 磁力锁心专注闪避双摆锤相位差 |
| — | **★ 检查点 1** | `checkpoints[0]` | `[0, 1.35, -41.8]` | 步入双锁解谜大庭院！ |
| **4** | **【益智 A】双锁庭院：推块入槽 + 重压衡盘** | **`puzzleBlocks` + `pressurePlates`** | 大庭院 `t3_double_lock_yard`: `[0,0.22,-49.6]`, `[9.4,0.44,11.4]` (`y_top=0.44`):<br>• 锁 1 (`pb_l3_lock1`): `spawn[-3.0,0.94,-47.5]` → `socket[-3.0,0.44,-53.2]` 开外门 `z=-55.0`<br>• 锁 2 (`pp_l3_lock2`): `[+3.0,0.44,-53.2]`, `requiredMass:8.8`, `latch:true` 开内门 `z=-56.0`（东侧配 3 铜钱） | **两步空间连环锁**：先西推玄铁压块开外门，再东粘铜钱压衡盘开内门！ |
| **5** | **【益智 B】龙首风阀冻结三连印捣中柱** | **`switches`** | `sw_l3_pause_hall`: `pos[-2.0, 0.44, -57.2]`, `triggerBy:'any'`, `action:'pause_piston'`, `targetId:'piston_l3_2'`, `durationSec:8.0` | 撞击或射转入口风阀冻结中柱 8s，化险为夷！ |
| **6** | **三连白玉御印捣柱长廊** | `pistons` (`crusher`) | `t3_crusher_hall`: `[0,0.22,-63.0]`, `[5.4,0.44,15.0]`; `piston_l3_1/2/3` (`z=-59.0,-63.0,-67.0`, `phase: 0/2.1/4.2`) | 协同 #5 畅穿波浪三印捣 |
| **7** | **90° 东折横向重力跷跷板** | `seesaws` | 折角台 `[2.4,0.22,-73.0]` → `ss_l3_1`: `pivot[11.5,0.32,-73.0]`, `[8.0,0.24,2.8]`, `axis:'z'` → 东码头 `[18.5,0.22,-73.0]` | 90° 折角直面横向重力平衡 |
| — | **★ 检查点 2** | `checkpoints[1]` | `[18.5, 1.35, -73.0]` | 北折乘风渡涧 |
| **8** | **侧风天青宣纸渡筏过东涧** | `shuttles` + `windZones` | `sh_l3_1`: `start[18.5,0.44,-77.9]` → `end[18.5,0.44,-86.7]`, `[3.4,0.30,3.6]`; 侧风 `force[-8.5,0,0]` | 逆风微控稳乘宣纸渡筏 |
| **9** | **【益智 C】双八卦罗盘反向齿轮转盘** | **`turntables`** × 2 | `tt_l3_gear1`: `[18.5,0.44,-92.0]`, `R:2.65, speed:+1.05`; `tt_l3_gear2`: `[18.5,0.44,-97.4]`, `R:2.65, speed:-1.10` → 击铃台 `t3_bell_plaza_1` (`[18.5,-0.10,-104.0]`, `y_top=0.45`) | **反向咬合双齿轮**：看准中线切点顺势换乘！ |
| — | **★ 检查点 3** | `checkpoints[2]` | `[18.5, 1.45, -103.5]`（配 6 枚可补刷铜钱 `l3_c1..c5, l3_c12`） | 中段双铃共鸣射击台！ |
| **10** | **【益智 D】中段双青铜悬铃共鸣吊桥** | **`bellBridges`** (`extraBellPivots`) | `bell_mid_twin`: `bellPivot[16.0,3.35,-112.0]`, `extraBellPivots:[[21.0,3.35,-112.0]]`, `bridgePivot[18.5,0.45,-116.8]`, `[3.4,0.16,9.2]` | 左右连敲双青铜大铃降下宣纸长桥！ |
| **11** | **错位双四臂旋风车八字庭院** | `sweepers` | `t3_windmill_yard`: `[18.5,0.20,-123.4]`, `[7.6,0.50,13.4]`; `sw_l3_1/2` (`[16.4,0.90,-120.6]` & `[20.6,0.90,-126.2]`) | 八字穿花躲过反向双四臂风车 |
| — | **★ 检查点 4** | `checkpoints[3]` | `[18.5, 1.45, -129.4]`（配磁石） | 开启 **四态连招试炼室（磁→轻→弹→飞）**！ |
| **12** | **【四态连招·壹】磁石窄桥 + 1.35m 矮门** | `magneticZones` + `lowGates` | 磁尺 `[18.5,0.35,-135.2]`, `[1.50,0.20,9.0]` → `t3_combo_deck` (`[18.5,0.23,-143.8]`, `[6.0,0.44,8.2]`) + `gate_l3_combo` (`[18.5,0.45,-142.2]`, `clearance:1.35m`) | 贴磁过窄桥，上岸立刻短按瘦身钻过 1.35m 紫檀门！ |
| **13** | **【四态连招·贰】朱砂高台跃升（+白玉电梯保底）** | `bouncePads` + `pistons` | 弹垫 `[18.5,0.65,-147.2]`, `boostY:12.6, boostZ:-7.2` 跃升 `+3.65m` 至 `t3_mid_sky_east` (`[18.5,3.88,-153.6]`, `y_top=4.10`); 东侧 `piston_l3_lift` (`x=22.6`) 保底 | 粘朱砂一飞冲天，保底电梯防卡死 |
| **14** | **【四态连招·叁】博山香塔热风登顶 `+7.95m` 云端** | `windZones` (`thermal`) | 在 `t3_mid_sky_east` 甩朱砂换纸鹤 `l3_p1..p5` → 热风 `[18.5,7.6,-160.2]`, `force[0,27.5,0]` 再升 `+3.85m` 至 `t3_sky_east_top` (`[18.5,7.73,-166.8]`, `y_top=7.95`) | 四种物态无缝接力攀上海拔 `+7.95m` 最高层！ |
| — | **★ 检查点 5** | `checkpoints[4]` | `[18.5, 8.95, -166.8]`（配 4 枚可补刷铜钱） | 90° 西折直面云端大风立交桥！ |
| **15** | **【益智 E】云端龙首风阀关停狂风横吹** | **`switches`** + `windZones` | `wind_l3_sky_gale` 横扫拱桥 (`force[0,0,-16.5]`); `sw_l3_sky_wind` 立于 `[14.2,7.95,-164.4]` (`projectile`, `disable_wind`, `targetId:'wind_l3_sky_gale'`) | 远程一弹击停高空侧向狂风，化天堑为通途！ |
| **16** | **云端立体跨轨立交拱桥西返（+7.95m！）** | `tracks` + `bridge` | `t3_sky_bridge_x`: `[9.2,7.73,-166.8]`, `[13.2,0.44,3.8]` (`env_arch_bridge.glb`) → 云端中轴台 `[0,7.73,-166.8]` (`[6.4,0.44,6.4]`) | 距底地板 17.5m 凌空西返中轴！ |
| **17** | **【益智 F】云端玄铁推块解封终极磁轨闸门** | **`puzzleBlocks`** | `t3_sky_block_deck`: `[0,7.73,-175.0]`, `[7.4,0.44,10.4]`; `pb_l3_sky_gate`: `spawn[-2.0,8.45,-173.0]`, `socketPos[+2.1,7.95,-178.4]`, `targetType:'gate'`, `targetPos[0,9.05,-180.0]` | 高空推箱解封终极磁轨闸门（掉落 0.6s 自动回位） |
| — | **★ 检查点 6** | `checkpoints[5]` | `[0, 8.95, -179.2]`（配磁石 `l3_mag4..5` + 墨洼） | 决战前补墨粘磁 |
| **18** | **云端八卦罗盘转盘校准磁轨** | **`turntables`** | `tt_l3_sky_align`: `center[0,7.95,-183.0]`, `radius:2.60`, `speed:0.95`, `clockwise:true` | 旋转中对正中轴切入凌空青铜尺！ |
| **19** | **凌空第一段磁吸青铜尺 + 裁纸刀摆锤 #3** | `magneticZones` + `pendulums` | `t3_bronze_ruler_final_1`: `[0,7.85,-190.2]`, `[1.45,0.20,9.0]`; `cutter_03` (`pivot[0,12.30,-190.2]`, `speed:1.95`) | 海拔 `+7.95m` 终极窄轨试炼（上半段） |
| **20** | **凌空第二段磁吸青铜尺 + 裁纸刀摆锤 #4** | `magneticZones` + `pendulums` | `t3_bronze_ruler_final_2`: `[0,7.85,-199.0]`, `[1.45,0.20,9.0]`; `cutter_04` (`pivot[0,12.30,-199.0]`, `speed:2.10`) | 海拔 `+7.95m` 终极窄轨试炼（下半段） |
| **21** | **【益智 G】凌空限时天青瓷珠极速门** | **`pressurePlates`** (`timedSec`) | `t3_pre_bell_sprint`: `[0,7.73,-206.8]`, `[5.6,0.44,7.2]`; `pp_l3_final_sprint`: `[0,7.95,-204.2]`, `requiredMass:3.8`, `timedSec:5.8`, `targetPos[0,9.05,-209.8]`（配瓷珠 `l3_cel5`） | 踩板吃瓷珠 5.8s 极速冲入最终绝壁击铃台！ |
| — | **★ 检查点 7** | `checkpoints[6]` | `[0, 8.95, -214.2]` on `t3_bell_plaza_final` (`[0,7.38,-214.5]`, `[5.6,1.15,7.6]`, `y_top=7.955`, 配 6 枚可补刷铜钱 `l3_c6..c11`) | **Test 3B 绝壁击铃同步台！** |
| **22** | **绝壁青铜铃吊桥终极破关** *(Test 3B 锚点!)* | `bellBridges` | `bell_finale`: `bellPivot[0, 10.78, -221.5]`, `bridgePivot[0, 7.95, -226.5]`, `[3.0, 0.16, 8.6]` | 100% 等价 Test 3B 相对矢量 `(Δx=+0.20, Δy=-2.29, Δz=+4.10)`！ |
| **23** | **绝壁立式双臂仪仗风车 → 皇家白玉玉玺云台** | `sweepers` + `goal` | `t3_goal_island`: `[0,7.70,-231.2]`, `[7.2,0.50,9.4]`; `sw_l3_final_arch`: `pivot[0,10.55,-229.0]`, `2臂`, `axis:'z'`, `speed:1.05` → 玉玺 `goal[0, 8.25, -233.6]` + 双重檐香塔仪仗！ | 穿过最后一道仪仗立式风车，荣登御案之巅！ |

---

## 五、60Hz Rapier 4/4 回归测试锚点锁定表（供 `@render-physics` & `@puzzle-levels` 对齐）

| 回归测试项 | 关卡 | 精确传送与判定坐标 | 相对 v4 变动说明 |
| :--- | :---: | :--- | :--- |
| **Test 1（贴地猛粘 4 钱）** | `level_01` | `teleportTo([0, 0.69, -3.2])`，`l1_c1..c4` 于 `z=-5.80..-6.85` | **零改动！100% 沿用** |
| **Test 2（极端偏心冲 15° 坡）** | `level_01` | `teleportTo([0, 0.70, -62.5])`，登顶 `p.z <= -69.2 && p.y >= 2.15`，`l1_c1..c3 + l1_b1` 存在 | **零改动！100% 沿用** |
| **Test 3A（强侧风毛笔双轨定身）** | `level_02` | `teleportTo([0, 0.84, -10.2])`，`l2_c1..c2` 存在 | **零改动！100% 沿用** |
| **Test 3B（第三关绝壁击铃）** | `level_03` | `teleportTo([0.20, 8.49, -217.4])`，`yaw=0.113`，绑定 `l3_c6..c7`，命中 `bell_finale` (`[0, 10.78, -221.5]`) | 仅随第 3 关扩至 23 关平移 1 行坐标，相对矢量 `(Δx=+0.20, Δy=-2.29, Δz=+4.10)` 严格等价！ |
| **Test 4（20 轮循环零泄漏）** | `level_01` | 全部 5 类新机制刚体/碰撞体均纳入 `baselineColliderCount` 并在 `mechanisms.dispose()` 100% 销毁 | 严格保证 `leakDiff === 0`！ |

---

## 六、本轮本地冗余文件安全清理清单（已执行核验）

已安全清理 **49 个冗余/过期本地文件（共释放 `14.75 MB`）**，零源码/GLB/贴图/音频/Draco/提交包受影响，零文档断链：
- `assets/blender_source/*.blend1`：清理全部 **40 个** Blender 自动备份文件（全部 40 个活跃 `.blend` 与 `materials_library.blend` 完好保留）。
- `assets/concept_art/`：清理 **3 个** 有损重复 `.jpg`（`v4_ballance_obstacles_ortho.jpg`、`v4_grand_study_diorama.jpg`、`v4_title_keyart_ref.jpg`），完整保留 `docs/05_ballance_level_and_art_plan.md` 引用的无损 `.png` 版本。
- `docs/screenshots/`：清理 **6 张** 已被 v4 截图取代的 v1 旧图（`01_title.png`、`02_level1_gameplay.png`、`03_level2_censer.png`、`04_level3_escape.png`、`06_ai_workshop_level.png`、`07_mobile_portrait.png`），完整保留唯一的海报/v3 实证截图（`05_victory_poster.png`、`08_v3~10_v3`）与全部 6 张 v4 展示图（`11_v4~16_v4`）。
