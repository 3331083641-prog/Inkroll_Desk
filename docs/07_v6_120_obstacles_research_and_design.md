# 《滚墨惊案》（Inkroll Desk）v6 开源技术调研、10 大新物理机枢架构、8 大迥异环境与百廿障碍益智总纲（OBS_001–OBS_120）

> 文档路径：`D:\Inkroll_Desk\docs\07_v6_120_obstacles_research_and_design.md`  
> 配套代码目录：`D:\Inkroll_Desk\src\levels\obstacleCatalog.ts`  
> 编写角色：GitHub Technical Researcher & 120-Obstacle Systems Architect (`@research-architect`)  
> 协同对象：`@render-physics`（10 大新机枢 + 8 大环境渲染 + Schema + Test 6）、`@puzzle-levels`（第 1–4 回 `OBS_001–OBS_060` + `audit_levels_v6.mjs`）、`@levels-expansion`（第 5–8 回 `OBS_061–OBS_120`）、`@ui-compendium`（8 回选关大厅 + 百廿图鉴 + HUD 进度追踪 + AI 工坊升级）。

---

## 一、GitHub 开源滚球与物理益智引擎深度调研报告

在 v5 已建立高精 1024px PBR 建模与 `pmndrs/postprocessing + N8AO + AGX` 渲染水准的基础上，v6 的核心突破在于**玩法广度、益智深度、机枢多样性与章节环境迥异性**。我们针对 GitHub 上最具工程代表性的开源 3D 滚球与物理机关项目进行了源码与文档级深度研习，提炼出 10 类可直接映射到 `Three.js r175 + Rapier WASM` 的可落地设计模式：

### 1. 核心 GitHub 开源仓库与工程级吸收清单

| 开源仓库（GitHub URL） | 项目定位与核心技术栈 | 提炼的关键机关与关卡设计模式 | 在《滚墨惊案》v6 中的本土化落地 |
| :--- | :--- | :--- | :--- |
| **[`emdzej/openballance`](https://github.com/emdzej/openballance)**<br>[`doyaGu/Ballanced`](https://github.com/doyaGu/Ballanced)<br>[`doyaGu/BallancePlayer`](https://github.com/doyaGu/BallancePlayer) | *Ballance* 开源重构与 Virtools 行为图运行库；移植 Ipion (IVP) 固定步长物理引擎（重重力 `g=20`、紧凑窄轨碰撞容差） | **① 物态变换门控（Transformer Gating）**：木/石/纸三态各自对应“压重推箱、高速冲刺、热风升空”的强约束锁；<br>**② 复合机关连环设计**：推块压桥、风扇升空、双轨横风、钟摆窄梁逐段交替，拒绝单调重复。 | 深化墨团“铜钱/朱砂/宣纸/竹签/瓷珠/磁石”六态粘附，设计 **先重压板→瞬瘦过矮门**、**重块滑轮天平**、**磁极反斥星涡** 等 74 道物态益智谜题。 |
| **[`Gamepiaynmo/BallanceModLoader`](https://github.com/Gamepiaynmo/BallanceModLoader)**<br>[`doyaGu/BallanceModLoaderPlus`](https://github.com/doyaGu/BallanceModLoaderPlus)<br>[`BLumia/naive-ballance-map-editor`](https://github.com/BLumia/naive-ballance-map-editor) | *Ballance* 开源 Mod 加载框架与自定义关卡编辑器体系 | **模块化关卡拼装与热插拔脚本**：把复杂关卡拆解为独立可测试的“机枢节点（Stage Modules）”，每个节点具备明确视距地标（Sightline Landmark）与安全复归点。 | 引入 `LevelStageMarkerSpec`（`stages[]`）与 `OBSTACLE_CATALOG`（`OBS_001–OBS_120`），每关 15 道清晰分段，HUD 实时显示当前机枢编号与策略指引。 |
| **[`Vanilagy/MarbleBlast`](https://github.com/Vanilagy/MarbleBlast)**（含 [`src/ts/shapes`](https://github.com/Vanilagy/MarbleBlast/tree/master/src/ts/shapes)）<br>[`MBU-Team/OpenMBU`](https://github.com/MBU-Team/OpenMBU)<br>[`RandomityGuy/MBHaxe`](https://github.com/RandomityGuy/MBHaxe)<br>[`RandomityGuy/MBG-Web-Rewind`](https://github.com/RandomityGuy/MBG-Web-Rewind) | TypeScript / C++ / Haxe 开源 *Marble Blast Gold / Platinum / Ultra* 复刻引擎（120Hz 固定步长 + CCD） | **① 表面物理区域（Surface Modifiers）**：冰面超低横向阻尼漂移、泥沼粘滞、加速带与低重力浮空；<br>**② 径向弹性碰撞柱（Bumpers）**：径向脉冲弹开 + 视觉缩放反馈，构成弹珠台式走位；<br>**③ 传送门与时间冲刺（Teleporters & Timed Runs）**：保留入场动能的定向折跃与分岔高风险捷径。 | 落地 **`surfaceZones`**（`ice / ink_mire / accel_strip / low_gravity`）、**`bumpers`**（青铜鼓/青玉莲/红灯柱/星宿珠）与 **`portals`**（太极墨镜对），大幅拉升高速操控爽感与路径博弈深度。 |
| **[`MarbleItUp/MIULevelCreationKit`](https://github.com/MarbleItUp/MIULevelCreationKit)** | *Marble It Up!* 官方开源关卡工具套件 | **视觉引导与多路径风险回报（Multi-Route Risk-Reward）**：宽敞低风路与极速窄路并存；移动平台（`PathedInterior`）与视觉地标对齐，确保玩家未进门前即可读懂机关节奏。 | 全 8 章均构建**地标远景视距（Landmark Sightlines）**，并在第 4–8 章融入分岔加速捷径、碎裂瓷砖欧拉路径规划与传送门限时捷径。 |
| **[`Neverball/neverball`](https://github.com/Neverball/neverball)**<br>[`Neverball/neverball-docs`](https://github.com/Neverball/neverball-docs) | 经典开源倾斜滚球引擎与官方制图工程规范（`64 units = 1m`） | **防夹死与防卡模工程红线**：<br>① 严禁“硬压死”挤压通道（容易触发物理穿模），推墙/冲压须留安全退让边沿或平滑侧推；<br>② 渡筏与升降台断崖下方须净空防夹角；<br>③ 采用分段平面/凸体碰撞体，禁止复杂非凸曲面充当高速滚道。 | 确立 v6 **`pushWalls`**（平滑正弦滑壁 + 安全侧推退让）、**`tiltingBridges`**（程序凸轮摇桥）与 `audit_levels_v6.mjs` 的零夹死/零穿模 3D OBB 审计标准。 |
| **[`dimforge/rapier`](https://github.com/dimforge/rapier)**<br>[`pmndrs/react-three-rapier`](https://github.com/pmndrs/react-three-rapier)<br>[`viridia/demo-rapier-three`](https://github.com/viridia/demo-rapier-three) | Rust/WASM Rapier 物理引擎核心与 Three.js 集成范式 | **① 传送带表面速度（Surface Velocity）**：在接触包络中注入切向目标速度（对应 `modify_solver_contacts` / 接触面速度耦合），比硬位移碰撞体更丝滑且不穿模；<br>**② Sensor 触发体与 Kinematic 运动学刚体**：用无碰撞响应触发区域驱动传送门、顺解符印与重力漩涡；<br>**③ 严格句柄生命周期管理**：确保重载关卡时刚体与碰撞体 100% 释放。 | 指导 `src/entities/Mechanisms.ts` 实现 **`conveyors`**（带接触面速度牵引 + 开关反向）、**`vortexWells`**、**`sequenceLocks`**，并在 `Test 6` 严守 `20 轮循环 0 Collider 泄漏`。 |
| **[`SebLague/Portals`](https://github.com/SebLague/Portals)**<br>[`MechanicallyChallengedOrg/Portals`](https://github.com/MechanicallyChallengedOrg/Portals) | 开源传送门空间变换与动量守恒项目 | **动量守恒与防乒乓迟滞（Momentum Conservation & Hysteresis）**：穿门时将入场速率映射至出口法向 `v_out = normalize(exitDir) * max(|v_in|, exitSpeed)`，并施加 `0.85s` 双门冷却防止双向传送门死循环震荡。 | 完整驱动 **`portals`**（`PortalPairSpec`），支撑“冲刺进镜飞越屋顶”、“双向进库取钱再折返开闸”、“双门连环空投”等标志性脑洞谜题。 |
| **[`Costava/Weights-in-Equilibrium`](https://github.com/Costava/Weights-in-Equilibrium)**<br>[`justinlavelle/Kula-World-Unity3D-1`](https://github.com/justinlavelle/Kula-World-Unity3D-1) | 开源滑轮配重平衡算法与 *Kula World* 格点解谜/脆砖复刻 | **① 耦合滑轮配重平衡（Coupled Counterweight Equilibrium）**：A 盘受重达 `requiredDeltaMass` 后平稳下降 `travelY` 并同步抬升 B 盘，配推块锁死可单人过桥；<br>**② 定时脆砖与顺序钥匙门**：踩踏震动预警→延后坍塌→自动复生（防永久卡死），结合有序节点触发机关门。 | 完整落地 **`counterweights`**（耦合滑轮双台）、**`crumbleTiles`**（四类脆化砖体 + 必复生防死锁）与 **`sequenceLocks`**（2–5 节点有序顺解大阵）。 |

### 2. 从开源调研提炼的五大架构设计原则

1. **物理手感一致性**：全部 24 类机枢共享同一 60Hz 固定步长 Rapier 世界与既有配重标尺（空墨球 `4.0`、铜钱 `+2.6`、磁石 `+1.8`、朱砂 `+1.1`、玄铁推块 `12.0`）。
2. **零死锁铁律（Zero Softlock Guarantee）**：脆砖必复生（`respawnSec`）、推块落崖必回位、射击开关旁铜钱必补刷、限时门关闭拒绝夹死、传送门必配 `0.85s` 冷却且出口下方必有实体承载赛道。
3. **脑力与手感的交替律动**：全书 120 关中设置 **74 道真益智解谜障碍（61.7%）** + **46 道动作/地形/空间技巧障碍（38.3%）**，每章内严格交替排布，绝不连续堆砌同类纯躲避障碍。
4. **环境即玩法（Environment-Driven Mechanics）**：8 大宋明主题世界各自绑定专属物理性格（如汝窑水榭主打冰釉滑行/脆瓷/水镜，霜枫竹涧主打竹滚带/断栈/铜鼓弹珠，寒梅凌雪主打黑冰/墨沼刹车/失重雪雾，御府机枢主打五行顺解/青铜滑轮/磁极反转，九霄观星主打连环星门/双极星涡/三钟共鸣）。
5. **全流程可审计（Auditability）**：每关 15 道机枢全部登记 `stages[]` 坐标与 `OBS_001–OBS_120` 唯一编号，由 `scripts/audit_levels_v6.mjs` 执行 100% 自动化几何防穿模、无缝连续性、解谜可达性与回归锚点校验。

---

## 二、v6 十大全新物理机枢精确 TypeScript Schema 契约

本节锁定在既有 14 类机枢之上新增的 **10 类全新交互物理机枢**、**8 大环境主题枚举** 与 **HUD 实时分段标尺**，供 `@render-physics` 写入 `src/levels/schema.ts`、`@puzzle-levels` / `@levels-expansion` 编排 8 关 JSON、`@ui-compendium` 驱动图鉴与 AI 工坊，确保零漂移、100% 向后兼容 v1–v5 关卡。

### 1. 开关动作扩展与 10 大新机枢接口定义

```ts
// 1. SwitchSpec.action 在原有 5 项基础上新增 'reverse_conveyor'：
export type SwitchActionType =
  | 'reverse_wind'
  | 'disable_wind'
  | 'pause_piston'
  | 'open_gate'
  | 'extend_bridge'
  | 'reverse_conveyor'; // v6 新增：翻转指定 id / targetIds 传送带方向！

// 2. 机制 #15 · 传送带 / 滚动履带 (conveyors)
export type ConveyorStyle = 'silk_scroll' | 'bamboo_roller' | 'bronze_chain' | 'star_stream';

export interface ConveyorBeltSpec {
  id: string;
  /** 传送带箱体几何中心 [x, y, z]（顶面高度 = y + size[1] / 2） */
  position: [number, number, number];
  /** [width, height, length] */
  size: [number, number, number];
  /** 可选欧拉角 [rx, ry, rz] */
  rotation?: [number, number, number];
  /** 世界空间或沿带面切向推送速度矢量 [vx, vy, vz] (m/s)，推荐模长 2.4 ~ 6.5 */
  velocity: [number, number, number];
  /** 是否允许被 SwitchSpec(action: 'reverse_conveyor') 反转流向 */
  reversibleBySwitch?: boolean;
  style: ConveyorStyle;
  obstacleId?: string;
}

// 3. 机制 #16 · 定时碎裂脆砖 (crumbleTiles)
export type CrumbleTileStyle = 'xuan_paper' | 'cracked_celadon' | 'frost_glass' | 'bamboo_slat';

export interface CrumbleTileSpec {
  id: string;
  /** 脆砖几何中心 [x, y, z]（顶面高度 = y + size[1] / 2） */
  position: [number, number, number];
  /** [width, height, length] */
  size: [number, number, number];
  /** 墨球接触后开始抖动直至坍塌失效的宽限时间 (s)，推荐 0.65 ~ 1.35 */
  delaySec: number;
  /** 坍塌后自动复生时间 (s)，推荐 2.8 ~ 5.0（保障零死锁！） */
  respawnSec: number;
  style: CrumbleTileStyle;
  obstacleId?: string;
}

// 4. 机制 #17 · 弹性径向撞柱 / 弹珠鼓 (bumpers)
export type BumperStyle = 'bronze_drum' | 'jade_lotus' | 'lantern_post' | 'star_orb';

export interface BumperSpec {
  id: string;
  /** 撞柱底面落座坐标 [x, floorTopY, z] */
  position: [number, number, number];
  /** 圆柱碰撞体半径 (m)，推荐 0.55 ~ 1.15 */
  radius: number;
  /** 柱体高度 (m)，推荐 1.1 ~ 2.2 */
  height: number;
  /** 径向弹飞冲量速度 (m/s)，推荐 7.5 ~ 15.0 */
  impulse: number;
  style: BumperStyle;
  obstacleId?: string;
}

// 5. 机制 #18 · 太极墨镜 / 空间传送门对 (portals)
export interface PortalPairSpec {
  id: string;
  /** 入口光环中心 [x, floorTopY + 1.0, z]（下方须有赛道承托） */
  entryPos: [number, number, number];
  /** 出口光环中心 [x, floorTopY + 1.0, z]（下方或前方落点须有赛道承托） */
  exitPos: [number, number, number];
  /** 触发感应球半径 (m)，推荐 1.15 ~ 1.65 */
  radius: number;
  /** 出口速度归一化方向 [x, y, z] */
  exitDir: [number, number, number];
  /** 出口保底速率 (m/s)，运行时取 Math.max(currSpeed, exitSpeed) */
  exitSpeed: number;
  /** 是否双向可穿（默认 false；双向模式共用 0.85s 冷却防乒乓循环） */
  bidirectional?: boolean;
  /** 镜环发光主色 Hex，如 '#5fd6c8' / '#e85a3c' / '#a58cff' */
  colorHex: string;
  obstacleId?: string;
}

// 6. 机制 #19 · 有序多节点符印顺解锁 (sequenceLocks)
export interface SequenceLockNodeSpec {
  id: string;
  /** 节点落地中心 [x, floorTopY, z] */
  position: [number, number, number];
  /** 悬浮古篆标签（如 '一·墨', '二·砚', '金', '天枢'） */
  label: string;
  colorHex: string;
}

export interface SequenceLockSpec {
  id: string;
  /** 须严格按数组顺序 1 -> 2 -> ... -> N 触碰解锁；误触错序则绯红闪烁并重置 */
  nodes: SequenceLockNodeSpec[];
  /** 单节点触发半径 (m)，推荐 1.25 ~ 1.85 */
  triggerRadius: number;
  targetType: 'gate' | 'bridge';
  targetPos: [number, number, number];
  targetSize: [number, number, number];
  targetRot?: [number, number, number];
  hint?: string;
  obstacleId?: string;
}

// 7. 机制 #20 · 特殊表面物理场区 (surfaceZones)
export type SurfaceZoneKind = 'ice' | 'ink_mire' | 'accel_strip' | 'low_gravity';

export interface SurfaceZoneSpec {
  id: string;
  /**
   * - 'ice'：极低横向阻尼镜面滑行漂移（strength = 滑溜系数 0.6~1.2）
   * - 'ink_mire'：浓墨泥沼粘滞减速（铜钱重球极慢，天青瓷珠/纸鹤可轻盈浮渡，strength = 阻尼倍率 1.2~3.5）
   * - 'accel_strip'：书法墨流定向加速带（沿 direction 施加推力 strength = 8~22 m/s²）
   * - 'low_gravity'：香云/雪雾/九霄低重力区（抵消约 45%~65% 重力，strength = 0.45~0.65）
   */
  kind: SurfaceZoneKind;
  center: [number, number, number];
  halfSize: [number, number, number];
  /** 'accel_strip' 必填定向单位矢量 [dx, dy, dz] */
  direction?: [number, number, number];
  strength: number;
  label?: string;
  obstacleId?: string;
}

// 8. 机制 #21 · 电动凸轮周期摇波桥 (tiltingBridges)
export type TiltingBridgeStyle = 'huali_cam' | 'celadon_slab' | 'bamboo_wave' | 'star_plank';

export interface TiltingBridgeSpec {
  id: string;
  /** 桥面枢轴中心 [x, y, z] */
  pivot: [number, number, number];
  /** [width, height, length] */
  size: [number, number, number];
  /** 绕 X 轴前后俯仰或绕 Z 轴左右翻滚（默认 'x'；区别于重力驱动的 seesaws，本机关为运动学周期凸轮波！） */
  axis?: 'x' | 'z';
  /** 最大偏转弧度 (rad)，默认 0.24（推荐 0.14 ~ 0.34） */
  maxAngle?: number;
  /** 角频率 (rad/s)，默认 1.35（推荐 0.9 ~ 2.2） */
  speed?: number;
  /** 初始相位 (rad)，用于多桥交错波浪 */
  phase?: number;
  style?: TiltingBridgeStyle;
  obstacleId?: string;
}

// 9. 机制 #22 · 水平滑动书板压壁 / 青铜撞锤 (pushWalls)
export type PushWallStyle = 'book_press' | 'bronze_ram' | 'jade_slider' | 'bamboo_gate';

export interface PushWallSpec {
  id: string;
  /** 滑壁往复运动中心位 [x, y, z] */
  basePos: [number, number, number];
  /** [width, height, length] */
  size: [number, number, number];
  /** 滑动主轴：'x' 横扫赛道或 'z' 纵向推拉（默认 'x'） */
  axis?: 'x' | 'z';
  /** 单侧最大行程振幅 (m)，总行程 2 * travel */
  travel: number;
  /** 往复频率 (rad/s)，推荐 0.9 ~ 2.3 */
  speed?: number;
  phase?: number;
  style?: PushWallStyle;
  obstacleId?: string;
}

// 10. 机制 #23 · 太极径向引力/斥力/磁反漩涡井 (vortexWells)
export type VortexPolarity = 'attract' | 'repel' | 'magnet_invert';

export interface VortexWellSpec {
  id: string;
  /** 漩涡中心 [x, floorTopY + 0.5, z] */
  center: [number, number, number];
  /** 作用半径 (m)，推荐 3.2 ~ 6.8 */
  radius: number;
  /** 径向峰值加速度强度 (m/s²)，推荐 8.0 ~ 19.0 */
  strength: number;
  /**
   * - 'attract'：向心引力涡（可利用外缘切向弹弓过弯！）
   * - 'repel'：离心斥力环（贴边冲浪加速）
   * - 'magnet_invert'：太极磁反涡——无磁石时向心吸引，携带磁石/重铜钱时反转为强劲斥力！
   */
  polarity: VortexPolarity;
  affectsOnlyMagnetic?: boolean;
  obstacleId?: string;
}

// 11. 机制 #24 · 耦合滑轮双台配重升降梯 (counterweights)
export interface CounterweightPairSpec {
  id: string;
  /** A 盘静息顶面中心 [x, topY, z]（承重后下沉 travelY） */
  platformA: [number, number, number];
  /** B 盘静息顶面中心 [x, topY, z]（A 盘受重时同步上升 travelY） */
  platformB: [number, number, number];
  /** A 盘尺寸 [width, height, length] */
  sizeA: [number, number, number];
  /** B 盘尺寸 [width, height, length] */
  sizeB: [number, number, number];
  /** 联动垂直升降行程 (m)，推荐 2.2 ~ 4.4 */
  travelY: number;
  /** 驱动滑轮所需 A 盘质量阈值（空球=4.0, +2.6/钱, +1.8/磁, 玄铁块=12.0；推荐 8.2 ~ 11.5） */
  requiredDeltaMass: number;
  /** 若为 true，当推块压于 A 盘上时即保持锁死升起状态，玩家可从容登 B 盘！ */
  latchOnBlock?: boolean;
  hint?: string;
  obstacleId?: string;
}
```

### 2. 环境主题、新增氛围预设与 HUD 机枢追踪扩展（`LevelConfig`）

```ts
export type EnvironmentTheme =
  | 'morning_study'
  | 'incense_pavilion'
  | 'midnight_lantern'
  | 'celadon_water_court'
  | 'autumn_bamboo_canyon'
  | 'snow_plum_loft'
  | 'imperial_clockwork'
  | 'celestial_observatory';

export type AtmospherePreset =
  | 'song_noon'
  | 'moonlit_lantern'
  | 'misty_rain'
  | 'imperial_gold'
  | 'snow_plum'
  | 'cinnabar_dream'
  | 'incense_pavilion'      // v6 新增：烟雨琥珀熏香阁
  | 'autumn_bamboo'         // v6 新增：暮秋朱砂丹枫涧
  | 'celestial_observatory';// v6 新增：深空星河紫金穹

export interface LevelStageMarkerSpec {
  /** 对应 OBSTACLE_CATALOG 中的唯一编号，如 'OBS_001' */
  obstacleId: string;
  /** 章内序号 1..15 */
  stageIndex: number;
  /** 简洁中文机枢名（同步显示于 HUD 顶部徽章） */
  name: string;
  /** 触发感应锚点 [x, y, z] */
  position: [number, number, number];
  /** 触发判定半径 (m)，默认 4.2 */
  radius?: number;
  /** 首次进入该机枢时的轻量提示 */
  hint?: string;
}

// LevelConfig 新增可选字段（全部可选，100% 兼容旧关卡）：
export interface LevelConfigV6Additions {
  environmentTheme?: EnvironmentTheme;
  stageId?: string;
  stages?: LevelStageMarkerSpec[];
  conveyors?: ConveyorBeltSpec[];
  crumbleTiles?: CrumbleTileSpec[];
  bumpers?: BumperSpec[];
  portals?: PortalPairSpec[];
  sequenceLocks?: SequenceLockSpec[];
  surfaceZones?: SurfaceZoneSpec[];
  tiltingBridges?: TiltingBridgeSpec[];
  pushWalls?: PushWallSpec[];
  vortexWells?: VortexWellSpec[];
  counterweights?: CounterweightPairSpec[];
}
```

---

## 三、八大迥异宋明障碍环境架构规范（`EnvironmentTheme` × 8）

彻底告别“多关换汤不换药”的同质场景！每一回均拥有**完全独立的建筑基底地板、外围巨构地标、大气雾效、环境粒子与光影配色**，且全部严格让出统一安全净空廊道（**`X ∈ [-46, +46]`、`Z ∈ [+18, -245]`、基准底面 `Y = -9.6m`、统一 `fallY = -8.2m`**），保障全 8 关零穿模！

| 章节 / 关卡 ID | `environmentTheme` | `atmospherePreset` | 中文意境名 | 基底地板与水景材质 | 光影配色与环境粒子 | 外围巨构与建筑陈设 | 专属物理玩法基调 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **第一回**<br>`level_01` | `morning_study` | `song_noon` | **初出砚池 · 晨曦宋明大书房** | 温润明式交错拼花实木地板（`wood_floor`）+ 局部低饱和竹席地毯 | 暖金宣窗斜阳（`#fff1d4`）、暖褐焦糖 N8AO、斜射窗格体积光束 | 四扇大屏风、多宝格博古架、明式官帽椅边案组（`env_ming_desk_set`） | 基础粘附、衡重矮门反转、初见锦缎带/脆宣纸/铜鼓/双印顺解 |
| **第二回**<br>`level_02` | `incense_pavilion` | `incense_pavilion` | **博山熏风 · 烟雨熏香博山阁** | 深青石香坛地砖 + 暖琥珀石缝高光 | 琥珀暖雾（`#3d2b1d`）、缭绕上升的香烟微粒与炭火 Bloom | 沿廊矗立的重檐青铜香塔群（`env_pagoda_censer`）、朱砂风道令旗幡 | 横风双轨、热风二重登天、风阀逆风化顺、波动浪桥与香炉滑轮天平 |
| **第三回**<br>`level_03` | `midnight_lantern` | `moonlit_lantern` | **惊案大逃亡 · 烛影夜案藏书廊** | 深暗紫檀/黑檀木长廊地板 + 烛光冷暖反射 | 靛蓝月夜幕（`#141c30`）、朱红宫灯强暖光晕（Bloom）、游弋流萤火星 | 巍峨深色藏书架、高悬朱砂宫灯列阵、明式立柱回廊 | 磁吸镇尺摆锤、双锁庭院、初见太极墨镜、磁反漩涡与四态连招 |
| **第四回**<br>`level_04` | `celadon_water_court` | `misty_rain` | **汝窑水榭 · 天青窑火水庭榭** | 镜面天青荷池水庭基底（带微动画水波反光与浮莲） | 江南微雨薄岚（`#213639`）、细密斜飘雨丝粒子、青玉柔和冷光 | 汝窑冰裂瓷亭、天青拱桥、漂浮荷灯与大青瓷胆瓶 | 冰釉漂移、冰裂脆瓷踏莲、青玉莲花弹珠、水镜双穿与水闸配重 |
| **第五回**<br>`level_05` | `autumn_bamboo_canyon` | `autumn_bamboo` | **霜枫竹涧 · 秋林丹枫悬竹崖** | 深青苔石溪谷崖底 + 秋水反光涧道 | 暮秋朱砂丹霞光（`#3b1c19`）、漫天慢飘丹红枫叶粒子 | 外廊擎天翠竹林立柱、丹枫枯枝石景与悬崖竹栈护柱 | 竹滚筒履带、断崖脆竹、丹枫铜鼓弹珠峡、三连波浪竹桥与风阀渡筏 |
| **第六回**<br>`level_06` | `snow_plum_loft` | `snow_plum` | **踏雪寻梅 · 寒梅冰砚凌雪楼** | 霜白冰砚石坪 + 暗墨冰裂封冻寒湖 | 月白冷银清辉（`#253142`）、轻盈飘落的晶莹雪絮粒子 | 寒梅水墨大屏风、素白瓷瓶高阁与冰霜琉璃檐角 | 玄冰镜面漂移、冰与墨沼交替刹车、冰面推箱、雪雾低重力与冰窟双镜 |
| **第七回**<br>`level_07` | `imperial_clockwork` | `imperial_gold` | **典籍机枢 · 御府金匮榫卯库** | 黑金八卦刻纹青铜砖地坪（高金属度反光） | 皇家鎏金御殿辉光（`#382312`）、金色尘埃光柱与齿轮暖金反光 | 外围缓慢啮合旋转的巨型鎏金青铜齿轮阵列、御书金匮宝阁 | 五行顺解大锁、青铜链履带双阀切轨、三连撞锤、金匮穿墙传送与三钟共鸣 |
| **第八回**<br>`level_08` | `celestial_observatory` | `celestial_observatory` | **九霄观星 · 天枢星轨九霄台** | 深空星河紫金穹顶反射镜池 + 悬浮星盘刻环 | 靛紫星穹（`#121029`）、满天星海粒子、流光星尘与紫金神光 | 环绕赛道巨型悬浮鎏金浑天仪星环、星宿光柱与浮云玉坛 | 全 24 机枢大合奏：连环双鱼星门、双极星涡、北斗星锁、缩地限时门与九霄三钟 |

---

## 四、百廿独立障碍与益智谜题总纲矩阵（`OBS_001`–`OBS_120`）

> **全局空间与防穿模安全边界（供 `audit_levels_v6.mjs` 强校验）**：
> - 全部 8 关可通行轨道与机枢严格约束于 **`X ∈ [-44, +44]`、`Z ∈ [+16, -240]`、`y_top >= -2.0m`**，大厅底面 `Y = -9.6m`，统一 `fallY = -8.2m`。
> - 接缝水平重叠 `0.05–0.35m` 或间隙 `≤ 0.16m`；垂直台阶 `≤ 0.16m`；立体立交垂直净空 **`≥ 3.4m`**。
> - **统计核验**：总计 **120 道严格不重复机枢**（8 章 × 15 道），其中 **74 道为深度益智解谜障碍（61.7%，标 `[益智]`）**，**46 道为丰富多变的动作/物理/空间技巧障碍（38.3%，标 `[技巧]`）**；全 10 类 v6 新机枢 + 14 类既有核心机枢 100% 深度覆盖！

### 第一回 · 《初出砚池》（`level_01.json` · `morning_study` · `OBS_001`–`OBS_015` · 8 益智 / 7 技巧）

| 编号 | 序号 | 机枢中文名 | 类型 | 核心机制 | 设计机制与动脑要点（对应 `obstacleCatalog.ts`） |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **`OBS_001`** | 1 | **四钱宣轴初试** *(Test 1 锚点)* | 技巧 | `tracks` + `props(coin)` | 保留 v4/v5 锚点（`t1_scroll_main` `z=-5.80..-6.85` 4 铜钱），贴地高速全粘不弹飞教学。 |
| **`OBS_002`** | 2 | **沉谷竹筹偏心廊** | 技巧 | `tracks` + `props(bamboo)` | 缓降坡切入下沉竹算筹曲廊，体会偏心撑杆滚动手感与即时微调。 |
| **`OBS_003`** | 3 | **双臂竹宣旋风台** | 技巧 | `sweepers` | 沉台双臂竹宣旋风车，读秒掌握横扫窗口并借外圈走位穿越。 |
| **`OBS_004`** | 4 | **朱砂跃沟双选涧** | **益智** | `bouncePads` + `tracks` | 断沟高低双线抉择：粘朱砂踩弹垫直跃高台，或绕行右侧窄木坡保底，初悟物态取舍。 |
| **`OBS_005`** | 5 | **十五度熟宣登坡** *(Test 2 锚点)* | 技巧 | `tracks(slope)` | 保留 v4/v5 锚点（`t1_xuan_slope_15deg` `z=-63.3..-69.5`），高摩擦 15° 爬坡对抗偏心扭矩。 |
| **`OBS_006`** | 6 | **八卦衡重石门阵** | **益智** | `pressurePlates` | 收集 ≥2 枚铜钱（配重 `≥8.8`）压沉青铜八卦衡盘，永久降下封路石门。 |
| **`OBS_007`** | 7 | **先重后轻紫檀矮门** | **益智** | `lowGates` | 紧邻 `OBS_006` 的 1.35m 紫檀笔架矮门，迫使玩家刚增重立刻短按 `Space` 瘦身钻门！ |
| **`OBS_008`** | 8 | **锦缎画卷逆行带** | 技巧 | **`conveyors(silk_scroll)`** | v6 初秀！逆向滚动的宋锦画卷传送带，顶流冲刺或借朱砂高抓地力稳步逆上。 |
| **`OBS_009`** | 9 | **玄铁推块展崖桥** | **益智** | `puzzleBlocks` | 书房推箱庭院：控角推动 0.96m 玄铁压块绕障入槽，展开 7.8m 断崖长桥（跌落自动复归）。 |
| **`OBS_010`** | 10 | **脆宣纸桥连环步** | 技巧 | **`crumbleTiles(xuan_paper)`** | v6 脆砖初秀！连环脆熟宣踏板（`delaySec: 0.95s, respawnSec: 3.5s`），犹豫即裂，需一气呵成。 |
| **`OBS_011`** | 11 | **八卦罗盘九十度切盘** | **益智** | `turntables` | 顺时针八卦罗盘转盘，预判切向角动量精准 90° 切出上窄桥。 |
| **`OBS_012`** | 12 | **龙首令旗定玉印** | **益智** | `switches` + `pistons` | 长按 `Space` 射出铜钱击转龙首风阀，将高速白玉御印捣柱高悬冻结 8.5s。 |
| **`OBS_013`** | 13 | **青铜鼓阵弹跳坪** | 技巧 | **`bumpers(bronze_drum)`** | v6 弹柱初秀！三面高弹性青铜战鼓构成缓冲坪，巧妙借鼓面反弹校准直通下一台。 |
| **`OBS_014`** | 14 | **文房二印顺解竞速门** | **益智** | **`sequenceLocks`** + **`surfaceZones(accel_strip)`** | v6 顺解初秀！按 `1·墨 → 2·砚` 严格顺序点亮双符印开闸，随即乘书法加速墨带冲越高廊。 |
| **`OBS_015`** | 15 | **初境悬钟吊桥** | **益智** | `bellBridges` | 第一回终局悬崖铜钟蓄力炮击，鸣钟降下宣纸长桥直抵白玉玉玺。 |

### 第二回 · 《博山熏风》（`level_02.json` · `incense_pavilion` · `OBS_016`–`OBS_030` · 9 益智 / 6 技巧）

| 编号 | 序号 | 机枢中文名 | 类型 | 核心机制 | 设计机制与动脑要点 |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **`OBS_016`** | 1 | **强侧风毛笔双轨** *(Test 3A 锚点)* | 技巧 | `brush_pair` + `windZones` | 保留 v4/v5 锚点（`z=-10.2`, `force[+13.5,0,0]`），双铜钱配重定身走双轨。 |
| **`OBS_017`** | 2 | **横风花梨重力跷板** | 技巧 | `seesaws` + `windZones` | 真实重力跷跷板叠加反向侧风，平衡纵横双轴力矩平稳过渡。 |
| **`OBS_018`** | 3 | **重压开闸·脱钱裹鹤** | **益智** | `pressurePlates` + `windZones(thermal)` | 先以双铜钱压开香炉闸门，随即现场甩光重物换裹 2–3 只宣纸鹤，乘博山热风升空。 |
| **`OBS_019`** | 4 | **龙首风阀逆风化顺** | **益智** | `switches(reverse_wind)` + `windZones` | 硬顶 `+18` 强逆风寸步难行，一弹击转龙首风阀将逆风彻底翻转为 `-18` 顺风涡轮通道！ |
| **`OBS_020`** | 5 | **熏烟波动浪桥** | 技巧 | **`tiltingBridges(huali_cam)`** | v6 摇波桥初秀！电动凸轮周期左右翻浪木桥，沿中心轴踏稳波峰穿越香雾。 |
| **`OBS_021`** | 6 | **双面经板夹击廊** | 技巧 | **`pushWalls(book_press)`** | v6 推壁初秀！双侧刻经木板交错横推香廊，观察错拍空隙穿行。 |
| **`OBS_022`** | 7 | **风阀反转竹滚带** | **益智** | `switches(reverse_conveyor)` + **`conveyors(bamboo_roller)`** | 逆向高速竹滚筒上坡无法强登，先击中庭院开关反转履带方向，变阻力为云梯！ |
| **`OBS_023`** | 8 | **博山绕炉推块架桥** | **益智** | `puzzleBlocks` | 绕过中轴香炉石柱将玄铁压块精准推入远端八卦槽，架通香烟深涧。 |
| **`OBS_024`** | 9 | **浓墨沼泽轻重抉择道** | **益智** | **`surfaceZones(ink_mire)`** | v6 墨沼初秀！浓墨泥潭极大拖滞铜钱重球，需果断甩钱换天青瓷珠或纸鹤轻浮掠过。 |
| **`OBS_025`** | 10 | **重檐香塔二重升空** | 技巧 | `windZones(thermal)` | 巍峨重檐青铜香塔二重热风烟囱，一举抬升 `+4.6m` 登临云端古籍天城。 |
| **`OBS_026`** | 11 | **香炉天平配重升降梯** | **益智** | **`counterweights`** | v6 滑轮天平初秀！载重踩压或推块锁住 A 盘使其下沉，联动拉升 B 盘直抵高阁。 |
| **`OBS_027`** | 12 | **天青修圆云端竞速门** | **益智** | `pressurePlates(timedSec)` + **`surfaceZones(accel_strip)`** | 踩开 6.2s 限时云门，沿途连吞天青瓷珠修圆提速并借墨流加速带冲关！ |
| **`OBS_028`** | 13 | **云阁双钟共鸣吊桥** | **益智** | `bellBridges(extraBellPivots)` | 香阁云台左右双悬青铜大铃，分别校准方位连敲共鸣（`1/2 → 2/2`）方降云桥。 |
| **`OBS_029`** | 14 | **红灯柱阵曲折渡桥** | 技巧 | **`bumpers(lantern_post)`** + `shuttles` | 宣纸渡筏码头暗设交错弹性宫灯柱，控制入港速率防被反弹落涧。 |
| **`OBS_030`** | 15 | **绝巅矮门与和风窄梁** | **益智** | `lowGates` + `windZones` | 终局先瘦身过 1.35m 紫檀低门，再逆微风稳走高空窄木梁荣登第二回玉玺。 |

### 第三回 · 《惊案大逃亡》（`level_03.json` · `midnight_lantern` · `OBS_031`–`OBS_045` · 10 益智 / 5 技巧）

| 编号 | 序号 | 机枢中文名 | 类型 | 核心机制 | 设计机制与动脑要点 |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **`OBS_031`** | 1 | **漆盘急俯冲滑道** | 技巧 | `tracks` + **`surfaceZones(accel_strip)`** | 烛夜花梨漆茶盘俯冲叠加墨流加速，高速冲入夜廊并顺势吸附磁石。 |
| **`OBS_032`** | 2 | **双轨磁吸镇尺岔路** | 技巧 | `magneticZones` + `pendulums` | 分岔青铜镇尺窄轨配错相裁纸刀摆锤，磁力锁心专注避刀。 |
| **`OBS_033`** | 3 | **双锁夜庭：推块加衡盘** | **益智** | `puzzleBlocks` + `pressurePlates` | 夜案双锁金庭：西侧推玄铁块开外门，东侧粘三铜钱压衡盘开内门，环环相扣。 |
| **`OBS_034`** | 4 | **寒夜令旗定三印中柱** | **益智** | `switches(pause_piston)` + `pistons` | 入口射转或撞转龙首令旗冻结三连玉印捣柱中柱 8s，打破波浪封锁。 |
| **`OBS_035`** | 5 | **夜廊横波摇桥** | 技巧 | **`tiltingBridges(huali_cam)`** | 东折青铜花梨横梁电动波浪摇桥，伴随红灯倒影在夜幕深渊上控稳重心。 |
| **`OBS_036`** | 6 | **朱灯墨镜初度穿隙** | **益智** | **`portals`** | v6 传送门初秀！断桥尽头藏有一面朱红太极墨镜，蓄速撞入瞬间折跃至高悬灯阁阳台！ |
| **`OBS_037`** | 7 | **双八卦反向咬合转盘** | **益智** | `turntables` × 2 | 一顺一逆咬合双八卦转盘，把握中线切点完成无顿挫换乘。 |
| **`OBS_038`** | 8 | **太极磁极反斥渡口** | **益智** | **`vortexWells(magnet_invert)`** | v6 磁反漩涡初秀！裸墨会被漩涡拉入断隙，携带磁石则瞬间反转为强力斥力护盾推球过岸！ |
| **`OBS_039`** | 9 | **藏书压板错拍夹道** | 技巧 | **`pushWalls(book_press)`** × 2 | 藏书阁双排对向木刻书版夹击窄廊，读秒节奏穿梭缝隙。 |
| **`OBS_040`** | 10 | **三灯点卯夜廊顺锁** | **益智** | **`sequenceLocks`** (3 节点) | 依 `子 → 丑 → 寅` 顺次巡游点亮夜廊高低三盏宫灯符印，放下藏书吊桥。 |
| **`OBS_041`** | 11 | **四态连招试炼台** | **益智** | `magneticZones` + `lowGates` + `bouncePads` + `windZones(thermal)` | 经典“磁→轻→弹→飞”四态无间连招：磁尺过桥→立刻瘦身钻矮门→粘朱砂跃升→裹纸鹤热风登 `+7.95m` 云端！ |
| **`OBS_042`** | 12 | **云端风阀断横飓** | **益智** | `switches(disable_wind)` + `windZones` | 凌空立交拱桥遭狂风横扫，于云台远程一弹击断风阀化险为夷。 |
| **`OBS_043`** | 13 | **焦宣断简夜渡步** | 技巧 | **`crumbleTiles(xuan_paper)`** + **`bumpers(lantern_post)`** | 夜空脆宣纸桥两侧矗立宫灯弹柱，既不能久停又忌偏斜触柱，精准直行！ |
| **`OBS_044`** | 14 | **凌空双刀磁尺竞速门** | **益智** | `magneticZones` + `pendulums` + `pressurePlates(timedSec)` | 高空双摆锤磁吸青铜尺直连 5.8s 限时冲刺石门，高速节奏考验。 |
| **`OBS_045`** | 15 | **绝壁青铜鸣钟吊桥** *(Test 3B 锚点)* | **益智** | `bellBridges` | 保留 Test 3B 等价矢量 `Δ=(+0.20,-2.29,+4.10)` 绝壁击铃降桥，通往第三回皇家玉玺。 |

### 第四回 · 《汝窑水榭》（`level_04.json` · `celadon_water_court` · `OBS_046`–`OBS_060` · 9 益智 / 6 技巧）

| 编号 | 序号 | 机枢中文名 | 类型 | 核心机制 | 设计机制与动脑要点 |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **`OBS_046`** | 1 | **雨釉天青滑冰初试** | 技巧 | **`surfaceZones(ice)`** | 微雨润泽的天青冰裂瓷道（超低侧阻），练习提前入弯、反向修舵的优雅冰面漂移。 |
| **`OBS_047`** | 2 | **冰裂汝瓷踏莲步** | 技巧 | **`crumbleTiles(cracked_celadon)`** | 浮于荷池之上的冰裂脆瓷踏莲石（`delaySec: 0.85s`），踏破即沉池、3.2s 后复浮。 |
| **`OBS_048`** | 3 | **青玉莲花弹珠池** | 技巧 | **`bumpers(jade_lotus)`** | 水榭荷坪密布弹性青玉莲柱，利用对角弹性借力在莲池间高速折线穿行。 |
| **`OBS_049`** | 4 | **荷池水镜双面折跃** | **益智** | **`portals(bidirectional)`** | 双向天青水镜贯通南北孤岛：穿镜至南岛取双钱，再从同一水镜回穿北岛解锁重门！ |
| **`OBS_050`** | 5 | **水榭闸门配重双台** | **益智** | **`counterweights`** + `puzzleBlocks` | 推入镇水玄铁块压沉 A 号水闸盘并锁死（`latchOnBlock: true`），从容登 B 盘升入上层水榭。 |
| **`OBS_051`** | 6 | **暗渠青釉水流带** | 技巧 | **`conveyors(silk_scroll)`** | 横向涌动的青釉水渠传送带，在无护栏雨桥上斜角顶流稳渡。 |
| **`OBS_052`** | 7 | **荷泥滞潭与瓷珠浮渡** | **益智** | **`surfaceZones(ink_mire)`** + `props(celadon)` | 深厚荷泥黑沼困死重球，需就近沾取天青瓷珠降阻修圆方能轻巧浮渡。 |
| **`OBS_053`** | 8 | **三荷露珠顺启水闸** | **益智** | **`sequenceLocks`** (3 节点) + **`surfaceZones(ice)`** | 冰面水榭广场分布 `荷 → 露 → 泉` 三印，精准控滑按序触发，严防侧滑误碰错序重置！ |
| **`OBS_054`** | 9 | **烟雨弧瓷摇波桥** | 技巧 | **`tiltingBridges(celadon_slab)`** × 2 | 双段错相俯仰的弧形汝瓷摇波桥，如扁舟随雨浪起伏接力通过。 |
| **`OBS_055`** | 10 | **青瓷漩涡吸星池** | **益智** | **`vortexWells(attract)`** | 水庭中心青瓷漩涡产生强向心引力，沿外圈高速入轨利用“引力弹弓”甩向北岸码头！ |
| **`OBS_056`** | 11 | **飞瀑冲镜抛射越亭** | **益智** | **`surfaceZones(accel_strip)`** + **`portals`** | 借加速墨釉滑道全速冲入水镜，凭借动量守恒出口高速抛射飞越整座下沉荷亭！ |
| **`OBS_057`** | 12 | **双玉水闸对撞门** | 技巧 | **`pushWalls(jade_slider)`** × 2 | 律动开合的双扇青玉滑闸门，卡准最大门缝直插而过。 |
| **`OBS_058`** | 13 | **逆流改道水阀解谜** | **益智** | `switches(reverse_conveyor)` + **`conveyors`** | 隔水一炮射转对岸水阀，令逆向湍流水带瞬间掉头化作直达长桥的顺水快道。 |
| **`OBS_059`** | 14 | **冰裂迷津择路阵** | **益智** | **`crumbleTiles(cracked_celadon)`** + **`sequenceLocks`** (2 节点) | 3×3 冰裂脆瓷阵隐藏两枚有序水印，必须规划“不回头欧拉路径”一次踩完解锁出口！ |
| **`OBS_060`** | 15 | **烟雨双莲青铜鸣钟** | **益智** | `bellBridges(extraBellPivots)` + **`surfaceZones(ice)`** | 在雨釉微滑射击台上稳控方位，连击烟雨双莲青铜钟降下水榭玉桥通关第四回。 |

### 第五回 · 《霜枫竹涧》（`level_05.json` · `autumn_bamboo_canyon` · `OBS_061`–`OBS_075` · 9 益智 / 6 技巧）

| 编号 | 序号 | 机枢中文名 | 类型 | 核心机制 | 设计机制与动脑要点 |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **`OBS_061`** | 1 | **翠竹滚筒峡谷长道** | 技巧 | **`conveyors(bamboo_roller)`** | 上坡段高速下滚的翠竹圆筒履带，贴靠两侧缓流节律冲坡。 |
| **`OBS_062`** | 2 | **断崖脆竹悬栈** | 技巧 | **`crumbleTiles(bamboo_slat)`** | 悬崖窄竹片栈道（`delaySec: 0.78s`），随滚落散落秋涧，高速连跳直穿。 |
| **`OBS_063`** | 3 | **丹枫铜鼓弹珠峡** | 技巧 | **`bumpers(bronze_drum)`** | 下行丹枫峡谷斜坡排布错落青铜战鼓，如立体弹珠台般精准控弹穿过窄崖门。 |
| **`OBS_064`** | 4 | **秋涧三连波浪竹桥** | 技巧 | **`tiltingBridges(bamboo_wave)`** × 3 | 三段相差 `120°` 相位的竹作悬空波浪桥，踏浪跃迁。 |
| **`OBS_065`** | 5 | **竹闸错位推崖壁** | **益智** | **`pushWalls(bamboo_gate)`** + `switches` | 崖壁竹闸横向猛推，巧用侧壁避险凹槽或远程触发崖侧令旗暂缓推闸通过。 |
| **`OBS_066`** | 6 | **谷风反转竹筏渡** | **益智** | `switches(reverse_wind)` + `shuttles` + `windZones` | 先射转崖畔风阀化解掀筏山风，再从容乘竹宣渡筏横渡深秋竹涧。 |
| **`OBS_067`** | 7 | **枫林折返双镜崖** | **益智** | **`portals`** | 主桥断裂无路上攀？细察桥下丹枫暗台藏有折跃墨镜，主动下探即可直传高层竹崖！ |
| **`OBS_068`** | 8 | **悬栈竹滚推块锁** | **益智** | `puzzleBlocks` + **`conveyors(bamboo_roller)`** | 在横向慢滚的竹筒带上逆流校准角度，将玄铁压块送入斜角八卦槽解锁峡桥。 |
| **`OBS_069`** | 9 | **霜叶加速斜坡跃涧** | 技巧 | **`surfaceZones(accel_strip)`** + `bouncePads` | 丹红加速枫叶滑道无缝接驳朱砂弹跳垫，划出大弧度抛物线飞越绝谷！ |
| **`OBS_070`** | 10 | **竹索双篮崖壁天平** | **益智** | **`counterweights`** | 峡谷双竹篮耦合滑轮：运重压沉低篮使高篮抬平崖口，巧算配重与过桥时机登顶。 |
| **`OBS_071`** | 11 | **枫涡排斥弹跳阵** | **益智** | **`vortexWells(repel)`** + **`bumpers(bronze_drum)`** | 峡口中心设强斥力丹枫涡，顺其外斥势能斜擦青铜鼓面反弹飞进东侧竹洞！ |
| **`OBS_072`** | 12 | **霜林四色枫印顺解** | **益智** | **`sequenceLocks`** (4 节点) | 错层竹林阳台散布 `风 → 霜 → 枫 → 涧` 四枚秋印，沿地标视距依序解锁峡谷总闸。 |
| **`OBS_073`** | 13 | **高崖双风车竹轨穿花** | 技巧 | `brush_pair` + `sweepers` | 悬空双毛笔轨道紧贴立式双臂旋风车腹下穿过，稳距读秒双线专注。 |
| **`OBS_074`** | 14 | **双段逆向竹滚竞速关** | **益智** | **`conveyors`** + `switches(reverse_conveyor)` + `pressurePlates(timedSec)` | **两步因果谜题**：先射开关将逆滚竹带翻转为顺行，再踩限时石板，借顺流履带一秒冲过即将关闭的峡门！ |
| **`OBS_075`** | 15 | **秋崖双铃回声吊桥** | **益智** | `bellBridges(extraBellPivots)` + **`tiltingBridges`** | 立足微倾摇摆的竹栈发射台，精准连敲秋谷双回声铜铃降桥登第五回玉玺。 |

### 第六回 · 《踏雪寻梅》（`level_06.json` · `snow_plum_loft` · `OBS_076`–`OBS_090` · 9 益智 / 6 技巧）

| 编号 | 序号 | 机枢中文名 | 类型 | 核心机制 | 设计机制与动脑要点 |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **`OBS_076`** | 1 | **玄冰镜面漂移初廊** | 技巧 | **`surfaceZones(ice)`** | 月白寒夜无护栏弧形玄冰长廊，纯粹低阻微操漂移定调第六回。 |
| **`OBS_077`** | 2 | **薄冰霜琉璃断桥** | 技巧 | **`crumbleTiles(frost_glass)`** | 剔透易碎的霜琉璃冰砖（`delaySec: 0.72s`），脚下裂纹清脆作响，疾驰横渡暗墨冰湖。 |
| **`OBS_078`** | 3 | **冰面与墨沼交替刹车阵** | **益智** | **`surfaceZones(ice)`** + **`surfaceZones(ink_mire)`** | **反直觉物理解谜**：连续急弯冰道嵌有浓墨粘沼带——主动踩进墨沼当作“急刹垫”控速过弯，拒绝冲崖！ |
| **`OBS_079`** | 4 | **寒梅双镜冰窟折跃** | **益智** | **`portals(bidirectional)`** + **`surfaceZones(ice)`** | 在冰面起速滑入寒梅冰镜，利用动量继承穿窟飞越断冰，直落梅楼东翼。 |
| **`OBS_080`** | 5 | **雪絮失重轻功跃台** | 技巧 | **`surfaceZones(low_gravity)`** + `bouncePads` | v6 低重力初秀！雪雾浮空区抵消 ~55% 重力，一跃如踏雪无痕轻功飞渡三连梅台。 |
| **`OBS_081`** | 6 | **寒梅太极磁引斥峡** | **益智** | **`vortexWells(magnet_invert)`** + `props(magnet)` | 玄冰危峡中央设磁反漩涡：未携磁石时被吸入冰渊，先赴侧台沾磁即可化吸为斥浮过绝壁！ |
| **`OBS_082`** | 7 | **冰面无阻推块入梅槽** | **益智** | `puzzleBlocks` + **`surfaceZones(ice)`** | 经典冰面推箱谜题！在滑冰殿堂顺轴推送玄铁压块，借梅桩止滑停位送入目标嵌槽。 |
| **`OBS_083`** | 8 | **雪檐冰棱对推窄道** | 技巧 | **`pushWalls(jade_slider)`** + **`surfaceZones(ice)`** | 素玉冰壁在冰面走廊左右急推，提前预留制动距离卡位避险。 |
| **`OBS_084`** | 9 | **踏雪寻梅三瓣顺印** | **益智** | **`sequenceLocks`** (3 节点) + **`crumbleTiles(frost_glass)`** | `寒 → 冰 → 梅` 三瓣梅印分立于霜琉璃脆岛之上，计算坍塌与复生节拍连贯顺解！ |
| **`OBS_085`** | 10 | **冰砚双衡升降雪台** | **益智** | **`counterweights`** + **`surfaceZones(low_gravity)`** | 低重力雾区削弱单球自重，须集齐重铜钱或推入玄铁块压沉 A 盘，方能举升雪楼 B 盘。 |
| **`OBS_086`** | 11 | **冰晶莲柱弹射弧道** | 技巧 | **`bumpers(jade_lotus)`** + **`surfaceZones(ice)`** | 180° 冰面回头发夹弯外沿排布青玉莲弹柱，高速撞柱自动借力无损过弯！ |
| **`OBS_087`** | 12 | **镜穿冰障解封雪门** | **益智** | **`portals`** + `pressurePlates` | 玉门前缺钱配重？潜入侧廊雪镜瞬移进冰障宝库拾铜钱，再经回程镜穿出压开玉门！ |
| **`OBS_088`** | 13 | **凌雪悬霜斜倾桥** | 技巧 | **`tiltingBridges(celadon_slab)`** + `windZones` | 寒风吹拂的周期翻倾霜瓷天桥，逆风迎坡步步为营。 |
| **`OBS_089`** | 14 | **雪亭矮门冰道极速穿** | **益智** | `lowGates` + **`surfaceZones(ice)`** + `pressurePlates(timedSec)` | 冰道踩开限时闸后立刻短按甩重钻过 1.35m 寒梅屏风矮门，保持滑行余速一举抢门！ |
| **`OBS_090`** | 15 | **寒梅双铃月下绝响** | **益智** | `bellBridges(extraBellPivots)` + **`surfaceZones(low_gravity)`** | 于失重雪雾露台稳住浮空身姿，连发铜钱敲响月下寒梅双铃登第六回玉玺。 |

### 第七回 · 《典籍机枢》（`level_07.json` · `imperial_clockwork` · `OBS_091`–`OBS_105` · 10 益智 / 5 技巧）

| 编号 | 序号 | 机枢中文名 | 类型 | 核心机制 | 设计机制与动脑要点 |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **`OBS_091`** | 1 | **青铜链条齿轮履带** | 技巧 | **`conveyors(bronze_chain)`** | 之字形咬合的御府青铜链条履带，左右牵引力交替切换，考验微控定力。 |
| **`OBS_092`** | 2 | **五行机枢顺解金锁** | **益智** | **`sequenceLocks`** (5 节点) | 宏大八卦金殿五节点顺锁（`金 → 水 → 木 → 火 → 土`），勘破内外环顺位解锁金库大门！ |
| **`OBS_093`** | 3 | **金匮双滑轮重块吊桥** | **益智** | **`counterweights`** + `puzzleBlocks` | 推块穿过齿轮狭槽精准落定 A 盘锁死（`latchOnBlock: true`），驱动金匮吊桥稳升 `+3.8m`。 |
| **`OBS_094`** | 4 | **青铜撞锤三连冲压廊** | 技巧 | **`pushWalls(bronze_ram)`** × 3 | 三具沉重鎏金青铜撞锤按 `120°` 相位差轮番横击长廊，看准波峰穿梭。 |
| **`OBS_095`** | 5 | **双阀切轨青铜传送阵** | **益智** | `switches(reverse_conveyor)` × 2 + **`conveyors(bronze_chain)`** | 两段互相顶牛的青铜履带阻断去路，逐一击转双风阀统一流向，瞬变全速金库高速带！ |
| **`OBS_096`** | 6 | **八卦奇偶磁涡机房** | **益智** | **`vortexWells(magnet_invert)`** + `magneticZones` | 双极磁反漩涡夹峙窄铜尺，半途切换带磁/脱磁形态化解一吸一斥双涡陷阱！ |
| **`OBS_097`** | 7 | **三联齿轮罗盘换乘台** | 技巧 | `turntables` × 3 | 三座 `+ / - / +` 紧咬旋转的巨型八卦青铜齿轮盘，借切线动能连环接力。 |
| **`OBS_098`** | 8 | **金匮暗门穿墙传送谜** | **益智** | **`portals`** + `switches(open_gate)` | 鎏金厚壁封死正路；寻得暗角墨镜穿墙进入库内反手敲开机关总阀，畅通主道！ |
| **`OBS_099`** | 9 | **青铜凸轮交错翘桥** | 技巧 | **`tiltingBridges(huali_cam)`** × 2 + `pendulums` | 双段青铜花梨凸轮摇桥正上方叠加皇室巨型摆锤，纵横双轴时空读秒。 |
| **`OBS_100`** | 10 | **天平压板联锁金库** | **益智** | **`counterweights`** + `pressurePlates` | 先借滑轮天平升上二层机枢阁，再携满额重钱镇压上层八卦衡盘，连解双层金闸。 |
| **`OBS_101`** | 11 | **鎏金铜鼓机关弹射厅** | 技巧 | **`bumpers(bronze_drum)`** + **`conveyors(bronze_chain)`** | 青铜履带直送三角鎏金战鼓阵，借势控制入射角弹上侧翼高台。 |
| **`OBS_102`** | 12 | **机枢脆铜格顺序踏阵** | **益智** | **`crumbleTiles(cracked_celadon)`** + `pressurePlates(timedSec)` | 限时金门前铺设坍塌机枢格，一气呵成踩线冲门不容折返！ |
| **`OBS_103`** | 13 | **双龙阀停双印捣连廊** | **益智** | `switches(pause_piston)` + `pistons` + **`pushWalls(bronze_ram)`** | 上下捣印与左右铜锤立体夹击，先狙击高处龙首阀冻结竖向印捣，再从容绕过横锤！ |
| **`OBS_104`** | 14 | **引力弹弓穿镜跃金台** | **益智** | **`vortexWells(attract)`** + **`portals`** | 借御殿青铜引力井加速公转甩入斜向金镜，凭借叠加出口速率跨越 14m 金库深渊。 |
| **`OBS_105`** | 15 | **御府三钟机枢共鸣桥** | **益智** | `bellBridges(extraBellPivots × 2)` | 左、中上、右三面皇家巨钟鼎立金殿，精准三连击（`1/3 → 2/3 → 3/3`）展开鎏金御桥登第七回玉玺！ |

### 第八回 · 《九霄观星》（`level_08.json` · `celestial_observatory` · `OBS_106`–`OBS_120` · 10 益智 / 5 技巧）

| 编号 | 序号 | 机枢中文名 | 类型 | 核心机制 | 设计机制与动脑要点 |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **`OBS_106`** | 1 | **星河光带飞流初渡** | 技巧 | **`conveyors(star_stream)`** | 流光溢彩的九霄星河传送带蜿蜒星台外环，御风乘星直入苍穹。 |
| **`OBS_107`** | 2 | **九霄低重力踏星桥** | 技巧 | **`surfaceZones(low_gravity)`** + **`crumbleTiles(frost_glass)`** | 失重星穹下轻踏易碎星晶浮砖（`delaySec: 0.70s`），如漫步星海连跃。 |
| **`OBS_108`** | 3 | **双鱼星门动量折跃阵** | **益智** | **`portals`** × 2（连环） | **双镜串联空间谜**：加速冲入星门 A 凌空跃入半空星门 B，双段动量叠加直落高空浑天仪台！ |
| **`OBS_109`** | 4 | **紫微双极星涡引力道** | **益智** | **`vortexWells(attract)`** + **`vortexWells(repel)`** | 一吸一斥双星并耀，在无护栏星渊间走出精准“S 形双极引力轨迹”！ |
| **`OBS_110`** | 5 | **星宿玉珠弹射星环** | 技巧 | **`bumpers(star_orb)`** + **`surfaceZones(low_gravity)`** | 低重力环状星轨镶嵌流光星宿珠，借柔弹连撞沿星座弧线滑行。 |
| **`OBS_111`** | 6 | **北斗七星择四顺解阵** | **益智** | **`sequenceLocks`** (4 节点) + **`portals`** | `天枢 → 天璇 → 天玑 → 天权` 四星散落双镜星岛，须借星门往返按星图次序点亮解锁天桥！ |
| **`OBS_112`** | 7 | **浑天仪双星天平升降** | **益智** | **`counterweights`** + `puzzleBlocks` + `turntables` | 推玄铁星块横跨缓慢旋转的八卦星盘稳落天平 A 盘，拉升浑天仪星桥 B 盘。 |
| **`OBS_113`** | 8 | **天轨摇光四连波浪台** | 技巧 | **`tiltingBridges(star_plank)`** × 4 | 四块 X/Z 双轴交替摇摆的九霄光板，踏准波谷无缝凌空接力。 |
| **`OBS_114`** | 9 | **星阀逆转双危走廊** | **益智** | `switches` × 2 + `windZones` + **`conveyors(star_stream)`** | 逆风叠加逆流星带双重封锁，连射两侧星阀齐翻风向与星流，化天堑为超音速星道！ |
| **`OBS_115`** | 10 | **星障流壁错相穿行** | 技巧 | **`pushWalls(jade_slider)`** × 3 + **`surfaceZones(accel_strip)`** | 加速星带中三道流光玉障左右急移，极速穿孔考验终极预判。 |
| **`OBS_116`** | 11 | **太极星核磁反跃升** | **益智** | **`vortexWells(magnet_invert)`** + `magneticZones` + `lowGates` | 携磁借星核斥力冲上青铜星轨，落地刹那脱磁瘦身钻过 1.35m 天门矮梁！ |
| **`OBS_117`** | 12 | **缩地成寸限时星门** | **益智** | `pressurePlates(timedSec)` + **`portals`** + **`surfaceZones(ice)`** | **终极空间脑洞**：限时星门远在 28m 外常规滚行必超时！踩板后速滑冰面冲入暗藏“缩地星镜”瞬移夺门！ |
| **`OBS_118`** | 13 | **碎星浮道连环启桥** | **益智** | **`crumbleTiles(frost_glass)`** + `switches(extend_bridge)` | 在脚下连环崩碎的星晶浮砖上边跑边蓄力狙击远端启桥开关，极限行进间破局！ |
| **`OBS_119`** | 14 | **百廿机枢万象合奏台** | **益智** | `turntables` + **`bumpers(star_orb)`** + **`vortexWells(repel)`** + `pressurePlates` | 终局前奏大合奏：八卦转盘切出→星珠借弹→斥力环冲刺→配重开封九霄终门。 |
| **`OBS_120`** | 15 | **九霄三钟天枢终极共鸣** | **益智** | `bellBridges(extraBellPivots × 2)` + **`surfaceZones(low_gravity)`** + **`portals`** | **百廿终章大轴**：三面九霄天钟分悬高、左、右三星坛（可借侧翼星镜抢占高点），三钟齐鸣展开九霄星河御桥，荣登至高白玉玉玺！ |

---

## 五、60Hz Rapier 6/6 回归测试锚点与 v6 自动化校验对齐表

> 供 `@render-physics`、`@puzzle-levels`、`@levels-expansion` 与 `@verifier` 联合遵循，确保原有 4 项硬核物理回归 + Test 5 + 新增 Test 6 全部 **6/6 PASS & 0 碰撞体泄漏**！

| 测试编号 | 目标关卡 | 精确坐标 / 机制锁定要求 | 责任对齐说明 |
| :---: | :---: | :--- | :--- |
| **Test 1** | `level_01` (`OBS_001`) | `teleportTo([0, 0.69, -3.2])`，`t1_scroll_main` `[0, 0, -7.8]`，`l1_c1..c4` 于 `z=-5.80..-6.85`，全速粘附 4 钱零弹飞 | `@puzzle-levels` 100% 沿用坐标零改动 |
| **Test 2** | `level_01` (`OBS_005`) | `teleportTo([0, 0.70, -62.5])`，`t1_xuan_slope_15deg` `[0, 0.82, -66.4]` (`rot[0.2618,0,0]`)，登顶 `z <= -69.2 && y >= 2.15`，`l1_c1..c3 + l1_b1` 存在 | `@puzzle-levels` 100% 沿用坐标零改动 |
| **Test 3A** | `level_02` (`OBS_016`) | `teleportTo([0, 0.84, -10.2])`，`t2_brush_rail_1/2` (`z=-9.2,-16.8`) + `wind_cross_brush` (`force[+13.5,0,0]`)，`l2_c1..c2` 存在 | `@puzzle-levels` 100% 沿用坐标零改动 |
| **Test 3B** | `level_03` (`OBS_045`) | `teleportTo([0.20, 8.49, -217.4])`，`yaw=0.113`，绑定 `l3_c6..c7`，命中 `bell_finale` (`[0, 10.78, -221.5]`)，相对矢量严格锁定 `Δ=(+0.20, -2.29, +4.10)` | 若 `level_03.json` 15 关精排需微调终点 Z，须同步告知 `@render-physics` 保持精确相对矢量 |
| **Test 4** | `level_01` | 20 轮加载/销毁循环 `colliderLeakDiff === 0` | 含全 24 类机枢刚体清理 |
| **Test 5** | v5 益智套件 | 压板 / 推块 / 转盘 / 令旗 / 双铃 60Hz 独立物理验证 | 保持 100% PASS |
| **Test 6** *(v6 新增)* | 独立 60Hz 沙箱 | 逐项验证 **10 类全新 v6 机枢**（传送带牵引与反转、脆砖坍塌与复生、弹柱径向冲量、传送门动量折跃与冷却、顺解锁正序通过与错序重置、四类表面区物理效应、凸轮摇桥、滑壁位移、磁反漩涡极性切换、滑轮天平联动升降）+ **0 Collider 泄漏** | `@render-physics` 实现并接入 `runAllRegressionTests()` |

---

## 六、目录与代码引用核验

- 120 障碍强类型目录与 8 章环境元数据已同步落地于：[obstacleCatalog.ts](file:///D:/Inkroll_Desk/src/levels/obstacleCatalog.ts)
- 供 `scripts/audit_levels_v6.mjs` 直接校验：`OBSTACLE_CATALOG.length === 120`、每章 `15` 道、唯一 ID `OBS_001`–`OBS_120`、8 个迥异 `environmentTheme`、74 道益智障碍 (`puzzleCount >= 60`)。
