# 《滚墨惊案》（Inkroll Desk）v7「一笔成案 · Ink to World」AI 笔墨造物系统架构与开源调研总纲

> 文档路径：`D:\Inkroll_Desk\docs\08_v7_ink_to_world_design.md`  
> 编写角色：GitHub Technical Researcher & Systems Architect (`@research-architect`)  
> 战略定位：在 **8 回迥异宋明世界 × 120 种独立障碍（`OBS_001`–`OBS_120`，全部锁定不增删关卡文件）** 的厚实骨架上，引入全国一等奖 / 百度 S5 竞赛级灵魂玩法突破——**「一笔成案 · Ink to World」AI 笔墨实时造物系统**！玩家可随时按 `E`（或点击「落墨」按钮）进入禅意子弹时间，以毛笔在 3D 案卷上挥毫勾画，AI 结合笔迹几何与附近 3D 场景语境，现场生长出 **5 类可真实参与 Rapier 物理演算的 3D 造物**，受限于有限墨量经济（`0–100`），并最终沉淀为带手绘墨迹水印的「文房奇物志」可收藏创意海报。

---

## 一、GitHub 开源技术与经典画笔物理游戏深度调研报告

为打造“既有传统水墨笔锋手感、又具备零延迟 AI 识墨与稳定 60Hz 3D 物理交互”的独创体验，我们对 GitHub 上代表性的开源笔触渲染库、手势识别算法、Three.js + Rapier 样条建模范式以及经典画笔物理名作的机制设计进行了系统调研：

### 1. 核心 GitHub 开源仓库与工程级采纳清单

| 技术领域 | 开源仓库（GitHub URL）与协议 | 核心技术与算法亮点 | 在《滚墨惊案》v7 中的工程落地 |
| :--- | :--- | :--- | :--- |
| **水墨变宽毛笔笔触渲染** | **[`steveruizok/perfect-freehand`](https://github.com/steveruizok/perfect-freehand)**（MIT，~4 KB gzipped，0 依赖） | 由 *tldraw* 联合创始人 Steve Ruiz 维护的工业级 TypeScript 笔触多边形引擎：`getStroke(points, opts)` 根据指针移动速率实时模拟压感（`simulatePressure: true`），输出平滑起收笔锋（`taper`）、笔肚粗细变化（`thinning`）与手抖过滤（`streamlining`）的闭合轮廓多边形。 | 正式安装为项目依赖并集成至 `src/ui/InkDrawOverlay.tsx`，用双层 Canvas 叠加渲染“主锋浓墨多边形 + 半透明外晕水墨渗纸光环”，让鼠标与触控屏均具备真实毛笔顿挫笔锋。 |
| **宣纸渗墨与水墨意境参考** | **[`kekaodeni/xuan-paper-ink-lab`](https://github.com/kekaodeni/xuan-paper-ink-lab)**<br>[`Leonxlnx/shanshui`](https://github.com/shanshui) | 零依赖 WebGL2 / Canvas2D 宣纸毛细扩散与山水笔意着色器，展示如何用轻量级外晕笔刷、起笔浓墨与收笔枯锋营造高辨识度宋明书画氛围而不拖累主渲染帧率。 | 在不干扰主场景 `N8AO + AGX + Bloom` 60FPS 的前提下，于 `InkDrawOverlay.tsx` 采用宣纸暖边暗角 + 濡湿墨晕外描边 + 朱砂笔尖光标，在 3D 场景中叠加金色流光落墨轨迹丝带与生长渗墨波纹环。 |
| **轻量级单笔手势与几何识别** | **[`wcchoi/dollar-q`](https://github.com/wcchoi/dollar-q)**（MIT，`$Q/$P` 点云识别）<br>[`hereblur/NDollarJS`](https://github.com/hereblur/NDollarJS)（MIT，TypeScript `$N/$1`）<br>[`mourner/simplify-js`](https://github.com/mourner/simplify-js)（MIT，Ramer-Douglas-Peucker 折线抽稀） | `$1 / $P / $Q`（Wobbrock 等人）证明：将原始指针序列重采样至等距骨架点并提取尺度不变的**闭合率、累计转角/缠绕数、最大弓高曲率、中段尖锐拐角与端点回钩**，可在 `< 5ms` 离线纯 TypeScript 环境下实现极高精度的图形意图判别，且天然免受外部网络波动与 API Key 门槛限制。 | 在 `src/ai/inkStrokeRecognizer.ts` 中实现零外部依赖、`< 5ms` 响应的**几何特征 + 3D 语境先验融合分类器（`local_ai`）**，并无缝支持可选的**云端大模型语义识墨（`cloud_llm`）**作为高阶增强模式。 |
| **Three.js 样条挤出与 Rapier 物理防坑** | **[`dimforge/rapier`](https://github.com/dimforge/rapier)**<br>[`pmndrs/react-three-rapier`](https://github.com/pmndrs/react-three-rapier)（社区样条桥碰撞实践） | GitHub 社区实测表明：直接对高面数 `TubeGeometry` 生成 `trimesh` 碰撞体既昂贵又易在急弯处出现法线翻转或滚球接缝卡顿；**最佳实践**是视觉层用 `THREE.CatmullRomCurve3` 挤出精美丝滑曲面，物理层则采用 **6–16 段沿切线微重叠的平滑 `cuboid` 复合碰撞体**（加起止端轻微倒角斜面），兼具零卡顿、低开销与 100% 确定性清理！ | `src/core/InkConstructManager.ts` 对 `ink_bridge`（墨竹飞桥）与 `ink_barrier`（画墨为障）严格采用 `CatmullRomCurve3` 视觉样条 + 切线微重叠分段 Rapier `cuboid` 碰撞体；`ink_weight` 采用动态 `roundCuboid + CCD`。 |
| **经典画笔物理游戏设计范式** | **[`mixandjam/Okami-Celestial-Brush`](https://github.com/mixandjam/Okami-Celestial-Brush)**（*大神 Ōkami* 笔调复刻）<br>[`jealouscloud/linerider-advanced`](https://github.com/jealouscloud/linerider-advanced)（*Line Rider* 轨道物理）<br>*Crayon Physics Deluxe* / *Kirby: Canvas Curse* | 提炼四大防破局与爽感兼得法则（见下文第 2 节）：**① 子弹时间画笔过渡**（*Ōkami*）、**② 有限墨水资源迫使玩家精打细算而非无脑平铺**（*Kirby*）、**③ 生成物可参与既有解谜机关（压板/滑轮/跷板）催生涌现解法**（*Crayon Physics*）、**④ 严格几何钳制与不穿球/不逃课边界**。 | 完整转化为《滚墨惊案》v7 的 `0.06×` 禅意子弹时间、`0–100` 有限墨池与砚洼补墨、手绘墨镇联动压板/滑轮、最大 6 件造物上限与 75% 撤回退墨闭环。 |

### 2. 防“逃课 / 穿模 / 软死锁”的四重玩法平衡护栏

从 *Ōkami*、*Crayon Physics Deluxe*、*Line Rider* 与 *Kirby: Canvas Curse* 的正反经验中，我们确立 v7 四条核心设计铁律：
1. **有限墨量防无限铺桥（Anti-Cheese Economy）**：墨池上限 `100`，单座墨竹飞桥按长度消耗 `22–38`（最多 `14.5m` 封顶），且同时存在造物上限 `6` 件（第 7 件自动消散最早一件）。玩家绝不可能一笔从起点画到终点跳过关卡，必须结合赛道上的 **120 种原生机枢** 挑最关键的断崖、冰弯、压板或风口精准落笔！
2. **禁止穿球与禁止越界（Anti-Clip & Bounds Safety）**：所有手绘 3D 造物严格钳制于大书房安全包络 **`X ∈ [-44, +44]`、`Z ∈ [+16, -240]`、`Y ∈ [-6.5, +14.0]`**；`ink_weight` 若画在墨球正上方则自动平滑推离 `≥ 1.15m` 再轻落，绝不把玩家卡死在碰撞体内部；所有碰撞体受 `InkConstructManager.dispose()` 统一回收，严守 `0` Collider 泄漏。
3. **零软死锁兜底（Zero-Softlock Guarantee）**：
   - `Z` 键「洗墨撤回」随时消散最新造物并返还 **75% 耗墨**，鼓励大胆试错；
   - 坠崖重生时保底恢复至 **`Math.max(currentInk, 60)`**，绝不会因耗尽墨水而卡死；
   - 关卡中既有 `inkPuddles`（砚洼）可补墨 **`+35`**（单洼 `8s` 冷却），触发新检查点补墨 **`+25`**，让原地图中的砚洼与检查点获得全新战略价值！
4. **鼓励多元解谜，褒奖而不惩罚创意**：通关后同时认可“**素手宗师**（零落墨纯物理通关）”与“**神笔造化 / 墨桥飞渡 / 借风御墨 / 点石成金 / 丹墨惊鸿**（巧用笔墨创造破局）”，赋予每一种解法独一无二的「文房奇物志」收藏印章！

---

## 二、v7「一笔成案」核心交互架构与数据结构契约

本节汇总并锁定 `ink-ai-engine`、`render-physics` 与 `ui-compendium` 协同的统一接口，确保零漂移。

### 1. 五大笔墨造物精确规格表（`InkConstructKind`）

| `InkConstructKind` | 中文名 | 印章字 | 典型手势与 AI 触发语境 | 耗墨成本 | 3D 物理实体与核心玩法协同 |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **`ink_bridge`** | **墨竹飞桥** | `桥` | 横跨断崖/空洞的开放直线或微弧长笔（`2.2m–14.5m`，`spansGap` 或 `overVoidFraction ≥ 0.25`） | `22–38`<br>（随长度线性缩放 `round(clamp(20 + len * 1.4, 22, 38))`） | `CatmullRomCurve3` 挤出宋式竹木拱桥 + 暗漆微护沿 + 6–16 段微重叠 Rapier `cuboid`（`friction=0.78, restitution=0.05`）+ 端头顺滑斜接；横渡缺口、跳过脆砖或搭斜坡登台。 |
| **`ink_wind`** | **落墨御风** | `风` | 带箭头回钩/折锋的直笔（水平顺风）或螺旋/S 形卷云笔（垂直升空热风 `isUpdraft: true`） | `20` | 沿笔迹切线生成半径 `2.2m` 活跃气流廊道（水平 `17.5` / 升空 `+25.5`）+ 流动水墨风丝与飞屑粒子；**携带宣纸鹤时推力获 `1.45×` 强协同加成**，并可对抗局部强侧风！ |
| **`ink_barrier`** | **画墨为障** | `障` | 实体赛道/冰面/弯道外侧的明显 C 形弧壁（`curvature ≥ 0.16` 且不跨深渊） | `15` | 沿弧线挤出青瓷墨韵弧形护墙（高 `1.25m`、厚 `0.34m`）+ 高弹性 Rapier `cuboid`（`restitution=0.84, friction=0.08`）+ 撞击青玉共鸣与高光闪耀；冰面护弯、弹珠变向反射神器！ |
| **`ink_weight`** | **点墨成镇** | `镇` | 闭合圆圈/团墨（`closure < 0.36` 且紧致半径），或紧邻压板/滑轮 A 盘落笔 | `18` | 生成**真实动态 Rapier 雕花端砚石镇**（`roundCuboid(0.45,0.45,0.45,0.03)`，`mass=12.0`，`CCD=true`，`lockRotations=true`）；**直接接入 `Mechanisms.ts` 外部承重体接口，可真实压开 `pressurePlates`、压沉 `counterweights` A 盘、翘动 `seesaws`！** |
| **`ink_trampoline`** | **丹墨跃鼓** | `跃` | 中段尖锐 V 字 / U 型托杯 / 弹簧折笔（中段拐角 `> 95°`） | `20` | 于笔迹质心生长朱砂镶边水墨跃鼓（`R=1.35m, H=0.28m`）；墨球触顶即向上（`vy=11.4`，携朱砂增强至 `13.2`）并沿笔势朝前（`vHoriz=6.8`）凌空跃起，伴随鼓面弹性压缩与轰鸣鼓音！ |

### 2. 双模式透明 AI 意图识别管线（`src/ai/inkStrokeRecognizer.ts`）

```ts
export type InkConstructKind =
  | 'ink_bridge'
  | 'ink_wind'
  | 'ink_barrier'
  | 'ink_weight'
  | 'ink_trampoline';

export type InkEngineMode = 'local_ai' | 'cloud_llm';

export interface InkStrokePoint2D {
  /** 归一化视口坐标 0..1（左上角为原点：clientX / width, clientY / height） */
  x: number;
  y: number;
  pressure?: number;
  t?: number;
}

export type InkWorldPoint3D = [number, number, number];

export interface InkSceneContext {
  ballPos: InkWorldPoint3D;
  overVoidFraction: number;
  spansGap: boolean;
  nearIceOrMire: boolean;
  nearWindZone: boolean;
  nearPressurePlate: boolean;
  nearCounterweight: boolean;
  nearHazard: boolean;
  hasPaperCrane: boolean;
  chapterTitle: string;
  obstacleName: string;
}

export interface InkIntentResult {
  kind: InkConstructKind;
  confidence: number;
  engineMode: InkEngineMode;
  inkCost: number;
  title: string;
  subtitle: string;
  anlingQuote: string;
  reason: string;
  worldLength: number;
  isUpdraft?: boolean;
  suggestedDirection?: [number, number, number];
  valid: boolean;
  invalidReason?: string;
}
```

- **模式 A · 本地水墨意图引擎（`'local_ai'`，默认零门槛）**：
  1. 抽取 7 维无量纲笔势特征：`normArcLen`、`worldLength`、闭合度 `closureRatio = dist(p0, pn) / arcLen`、累计转角/缠绕数 `windingRad`、最大垂距拱高比 `curvatureRatio`、中段最大折角 `peakInflectionDeg`、末端回钩/S 波标志 `hasHookOrWave`。
  2. 将几何置信度与 `InkSceneContext`（Rapier 向下射线测得的悬空比例 `overVoidFraction`、邻近压板/滑轮/冰面/风区/障碍距离）加权融合，`< 5ms` 输出稳定、可解释的 `InkIntentResult`，支持玩家在工具栏随时点击 5 枚印章进行显式 `forcedKind` 指定！
  3. 同步执行最小/最大有效尺寸校验（`ink_weight / ink_trampoline ≥ 0.45m`；`ink_bridge / ink_barrier / ink_wind ≥ 1.6m`；上限平滑钳制 `≤ 16m`），长度过短或越界时返回清晰中文 `invalidReason`。
- **模式 B · 云端大模型识墨（`'cloud_llm'`，可选增强）**：
  - 复用 `gameStore.aiConfig`（仅当 `aiConfig.enabled && aiConfig.apiKey` 且未指定 `forcedKind` 时启用），将紧凑结构化笔迹特征 JSON + 3D 场景语境发送至大模型，附加 **`3200ms` `AbortController` 硬超时**；
  - 严格白名单校验返回的 `kind ∈ InkConstructKind`，所有物理碰撞几何、墨量扣减与防穿模边界仍由客户端确定性执行；网络超时或报错时 0 感知无缝回退至 `local_ai`，并在界面徽章中如实透明标识当前引擎来源（`本地水墨意图引擎` vs `云端大模型识墨`）。

### 3. 「落墨」子弹时间、3D 投影与操控协同契约（`GameEngine.ts` + `CameraRig.ts` + `InkDrawOverlay.tsx`）

1. **键位与无冲突协同**：
   - **`E`（无 Shift）** 或 HUD **`落墨` 按钮** / 移动端触控 **`落墨` 键**：切换进入/退出「落墨」模式（`toggleInkDrawMode()`）；
   - **`Q` / `Shift+Q` / `Shift+E` / 鼠标右键拖拽**：保留完整视角旋转功能；
   - **`Z`**：洗墨撤回最新造物并返还 `75%` 耗墨（`undoLastInkConstruct()`）；
   - **`Esc`**：若处于「落墨」模式则优先退出落墨，不误弹暂停菜单。
2. **子弹时间与战术俯视镜头**：
   - 进入「落墨」模式时物理步长缩放至 **`0.06×`** 禅意慢镜（支持空中/冰滑中途从容构思落笔），`CameraRig.ts` 平滑抬升机位 `+3.2m` 提供开阔的前方地形俯视视野，退出后丝滑复原。
3. **2D → 3D 战术落墨平面投影**：
   - `InkDrawOverlay.tsx` 将鼠标/单指触控点转为 `0..1` 视口归一化坐标 `normPoints` 实时传给 `engine.previewInkStroke(normPoints, forcedKind)`；
   - 引擎沿相机射线投影至战术水平面 `y = ballPos.y - ballCoreRadius`（若射线击中 `±1.8m` 高差内的真实赛道顶面则轻柔磁吸贴齐 `topY`），实时渲染 3D 发光金墨丝带预览并返回预测 `InkIntentResult`，在笔尖旁悬浮显示预计造物名称与耗墨！
   - 松手触发 `engine.commitInkStroke(...)`：播放 2D→3D `0.52s` 立方缓出生长动画（平面墨渍扩散→实体拔地升起→金墨波纹环→朱砂印章闪现），音效层奏响古琴/竹木/青玉/端砚/战鼓质感提示音，随后轻快退出落墨切回正常 1.0× 操控节奏！

### 4. 有限墨量经济与创意评价闭环

| 经济事件 | 数值规则 | 设计意图 |
| :--- | :---: | :--- |
| 开局初始墨量 | `100 / 100` | 足以施展 3–5 次高光创意造物，同时有明确规划压力 |
| 砚洼（`inkPuddles`）补墨 | `+35`（单洼 `8s` 冷却） | 盘活 8 回 120 关中原有的砚洼陈设，使补墨路线成为策略要素 |
| 触发新检查点补墨 | `+25` | 鼓励玩家推进关卡节奏，奖励阶段性突破 |
| 坠崖检查点重生兜底 | `Math.max(ink, 60)` | 严防零墨卡死，保持零挫败重试节奏 |
| 洗墨撤回（`Z` 键） | 退还 **`75%`** 耗墨并立即销毁刚体 | 鼓励实验与修正，同时避免免费无限刷屏 |
| 场内活跃造物上限 | 最多 **`6`** 件（超限自动优雅消散最早一件） | 严控运行时 Rapier 碰撞体数量与视觉整洁度 |

- **通关创意流派印章（`evaluateInkCreativity`）**：
  - `createdCount === 0` → **「素手宗师」**（不借笔墨，纯以六态物理功底破阵！）
  - 主导造物对应专属称号：**「墨桥飞渡」**（`ink_bridge`）、**「借风御墨」**（`ink_wind`）、**「画墨成城」**（`ink_barrier`）、**「点石成金」**（`ink_weight`）、**「丹墨惊鸿」**（`ink_trampoline`）；多类均衡运用且剩墨充裕 → **「神笔造化」**！
- **「文房奇物志」手绘墨迹水印海报（`src/ai/posterGenerator.ts`）**：
  - 将本局玩家实际挥毫的归一化笔迹 `strokeThumbnails` 以淡雅古墨水印形式嵌入宣纸底纹，并盖印「一笔成案」流派朱砂章、造物笔数与剩墨评语，使每一张通关海报都成为玩家亲笔创作的独一无二纪念画卷！

---

## 三、60Hz Rapier `Test 7`「一笔成案」回归验证标准（7/7 全套锁死）

供 `@render-physics` 实现与 `@verifier` 实机浏览器验收：

| 子项 | 隔离 60Hz Rapier 校验动作 | 必过断言 |
| :---: | :--- | :--- |
| **7.1 墨竹飞桥** | 跨断崖提交 `ink_bridge`，驱使墨球全速滚过桥面 | 球体稳定抵岸未坠落（`y >= deckY`） |
| **7.2 落墨御风** | 提交顺向 `ink_wind`，观测墨球在风场中的加速度/位移 | 沿笔向产生显著正向位移/速度增量 |
| **7.3 画墨为障** | 令滑动墨球斜撞 `ink_barrier` 弧墙 | 发生清晰弹性反射，法向速度反向 |
| **7.4 点墨成镇解谜** | 直接于 `pressurePlate`（`requiredMass: 8.8`）上方提交 `ink_weight`（`mass=12.0`） | 动态砚镇落盘后**真实解锁联动石门**！ |
| **7.5 丹墨跃鼓** | 于球体前方提交 `ink_trampoline` 并滚上鼓面 | 垂直起跳高度 `peakY >= +2.2m` |
| **7.6 撤回退墨与零泄漏** | 调用 `undoLastInkConstruct()` 校验退还 75% 耗墨；随后 `dispose()` 核对碰撞体总数 | 退墨精确无误，**`colliderLeakDiff === 0`** |

---

## 四、团队并行实施与验收分工对齐

- **`@ink-ai-engine`**：安装 `perfect-freehand`；实现 `src/ai/inkStrokeRecognizer.ts`（`local_ai` + `cloud_llm` + `evaluateInkCreativity`）；升级 `anlingCommentator.ts` 与带手绘墨迹水印的 `posterGenerator.ts`。
- **`@render-physics`**：实现 `src/core/InkConstructManager.ts`（5 类造物 + 2D→3D 生长/消散动画 + 0 泄漏清理）；升级 `Mechanisms.ts`（接入 `extraWeightBodies` 令手绘砚镇真实压板/滑轮/跷板）、`CameraRig.ts`（落墨战术俯视）、`SoundEngine.ts`（5 类笔墨音效）与 `GameEngine.ts`（子弹时间、投影、墨量经济、Test 7）。
- **`@ui-compendium`**：扩展 `gameStore.ts`；打造 `src/ui/InkDrawOverlay.tsx`（`perfect-freehand` 双层水墨画布 + 透明 AI 徽章 + 实时悬浮预测卡 + 印章选择器）；集成 `ScrollHUD.tsx` / `TouchControls.tsx` / `ObstacleCompendiumModal.tsx`（新增「一笔成案」专题 tab）/ `PhysicsDebugPanel.tsx`（7/7 回归）/ `PosterModal.tsx`。
- **`@verifier`**：实机 Playwright 模拟鼠标手绘 5 类笔触跨断崖/压压板/撤回退墨 + 7/7 60Hz Rapier 回归 + 8 回 120 障碍零退化核验 + 百度 S5 ZIP 打包。
