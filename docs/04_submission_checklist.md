# 百度 S5 AI 互动内容专项赛 · 提交合规核验清单（v7「一笔成案 · Ink to World」终极定稿）

> 项目名称：《滚墨惊案》（Inkroll Desk）  
> 参赛赛道：第 21 届中国好创意大赛 · 百度 S5 AI 互动内容专项赛  
> 最终核验日期：2026-12-31  

---

## 一、交付物清单与实测核验结果

| 类别 | 文件路径 | 规格要求 | v7 实测结果 | 核验状态 |
| :--- | :--- | :--- | :--- | :---: |
| **H5 参赛构建压缩包** | `dist_submission/Inkroll_Desk_BaiduS5_H5.zip` | 严控 `≤ 50 MB`（冲刺 `≤ 18 MB`），入口 `index.html` 在根目录，全相对路径 `base: './'`，零外网 CDN | **`8.378 MB` (`8,784,798 B`)**，共 **79** 个文件，解压 `12.687 MB`，`index.html` 位于根目录，零绝对路径与外部 CDN | ✅ 通过 |
| **1:1 方形游戏图标** | `assets/submission/s5_icon_1x1.png` | `1024×1024` PNG，高辨识度无文字 | `1024×1024` PNG（Nano Banana 3 生成） | ✅ 通过 |
| **9:16 竖版宣传封面** | `assets/submission/s5_cover_9x16.png` | `9:16` 竖版 PNG，定格微缩宋明书案风格 | `756×1344` PNG（Nano Banana 3 生成） | ✅ 通过 |
| **v7「一笔成案」核心设计** | `docs/08_v7_ink_to_world_design.md` + `src/ai/inkStrokeRecognizer.ts` + `src/core/InkConstructManager.ts` + `src/ui/InkDrawOverlay.tsx` | 开源毛笔笔势渲染 + 双轨 AI 识墨 + 5 类真实 Rapier 3D 造物 + 有限墨量经济 + 手绘暗纹海报 | 集成 `perfect-freehand`（MIT），实现 `<5ms` 本地水墨意图引擎 + 可选云端大模型识墨、5 大 3D 物理造物、0–100 墨量、Z 键返还 75% 墨量与创意海报暗纹 | ✅ 通过 |
| **GitHub 开源调研与百廿机枢** | `docs/07_v6_120_obstacles_research_and_design.md` + `src/levels/obstacleCatalog.ts` | 8 大迥异宋明意境 × 每回 15 道不重复机枢 = 120 种独立障碍 | `OBS_001`–`OBS_120`（74 种核心益智解谜）与 8 大意境完整保持，零回归破坏 | ✅ 通过 |
| **Blender 5.2.2 资产与管线** | `assets/blender_source/` + `blender_pipeline/` | 共享材质库 + 44 个源模型 `.blend` + 自动化 1024px 贴图/导出脚本，零 `.blend1` 残留 | **37 套共享 PBR 材质**，**44 个高精源模型**，残留 `.blend1` 为 **`0`** | ✅ 通过 |
| **Draco 压缩 3D 模型** | `public/models/*.glb` (44 件) | Draco Level 6 压缩，全部符合单件面数预算 | **44/44 全部达标面数预算**，总计 **`6.032 MB`**（详见 `docs/blender_asset_audit.json`） | ✅ 通过 |
| **离线 Draco 解码器** | `public/draco/*` | 随包本地部署，零外网 CDN 依赖 | `draco_decoder.wasm` + `wrapper` + JS fallback (`745 KB`) | ✅ 通过 |
| **1024px PBR 贴图与 BGM** | `public/textures/` (23 张) + `public/audio/bgm_song_desk.mp3` | 1024px 无缝 PBR 贴图/法线/粗糙度（`≤ 2.0 MB`）+ 古风循环 BGM | 23 张 1024px PBR 贴图共 **`1.75 MB`**；古风循环 MP3 `139.6 KB` | ✅ 通过 |

---

## 二、v7「一笔成案」端到端手绘测试、8 回 120 障碍审计与 7/7 物理回归实机验收

- **测试环境**：`vite preview` 生产构建（`dist/` 静态直出，全相对路径 `./`）+ 无头 Edge 硬件 WebGL2（RTX 4060）
- **控制台与网络检查**：桌面端（`1280×800`）与移动端（`390×844`）横跨手绘落墨、多章场景与 7 项回归实测 **`0` 条 Console Error**、**`0` 条 Page Error**、**`0` 条失败请求（`status >= 400`）**，44/44 GLB 零 404 加载。
- **开源渲染管线验证 (`getRenderDiagnostics`)**：
  - ✅ `pmndrs/postprocessing` + `N8python/n8ao`（`halfRes: true`, 暖胡桃色接触阴影）+ `BloomEffect` + `VignetteEffect` + `ToneMappingMode.AGX` + `SMAAEffect` + `RoomEnvironment` PMREM + `MeshPhysicalMaterial` + `perfect-freehand` 全线激活（`fallbackReason: null`）。
- **八回 120 种独立障碍完整性审计 (`node scripts/audit_levels_v6.mjs`)**：
  - ✅ **`0 errors, 0 warnings | Unique OBS=120/120 | Distinct Themes=8/8`**。
- **Playwright 真实鼠标/触控「一笔成案」端到端实测 (`scripts/verify_v7_browser.py`)**：
  - ✅ 按 `E` 进入 `0.06×` 禅意慢镜画布，顶部透明显示 `本地水墨意图引擎` 与 `墨量 100 / 100`；
  - ✅ 第一回断沟真实鼠标拖曳长笔 → 实时浮动预测《墨竹飞桥 · 横空渡壑》→ 松手退出画布并生长真实 3D 竹桥（墨量 `100 → 70`，造物 `1/6`，`activeColliders 83 → 90`）；
  - ✅ 八卦衡重压板旁真实画圆 → AI 自动判别《点墨成镇 · 压枢启关》坠落端砚重镇（墨量 `70 → 52`，造物 `2/6`）；
  - ✅ 按 `Z` 洗墨撤回 → 立刻销毁最新造物并返还 75% 墨量（墨量 `52 → 66`，造物 `2/6 → 1/6`，`activeColliders 91 → 90`）；
  - ✅ 第四回《汝窑水榭》冰面实测执印绘制《落墨御风》与《画墨为障》曲面玉屏（墨量 `100 → 80 → 65`，造物 `2/6`）；
  - ✅ 《玩法图鉴》确认新增「一笔成案 (AI造物)」专页且全部 `120` 张机枢卡片 intact；移动端 `390×844` 触控 `落墨` 键与单指画布零重叠。
- **60Hz Rapier 真实物理 7/7 回归全检 (`runPhysicsRegressionSuite('all')`)**：
  - ✅ **Test 1 贴地猛粘 4 钱**：PASS（粘附 `4/4`、`Y ∈ [0.672m, 0.797m]`、`Colliders = 83/83`）
  - ✅ **Test 2 极端偏心冲 15° 坡**：PASS（登顶耗时 `1.39s < 3.0s`、偏心 `100% / 150mm`、峰值速度 `7.60 m/s`）
  - ✅ **Test 3 窄轨定身与绝壁击铃**：PASS（蓄力阻尼 `4.0`、毛笔轨漂移 `0.039m`、绝壁反冲 `0.013m`、命中铜铃 `YES`）
  - ✅ **Test 4 20 轮循环零泄漏**：PASS（`Colliders = 83 / 83`，泄漏差值 `0`）
  - ✅ **Test 5 v5 五大益智机关全检**：PASS（压板重闸/限时 `OK`、推块复归/入槽展桥 `OK`、八卦转盘 `OK`、风阀反风/定印 `OK`、双铃共鸣 `OK`、`Colliders = 22/22`）
  - ✅ **Test 6 v6 十类全新物理机枢全检**：PASS（传送带/碎板/弹鼓/墨镜/顺解/特种地表/波浪桥/推墙/太极涡/滑轮配重全 `OK`、`Colliders = 17/17`）
  - ✅ **Test 7 v7「一笔成案」全检**：PASS（墨桥跨沟 `OK`、落墨御风 `OK`、画墨为障反弹 `OK (Vz=4.1)`、点墨成镇压开压板 `OK`、丹墨跃鼓高抛 `OK (Y=3.9m)`、撤回返墨 75% `OK`、`Colliders = 8/8` 零泄漏）
