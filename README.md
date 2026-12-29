# 《滚墨惊案》（Inkroll Desk）

> **第 21 届中国好创意大赛 · 百度 S5 AI 互动内容专项赛 参赛作品**  
> 东方宋明文房微缩 3D 物理平衡互动 H5 游戏 — 融合《平衡球》精密轨道手感 × 《Rolly》踩球喜感动态损耗 × 《块魂》复合刚体粘附畸变。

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

### 三大 AI 互动模块（API 可配置 + 强本地离线兜底，无网评审 0 报错）

- **AI 案灵实时毒舌评书官（朱批弹幕）**：内置 `72` 条按 13 种实时遥测状态（偏心爆表、竹签拄拐、卡门嘲讽、百步打铃、案边救球等）精准分桶的宋代话本 × 现代幽默朱批词库，并支持一键开启 OpenAI 兼容大模型 API 增强。
- **通关《文房奇物志》AI 藏品海报**：冲入白玉玉玺瞬间，对玩家滚出的独一无二复合墨团执行 Three.js 离屏 3D 定妆拍摄，自动赐名、撰写宋风打油诗、加盖定制朱砂篆印并合成 720×1280 竖版 PNG 海报，支持一键下载分享。
- **AI“一句话造案”迷你工坊（32 种实时程序化 3D 微缩造物 + 6 大光影氛围）**：输入任意自然语言灵感（如“月夜红灯笼古桥，满桌青铜剑与风车跷跷板”或“雪落寒梅御书房，桂花糕太湖石配移动纸筏与热风”），边打字边实时预览氛围/定制小物/沿途微缩景致与机关配比；支持大模型 API 与零报错本地语义空间引擎双轨输出，实时雕琢 32 种可粘附 3D 定制小物与 12+ 重多层盘旋 3D 机关书案。
- **v6 百廿机枢（120 种不重复障碍与益智机关）× 8 大迥异宋明意境章节 × 开源微缩电影级 PBR 渲染**：深度借鉴 GitHub 开源滚球与物理解谜项目（`OpenBallance` / `Ballanced` / `BallanceModLoader` / `OpenMBU` / `MarbleItUp` / `Neverball` / `dimforge/rapier` / `SebLague/Portals` 等，详见 [docs/07_v6_120_obstacles_research_and_design.md](docs/07_v6_120_obstacles_research_and_design.md)），在原有 14 类机关基础上新增 **10 大全新互动物理机制**（**织锦/竹滚/青铜链/星河传送带、脆宣/裂瓷/寒冰/脆竹塌落板、弹性青铜鼓/玉莲/星珠弹珠器、太极墨镜双面传送门、五行多节点顺序解谜锁、玄冰/滞墨/疾墨/失重特种地表、电动周期凸轮波浪桥、水平书压/青铜撞锤推墙、太极磁极反斥漩涡、双台滑轮配重升降机**，全引擎共 **24+ 类机制**），拓展为 **8 大完全差异化宋明意境章节 × 每回 15 道不重复机枢 = 120 种独立障碍 (`OBS_001`–`OBS_120`，其中 74 种核心益智解谜)**，内置交互式 **《百廿机枢 · 120 种障碍与益智全图鉴》** 与局内 **`机枢 X/15`** 实时追踪；同时沿用开源 **`pmndrs/postprocessing` + `N8python/n8ao` + `AGX` + `Bloom` + `SMAA` + `MeshPhysicalMaterial`** 渲染管线与 44 件高精 Draco GLB，通过 **`audit_levels_v6.mjs`（120/120 OBS · 8/8 意境 · 0 错误 0 警告）** 与 **6/6 60Hz Rapier 回归全检（20 轮 0 泄漏）**。

---

## 二、v6 实机运行截图展示（8 大迥异宋明意境 × 120 种独立机枢 × 6/6 物理全检）

| v6 八回极简全屏主界面（实时意境切换） | 《百廿机枢 · 120 种障碍与益智全图鉴》 |
| :---: | :---: |
| ![v6 Title 8 Chapters](docs/screenshots/v6_01_title_8chapters.png) | ![v6 Compendium 120](docs/screenshots/v6_02_compendium_120.png) |
| **第一回 · 初出砚池（晨曦宋明书房）** | **第二回 · 博山熏风（烟雨熏香博山阁）** |
| ![v6 Ch1 Morning Study](docs/screenshots/v6_03_ch1_morning_study.png) | ![v6 Ch2 Incense Pavilion](docs/screenshots/v6_04_ch2_incense_pavilion.png) |
| **第三回 · 惊案大逃亡（烛影夜案藏书廊）** | **第四回 · 汝窑水榭（天青窑火水庭榭）** |
| ![v6 Ch3 Midnight Lantern](docs/screenshots/v6_05_ch3_midnight_lantern.png) | ![v6 Ch4 Celadon Water Court](docs/screenshots/v6_06_ch4_celadon_water_court.png) |
| **第五回 · 霜枫竹涧（秋林丹枫悬竹崖）** | **第六回 · 踏雪寻梅（寒梅冰砚凌雪楼）** |
| ![v6 Ch5 Autumn Bamboo](docs/screenshots/v6_07_ch5_autumn_bamboo_canyon.png) | ![v6 Ch6 Snow Plum Loft](docs/screenshots/v6_08_ch6_snow_plum_loft.png) |
| **第七回 · 典籍机枢（御府金匮榫卯库）** | **第八回 · 九霄观星（天枢星轨九霄台）** |
| ![v6 Ch7 Imperial Clockwork](docs/screenshots/v6_09_ch7_imperial_clockwork.png) | ![v6 Ch8 Celestial Observatory](docs/screenshots/v6_10_ch8_celestial_observatory.png) |
| **60Hz Rapier 6/6 全套回归 PASS（0 泄漏）** | **移动端竖屏 8 回选择与九霄观星适配（`390×844`）** |
| ![v6 Physics 6 of 6 PASS](docs/screenshots/v6_11_physics_6of6_pass.png) | <img src="docs/screenshots/v6_13_mobile_title_8ch.png" width="240" alt="v6 Mobile 8 Chapters" /> |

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
    RAPIER["@dimforge/rapier3d-compat (60Hz 复合刚体 · 6/6回归)"]
    CAT["PaperCatController (二阶弹簧阻尼)"]
    MECH["Mechanisms (24+物理机枢：传送带/碎板/弹鼓/墨镜/顺解/特种地表/波桥/推墙/太极涡/滑轮等)"]
    TONE["Tone.js 程序化材质音效 + 古风BGM"]
    ZUSTAND["Zustand 节流状态桥 (12Hz HUD遥测 + 机枢X/15进度)"]
    AI["三大AI系统 (案灵评书 / 文物海报 / v6全机制一句话造案)"]
    UI["八回极简宋韵 UI + 百廿机枢全图鉴(120) + 移动端触控"]
  end

  DRACO --> THREE
  TEX --> THREE
  RAPIER <--> THREE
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
- **v6 GitHub 开源调研与百廿机枢（120 障碍 × 8 迥异环境）总设计蓝图**：详见 [docs/07_v6_120_obstacles_research_and_design.md](docs/07_v6_120_obstacles_research_and_design.md) 与 [src/levels/obstacleCatalog.ts](src/levels/obstacleCatalog.ts)（8 大意境章节 × 每回 15 道不重复机枢 = `120/120` 唯一 `OBS_001`–`OBS_120`，`node scripts/audit_levels_v6.mjs` **0 错误 0 警告**，60Hz 实机回归 **6/6 PASS**，20 轮循环 `0` 碰撞体泄漏）。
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
- **PC 端**：`WASD` / 方向键相对视角滚动（高速按 `S` 触发小狸奴 180° 翻身倒踩急刹） · `1 / 2 / 3 / 4` 实时换乘四款文房座驾 · `Q / E` 或鼠标右键拖拽旋转视角（`Shift + Q/E` 90° 快速切视角） · `Space` 短按甩外层杂物瘦身 / 长按蓄力发射重物炮弹 · `F` 印泥弹跳 · `R` 秒回检查点 · `F2 / Tab` 物理线框调试与实时手感调参面板 · `Esc` 暂停
- **移动端**：左手半透明宣纸虚拟摇杆控球 · 滑屏平滑转视角 · 右手大按钮按住蓄力/松手甩墨

### 百度 S5 H5 合规交付包
- 成品压缩包路径：`dist_submission/Inkroll_Desk_BaiduS5_H5.zip`
- 最终压缩体积：**`8.348 MB`**（共 79 个文件，含全部 **8 回 120 道独立障碍与益智机关**、44 件 Draco Level-6 高精 3D 模型、23 张 1024px 宋明 PBR 贴图/法线/粗糙度、开源 `N8AO + Postprocessing` 渲染管线、古风 BGM 与本地离线 Draco 解码器，远低于 50 MB 赛事红线与 18 MB 冲刺目标），零外网 CDN 依赖，全相对路径即解压即运行。

---

## 六、目录索引

- `docs/`：技术与引擎选型报告（[01_tech_engine_research.md](docs/01_tech_engine_research.md)）、美术与数值圣经（[02_art_bible_and_specs.md](docs/02_art_bible_and_specs.md)）、关卡与物理规格（[03_level_and_physics_spec.md](docs/03_level_and_physics_spec.md)）、参赛核验清单（[04_submission_checklist.md](docs/04_submission_checklist.md)）、v4 *Ballance* 关卡与美术定稿（[05_ballance_level_and_art_plan.md](docs/05_ballance_level_and_art_plan.md)）、v5 渲染与 PBR 规格（[06_v5_engine_and_puzzle_plan.md](docs/06_v5_engine_and_puzzle_plan.md)）、v6 GitHub 开源调研与百廿机枢设计蓝图（[07_v6_120_obstacles_research_and_design.md](docs/07_v6_120_obstacles_research_and_design.md)）及 v6 八回实机截图
- `scripts/`：v6 八回 120 障碍零穿模/零死锁几何审计脚本（[audit_levels_v6.mjs](scripts/audit_levels_v6.mjs)）与无头浏览器自动化验收脚本（[verify_v6_browser.py](scripts/verify_v6_browser.py)）
- `assets/concept_art/`：17 张概念图、正交三视图、无缝 PBR 材质板、UI 稿与高精参考图
- `assets/submission/`：百度 S5 1:1 图标与 9:16 竖版封面
- `assets/blender_source/`：共享材质库 `materials_library.blend`（37 套 PBR 材质）与 44 个高精模型 `.blend` 源文件
- `blender_pipeline/`：Blender 5.2.2 自动化 1024px 纹理、建模、导出与 BGM 合成脚本
- `src/`：`core/`（含 `RenderPipeline.ts`）、`entities/`（24+ 物理机制）、`levels/`（8 回 `level_01..08.json` + 120 机枢目录 `obstacleCatalog.ts`）、`ai/`、`audio/`、`ui/`（含 `ObstacleCompendiumModal.tsx`）、`store/`
- `public/`：`models/`（44 件 Draco GLB）、`textures/`（23 张 1024px 贴图/法线/粗糙度）、`audio/`（循环古风 MP3）、`draco/`（离线解码器）
- `dist_submission/`：`Inkroll_Desk_BaiduS5_H5.zip`（8.348 MB）
