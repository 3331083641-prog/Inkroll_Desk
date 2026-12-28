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

1. **复合刚体实时局部坐标焊接（Local Collider Welding）**  
   基于 `@dimforge/rapier3d-compat`（Rust WASM）原生刚体 API，滚过的一切文房小物均按真实世界碰撞姿态转换至墨团局部坐标系，略微内嵌 **12%** 陷入软墨表面，并原子挂载子 Collider 形成歪七扭八的复合刚体。
2. **受控失衡钳制算法（Controlled Eccentricity Clamping）**  
   实时汇总附着物偏心矢量并计算偏心率（`0%~100%`），将物理等效质心偏移钳制在核心半径 **25%~35%** 的黄金区间并叠加防卡死辅助滚动力矩，确保“视觉歪斜颠簸笑点拉满，手感始终可控可救”。
3. **蓄力离心甩墨（短按瘦身 × 长按炮弹）**  
   按住 `Space`（移动端按住右侧大按钮）原地高速自转并显示朱砂切线瞄准线：
   - **短按（< 0.35s）战术瘦身**：优先甩掉最外层碍事的竹算筹/多余铜钱，丝滑钻过净高严格 **1.35m** 的紫檀笔架矮门；
   - **长按（≥ 0.35s）离心炮弹**：将开元通宝等重物按切线高速射出，远程击响悬空青铜大铃放下熟宣纸吊桥。
4. **纸艺小狸奴二阶弹簧阻尼控制器 & 动态损耗吸墨恢复**  
   小狸奴纯视觉不卡门，随复合墨团动态最高包络点实时踏步、歪身救球、低门蹲身与红巾随风飘动；撞击裁纸刀摆锤或跌落时触发 `0.28s` 慢动作附着物爆散并使核心墨团缩小 `12%`（下限 `55%`），滚过墨洼可吸墨回血。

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
- **AI“一句话造案”迷你工坊**：输入自然语言描述（如“狂风很大、全是铜钱和断桥铜铃的地狱书案”），经大模型或本地关键词规则引擎输出通过运行时 Schema 校验的 JSON 赛道配置，一键铺宣开滚。

---

## 二、实机运行截图展示

| 书案总卷与第一回《初出砚池》 | 第二回《博山熏风》 |
| :---: | :---: |
| ![Level 1](docs/screenshots/02_level1_gameplay.png) | ![Level 2](docs/screenshots/03_level2_censer.png) |
| **第三回《惊案大逃亡》** | **通关《文房奇物志》3D 定妆文物海报** |
| ![Level 3](docs/screenshots/04_level3_escape.png) | ![Poster](docs/screenshots/05_victory_poster.png) |
| **AI“一句话造案”实时生成书案** | **移动端竖屏双拇指触控适配 (`390×844`)** |
| ![AI Level](docs/screenshots/06_ai_workshop_level.png) | <img src="docs/screenshots/07_mobile_portrait.png" width="240" alt="Mobile Portrait" /> |

---

## 三、系统技术架构图

```mermaid
flowchart LR
  subgraph Pipeline["离线资产管线 (Nano Banana 3 + Blender 5.2.2)"]
    NB["概念图 / 三视图 / 材质板"] --> TEX["512px 无缝贴图 & 法线"]
    TEX --> MAT["materials_library.blend (17 PBR材质)"]
    MAT --> BL["Blender 5.2.2 自动化建模脚本"]
    BL --> DRACO["Draco Level 6 GLB (19模型 / 0.63MB)"]
  end

  subgraph Runtime["H5 前端运行时 (Vite 6 + React 19 + TS)"]
    THREE["Three.js 渲染与离屏3D摄影棚"]
    RAPIER["@dimforge/rapier3d-compat (60Hz 复合刚体)"]
    CAT["PaperCatController (二阶弹簧阻尼)"]
    MECH["Mechanisms (风场/热气流/磁轨/摆锤/铜铃吊桥)"]
    TONE["Tone.js 程序化材质音效 + 139KB 古风BGM"]
    ZUSTAND["Zustand 节流状态桥 (12Hz HUD遥测)"]
    AI["三大AI系统 (案灵评书 / 文物海报 / 一句话造案)"]
    UI["东方卷轴 HUD + 移动端摇杆/滑屏触控"]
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

# 1. 生成 512px 无缝贴图、法线图与海报底图
& $BLENDER --background --python blender_pipeline/prepare_textures.py

# 2. 构建唯一共享材质库 assets/blender_source/materials_library.blend (17 PBR材质)
& $BLENDER --background --python blender_pipeline/setup_palette.py

# 3. 批量建模主角、6大文房小物、4大地标与动态机关
& $BLENDER --background --python blender_pipeline/build_hero_and_props.py
& $BLENDER --background --python blender_pipeline/build_landmarks_and_mechs.py

# 4. 自动化法线校验、面数预算质检与 Draco Level 6 压缩导出 (public/models/)
& $BLENDER --background --python blender_pipeline/export_glb_draco.py
```

- **面数与体积审计报告**：详见 [docs/blender_asset_audit.json](docs/blender_asset_audit.json)（19 个 Draco GLB 100% 通过单件面数预算，总计仅 **`0.63 MB`**）。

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
- **PC 端**：`WASD` / 方向键相对视角滚动 · `Q / E` 或鼠标右键拖拽旋转视角（`Shift + Q/E` 90° 快速切视角） · `Space` 短按甩外层杂物瘦身 / 长按蓄力发射重物炮弹 · `F` 印泥弹跳 · `R` 秒回检查点 · `Esc` 暂停
- **移动端**：左手半透明宣纸虚拟摇杆控球 · 滑屏平滑转视角 · 右手大按钮按住蓄力/松手甩墨

### 百度 S5 H5 合规交付包
- 成品压缩包路径：`dist_submission/Inkroll_Desk_BaiduS5_H5.zip`
- 最终压缩体积：**`2.11 MB`**（远低于 50 MB 赛事红线与 18 MB 冲刺目标），内含本地离线 Draco 解码器，零外网 CDN 依赖，全相对路径即解压即运行。

---

## 六、目录索引

- `docs/`：技术与引擎选型报告（[01_tech_engine_research.md](docs/01_tech_engine_research.md)）、美术与数值圣经（[02_art_bible_and_specs.md](docs/02_art_bible_and_specs.md)）、关卡与物理规格（[03_level_and_physics_spec.md](docs/03_level_and_physics_spec.md)）、参赛核验清单（[04_submission_checklist.md](docs/04_submission_checklist.md)）及实机截图
- `assets/concept_art/`：12 张概念图、正交三视图、无缝 PBR 材质板与 UI 稿
- `assets/submission/`：百度 S5 1:1 图标与 9:16 竖版封面
- `assets/blender_source/`：共享材质库 `materials_library.blend` 与 19 个模型 `.blend` 源文件
- `blender_pipeline/`：Blender 5.2.2 自动化纹理、建模、导出与 BGM 合成脚本
- `src/`：`core/`、`entities/`、`levels/`、`ai/`、`audio/`、`ui/`、`store/`
- `public/`：`models/`（Draco GLB）、`textures/`（512px 贴图法线）、`audio/`（循环古风 MP3）、`draco/`（离线解码器）
- `dist_submission/`：`Inkroll_Desk_BaiduS5_H5.zip`
