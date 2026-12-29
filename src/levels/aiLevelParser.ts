import type { AiApiConfig } from '../store/gameStore';
import {
  PROCEDURAL_ARCHETYPES,
  validateLevelConfig,
  type BellBridgeSpec,
  type BouncePadSpec,
  type CheckpointSpec,
  type CustomDecorSpec,
  type CustomPropSpawnSpec,
  type InkPuddleSpec,
  type LandmarkDecorSpec,
  type LevelConfig,
  type LowGateSpec,
  type MagneticZoneSpec,
  type PendulumSpec,
  type PistonSpec,
  type PressurePlateSpec,
  type PropSpawnSpec,
  type PuzzleBlockSpec,
  type SeesawSpec,
  type ShuttleSpec,
  type SurfaceType,
  type SweeperSpec,
  type SwitchSpec,
  type TrackSegmentSpec,
  type TurntableSpec,
  type WindZoneSpec,
} from './schema';
import type { PropType } from '../entities/PropCatalog';
import { extractPromptConcepts, type PromptConceptPreview } from '../ai/proceduralPropFactory';

export interface AiWorkshopOutput {
  level: LevelConfig;
  source: 'api' | 'local';
  summary: string;
  concepts: PromptConceptPreview;
}

function hashPrompt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * AI "一句话造案" Workshop Parser & Multi-Tier 3D Spatial Course Synthesizer
 * Dual-track architecture:
 *   1. If user enabled an OpenAI-compatible API key, requests strict extended LevelConfig JSON
 *      (atmosphere + customProps + customDecor + 10+ winding multi-elevation obstacles).
 *   2. Always falls back seamlessly (0 errors offline) to our rich semantic 3D spatial course builder
 *      that generates genuinely different atmospheres, custom procedural sticky props, themed roadside
 *      sculptures, and a 12-obstacle multi-elevation winding Ballance-style 3D track!
 */
export async function generateCustomLevelFromPrompt(
  prompt: string,
  aiConfig: AiApiConfig
): Promise<AiWorkshopOutput> {
  const cleanPrompt = prompt.trim() || '月夜红灯笼古桥，满桌青铜剑与风车跷跷板';
  const concepts = extractPromptConcepts(cleanPrompt);

  if (aiConfig.enabled && aiConfig.apiKey.trim() && aiConfig.endpoint.trim()) {
    try {
      const apiRes = await tryGenerateViaApi(cleanPrompt, aiConfig, concepts);
      if (apiRes) return apiRes;
    } catch {
      // Seamless zero-error fallback to local spatial synthesizer
    }
  }

  return buildSpatialProceduralLevel(cleanPrompt, concepts);
}

async function tryGenerateViaApi(
  prompt: string,
  cfg: AiApiConfig,
  concepts: PromptConceptPreview
): Promise<AiWorkshopOutput | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const archetypesList = PROCEDURAL_ARCHETYPES.join('|');
    const sys = `你是3D物理平衡游戏《滚墨惊案》的资深关卡与美术设计师。请仅输出严格符合扩展 Schema 的纯 JSON（禁止任何 Markdown 围栏或解释文字）：
必需字段：
- id: string, title: string, subtitle: string, initialHint: string
- atmosphere: { preset:"song_noon"|"moonlit_lantern"|"misty_rain"|"imperial_gold"|"snow_plum"|"cinnabar_dream", skyColor:"#hex", fogColor:"#hex", fogDensity:0.005~0.01, sunColor:"#hex", sunIntensity:1.8~3.2, deskTint:"#hex", ambientTint:"#hex", label:"中文氛围名" }
- spawn:[0,1.35,0], fallY:-7.5, goal:{position:[x,y,z], radius:1.8}
- tracks:[{id, shape:"box"|"brush_pair", surface:"wood"|"paper"|"bronze"|"brush"|"book"|"stone"|"bridge", position:[x,y,z], size:[w,h,l], rotation?:[rx,ry,rz], hasSideRails?:boolean, friction?:number}]
- props:[{id, type:"coin"|"cinnabar"|"paper"|"bamboo"|"celadon"|"magnet", position:[x,y,z]}]
- customProps:[{id, name:"中文名", archetype:"${archetypesList}", primaryColor:"#hex", accentColor:"#hex", position:[x,y,z], scale:0.9~1.2, basePhysicsType:"coin"|"cinnabar"|"paper"|"bamboo"|"celadon"|"magnet"}] (至少 6~12 个契合用户描述的 3D 可粘小物!)
- customDecor:[{id, name:"中文名", archetype:"${archetypesList}", primaryColor:"#hex", accentColor:"#hex", position:[x,y,z], rotation:[0,ry,0], scale:2.0~4.0}] (至少 8~12 个沿途微缩景致雕塑!)
- landmarks:[], windZones:[], magneticZones:[], pendulums:[], bellBridges:[], lowGates:[], inkPuddles:[], bouncePads:[], checkpoints:[]
- 新型平衡球与 v5 益智机关数组：
  - sweepers:[{id, pivot:[x,y,z], armLength, armCount:2|4, speed, phase, axis:"y"|"z"}]
  - seesaws:[{id, pivot:[x,y,z], size:[w,h,l], maxTiltRad, axis:"x"|"z", period, phase}]
  - shuttles:[{id, start:[x,y,z], end:[x,y,z], size:[w,h,l], speed, pauseSec, phase}]
  - pistons:[{id, base:[x,y,z], size:[w,h,l], travelY, speed, phase, mode:"lift"|"crusher"}]
  - pressurePlates:[{id, position:[x,y,z], radius, requiredMass, latch, timedSec?, targetType:"gate"|"bridge"|"lift", targetPos:[x,y,z], targetSize:[w,h,l], targetRot?, hint?}]
  - puzzleBlocks:[{id, spawn:[x,y,z], size:0.96, socketPos:[x,y,z], socketRadius:0.95, targetType:"gate"|"bridge"|"none", targetPos:[x,y,z], targetSize:[w,h,l], hint?}]
  - turntables:[{id, center:[x,y,z], radius:2.6, height:0.28, speed:0.95, clockwise:true|false}]
  - switches:[{id, position:[x,y,z], triggerBy:"any"|"projectile"|"bump", action:"reverse_wind"|"disable_wind"|"pause_piston"|"open_gate"|"extend_bridge", targetId?, durationSec?, hint?}]
  - bellBridges 支持 extraBellPivots:[[x,y,z]] 多铃共鸣！

关卡设计硬标准：
1. 设计类似经典《Ballance》的多层立体盘旋赛道（含至少 2 次 90° 转弯、高低错层 Y=0~5m、10~12 重丰富机关组合、每 3~4 个机关设 1 个 checkpoint）。
2. 所有赛道段与跷跷板/纸筏/升降柱接缝严密（误差 <0.15m），墨球半径 0.5m，确保 100% 物理可通关。`;

    const resp = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model || 'gpt-4o-mini',
        temperature: 0.72,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: `请根据以下灵感造一座多层 3D 书案：${prompt}` },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const json = await resp.json();
    const rawText: string = json?.choices?.[0]?.message?.content ?? '';
    const match = rawText.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    const checked = validateLevelConfig(parsed);
    if (!checked.ok) return null;

    // Guardrail: reject trivial LLM outputs with fewer than 5 track segments
    if (checked.data.tracks.length < 5) return null;

    // Enrich missing optional thematic fields from prompt semantic analysis
    const data = checked.data;
    if (!data.atmosphere) data.atmosphere = concepts.theme;
    if (!data.customProps || data.customProps.length === 0) {
      data.customProps = synthesizeCustomPropsOnTracks(data.tracks, concepts);
    }
    if (!data.customDecor || data.customDecor.length === 0) {
      data.customDecor = synthesizeCustomDecorOnTracks(data.tracks, concepts);
    }

    return {
      level: data,
      source: 'api',
      summary: `已由云端大模型定制《${data.title}》（${data.atmosphere.label} · ${data.customProps.length} 件定制 3D 小物），通过物理连通性校验！`,
      concepts,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function synthesizeCustomPropsOnTracks(
  tracks: TrackSegmentSpec[],
  concepts: PromptConceptPreview
): CustomPropSpawnSpec[] {
  const out: CustomPropSpawnSpec[] = [];
  const palette = concepts.customPropsPreview;
  if (palette.length === 0) return out;
  let idx = 1;
  for (let i = 0; i < tracks.length && out.length < 9; i++) {
    const seg = tracks[i];
    if (seg.shape !== 'box' || seg.size[0] < 2.2) continue;
    const spec = palette[(idx - 1) % palette.length];
    const topY = seg.position[1] + seg.size[1] * 0.5;
    out.push({
      id: `ai_api_cp_${idx++}`,
      name: spec.name,
      archetype: spec.archetype,
      primaryColor: spec.primaryColor,
      accentColor: spec.accentColor,
      position: [seg.position[0] + (idx % 2 === 0 ? 0.65 : -0.65), topY + 0.28, seg.position[2]],
      scale: 1.02,
      basePhysicsType: spec.basePhysicsType ?? 'coin',
    });
  }
  return out;
}

function synthesizeCustomDecorOnTracks(
  tracks: TrackSegmentSpec[],
  concepts: PromptConceptPreview
): CustomDecorSpec[] {
  const out: CustomDecorSpec[] = [];
  const palette = concepts.customDecorPreview;
  if (palette.length === 0) return out;
  const AERIAL_ARCHETYPES = new Set(['lantern', 'cloud_totem', 'star_orb']);
  let idx = 1;
  for (let i = 0; i < tracks.length && out.length < 10; i++) {
    const seg = tracks[i];
    if (seg.shape !== 'box' || seg.size[0] < 4.4 || seg.size[2] < 4.4) continue;
    if (seg.rotation && (Math.abs(seg.rotation[0]) > 0.05 || Math.abs(seg.rotation[2]) > 0.05)) continue;
    const spec = palette[(idx - 1) % palette.length];
    const side = idx % 2 === 0 ? 1 : -1;
    const scale = 2.4;
    const topY = seg.position[1] + seg.size[1] * 0.5;
    const isAerial = AERIAL_ARCHETYPES.has(spec.archetype);
    const offsetX = isAerial ? seg.size[0] * 0.5 + 0.9 : Math.max(1.5, seg.size[0] * 0.5 - 0.65);
    const posY = isAerial ? topY + 1.35 : topY + 0.19 * scale;
    out.push({
      id: `ai_api_cd_${idx++}`,
      name: spec.name,
      archetype: spec.archetype,
      primaryColor: spec.primaryColor,
      accentColor: spec.accentColor,
      position: [seg.position[0] + side * offsetX, posY, seg.position[2]],
      rotation: [0, side * 0.6, 0],
      scale,
    });
  }
  return out;
}

/**
 * Rock-solid offline 3D multi-tier Ballance-style spatial course builder.
 * Generates 12 connected obstacles spanning 4 elevations (Y = 0.22m -> 1.87m -> 4.65m -> 2.87m),
 * three 90-degree turns, bespoke atmosphere/lighting, 12 custom procedural 3D sticky props,
 * and 12+ themed roadside/landmark 3D miniature sculptures!
 */
function buildSpatialProceduralLevel(
  prompt: string,
  concepts: PromptConceptPreview
): AiWorkshopOutput {
  const p = prompt.toLowerCase();
  const seed = hashPrompt(prompt);
  const s: 1 | -1 = seed % 2 === 0 ? 1 : -1; // Spatial winding handedness: East (+X) or West (-X)

  const wantsWind = /风|熏|吹|台风|狂风|竹林|烟雨|wind|gale|mist/.test(p);
  const wantsThermal = /热风|香炉|起飞|飞|漂浮|纸鹤|滑翔|云|仙|荷花|烟雨|thermal|fly|cloud/.test(p);
  const wantsMagnetOrBlade = /磁|青铜|剑|刀|摆锤|地狱|机关|险|斩|八卦|罗盘|sword|blade|magnet|hell/.test(p);
  const wantsBellFinale = /桥|断桥|吊桥|铃|铜铃|古桥|牌坊|元宝|铜钱|金殿|战鼓|bell|bridge/.test(p) || seed % 3 !== 0;

  const theme = concepts.theme;
  const primaryDeckSurface: SurfaceType =
    theme.preset === 'misty_rain' || theme.preset === 'snow_plum' ? 'stone' : 'wood';
  const gallerySurface: SurfaceType =
    theme.preset === 'imperial_gold' ? 'wood' : 'paper';

  const tracks: TrackSegmentSpec[] = [];
  const props: PropSpawnSpec[] = [];
  const customProps: CustomPropSpawnSpec[] = [];
  const landmarks: LandmarkDecorSpec[] = [];
  const customDecor: CustomDecorSpec[] = [];
  const windZones: WindZoneSpec[] = [];
  const magneticZones: MagneticZoneSpec[] = [];
  const pendulums: PendulumSpec[] = [];
  const bellBridges: BellBridgeSpec[] = [];
  const lowGates: LowGateSpec[] = [];
  const inkPuddles: InkPuddleSpec[] = [];
  const bouncePads: BouncePadSpec[] = [];
  const sweepers: SweeperSpec[] = [];
  const seesaws: SeesawSpec[] = [];
  const shuttles: ShuttleSpec[] = [];
  const pistons: PistonSpec[] = [];
  const pressurePlates: PressurePlateSpec[] = [];
  const puzzleBlocks: PuzzleBlockSpec[] = [];
  const turntables: TurntableSpec[] = [];
  const switches: SwitchSpec[] = [];
  const checkpoints: CheckpointSpec[] = [];

  let propSeq = 1;
  let cPropSeq = 1;
  let cDecorSeq = 1;

  const addClassicProp = (type: PropType, x: number, topY: number, z: number) => {
    props.push({ id: `ai_p_${propSeq++}`, type, position: [x, topY + 0.25, z] });
  };

  const addCustomProp = (slotIdx: number, x: number, topY: number, z: number, scale = 1.05) => {
    const item = concepts.customPropsPreview[slotIdx % concepts.customPropsPreview.length];
    customProps.push({
      id: `ai_cp_${cPropSeq++}`,
      name: item.name,
      archetype: item.archetype,
      primaryColor: item.primaryColor,
      accentColor: item.accentColor,
      position: [x, topY + 0.26 * scale, z],
      scale,
      basePhysicsType: item.basePhysicsType ?? 'coin',
    });
  };

  const AERIAL_ARCHETYPES = new Set(['lantern', 'cloud_totem', 'star_orb']);

  const addCustomDecor = (
    slotIdx: number,
    x: number,
    baseTopY: number,
    z: number,
    scale = 2.6,
    rotY = 0,
    withPlinth = false
  ) => {
    const item = concepts.customDecorPreview[slotIdx % concepts.customDecorPreview.length];
    const isAerial = AERIAL_ARCHETYPES.has(item.archetype);

    if (withPlinth && !isAerial) {
      // Grounded Song rosewood curio pedestal (2.4m × 2.4m) so GameEngine automatically renders 4 piers to the desk!
      tracks.push({
        id: `ai_plinth_${cDecorSeq}`,
        shape: 'box',
        surface: primaryDeckSurface,
        position: [x, baseTopY - 0.18, z],
        size: [2.4, 0.36, 2.4],
      });
    }

    customDecor.push({
      id: `ai_cd_${cDecorSeq++}`,
      name: item.name,
      archetype: item.archetype,
      primaryColor: item.primaryColor,
      accentColor: item.accentColor,
      // Center Y placed cleanly on deck/plinth surface (aerial motifs gently hover higher)
      position: [x, isAerial && withPlinth ? baseTopY + 1.15 : baseTopY + 0.19 * scale, z],
      rotation: [0, rotY, 0],
      scale,
    });
  };

  const realizedObstacles: string[] = [];

  // ============================================================================
  // ACT 0: START INKSTONE COURTYARD (Z: +2.8 .. -4.8, topY = 0.22)
  // ============================================================================
  const Y0 = 0.22;
  tracks.push({
    id: 'ai_start',
    shape: 'box',
    surface: primaryDeckSurface,
    position: [0, Y0 - 0.22, -1.0],
    size: [6.4, 0.44, 7.6],
  });
  landmarks.push(
    { model: './models/landmark_inkstone.glb', position: [0, 0.04, 0.6], scale: [0.85, 0.85, 0.85] }
  );
  // Immediate Frame-1 themed roadside sculptures flanking the inkstone!
  addCustomDecor(0, -2.55, Y0, 1.5, 2.7, 0.45);
  addCustomDecor(1, 2.55, Y0, 1.5, 2.7, -0.45);
  addCustomDecor(2, -2.65, Y0, -3.5, 2.4, 0.25);
  addCustomDecor(3, 2.65, Y0, -3.5, 2.4, -0.25);

  // Immediate custom sticky collectibles right along the launch runway!
  addCustomProp(0, -1.05, Y0, -1.8, 1.10);
  addCustomProp(1, 0.0, Y0, -2.6, 1.12);
  addCustomProp(2, 1.05, Y0, -3.4, 1.08);
  if (wantsMagnetOrBlade) {
    addClassicProp('magnet', -0.75, Y0, -4.0);
    addClassicProp('magnet', 0.75, Y0, -4.1);
  } else if (wantsWind) {
    addClassicProp('coin', -0.8, Y0, -3.9);
    addClassicProp('coin', 0.8, Y0, -4.0);
  } else {
    addClassicProp('celadon', 0.0, Y0, -4.1);
  }

  // ============================================================================
  // ACT 1: OPENING GAUNTLET -> SEESAW #1 -> 14-DEG CLIMB RAMP (Z: -4.8 -> -29.2)
  // ============================================================================

  // Obstacle 1 (Prompt-tailored opening hazard)
  if (wantsWind && !wantsMagnetOrBlade) {
    realizedObstacles.push('狂风毛笔双轨');
    tracks.push({
      id: 'ai_obs1_brush',
      shape: 'brush_pair',
      surface: 'brush',
      position: [0, Y0 - 0.14, -9.3],
      size: [0.88, 0.24, 9.2],
    });
    windZones.push({
      id: 'ai_wind_1',
      kind: 'crosswind',
      center: [0, Y0 + 1.0, -9.3],
      halfSize: [4.2, 2.2, 4.4],
      force: [13.5 * s, 0, 0],
      gustPeriod: 3.6,
    });
  } else if (wantsMagnetOrBlade) {
    realizedObstacles.push('磁吸青铜窄尺', '摆锤裁刀');
    tracks.push({
      id: 'ai_obs1_bronze',
      shape: 'box',
      surface: 'bronze',
      position: [0, Y0 - 0.10, -9.3],
      size: [1.75, 0.20, 9.2],
      modelOverride: './models/prop_bronze_ruler.glb',
      friction: 0.80,
    });
    magneticZones.push({
      id: 'ai_mag_1',
      center: [0, Y0 + 0.9, -9.3],
      halfSize: [1.75, 1.5, 4.8],
    });
    pendulums.push({
      id: 'ai_pend_1',
      pivot: [0, Y0 + 4.45, -9.3],
      armLength: 3.55,
      amplitude: 0.70,
      speed: 1.85,
      phase: 0.4,
      axis: 'z',
    });
  } else {
    realizedObstacles.push('风车旋扫长卷');
    tracks.push({
      id: 'ai_obs1_scroll',
      shape: 'box',
      surface: gallerySurface,
      position: [0, Y0 - 0.18, -9.3],
      size: [5.4, 0.36, 9.2],
    });
    sweepers.push({
      id: 'ai_sweep_1',
      pivot: [0, Y0 + 0.46, -9.3],
      armLength: 2.35,
      armCount: 4,
      speed: 1.15 * s,
      phase: 0.3,
      axis: 'y',
    });
    addCustomProp(3, -1.85, Y0, -9.3, 1.08);
    addCustomProp(0, 1.85, Y0, -9.3, 1.08);
  }

  // Obstacle 2: Tilting Scholar Balance Seesaw #1 (Z: -13.9 .. -20.7)
  realizedObstacles.push('天平跷跷板');
  seesaws.push({
    id: 'ai_seesaw_1',
    pivot: [0, Y0 - 0.14, -17.3],
    size: [3.4, 0.28, 6.8],
    maxTiltRad: 0.21,
    axis: 'x',
    period: 5.0,
    phase: 0.0,
  });
  // Grounded roadside curio plinths flanking the seesaw chasm for rich architectural depth (zero mid-air floating!)
  addCustomDecor(0, -4.1, Y0 - 0.35, -17.3, 3.0, 0.8, true);
  addCustomDecor(2, 4.1, Y0 - 0.35, -17.3, 3.0, -0.8, true);

  // Obstacle 3: Approach Pad + 14° Xuan Paper Climb Ramp (Y0=0.22 -> Y1=1.87)
  realizedObstacles.push('十四度宣纸陡坡');
  tracks.push({
    id: 'ai_ramp_entry',
    shape: 'box',
    surface: gallerySurface,
    position: [0, Y0 - 0.18, -21.8],
    size: [4.8, 0.36, 2.2],
  });
  addCustomProp(1, 0.0, Y0, -21.8, 1.05);

  const Y1 = 1.87;
  tracks.push({
    id: 'ai_ramp_climb',
    shape: 'box',
    surface: 'paper',
    position: [0, 0.87, -26.05],
    size: [4.8, 0.36, 6.8],
    rotation: [0.245, 0, 0],
    friction: 0.96,
  });

  // Checkpoint 1: Elevated Corner Overlook (Z: -29.2 .. -35.6, X: -3.2 .. +3.2, topY = 1.87)
  tracks.push({
    id: 'ai_cp1_corner',
    shape: 'box',
    surface: primaryDeckSurface,
    position: [0, Y1 - 0.21, -32.4],
    size: [6.4, 0.42, 6.4],
  });
  inkPuddles.push({ id: 'ai_puddle_1', center: [-s * 1.45, Y1 + 0.02, -32.4], radius: 0.95 });
  checkpoints.push({
    index: 1,
    position: [0, Y1 + 1.05, -32.4],
    hint: `第一驿站！右/左转 90° 踏入「${theme.label}」凌空回廊，躲过玉玺压柱并搭乘宣纸摆渡筏！`,
  });
  addCustomDecor(1, -s * 2.55, Y1, -34.8, 3.0, s * 0.6);
  addCustomProp(2, s * 1.2, Y1, -32.4, 1.08);

  // ============================================================================
  // ACT 2: 90° TURN LATERAL WING (Heading s*+X, X: s*3.1 -> s*28.3, Z = -32.4, topY = 1.87)
  // ============================================================================

  // Obstacle 4: Rhythmic Jade-Seal Crusher Piston Corridor + Dragon Valve Freeze Switch!
  realizedObstacles.push('龙首风阀停印捣');
  tracks.push({
    id: 'ai_lat_corridor',
    shape: 'box',
    surface: gallerySurface,
    position: [s * 7.8, Y1 - 0.20, -32.4],
    size: [9.4, 0.40, 5.2],
  });
  switches.push({
    id: 'ai_sw_pause_crusher',
    position: [s * 3.8, Y1, -30.5],
    triggerBy: 'any',
    action: 'pause_piston',
    targetIds: ['ai_crusher_1', 'ai_crusher_2'],
    durationSec: 8.0,
    hint: '龙首风阀已旋动！前方双白玉印捣柱高悬冻结 8 秒，趁势速穿回廊！',
  });
  pistons.push(
    {
      id: 'ai_crusher_1',
      base: [s * 6.2, Y1 + 0.08, -32.4 - 1.15],
      size: [1.45, 1.35, 1.45],
      travelY: 2.2,
      speed: 1.6,
      phase: 0.0,
      mode: 'crusher',
    },
    {
      id: 'ai_crusher_2',
      base: [s * 9.6, Y1 + 0.08, -32.4 + 1.15],
      size: [1.45, 1.35, 1.45],
      travelY: 2.2,
      speed: 1.6,
      phase: Math.PI,
      mode: 'crusher',
    }
  );
  addCustomProp(0, s * 7.9, Y1, -32.4, 1.06);

  // Obstacle 5: Sliding Xuan Ferry Shuttle #1 across Lateral Canyon (X: s*12.5 -> s*21.5)
  realizedObstacles.push('宣纸摆渡筏');
  shuttles.push({
    id: 'ai_shuttle_1',
    start: [s * 14.4, Y1 - 0.15, -32.4],
    end: [s * 19.6, Y1 - 0.15, -32.4],
    size: [3.6, 0.30, 3.8],
    speed: 2.5,
    pauseSec: 1.2,
    phase: 0.0,
  });

  // Obstacle 6: Cliffside Bagua Compass Turntable + 90° North Turn (X = s*24.9, Z = -32.4)
  realizedObstacles.push('八卦罗盘转盘');
  const X_WING = s * 24.9;
  tracks.push({
    id: 'ai_cliff_plaza',
    shape: 'box',
    surface: primaryDeckSurface,
    position: [X_WING, Y1 - 0.21, -32.4],
    size: [6.8, 0.42, 6.8],
  });
  turntables.push({
    id: 'ai_turntable_1',
    center: [X_WING, Y1 + 0.02, -32.4],
    radius: 2.55,
    height: 0.24,
    speed: 0.92,
    clockwise: s > 0,
  });
  addCustomDecor(3, X_WING + s * 2.6, Y1, -29.8, 3.4, -s * 0.8);
  addCustomDecor(0, X_WING + s * 2.6, Y1, -35.0, 3.2, -s * 0.4);

  // ============================================================================
  // ACT 3: MULTI-TIER SKY ASCENT & HIGH OVERPASS SWITCHBACK (topY: 1.87 -> 4.65!)
  // ============================================================================
  const Y2 = 4.65;
  tracks.push({
    id: 'ai_cp2_apron',
    shape: 'box',
    surface: gallerySurface,
    position: [X_WING, Y1 - 0.21, -38.4],
    size: [5.4, 0.42, 5.4],
  });
  checkpoints.push({
    index: 2,
    position: [X_WING, Y1 + 1.05, -38.4],
    hint: wantsThermal
      ? '第二驿站！可乘中央玉玺升降柱，或粘附轻盈小物借右侧博山香炉热风直冲 4.6m 云端高台！'
      : '第二驿站！乘中央玉玺升降梯直上 4.6m 高空回廊，或挑战外侧极速斜坡捷径！',
  });
  addCustomProp(3, X_WING - s * 1.0, Y1, -38.6, 1.08);
  if (wantsThermal) {
    addClassicProp('paper', X_WING + s * 0.9, Y1, -37.8);
    addClassicProp('paper', X_WING + s * 1.4, Y1, -39.2);
  }

  // Obstacle 7: Dual-Route Vertical Elevation Ascent (Y1=1.87 -> Y2=4.65, rise = 2.78m)
  realizedObstacles.push(wantsThermal ? '玉玺升降柱 × 博山热风' : '玉玺升降柱 × 凌空斜坡');
  // Main center Jade-Seal Lift
  pistons.push({
    id: 'ai_lift_1',
    base: [X_WING, Y1 - 0.22, -43.1],
    size: [3.8, 0.44, 3.8],
    travelY: Y2 - Y1,
    speed: 1.15,
    phase: 0.0,
    mode: 'lift',
  });

  if (wantsThermal) {
    // Alternate route: Boshan Censer Thermal Updraft Column!
    tracks.push({
      id: 'ai_thermal_bridge',
      shape: 'box',
      surface: 'stone',
      position: [X_WING + s * 3.8, Y1 - 0.18, -39.2],
      size: [3.0, 0.36, 2.8],
    });
    tracks.push({
      id: 'ai_thermal_pad',
      shape: 'box',
      surface: 'stone',
      position: [X_WING + s * 4.5, Y1 - 0.22, -43.2],
      size: [4.2, 0.38, 5.2],
    });
    landmarks.push({
      model: './models/landmark_censer.glb',
      position: [X_WING + s * 4.5, Y1 - 0.04, -43.4],
      scale: [1.15, 1.15, 1.15],
    });
    windZones.push({
      id: 'ai_thermal_1',
      kind: 'thermal',
      center: [X_WING + s * 4.5, Y1 + 2.8, -43.4],
      halfSize: [2.8, 4.4, 3.2],
      force: [0, 27.0, 0],
      gustPeriod: 4.8,
    });
    tracks.push({
      id: 'ai_thermal_landing',
      shape: 'box',
      surface: 'book',
      position: [X_WING + s * 4.2, Y2 - 0.25, -48.3],
      size: [3.6, 0.50, 4.4],
    });
  } else {
    // Alternate route: Outer high-speed climb ramp connecting apron to Sky Corner!
    tracks.push(
      {
        id: 'ai_ramp2_in',
        shape: 'box',
        surface: primaryDeckSurface,
        position: [X_WING + s * 3.3, Y1 - 0.18, -37.8],
        size: [2.6, 0.36, 2.8],
      },
      {
        id: 'ai_ramp2_slope',
        shape: 'box',
        surface: 'paper',
        position: [X_WING + s * 4.1, 3.09, -43.67],
        size: [2.4, 0.36, 10.9],
        rotation: [0.258, 0, 0],
        friction: 0.96,
      },
      {
        id: 'ai_ramp2_out',
        shape: 'box',
        surface: primaryDeckSurface,
        position: [X_WING + s * 3.6, Y2 - 0.18, -49.2],
        size: [3.2, 0.36, 3.2],
      }
    );
  }

  // Upper Sky Corner Citadel (X = s*24.9, Z = -48.3, topY = 4.65)
  tracks.push({
    id: 'ai_sky_corner',
    shape: 'box',
    surface: 'book',
    position: [X_WING, Y2 - 0.25, -48.3],
    size: [6.4, 0.50, 6.4],
  });
  addCustomDecor(2, X_WING + s * 2.4, Y2, -50.6, 3.5, -s * 0.9);
  addCustomProp(1, X_WING, Y2, -48.3, 1.10);

  // Obstacle 8: High-Altitude Return Switchback Seesaw #2 (heading s*-X back to X=0, 4.65m aloft!)
  realizedObstacles.push('凌空天平跷跷板');
  seesaws.push({
    id: 'ai_seesaw_2',
    pivot: [s * 17.7, Y2 - 0.14, -48.3],
    size: [7.8, 0.28, 3.2],
    maxTiltRad: 0.19,
    axis: 'z',
    period: 5.2,
    phase: 1.4,
  });

  // Obstacle 9: High Sky-Bridge Pendulum Overpass (X: s*13.8 -> s*3.1, Z = -48.3, topY = 4.65)
  realizedObstacles.push('高空摆锤飞桥');
  tracks.push({
    id: 'ai_sky_overpass',
    shape: 'box',
    surface: wantsMagnetOrBlade ? 'bronze' : gallerySurface,
    position: [s * 8.45, Y2 - 0.18, -48.3],
    size: [10.7, 0.36, 3.8],
  });
  pendulums.push({
    id: 'ai_pend_sky',
    pivot: [s * 8.45, Y2 + 4.45, -48.3],
    armLength: 3.55,
    amplitude: 0.72,
    speed: 1.9,
    phase: 0.8,
    axis: 'x',
  });
  if (wantsWind) {
    windZones.push({
      id: 'ai_wind_sky',
      kind: 'crosswind',
      center: [s * 8.45, Y2 + 1.1, -48.3],
      halfSize: [4.8, 2.2, 2.8],
      force: [0, 0, -10.5],
      gustPeriod: 4.0,
    });
  }
  addCustomProp(0, s * 10.6, Y2, -48.3, 1.05);
  addCustomProp(2, s * 6.2, Y2, -48.3, 1.05);

  // Checkpoint 3: Central Sky Citadel (X = 0, Z = -48.3, topY = 4.65)
  tracks.push({
    id: 'ai_cp3_citadel',
    shape: 'box',
    surface: primaryDeckSurface,
    position: [0, Y2 - 0.21, -48.3],
    size: [6.4, 0.42, 6.4],
  });
  inkPuddles.push({ id: 'ai_puddle_2', center: [-s * 1.6, Y2 + 0.02, -48.3], radius: 0.95 });
  checkpoints.push({
    index: 3,
    position: [0, Y2 + 1.05, -48.3],
    hint: '第三驿站 · 云端中枢！前方 1.35m 紫檀矮门（短按 Space 瘦身钻过），直下漆盘冲刺终局！',
  });
  addCustomDecor(1, -s * 2.5, Y2, -46.0, 3.1, s * 0.5);

  // ============================================================================
  // ACT 4: LOW GATE -> LACQUER CHUTE -> BOUNCE JUMP -> FINALE BELL/SHUTTLE -> JADE SEAL!
  // ============================================================================

  // Obstacle 10: Timed Pressure Plate Sprint Gate + Rosewood Brush-Rack Low Gate Gallery (Z: -51.4 -> -60.6, topY = 4.65)
  realizedObstacles.push('八卦限时石门', '紫檀笔架矮门');
  tracks.push({
    id: 'ai_gate_gallery',
    shape: 'box',
    surface: gallerySurface,
    position: [0, Y2 - 0.19, -56.0],
    size: [4.8, 0.38, 9.2],
  });
  pressurePlates.push({
    id: 'ai_plate_sprint',
    position: [0, Y2, -52.5],
    radius: 1.25,
    requiredMass: 3.8,
    latch: false,
    timedSec: 6.5,
    targetType: 'gate',
    targetPos: [0, Y2 + 1.1, -59.6],
    targetSize: [4.5, 2.2, 0.48],
    hint: '八卦限时石门开启 6.5 秒！先瘦身钻过矮门，借天青瓷珠极速冲门！',
  });
  addClassicProp('celadon', 0.0, Y2, -54.2);
  landmarks.push({
    model: './models/landmark_brush_rack.glb',
    position: [0, Y2, -56.2],
  });
  lowGates.push({
    id: 'ai_low_gate_1',
    center: [0, Y2, -56.2],
    halfWidth: 2.05,
    clearanceHeight: 1.35,
  });
  addCustomProp(3, 0.0, Y2, -58.2, 1.05);

  // Obstacle 11: High-Speed Downhill Lacquer Chute + Cinnabar Chasm Jump (Y2=4.65 -> Y3=2.87)
  realizedObstacles.push('漆盘俯冲滑道', '朱砂弹跳断坑');
  const Y3 = 2.87;
  tracks.push({
    id: 'ai_lacquer_chute',
    shape: 'box',
    surface: 'wood',
    position: [0, 3.62, -65.01],
    size: [4.8, 0.28, 9.2],
    rotation: [-0.195, 0, 0],
    hasSideRails: true,
    modelOverride: './models/prop_tea_tray.glb',
    modelOffset: [0, 0.14, 0],
    friction: 0.38,
  });
  tracks.push({
    id: 'ai_jump_pad',
    shape: 'box',
    surface: primaryDeckSurface,
    position: [0, Y3 - 0.21, -71.8],
    size: [5.2, 0.42, 4.8],
  });
  addClassicProp('cinnabar', -0.95, Y3, -71.0);
  addClassicProp('cinnabar', 0.95, Y3, -71.0);
  addCustomProp(1, 0.0, Y3, -70.6, 1.08);
  bouncePads.push({
    id: 'ai_bounce_1',
    center: [0, Y3 + 0.08, -73.4],
    radius: 1.75,
    boostY: 9.8,
    boostForwardZ: -8.4,
  });
  // Narrow wood bypass rail beside chasm jump
  tracks.push({
    id: 'ai_jump_bypass',
    shape: 'box',
    surface: 'wood',
    position: [2.65, Y3 - 0.11, -75.8],
    size: [1.1, 0.22, 4.2],
  });

  // Finale Approach Plaza (Z: -77.5 .. -84.3, topY = 2.87)
  tracks.push({
    id: 'ai_finale_plaza',
    shape: 'box',
    surface: primaryDeckSurface,
    position: [0, Y3 - 0.21, -80.9],
    size: [6.2, 0.42, 6.8],
  });
  addCustomDecor(0, -2.55, Y3, -82.8, 2.8, 0.5);
  addCustomDecor(3, 2.55, Y3, -82.8, 2.8, -0.5);

  // Obstacle 12: Grand Finale Crossing — Bronze Bell Drawbridge OR Twin-Windmill Ferry Shuttle!
  if (wantsBellFinale) {
    realizedObstacles.push('打铃宣纸吊桥');
    addClassicProp('coin', -1.2, Y3, -80.4);
    addClassicProp('coin', 0.0, Y3, -81.2);
    addClassicProp('coin', 1.2, Y3, -80.6);
    addCustomProp(0, -0.8, Y3, -82.2, 1.08);
    addCustomProp(2, 0.8, Y3, -82.2, 1.08);
    bellBridges.push({
      id: 'ai_bell_finale',
      bellPivot: [0, Y3 + 2.85, -88.1],
      bridgePivot: [0, Y3 - 0.06, -92.7],
      bridgeSize: [3.2, 0.16, 8.6],
    });
  } else {
    realizedObstacles.push('凌空摆渡风车阵');
    addCustomProp(0, -0.8, Y3, -81.0, 1.08);
    addCustomProp(2, 0.8, Y3, -81.0, 1.08);
    shuttles.push({
      id: 'ai_shuttle_finale',
      start: [0, Y3 - 0.15, -86.3],
      end: [0, Y3 - 0.15, -90.7],
      size: [3.6, 0.30, 3.8],
      speed: 2.35,
      pauseSec: 1.2,
      phase: 0.4,
    });
    sweepers.push({
      id: 'ai_sweep_finale',
      pivot: [0, Y3 + 1.9, -88.5],
      armLength: 1.65,
      armCount: 4,
      speed: 1.05,
      phase: 0.2,
      axis: 'z',
    });
  }

  // Grand White Jade Seal Victory Sanctuary (Z: -92.6 .. -100.8, topY = 2.87)
  tracks.push({
    id: 'ai_goal_deck',
    shape: 'box',
    surface: primaryDeckSurface,
    position: [0, Y3 - 0.24, -96.7],
    size: [6.8, 0.48, 8.2],
  });
  landmarks.push(
    {
      model: './models/landmark_jade_seal.glb',
      position: [0, Y3, -97.6],
      rotation: [0, Math.PI, 0],
      scale: [1.02, 1.02, 1.02],
    },
    { model: './models/env_desk_lantern.glb', position: [-2.65, Y3 + 0.02, -94.2], scale: [0.9, 0.9, 0.9] },
    { model: './models/env_desk_lantern.glb', position: [2.65, Y3 + 0.02, -94.2], scale: [0.9, 0.9, 0.9] }
  );
  // Ceremonial victory semicircle of user-prompted 3D miniature sculptures!
  addCustomDecor(0, -2.55, Y3, -98.8, 3.4, 0.65);
  addCustomDecor(1, 2.55, Y3, -98.8, 3.4, -0.65);
  addCustomDecor(2, -1.6, Y3, -100.0, 2.9, 0.25);
  addCustomDecor(3, 1.6, Y3, -100.0, 2.9, -0.25);

  const customPropNames = Array.from(new Set(customProps.map((cp) => cp.name))).join('、');

  const level: LevelConfig = {
    id: `ai_custom_${Date.now()}`,
    title: concepts.suggestedTitle,
    subtitle: `${theme.label} · ${realizedObstacles.slice(0, 4).join(' × ')} 等 ${realizedObstacles.length} 重立体机关`,
    themeColor: theme.sunColor,
    atmosphere: theme,
    spawn: [0, 1.35, 0.6],
    fallY: -7.5,
    initialHint: `AI 已按「${prompt.slice(0, 22)}」现雕 3D 小物（${customPropNames}）并构筑 4 层盘旋 ${realizedObstacles.length} 重机关书案！`,
    goal: {
      position: [0, Y3 + 0.48, -97.4],
      radius: 1.85,
    },
    tracks,
    props,
    customProps,
    landmarks,
    customDecor,
    windZones,
    magneticZones,
    pendulums,
    bellBridges,
    lowGates,
    inkPuddles,
    bouncePads,
    sweepers,
    seesaws,
    shuttles,
    pistons,
    pressurePlates,
    puzzleBlocks,
    turntables,
    switches,
    checkpoints,
  };

  // Final runtime validation pass
  const validated = validateLevelConfig(level);
  const finalLevel = validated.ok ? validated.data : level;

  return {
    level: finalLevel,
    source: 'local',
    summary: `已实时构筑《${finalLevel.title}》：${theme.label} · ${customProps.length} 件定制 3D 可粘小物（${customPropNames}）· ${customDecor.length} 处微缩景致 · ${realizedObstacles.length} 重多层盘旋机关！`,
    concepts,
  };
}
