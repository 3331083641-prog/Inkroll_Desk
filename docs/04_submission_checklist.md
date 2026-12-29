# 百度 S5 AI 互动内容专项赛 · 提交合规核验清单（v5 定稿）

> 项目名称：《滚墨惊案》（Inkroll Desk）  
> 参赛赛道：第 21 届中国好创意大赛 · 百度 S5 AI 互动内容专项赛  
> 最终核验日期：2026-12-29  

---

## 一、交付物清单与实测核验结果

| 类别 | 文件路径 | 规格要求 | v5 实测结果 | 核验状态 |
| :--- | :--- | :--- | :--- | :---: |
| **H5 参赛构建压缩包** | `dist_submission/Inkroll_Desk_BaiduS5_H5.zip` | 严控 `≤ 50 MB`（冲刺 `≤ 18 MB`），入口 `index.html` 在根目录，全相对路径 `base: './'`，零外网 CDN | **`8.272 MB` (`8,673,425 B`)**，共 **79** 个文件，解压 `12.324 MB`，`index.html` 位于根目录，零绝对路径与外部 CDN | ✅ 通过 |
| **1:1 方形游戏图标** | `assets/submission/s5_icon_1x1.png` | `1024×1024` PNG，高辨识度无文字 | `1024×1024` PNG（Nano Banana 3 生成） | ✅ 通过 |
| **9:16 竖版宣传封面** | `assets/submission/s5_cover_9x16.png` | `9:16` 竖版 PNG，定格微缩宋明书案风格 | `756×1344` PNG（Nano Banana 3 生成） | ✅ 通过 |
| **概念图、正交图与视觉标杆** | `assets/concept_art/` (17 张无损 PNG) | 关卡概念图、正交三视图、材质板、UI 稿及宋明微缩书房视觉标杆 | 17 张无损 PNG 完整落盘，冗余有损 `.jpg` 已清理 | ✅ 通过 |
| **Blender 5.2.2 资产与管线** | `assets/blender_source/` + `blender_pipeline/` | 共享材质库 + 44 个源模型 `.blend` + 自动化 1024px 贴图/导出脚本，零 `.blend1` 残留 | **37 套共享 PBR 材质**，**44 个高精源模型**（含 5 件 v5 新增益智机关与明式桌椅组），残留 `.blend1` 为 **`0`** | ✅ 通过 |
| **Draco 压缩 3D 模型** | `public/models/*.glb` (44 件) | Draco Level 6 压缩，全部符合单件面数预算 | **44/44 全部达标面数预算**，总计 **`6.032 MB`**（详见 `docs/blender_asset_audit.json`） | ✅ 通过 |
| **离线 Draco 解码器** | `public/draco/*` | 随包本地部署，零外网 CDN 依赖 | `draco_decoder.wasm` + `wrapper` + JS fallback (`745 KB`) | ✅ 通过 |
| **1024px PBR 贴图与 BGM** | `public/textures/` (23 张) + `public/audio/bgm_song_desk.mp3` | 1024px 无缝 PBR 贴图/法线/粗糙度（`≤ 2.0 MB`）+ 古风循环 BGM | 23 张 1024px PBR 贴图共 **`1.75 MB`**；古风循环 MP3 `139.6 KB` | ✅ 通过 |

---

## 二、开源 WebGL2 渲染管线、20+ 关卡审计与 5/5 物理回归实机验收

- **测试环境**：`vite preview` 生产构建（`dist/` 静态直出，全相对路径 `./`）+ 无头 Edge 硬件 WebGL2（RTX 4060）
- **控制台与网络检查**：桌面端（`1280×800`）与移动端（`390×844`）全流程实测 **`0` 条 Console Error**、**`0` 条 Page Error**、**`0` 条失败请求（`status >= 400`）**，44/44 GLB 与 1024px 纹理零 404 加载。
- **开源微缩渲染管线验证 (`getRenderDiagnostics`)**：
  - ✅ `pmndrs/postprocessing` + `N8python/n8ao`（`halfRes: true`, 暖胡桃色 `0x2d1a0e` 接触阴影）+ `BloomEffect`（选择性阈值 `0.92`）+ `VignetteEffect` + `ToneMappingMode.AGX` + `SMAAEffect` + `RoomEnvironment` PMREM + `MeshPhysicalMaterial`（clearcoat / sheen / anisotropy ≤ 8）全线激活（`fallbackReason: null`），实测 **`159–165 FPS`** 流畅运行。
- **三关 ≥20 道益智立体机关几何与可解性审计 (`node scripts/audit_levels_v5.mjs`)**：
  - ✅ 第一回《初出砚池》：**20 道关卡阶段**（22 机关、17 类、5 检查点，`Y ∈ [-0.63, +6.55]`）
  - ✅ 第二回《博山熏风》：**21 道关卡阶段**（30 机关、17 类、6 检查点，`Y ∈ [+0.18, +9.20]`）
  - ✅ 第三回《惊案大逃亡》：**23 道关卡阶段**（36 机关、20 类、7 检查点，`Y ∈ [+0.38, +8.03]`）
  - ✅ 自动化 3D OBB 零穿模、缝隙连通、立交净高 `≥ 3.4m`、配重/弹药/推块防死锁检查结果：**`0 errors, 0 warnings`**。
- **60Hz Rapier 真实物理 5/5 回归全检 (`runPhysicsRegressionSuite('all')`)**：
  - ✅ **Test 1 贴地猛粘 4 钱**：PASS（粘附 `4/4`、`Y ∈ [0.671m, 0.779m]`、最大上弹 `Vy = 1.659 m/s`、`Colliders = 80/80`）
  - ✅ **Test 2 极端偏心冲 15° 坡**：PASS（登顶耗时 `1.41s < 3.0s`、偏心 `100% / 150mm`、峰值速度 `7.63 m/s`）
  - ✅ **Test 3 窄轨定身与绝壁击铃**：PASS（蓄力阻尼 `4.0`、强侧风毛笔轨漂移 `0.018m`、绝壁反冲 `0.010m`、命中铜铃 `YES`）
  - ✅ **Test 4 20 轮循环零泄漏**：PASS（`Colliders = 80 / 80`，泄漏差值 `0`，平均帧率 `151 FPS`）
  - ✅ **Test 5 v5 五大益智机关全检**：PASS（八卦衡重压板重闸 `OK` / 限时门 `OK`、玄铁推块跌落复归 `OK` / 入槽展桥 `OK`、八卦罗盘转盘切向角动量 `OK`、龙首风阀反风 `OK` / 冻结玉印捣柱 `OK`、双青铜悬铃共鸣降桥 `OK`、`Colliders = 22/22` 零泄漏）
- **AI 模块与双端视觉验收**：
  - ✅ AI 案灵朱批弹幕、通关《文房奇物志》离屏 3D 海报（独立 `renderOffscreenDirect` 不干扰主 Composer）、AI“一句话造案”工坊（支持 v5 益智机关词条解析）均离线 0 报错运行。
  - ✅ 逐张人工审查 15 张实机截图（主界面、材质特写、三关全部 v5 机关、5/5 调试面板、AI 工坊、移动端 `390×844` 标题与局内触控），确认零穿模、零曝光漂白、零 Z-fighting、零 UI 重叠。
