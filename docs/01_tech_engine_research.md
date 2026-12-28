# 阶段一：GitHub 开源项目深度拆解与免费 Web 3D 引擎选型报告

> 项目：《滚墨惊案》（Inkroll Desk）  
> 赛事定位：第 21 届中国好创意大赛 · 百度 S5 AI 互动内容专项赛  
> 调研日期：2026-12-29  

---

## 一、五大标杆 GitHub 开源项目深度架构拆解

为保证《滚墨惊案》兼具《平衡球》的精密轨道手感、《Rolly》的喜感踩物与动态损耗，以及《块魂》的复合刚体粘附畸变体验，本项目联网调研并拆解了以下 5 个代表性开源仓库的真实源码架构与工程实践：

### 1. `fayazara/ballance`（WebGL 经典《平衡球》精密物理复刻）
- **实测技术栈**：`React 19` + `TypeScript` + `Vite` + `Three.js` + `@dimforge/rapier3d-compat`（对比适配层）+ 原版 IVP WASM 运行时。
- **核心模块结构**：`src/game/` 清晰拆分了 `original-camera.ts`、`original-physics.ts`、`original-fan.ts`（风道）、`original-hinges.ts`（铰链机关）、`original-transformation.ts`（球体材质切换）与 `original-respawn.ts`；`src/controls/` 独立封装了 `MobileControls.tsx`、`mobile-input.ts`、`gamepad-input.ts` 与 `useWakeLock.ts`。
- **关键可复用设计**：
  1. **相机相对施力与 90°/自由视角旋转**：滚动输入向量始终投影到当前相机水平前向向量 `camForwardXZ` 与右向向量 `camRightXZ`，确保玩家无论如何旋转视角，“向前推摇杆 / 按 W”永远朝屏幕纵深方向滚动，杜绝窄轨（青铜尺/毛笔杆）掉轨挫败感。
  2. **物理步长与渲染帧率解耦**：采用独立 `original-physics-clock.ts` 固定时间步长（60Hz Accumulator），避免高刷屏或低帧手机上滚动力矩漂移。
  3. **多材质物理参数切换思路**：对应本项目的“六大文房小物词条”，球体阻尼、恢复系数、摩擦力与风力响应系数可按附着物动态重算。

### 2. `leonyangela/mini-game-3D`（极简 React + Three.js + Zustand 3D 滚球架构）
- **实测技术栈**：`React 18` + `Three.js` + `@react-three/fiber` + `@react-three/drei` + `@react-three/rapier` + `Zustand`。
- **核心模块结构**：`Experience.js`（场景入口）、`Level.js`（程序化赛道拼装）、`Player.js`（滚球控制与相机跟随）、`Interface.js`（HUD 与计时）、`stores/`（Zustand 状态机：`ready → playing → ended`）。
- **关键可复用设计**：
  1. **极简 Zustand 状态流转**：将高频 60Hz 物理帧数据保留在引擎 Ref / 内存对象中，仅将低频状态（关卡阶段、计时、附着物统计、偏心率采样、AI 评语队列、通关海报触发）同步至 Zustand，避免 React 渲染风暴。
  2. **平滑相机追踪插值**：每帧以指数阻尼 `lerp` 追踪滚球位置与目标视线点，既保留速度冲击感，又过滤掉复合刚体剧烈颠簸导致的镜头晕眩（Camera Jitter）。

### 3. `JarSeal/threejs-rapier`（现已演进更名为 `JarSeal/aekasha-js`）
- **实测技术栈**：`TypeScript` + `Three.js` + `@dimforge/rapier3d-compat` + `meshoptimizer` + `draco3dgltf` + `@gltf-transform/*` + `zod` + `Vite`。
- **核心模块结构**：采用数据驱动管线（`assets.config.json` + JSON 场景配置 + Schema 校验）、`devTools/copyDecoders.ts`（本地部署 Draco 解码器）、`devTools/sbp.ts`（构建体积预算门禁，超限直接构建失败）以及 Web Worker + `SharedArrayBuffer` 物理线程设计。
- **关键可复用设计**：
  1. **JSON 数据驱动关卡规范**：本项目 `src/levels/level_01~03.json` 以及“AI 一句话造案”生成器均统一走强类型 Schema 校验的 JSON 赛道协议，实现手写精品关与 AI 生成关 100% 共享同一套加载与物理构建管线。
  2. **离线解码器本地化与严格体积预算**：将 Three.js 的 `draco_decoder.wasm` 与 `draco_wasm_wrapper.js` 随 `public/draco/` 本地打包，彻底消除外网 CDN 依赖，并在阶段六执行严格的体积审计。
  3. **WebView 兼容性取舍**：`SharedArrayBuffer` 强依赖服务端返回 `COOP/COEP` 响应头，而百度 S5 竞赛静态 H5 ZIP 容器通常无法保证自定义响应头。因此本项目采用 **主线程固定步长 `@dimforge/rapier3d-compat` WASM**（单关卡动态刚体数 < 40 个，单步耗时 < 0.8ms），在保持 60fps 满帧的同时实现 100% 跨平台静态容器兼容。

### 4. `mojzis/bounceflow`（动态物理属性球体与环境机关状态机）
- **实测技术栈**：`Vite` + `Matter.js` + HTML5 Canvas + `Vitest`。
- **核心设计启发**：
  1. **球体物理特性随环境与附着物实时演化**：通过清晰的属性状态机动态调制弹性（Restitution）、重量（Mass）、摩擦（Friction）与受风面积，并配以即时视觉反馈（色彩微光、粒子拖尾与状态徽章），让玩家“一眼看懂当前墨团处于偏重/高弹/浮空/磁吸的哪一种形态”。
  2. **风场、弹跳与机关组合教学节奏**：由浅入深的“机制引入 → 组合变体 → 综合考场”设计，直接指导本项目的三大关卡节奏。

### 5. `kiku-jw/wobble-stack`（移动端单拇指平衡交互与动态风力扰动）
- **实测技术栈**：`Vite` + `Matter.js` + 触控/键盘双端适配。
- **核心设计启发**：
  1. **“平静 → 晃动 → 惊险 → 救回 / 喜剧散架 → 瞬时重开”情绪闭环**：本项目小狸奴的弹簧阻尼救球动作、撞刀慢动作四散爆开与 `R` 键/按钮 0.1 秒秒回检查点，正是借鉴了该循环以最大化喜剧感与“再来一把”的心流黏性。
  2. **移动端单手友好与风力可视化**：动态风力不仅施加物理侧向推力，更通过宣纸碎屑流线、香炉烟缕与红巾飘向直观预告风向与风速；移动端虚拟摇杆与右侧蓄力甩墨大按钮采用防误触透明宣纸质感与大触控热区。

---

## 二、免费开源 Web 3D 游戏引擎横向对比与最终选型

针对本项目的四大硬性工程红线进行横向评估：
1. **运行时动态向单个 RigidBody 挂载/卸载子 Collider**（核心“复合刚体粘附 + 离心甩出”玩法基础）
2. **原生 GLB Draco 网格解压**（控制 3D 资产总包体积 ≤ 6MB）
3. **移动端 WebView / 百度 S5 离线静态容器兼容性**（相对路径 `base: './'`、无外网 CDN 强依赖、不依赖 COOP/COEP）
4. **框架 + 物理引擎总打包体积 < 5MB**

| 评估维度 | **方案 A（推荐）：Vite + React + TS + Three.js + `@dimforge/rapier3d-compat` + Zustand + Tone.js** | 方案 B：Vite + R3F (`@react-three/fiber`) + `@react-three/rapier` + Drei + Zustand | 方案 C：PlayCanvas Engine（开源版）+ Ammo.js | 方案 D：Babylon.js + Havok WASM |
| :--- | :--- | :--- | :--- | :--- |
| **运行时复合刚体子 Collider 增删** | **极佳（原生原子 API）**：`world.createCollider(desc, body)` / `world.removeCollider(handle, true)`，零框架调度损耗，支持精确局部四元数与实时接触点读取 | **中等（需绕过声明式层）**：React 重渲染动态增删子 `<Collider>` 易引发句柄不同步或 GC 抖动，高频粘附/甩出最终仍需退回命令式 Rapier API | **良好**：Ammo.js 支持 `btCompoundShape`，但 Emscripten 堆内存手动释放易泄漏，物理稳定性弱于 Rust Rapier | **极佳**：Havok `PhysicsShapeContainer` 稳定度达 3A 级，但 API 绑定较重 |
| **GLB Draco 离线解压** | **原生支持**：Three.js `GLTFLoader` + `DRACOLoader`，本地内置 `public/draco/`，零外网依赖 | 支持（同 Three.js 生态） | 原生支持（需配置 Draco worker） | 原生支持（`DracoCompression`） |
| **移动端 WebView & 静态 ZIP 兼容性** | **极佳**：`rapier3d-compat` 将 WASM 内联打包，彻底避免 `file://` 或严格 MIME 环境的 `.wasm` 加载失败，无需 `SharedArrayBuffer` | 良好，但 R3F + Drei 在低端 WebView 中 React reconciler 额外占用帧预算 | 极佳，但 UI 生态不如 React 灵活，实现复杂中文卷轴 HUD 与 AI 弹窗开发成本高 | 良好，但 WebGL2/WASM 初始化内存峰值较高，部分中低端安卓 WebView 首屏偏慢 |
| **引擎+物理打包体积（Raw / Gzip）** | **~3.4 MB / ~1.0 MB**（严格 < 5MB，极度轻量） | ~4.6 MB / ~1.4 MB（含 Fiber reconciler 与 Drei 辅助库） | ~2.8 MB / ~0.9 MB | **~6.2 MB / ~1.9 MB**（Havok WASM + Babylon Core + Loaders 易突破 5MB） |
| **离屏 3D 文物海报渲染** | **极佳**：直接复用 Three.js `WebGLRenderer` 对复合墨团 Group 进行多角度离屏拍摄并合入 2D Canvas 卷轴海报 | 需额外创建离屏 Canvas 或 Portal，状态同步繁琐 | 可实现，但与 2D 竖版海报文字排版融合度不如 React + Canvas | 可实现，但打包开销大 |
| **开源协议与免费商用** | 100% MIT / Apache-2.0 开源免费 | 100% MIT 开源免费 | MIT（核心引擎开源，云端编辑器受限） | Apache-2.0 开源免费 |

---

## 三、最终技术栈定案与核心工程架构

### 最终选型：**`Vite 6 + React 19 + TypeScript + Three.js + @dimforge/rapier3d-compat (WASM) + Zustand + Tone.js`**

#### 选型核心理由总结
1. **兼取五家之长**：吸纳 `fayazara/ballance` 与 `JarSeal/aekasha-js` 的“Three.js 命令式游戏内核 + `@dimforge/rapier3d-compat` 原生 WASM 物理”架构，结合 `leonyangela/mini-game-3D` 的“React + Zustand 轻量化 UI/状态分层”，再融合 `mojzis/bounceflow` 的动态物理词条状态机与 `kiku-jw/wobble-stack` 的移动端单手触控及喜剧反馈。
2. **复合刚体零延迟焊接**：直接操作 Rapier 原生 `RigidBody` 与 `ColliderDesc`，可在碰撞当帧内以亚毫秒级完成“独立小物销毁 → 局部相对变换计算 → 子 Collider 挂载 → Mesh 内嵌 12% 挂载 → 偏心率与质心钳制重算”。
3. **百度 S5 静态 H5 容器 0 隐患**：
   - `vite.config.ts` 配置 `base: './'`；
   - `@dimforge/rapier3d-compat` 内置 base64 WASM，不依赖服务端特殊 MIME 或 COOP/COEP；
   - `public/draco/` 本地随包发布，无外网 CDN 请求；
   - 引擎 + 物理 + 音频 + UI 总代码体积预计 < 3.6MB（Gzip 约 1.1MB），为 Blender Draco GLB 资产与高压缩贴图/BGM 留足余量，稳控最终 ZIP 包在 **10MB~15MB**（远低于 50MB 红线与 18MB 冲刺线）。

### 系统分层架构规划
```text
src/
├── core/
│   ├── PhysicsWorld.ts          # Rapier WASM 封装、固定 60Hz 步进、碰撞队列与空间查询
│   ├── CompoundInkBall.ts       # 核心生墨团：局部坐标焊接、偏心率钳制(25%~35%)、离心甩物与磨损恢复
│   ├── CameraRig.ts             # 相对视角施力基底、平滑追踪、Q/E/右键/滑屏旋转、竖横屏自适应 FOV
│   └── GameEngine.ts            # Three.js 场景、灯光、Draco GLB 资源管理器、离屏3D文物特写拍摄器
├── entities/
│   ├── PaperCatController.ts    # 纸艺小狸奴弹簧阻尼(Spring-Damper)站立、歪身救球、红巾与尾耳动画
│   ├── PropCatalog.ts           # 六大文房小物物理词条（质量、弹性、摩擦、受风、磁吸、形状描述）
│   └── Mechanisms.ts            # 动态机关（风场/热气流、磁轨、摆锤裁纸刀、铜铃+宣纸吊桥、墨洼、印台）
├── levels/
│   ├── schema.ts                # JSON 赛道结构定义与运行时强校验器
│   ├── level_01.json            # 第一关《初出砚池》
│   ├── level_02.json            # 第二关《博山熏风》
│   ├── level_03.json            # 第三关《惊案大逃亡》
│   └── aiLevelParser.ts         # AI 一句话造案：自然语言 → 合法可玩 JSON 赛道
├── ai/
│   ├── aiConfig.ts              # 大模型 API 可选配置（OpenAI兼容格式）+ 离线零报错自动切换
│   ├── anlingCommentator.ts     # AI 案灵毒舌评书官（60+ 精准状态分桶本地宋代话本词库 + API增强）
│   └── posterGenerator.ts       # 《文房奇物志》竖版文物鉴定海报（离屏3D图+赐名+打油诗+定制朱砂印）
├── audio/
│   └── SoundEngine.ts           # Tone.js 程序化材质音效引擎 + 单条高压缩古风循环 BGM 控制
└── ui/
    ├── ScrollHUD.tsx            # 东方宋明卷轴 HUD、偏心仪、附着物清单、朱批弹幕
    ├── TouchControls.tsx        # 移动端宣纸风虚拟摇杆 + 右侧蓄力甩墨大按钮 + 滑屏转视角
    ├── PosterModal.tsx          # 通关《文房奇物志》文物海报预览与一键下载 PNG
    └── AIWorkshopModal.tsx      # AI“一句话造案”迷你工坊与 API 开关配置面板
```
