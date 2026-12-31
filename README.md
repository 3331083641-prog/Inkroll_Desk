# 《滚墨惊案》（Inkroll Desk）

> **第 21 届中国好创意大赛 · 百度 S5 AI 互动内容专项赛 参赛作品**  
> 东方宋明文房微缩 3D 物理平衡 × **AI「一笔成案 · Ink to World」手绘水墨实时生成 3D 物理世界** H5 游戏 — 融合《平衡球》精密轨道手感 × 《块魂》复合刚体粘附畸变 × 《大神 Ōkami》禅意慢镜挥毫造物。

<p align="center">
  <img src="assets/submission/s5_icon_1x1.png" width="180" alt="滚墨惊案 1:1 图标" />
  <img src="assets/concept_art/scene_02_censer.png" width="460" alt="博山熏风概念图" />
</p>

---

## 一、核心创意与玩法亮点

玩家操控一只戴着飘动朱砂红巾的**微缩纸艺小狸奴（宋代书房小猫）**，踩在一颗充满粘性的**生松烟墨团**上，在放大 50 倍的老花梨木宋明书案上翻滚闯关：

1. **复合刚体原子化焊接与防穿模抬升（Zero-Clip Local Collider Welding）**  
   基于 `@dimforge/rapier3d-compat`（Rust WASM，`60Hz` 固定步长，`gravity = [0, -18, 0]`，`numSolverIterations = 8`，主刚体 `CCD` 常开），严禁动态刚体使用 `trimesh`（铜钱 `cylinder`、竹算筹 `capsule`、印泥/磁石 `roundCuboid`、瓷珠/纸鹤 `ball`、毛笔双轨 `capsule`）。触发粘附同一物理帧内原子注销旧刚体、软墨径向内嵌 **15%**，并通过向下支撑射线自动检测与法向平稳抬升主刚体，彻底根治贴地猛粘弹飞。
2. **虚拟质量 + 22%~30% 受控偏心 + 70/30 混合驱动 + 自动脱困**  
   焊接子碰撞体统一设为极小物理质量（`0.001`）保护惯性张量不失控，在代码层实时汇总虚拟质量矢量并将等效质心偏移严格钳制在 **`0.11m~0.15m`（`22%~30% R`）**；采用 **70% 相对相机滚动扭矩 + 30% 质心水平助推** 与 `0.35s` 低速最高 `1.8×` 爬坡自动脱困，单侧满粘重物仍可在 `1.47s` 内欢乐摇摆冲上 `15°` 熟宣斜坡。
3. **定身蓄力甩墨（阻尼 `4.0` 防滑崖 × 优先级剥离 × 铜铃磁吸弹道 × 150ms 免碰）**  
   按住 `Space`（移动端按住右侧大按钮）立即拉升水平阻尼至 `4.0` 稳住崖边位移：
   - **短按（< 0.30s）战术瘦身**：优先剥离最外层竹算筹与轻杂物，一秒瘦身钻过净高 **1.35m** 紫檀笔架矮门；
   - **长按（0.50s~0.80s 满蓄）重炮破铃**：优先发射开元通宝（`14~20 m/s + vy 3.0` 抛物线 + `14° / 1.5m` 悬空铜铃智能磁吸纠偏 + `150ms` 本体免碰 + `600ms` 防二次粘附 + `40ms` 微顿帧），远程击响彼岸青铜大铃放下熟宣吊桥。
4. **借鉴 xQc《Rolly》的四款 `[1-4]` 可换乘座驾、关节化小狸奴 `S` 键翻身倒踩急刹与 `F2/Tab` 实时物理调参**  
   - **关节化小狸奴**：独立双臂与双后足枢轴，滚动时交替蹬踏、高偏心时双臂水平张开走钢丝救球，高速按 `S` 刹车时原地 **180° 翻身倒踩急刹**；
   - **`[1-4]` 实时换乘座驾**：`1 生松烟墨团`、`2 鎏金徽墨轮`（洒金箔屑）、`3 桂花麻团酥`（立体芝麻点心精模，滚动时向地面物理掉落芝麻酥屑）、`4 汝窑天青球`（`1.28×` 极速切弯）；
   - **`F2 / Tab` 物理调试与实时调参面板**：一键开关 Rapier 原生碰撞体线框、3D 虚拟质心箭头、离心抛物线预览、实时重力/驱动/转向/偏心滑块及内置 4 项 60Hz 回归自检器。

### 六大文房小物物理词条矩阵

| 文房小物 | 物理特性 | 策略用法 |
| :--- | :--- | :--- |
| **开元通宝（铜钱）** | 极重、强偏心、强抗风、高动量 | 压重通过强侧风毛笔双轨；长按蓄力作高速炮弹击响铜铃 |
| **朱砂印泥块** | 高弹性（`0.88`）、超强抓地力（`1.35`） | 借高弹跳与跳台跃过熟宣断坑，攀爬湿滑坡道 |
| **揉皱宣纸鹤** | 极轻、超高热风浮力（`+1.65`） | 甩光铜钱后粘附 2~3 只，驶入博山香炉热风柱盘旋升空 |
| **竹算筹** | 细长刚体极大破坏滚圆度（`+0.36`） | 制造“拄拐杖颠簸”喜剧名场面；短按甩墨优先脱身 |
| **天青瓷珠（佛珠）** | 极低摩擦（`0.18`）、反向修圆（`-0.22`） | 自动填补凹坑显著降低偏心率，修复滚圆度丝滑提速 |
| **磁石镇纸碎块** | 靠近青铜尺触发法向磁吸与居中稳轨 | 贴紧青铜镇尺窄桥防侧滑，从容躲避摆锤裁纸刀 |

### 四大 AI 互动模块（双轨透明 AI：默认毫秒级本地水墨/语义引擎离线零报错 + 可选云端大模型增强）

- **【v7 招牌核心玩法】AI「一笔成案 · Ink to World」（手绘水墨实时生长为 3D Rapier 物理实体）**：
  - 闯关途中随时按 **`E`**（或点击右下角 / 移动端 **`落墨`** 触控键）进入 **`0.06×` 禅意子弹时间**，在透明全屏宣纸画布上用鼠标或手指直接挥毫（基于开源 `perfect-freehand` 渲染毛笔粗细提按与湿墨晕边），**本地水墨几何 + 3D 地形意图引擎**（`<5ms` 零 API Key 离线可用，或开启 `aiConfig` 切换**云端大模型识墨**）即时将笔势生长为 **5 大真实 Rapier 3D 物理造物**：
    1. **墨竹飞桥（`ink_bridge`，耗墨 22–38）**：跨沟画线生长为宋韵曲面竹木长桥（6–14 段切向重叠碰撞体 + 弧拱微抬防卡缝），滚墨直渡天堑；
    2. **落墨御风（`ink_wind`，耗墨 20）**：画箭头/S 纹/螺旋生成定向强风道或升空热风柱，与宣纸鹤触发 **`1.45×`** 乘风协同；
    3. **画墨为障（`ink_barrier`，耗墨 15）**：冰面/弯道边画 C 弧筑起高弹青瓷玉屏（弹性系数 `0.84`），反弹折锋护猫周全；
    4. **点墨成镇（`ink_weight`，耗墨 18）**：画闭合圆圈坠落 `12.0` 重真刚体端砚镇石，直接压开八卦衡重压板、撬动跷跷板与双台滑轮配重；
    5. **丹墨跃鼓（`ink_trampoline`，耗墨 20）**：画 V 角/锯齿化作朱砂丝面弹跳鼓，高抛跃过高墙与断沟！
  - **有限墨量策略经济（`0–100`）**：开局 `100` 墨、同屏上限 `6` 件造物、按 **`Z`** 洗墨撤回返还 **`75%`** 墨量、滚经墨洼补墨 **`+35`**、新检查点 **`+25`**、跌落重生保底 **`≥60`** 永不卡死；通关自动评定 **`素手宗师 / 神笔造化 / 墨桥飞渡 / 借风御墨 / 点石成金 / 丹墨惊鸿`** 等创意称号，并将玩家亲手绘制的真实笔迹以水墨暗纹印入《文房奇物志》竖版海报！
- **AI 案灵实时毒舌评书官（朱批弹幕）**：内置 `80+` 条按 21 种实时遥测与落墨造物状态（含五大造物、补墨、撤回、偏心爆表、竹签拄拐、卡门嘲讽、百步打铃等）精准分桶的宋代话本 × 现代幽默朱批词库，支持一键开启 OpenAI 兼容大模型 API 增强。
- **通关《文房奇物志》AI 创意藏品海报**：冲入白玉玉玺瞬间，对玩家滚出的复合墨团执行 Three.js 离屏 3D 定妆拍摄，自动赐名、撰写宋风打油诗、评定「一笔成案」造物风格印章、叠加手绘笔迹水墨暗纹并合成 720×1280 竖版 PNG 海报，支持一键下载分享。
- **AI“一句话造案”迷你工坊（32 种程序化 3D 微缩造物 × 全 v6/v7 机枢 × 8 大光影意境）**：输入任意自然语言灵感，边打字边实时预览氛围/定制小物/机关配比；支持大模型 API 与零报错本地语义空间引擎双轨输出。
- **百廿机枢（120 种不重复障碍与益智机关）× 8 大迥异宋明意境章节 × 开源微缩电影级 PBR 渲染**：深度借鉴 GitHub 开源滚球与物理解谜项目（`perfect-freehand` / `$Q` / `OpenBallance` / `OpenMBU` / `Neverball` / `dimforge/rapier` / `SebLague/Portals` 等，详见 [docs/07_v6_120_obstacles_research_and_design.md](docs/07_v6_120_obstacles_research_and_design.md) 与 [docs/08_v7_ink_to_world_design.md](docs/08_v7_ink_to_world_design.md)），全引擎汇聚 **24+ 类互动机枢 + 5 类玩家手绘 3D 墨物**，覆盖 **8 大完全差异化宋明意境章节 × 每回 15 道不重复机枢 = 120 种独立障碍 (`OBS_001`–`OBS_120`，其中 74 种核心益智解谜)**；采用开源 **`pmndrs/postprocessing` + `N8python/n8ao` + `AGX` + `Bloom` + `SMAA` + `MeshPhysicalMaterial`** 渲染管线与 44 件高精 Draco GLB，通过 **`audit_levels_v6.mjs`（120/120 OBS · 8/8 意境 · 0 错误 0 警告）** 与 **7/7 60Hz Rapier 回归全检（20 轮 0 泄漏）**。

---

## 二、v7「一笔成案 · Ink to World」实机运行截图展示

| v7 极简全屏主界面（AI 一笔成案 × 八回百廿机枢） | 《玩法图鉴》「一笔成案 · 五大水墨造物」专页 |
| :---: | :---: |
| ![v7 Title Ink to World](docs/screenshots/v7_01_title_ink_to_world.png) | ![v7 Compendium Ink Tab](docs/screenshots/v7_02_compendium_ink_tab.png) |
| **禅意慢镜「落墨」挥毫：AI 实时预测《墨竹飞桥》耗墨 26** | **松手成案：真实 3D 曲面墨竹飞桥破空生长（`墨 70 · 1/6`）** |
| ![v7 Drawing Bridge Live](docs/screenshots/v7_03_ink_drawing_bridge_live.png) | ![v7 3D Ink Bridge Grown](docs/screenshots/v7_04_ink_bridge_3d_grown.png) |
| **画圆《点墨成镇》：真刚体端砚重镇压开八卦衡重石门** | **第四回《汝窑水榭》冰面手绘《落墨御风》+《画墨为障》玉屏** |
| ![v7 Ink Weight on Plate](docs/screenshots/v7_05_ink_weight_on_plate.png) | ![v7 Ch4 Ink Wind Barrier](docs/screenshots/v7_06_ch4_ink_wind_barrier.png) |
| **60Hz Rapier 7/7 全套回归 PASS（含⑦一笔成案 · 0 泄漏）** | **第八回《九霄观星》星河双极漩涡 × 墨池 HUD** |
| ![v7 Physics 7 of 7 PASS](docs/screenshots/v7_07_physics_7of7_pass.png) | ![v7 Ch8 Celestial Ink HUD](docs/screenshots/v7_08_ch8_celestial_ink_hud.png) |
| **移动端 `390×844` 触控 HUD（`落墨` + `甩` 零重叠）** | **移动端 `390×844` 单指手绘「落墨成案」宣纸画布** |
| <img src="docs/screenshots/v7_09_mobile_gameplay_hud.png" width="240" alt="v7 Mobile HUD" /> | <img src="docs/screenshots/v7_09b_mobile_ink_overlay.png" width="240" alt="v7 Mobile Ink Overlay" /> |

---

## 三、系统技术架构图

```mermaid
flowchart LR
  subgraph Pipeline["离线资产管线 (Nano Banana 3 + Blender 5.2.2)"]
    NB["概念图 / 三视图 / 材质板"] --> TEX["1024px 宋明 PBR 贴图 & 法线/粗糙度"]
    TEX --> MAT["materials_library.blend (37 PBR材质)"]
    MAT --> BL["Blender 5.2.2 高精雕琢 + 5件v5机关与明式家具"]
    BL --> DRACO["Draco Level 6 GLB (44模型 / 6.032MB)"]
  end

  subgraph Runtime["H5 前端运行时 (Vite 6 + React 19 + TS)"]
    THREE["Three.js r175 + N8AO + Postprocessing (AGX/Bloom/SMAA) + 8大动态意境厅"]
    RAPIER["@dimforge/rapier3d-compat (60Hz 复合刚体 · 7/7回归)"]
    INK["InkConstructManager (一笔成案：5类手绘3D物理墨物 + 0-100有限墨池)"]
    CAT["PaperCatController (二阶弹簧阻尼)"]
    MECH["Mechanisms (24+物理机枢：传送带/碎板/弹鼓/墨镜/顺解/特种地表/波桥/推墙/太极涡/滑轮等)"]
    TONE["Tone.js 单调防冲突材质音效 + 古风BGM"]
    ZUSTAND["Zustand 节流状态桥 (12Hz HUD遥测 + 机枢X/15 + 墨量进度)"]
    AI["四大AI系统 (一笔成案识墨 / 案灵评书 / 手绘暗纹海报 / 一句话造案)"]
    UI["perfect-freehand 宣纸挥毫画布 + 八回极简宋韵UI + 百廿机枢全图鉴"]
  end

  DRACO --> THREE
  TEX --> THREE
  RAPIER <--> THREE
  RAPIER <--> INK
  INK <--> MECH
  RAPIER --> CAT
  MECH <--> RAPIER
  RAPIER --> TONE
  RAPIER --> ZUSTAND
  ZUSTAND --> AI
  ZUSTAND --> UI
  THREE --> AI
```

---

## 四、Blender 5.2.2 自动化建模与 Draco 导出管线

全部 3D 资产均严格参照统一比例尺（`1 BU = 1 Meter`，核心墨团初始半径 `0.50m`，紫檀笔架矮门净高 `1.35m`），由 `blender_pipeline/` 一键调用本地 Blender 5.2.2 LTS 无头构建并导出：

```powershell
$BLENDER = "D:\Codex\blender-5.2.2\blender-5.2.2-windows-x64\blender.exe"

# 1. 生成 1024px 宋明无缝 PBR 贴图、法线图、粗糙度图与海报底图
& $BLENDER --background --python blender_pipeline/prepare_v5_textures.py

# 2. 构建唯一共享材质库 assets/blender_source/materials_library.blend (37 套 PBR 材质)
& $BLENDER --background --python blender_pipeline/setup_palette.py

# 3. 批量高精雕琢主角、6大文房小物、4大地标、Ballance 与 v5 五大益智机关及明式书房陈设
& $BLENDER --background --python blender_pipeline/build_hero_and_props.py
& $BLENDER --background --python blender_pipeline/build_landmarks_and_mechs.py
& $BLENDER --background --python blender_pipeline/build_study_environment.py
& $BLENDER --background --python blender_pipeline/build_v4_ballance_and_hall.py
& $BLENDER --background --python blender_pipeline/build_v5_puzzles_and_furniture.py

# 4. 自动化法线校验、面数预算质检与 Draco Level 6 压缩导出 (public/models/)
& $BLENDER --background --python blender_pipeline/export_glb_draco.py
```

- **面数与体积审计报告**：详见 [docs/blender_asset_audit.json](docs/blender_asset_audit.json)（**44 个 Draco Level-6 GLB** 100% 通过单件面数预算，涵盖 5 件 v5 新增益智机关与明式官帽椅书案组，总计 **`6.032 MB`**）。
- **v7「一笔成案 · Ink to World」架构与双轨 AI 识墨规格书**：详见 [docs/08_v7_ink_to_world_design.md](docs/08_v7_ink_to_world_design.md)（`perfect-freehand` 宣纸笔势渲染、本地 `<5ms` + 云端可选识墨、5 类 3D Rapier 造物、0–100 有限墨量经济与 **7/7 60Hz Rapier 回归全检**）。
- **v6 GitHub 开源调研与百廿机枢（120 障碍 × 8 迥异环境）总设计蓝图**：详见 [docs/07_v6_120_obstacles_research_and_design.md](docs/07_v6_120_obstacles_research_and_design.md) 与 [src/levels/obstacleCatalog.ts](src/levels/obstacleCatalog.ts)（8 大意境章节 × 每回 15 道不重复机枢 = `120/120` 唯一 `OBS_001`–`OBS_120`，`node scripts/audit_levels_v6.mjs` **0 错误 0 警告**）。
- **v5 渲染引擎升级与高工艺 PBR 规格书**：详见 [docs/06_v5_engine_and_puzzle_plan.md](docs/06_v5_engine_and_puzzle_plan.md)。
- **物理审计与回归测试报告**：详见 [docs/04_physics_audit_and_fix.md](docs/04_physics_audit_and_fix.md)。

---

## 五、本地开发、构建与百度 S5 交付包说明

### 环境要求
- Node.js `>= 20`（实测 `v24.15.0`）

### 运行与构建命令

```bash
# 安装依赖
npm install

# 本地开发预览
npm run dev

# TypeScript 类型检查 + Vite 生产构建（base: './' 全相对路径）
npm run build

# 启动生产构建本地预览
npm run preview
```

### 操控指南
- **PC 端**：`WASD` / 方向键相对视角滚动（高速按 `S` 触发小狸奴 180° 翻身倒踩急刹） · **`E` 进入/退出「落墨成案」禅意慢镜画布（左键拖曳手绘水墨生成 3D 物理造物）** · **`Z` 洗墨撤回最新造物（返还 75% 墨量）** · `1 / 2 / 3 / 4` 实时换乘四款文房座驾 · `Q` 或鼠标右键拖拽旋转视角（`Shift + Q/E` 90° 快速切视角） · `Space` 短按甩外层杂物瘦身 / 长按蓄力发射重物炮弹 · `F` 印泥弹跳 · `R` 秒回检查点 · `F2 / Tab` 物理线框调试与 7 项回归面板 · `Esc` 退出落墨或暂停
- **移动端**：左手半透明宣纸虚拟摇杆控球 · 滑屏平滑转视角 · 右手 **`落墨`** 键单指手绘 3D 物理墨物 + **`甩`** 按钮按住蓄力/松手甩墨

### 百度 S5 H5 合规交付包
- 成品压缩包路径：`dist_submission/Inkroll_Desk_BaiduS5_H5.zip`
- 最终压缩体积：**`8.378 MB`**（共 79 个文件，含 **v7「一笔成案」AI 挥毫造物系统**、**8 回 120 道独立障碍与益智机关**、44 件 Draco Level-6 高精 3D 模型、23 张 1024px 宋明 PBR 贴图/法线/粗糙度、开源 `N8AO + Postprocessing + perfect-freehand` 渲染管线、古风 BGM 与本地离线 Draco 解码器，远低于 50 MB 赛事红线与 18 MB 冲刺目标），零外网 CDN 依赖，全相对路径即解压即运行。

---

## 六、目录索引

- `docs/`：技术与引擎选型报告（[01_tech_engine_research.md](docs/01_tech_engine_research.md)）、美术与数值圣经（[02_art_bible_and_specs.md](docs/02_art_bible_and_specs.md)）、关卡与物理规格（[03_level_and_physics_spec.md](docs/03_level_and_physics_spec.md)）、参赛核验清单（[04_submission_checklist.md](docs/04_submission_checklist.md)）、v4 *Ballance* 关卡与美术定稿（[05_ballance_level_and_art_plan.md](docs/05_ballance_level_and_art_plan.md)）、v5 渲染与 PBR 规格（[06_v5_engine_and_puzzle_plan.md](docs/06_v5_engine_and_puzzle_plan.md)）、v6 GitHub 开源调研与百廿机枢设计蓝图（[07_v6_120_obstacles_research_and_design.md](docs/07_v6_120_obstacles_research_and_design.md)）、v7「一笔成案 · Ink to World」核心架构设计（[08_v7_ink_to_world_design.md](docs/08_v7_ink_to_world_design.md)）及 v7 实机截图
- `scripts/`：八回 120 障碍零穿模/零死锁几何审计脚本（[audit_levels_v6.mjs](scripts/audit_levels_v6.mjs)）与 v7 端到端手绘挥毫 + 7/7 回归自动化验收脚本（[verify_v7_browser.py](scripts/verify_v7_browser.py)）
- `assets/concept_art/`：17 张概念图、正交三视图、无缝 PBR 材质板、UI 稿与高精参考图
- `assets/submission/`：百度 S5 1:1 图标与 9:16 竖版封面
- `assets/blender_source/`：共享材质库 `materials_library.blend`（37 套 PBR 材质）与 44 个高精模型 `.blend` 源文件
- `blender_pipeline/`：Blender 5.2.2 自动化 1024px 纹理、建模、导出与 BGM 合成脚本
- `src/`：`core/`（含 `RenderPipeline.ts` 与 `InkConstructManager.ts`）、`entities/`（24+ 物理机制）、`levels/`（8 回 `level_01..08.json` + 120 机枢目录 `obstacleCatalog.ts`）、`ai/`（含 `inkStrokeRecognizer.ts`）、`audio/`、`ui/`（含 `InkDrawOverlay.tsx` 与 `ObstacleCompendiumModal.tsx`）、`store/`
- `public/`：`models/`（44 件 Draco GLB）、`textures/`（23 张 1024px 贴图/法线/粗糙度）、`audio/`（循环古风 MP3）、`draco/`（离线解码器）
- `dist_submission/`：`Inkroll_Desk_BaiduS5_H5.zip`（8.378 MB）
