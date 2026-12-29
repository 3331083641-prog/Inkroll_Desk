# 百度 S5 AI 互动内容专项赛 · 提交合规核验清单（v6 百廿机枢定稿）

> 项目名称：《滚墨惊案》（Inkroll Desk）  
> 参赛赛道：第 21 届中国好创意大赛 · 百度 S5 AI 互动内容专项赛  
> 最终核验日期：2026-12-29  

---

## 一、交付物清单与实测核验结果

| 类别 | 文件路径 | 规格要求 | v6 实测结果 | 核验状态 |
| :--- | :--- | :--- | :--- | :---: |
| **H5 参赛构建压缩包** | `dist_submission/Inkroll_Desk_BaiduS5_H5.zip` | 严控 `≤ 50 MB`（冲刺 `≤ 18 MB`），入口 `index.html` 在根目录，全相对路径 `base: './'`，零外网 CDN | **`8.348 MB` (`8,753,842 B`)**，共 **79** 个文件，解压 `12.594 MB`，`index.html` 位于根目录，零绝对路径与外部 CDN | ✅ 通过 |
| **1:1 方形游戏图标** | `assets/submission/s5_icon_1x1.png` | `1024×1024` PNG，高辨识度无文字 | `1024×1024` PNG（Nano Banana 3 生成） | ✅ 通过 |
| **9:16 竖版宣传封面** | `assets/submission/s5_cover_9x16.png` | `9:16` 竖版 PNG，定格微缩宋明书案风格 | `756×1344` PNG（Nano Banana 3 生成） | ✅ 通过 |
| **GitHub 开源调研与百廿机枢设计** | `docs/07_v6_120_obstacles_research_and_design.md` + `src/levels/obstacleCatalog.ts` | 引用真实开源滚球/物理解谜项目，设计 120 种不重复障碍与 8 大迥异意境 | 涵盖 `OpenBallance` / `Ballanced` / `OpenMBU` / `Neverball` / `Rapier` / `SebLague/Portals` 等真实开源启发，锁定 `OBS_001`–`OBS_120`（74 种益智解谜）与 8 大意境 | ✅ 通过 |
| **Blender 5.2.2 资产与管线** | `assets/blender_source/` + `blender_pipeline/` | 共享材质库 + 44 个源模型 `.blend` + 自动化 1024px 贴图/导出脚本，零 `.blend1` 残留 | **37 套共享 PBR 材质**，**44 个高精源模型**，残留 `.blend1` 为 **`0`** | ✅ 通过 |
| **Draco 压缩 3D 模型** | `public/models/*.glb` (44 件) | Draco Level 6 压缩，全部符合单件面数预算 | **44/44 全部达标面数预算**，总计 **`6.032 MB`**（详见 `docs/blender_asset_audit.json`） | ✅ 通过 |
| **离线 Draco 解码器** | `public/draco/*` | 随包本地部署，零外网 CDN 依赖 | `draco_decoder.wasm` + `wrapper` + JS fallback (`745 KB`) | ✅ 通过 |
| **1024px PBR 贴图与 BGM** | `public/textures/` (23 张) + `public/audio/bgm_song_desk.mp3` | 1024px 无缝 PBR 贴图/法线/粗糙度（`≤ 2.0 MB`）+ 古风循环 BGM | 23 张 1024px PBR 贴图共 **`1.75 MB`**；古风循环 MP3 `139.6 KB` | ✅ 通过 |

---

## 二、8 回 120 障碍审计、开源渲染管线与 6/6 物理回归实机验收

- **测试环境**：`vite preview` 生产构建（`dist/` 静态直出，全相对路径 `./`）+ 无头 Edge 硬件 WebGL2（RTX 4060）
- **控制台与网络检查**：桌面端（`1280×800`）与移动端（`390×844`）横跨全部 8 回实测 **`0` 条 Console Error**、**`0` 条 Page Error**、**`0` 条失败请求（`status >= 400`）**，44/44 GLB 与 1024px 纹理零 404 加载。
- **开源微缩渲染管线验证 (`getRenderDiagnostics`)**：
  - ✅ `pmndrs/postprocessing` + `N8python/n8ao`（`halfRes: true`, 暖胡桃色接触阴影）+ `BloomEffect` + `VignetteEffect` + `ToneMappingMode.AGX` + `SMAAEffect` + `RoomEnvironment` PMREM + `MeshPhysicalMaterial` 全线激活（`fallbackReason: null`），实测稳定流畅运行。
- **八回 120 种独立障碍与 8 大迥异意境几何/可解性审计 (`node scripts/audit_levels_v6.mjs`)**：
  - ✅ 第一回《初出砚池》(`morning_study` · `OBS_001`–`OBS_015` · 15/15 机枢 · 5 检查点)
  - ✅ 第二回《博山熏风》(`incense_pavilion` · `OBS_016`–`OBS_030` · 15/15 机枢 · 5 检查点)
  - ✅ 第三回《惊案大逃亡》(`midnight_lantern` · `OBS_031`–`OBS_045` · 15/15 机枢 · 7 检查点)
  - ✅ 第四回《汝窑水榭》(`celadon_water_court` · `OBS_046`–`OBS_060` · 15/15 机枢 · 5 检查点)
  - ✅ 第五回《霜枫竹涧》(`autumn_bamboo_canyon` · `OBS_061`–`OBS_075` · 15/15 机枢 · 5 检查点)
  - ✅ 第六回《踏雪寻梅》(`snow_plum_loft` · `OBS_076`–`OBS_090` · 15/15 机枢 · 5 检查点)
  - ✅ 第七回《典籍机枢》(`imperial_clockwork` · `OBS_091`–`OBS_105` · 15/15 机枢 · 5 检查点)
  - ✅ 第八回《九霄观星》(`celestial_observatory` · `OBS_106`–`OBS_120` · 15/15 机枢 · 5 检查点)
  - ✅ 自动化 3D SAT OBB 零穿模、缝隙连通 `≤ 0.16m`、立交净高 `≥ 3.4m`、全 24 类机制可解性防死锁审计结果：**`0 errors, 0 warnings | Unique OBS=120/120 | Distinct Themes=8/8`**。
- **60Hz Rapier 真实物理 6/6 回归全检 (`runPhysicsRegressionSuite('all')`)**：
  - ✅ **Test 1 贴地猛粘 4 钱**：PASS（粘附 `4/4`、`Y ∈ [0.675m, 0.801m]`、`Colliders = 83/83`）
  - ✅ **Test 2 极端偏心冲 15° 坡**：PASS（登顶耗时 `1.42s < 3.0s`、偏心 `100% / 150mm`、峰值速度 `7.61 m/s`）
  - ✅ **Test 3 窄轨定身与绝壁击铃**：PASS（蓄力阻尼 `4.0`、毛笔轨漂移 `0.050m`、绝壁反冲 `0.011m`、命中铜铃 `YES`）
  - ✅ **Test 4 20 轮循环零泄漏**：PASS（`Colliders = 83 / 83`，泄漏差值 `0`）
  - ✅ **Test 5 v5 五大益智机关全检**：PASS（重闸/限时压板 `OK`、推块复归/入槽展桥 `OK`、八卦转盘 `OK`、风阀反风/定印 `OK`、双铃共鸣 `OK`、`Colliders = 22/22`）
  - ✅ **Test 6 v6 十类全新物理机枢全检**：PASS（传送带带载与反转 `OK`、脆板震颤/跌落/复归 `OK`、弹性弹鼓反弹 `OK`、太极墨镜折跃 `OK`、五行顺序锁错序复位与正序开闸 `OK`、疾墨加速与低重力特种地表 `OK`、电动波浪桥与水平推墙运动 `OK`、太极磁极反斥漩涡 `OK`、双台滑轮配重升降 `OK`、`Colliders = 17/17` 零泄漏）
- **交互 UI、图鉴与双端视觉验收**：
  - ✅ 主界面 8 回丝绸牌匾选择器（桌面 4×2 网格 + 移动端左右箭头横向滑动）支持实时预览 8 大意境环境切换；
  - ✅ 《百廿机枢 · 120 种障碍与益智全图鉴》实测渲染全部 `120` 张机枢卡片（`74` 种益智筛选、单回 `15` 张筛选、关键词检索 `24` 张传送相关卡片均零报错）；
  - ✅ 局内左上角 `机枢 X/15` 实时进度与意境徽章、8 回案卷切换菜单、AI 一句话造案（支持 v6 全部新机制）与移动端 `390×844` 触控界面经 16 张实机截图人工复核，确认零穿模、零重叠、八大场景高度差异化。
