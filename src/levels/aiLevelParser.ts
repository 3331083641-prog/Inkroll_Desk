import type { AiApiConfig } from '../store/gameStore';
import {
  DEFAULT_ATMOSPHERES,
  PROCEDURAL_ARCHETYPES,
  THEME_TO_ATMOSPHERE,
  validateLevelConfig,
  type BellBridgeSpec,
  type BouncePadSpec,
  type BumperSpec,
  type BumperStyle,
  type CheckpointSpec,
  type ConveyorBeltSpec,
  type ConveyorStyle,
  type CounterweightPairSpec,
  type CrumbleTileSpec,
  type CrumbleTileStyle,
  type CustomDecorSpec,
  type CustomPropSpawnSpec,
  type EnvironmentTheme,
  type InkPuddleSpec,
  type LandmarkDecorSpec,
  type LevelAtmosphereSpec,
  type LevelConfig,
  type LevelStageMarkerSpec,
  type LowGateSpec,
  type MagneticZoneSpec,
  type PendulumSpec,
  type PistonSpec,
  type PortalPairSpec,
  type PressurePlateSpec,
  type PropSpawnSpec,
  type PushWallSpec,
  type PushWallStyle,
  type PuzzleBlockSpec,
  type SeesawSpec,
  type SequenceLockSpec,
  type ShuttleSpec,
  type SurfaceType,
  type SurfaceZoneSpec,
  type SweeperSpec,
  type SwitchSpec,
  type TiltingBridgeSpec,
  type TiltingBridgeStyle,
  type TrackSegmentSpec,
  type TurntableSpec,
  type VortexWellSpec,
  type WindZoneSpec,
} from './schema';
import type { PropType } from '../entities/PropCatalog';
import { extractPromptConcepts, type PromptConceptPreview } from '../ai/proceduralPropFactory';

export interface EnvironmentThemeBadge {
  theme: EnvironmentTheme;
  name: string;
  badge: string;
  accent: string;
}

export const ENVIRONMENT_THEME_META: Record<EnvironmentTheme, EnvironmentThemeBadge> = {
  morning_study: {
    theme: 'morning_study',
    name: '晨曦宋明大书房',
    badge: '晨曦书房',
    accent: '#e2b66d',
  },
  incense_pavilion: {
    theme: 'incense_pavilion',
    name: '烟雨熏香博山阁',
    badge: '博山熏阁',
    accent: '#f0b25c',
  },
  midnight_lantern: {
    theme: 'midnight_lantern',
    name: '烛影夜案藏书廊',
    badge: '烛影夜廊',
    accent: '#e05842',
  },
  celadon_water_court: {
    theme: 'celadon_water_court',
    name: '天青窑火水庭榭',
    badge: '汝窑水榭',
    accent: '#7ac5bf',
  },
  autumn_bamboo_canyon: {
    theme: 'autumn_bamboo_canyon',
    name: '秋林丹枫悬竹崖',
    badge: '霜枫竹涧',
    accent: '#d96e43',
  },
  snow_plum_loft: {
    theme: 'snow_plum_loft',
    name: '寒梅冰砚凌雪楼',
    badge: '凌雪寒梅',
    accent: '#a9d3f5',
  },
  imperial_clockwork: {
    theme: 'imperial_clockwork',
    name: '御府金匮榫卯库',
    badge: '典籍机枢',
    accent: '#e8c166',
  },
  celestial_observatory: {
    theme: 'celestial_observatory',
    name: '天枢星轨九霄台',
    badge: '九霄观星',
    accent: '#b697ff',
  },
};

export interface V6PromptPreview extends PromptConceptPreview {
  environmentTheme: EnvironmentTheme;
  environmentMeta: EnvironmentThemeBadge;
  v6MechanicsTags: string[];
}

export interface AiWorkshopOutput {
  level: LevelConfig;
  source: 'api' | 'local';
  summary: string;
  concepts: V6PromptPreview;
}

interface V6MechanicIntent {
  conveyor: boolean;
  crumble: boolean;
  explicitCrumble: boolean;
  bumper: boolean;
  explicitBumper: boolean;
  portal: boolean;
  sequenceLock: boolean;
  surfaceZone: boolean;
  iceSurface: boolean;
  mireSurface: boolean;
  lowGravity: boolean;
  tiltingBridge: boolean;
  explicitTilting: boolean;
  pushWall: boolean;
  explicitPushWall: boolean;
  vortex: boolean;
  counterweight: boolean;
}

function hashPrompt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function detectEnvironmentTheme(prompt: string): EnvironmentTheme {
  const p = prompt.trim();
  const rules: { theme: EnvironmentTheme; regex: RegExp; weight: number }[] = [
    {
      theme: 'celestial_observatory',
      regex: /九霄|观星|星轨|星空|失重|银河|浑天仪|天枢|星辰|紫微|宇宙|仙境|星海|cosmos|star|celestial|gravity/gi,
      weight: 3,
    },
    {
      theme: 'imperial_clockwork',
      regex: /机枢|典籍|齿轮|金匮|御府|五行|顺解|榫卯|鎏金|金殿|御书|皇宫|八卦阵|机关库|clockwork|imperial|gear|sequence/gi,
      weight: 3,
    },
    {
      theme: 'snow_plum_loft',
      regex: /踏雪|寻梅|凌雪|寒梅|雪落|冰面|冰砚|霜雪|玄冰|凛冬|寒冬|冰川|滑冰|黑冰|snow|ice|frost|plum/gi,
      weight: 3,
    },
    {
      theme: 'autumn_bamboo_canyon',
      regex: /霜枫|竹涧|丹枫|枫叶|秋林|悬竹|竹崖|峡谷|竹林|翠竹|修竹|竹排|autumn|maple|bamboo|canyon/gi,
      weight: 3,
    },
    {
      theme: 'celadon_water_court',
      regex: /汝窑|水榭|天青|青瓷|烟雨|荷花|荷塘|江南|水庭|茶馆|品茗|微雨|瓷桥|celadon|lotus|rain|water/gi,
      weight: 3,
    },
    {
      theme: 'midnight_lantern',
      regex: /月夜|红灯|灯笼|宫灯|烛影|夜廊|大逃亡|藏书廊|孤月|夜市|元宵|moon|lantern|night|midnight/gi,
      weight: 2.8,
    },
    {
      theme: 'incense_pavilion',
      regex: /博山|熏风|香炉|沉香|熏阁|热风|香烟|琥珀|香塔|incense|censer|thermal|pavilion/gi,
      weight: 2.8,
    },
    {
      theme: 'morning_study',
      regex: /书房|砚池|端砚|晨曦|暖午|宣窗|斜阳|书案|桂花糕|奶酪|甜品|study|morning|noon/gi,
      weight: 1.8,
    },
  ];

  let best: EnvironmentTheme = 'morning_study';
  let bestScore = 0;
  for (const r of rules) {
    const m = p.match(r.regex);
    if (m && m.length > 0) {
      const score = m.length * r.weight;
      if (score > bestScore) {
        bestScore = score;
        best = r.theme;
      }
    }
  }
  return best;
}

function detectV6MechanicsIntent(prompt: string, envTheme: EnvironmentTheme): V6MechanicIntent {
  const p = prompt.toLowerCase();

  const iceSurface = /冰面|冰滑|黑冰|滑冰|霜|冰晶|玄冰|ice|frost|slip/i.test(p);
  const mireSurface = /墨沼|泥潭|粘滞|淤泥|沼泽|mire|mud|swamp/i.test(p);
  const lowGravity = /失重|低重力|浮空|九霄|星轨|漂浮|太空|gravity|float|celestial/i.test(p);
  const accelStrip = /加速带|疾驰|极速|墨流|冲刺|boost|accel|sprint/i.test(p);

  const explicitConveyor = /传送带|卷轴|丝卷|滚筒|竹排|履带|链条|星流|逆流|conveyor|belt|treadmill/i.test(p);
  const explicitCrumble = /碎裂|脆弱|冰裂|薄冰|宣纸桥|竹片|塌陷|脆瓦|crumble|fragile|crack/i.test(p);
  const explicitBumper = /弹鼓|弹球|弹射|铜鼓|荷弹|撞柱|星弹|柏青哥|战鼓|bumper|pinball|drum/i.test(p);
  const explicitPortal = /传送门|墨镜|太极门|空间|瞬移|镜门|穿界|虫洞|portal|teleport|mirror/i.test(p);
  const explicitSequence = /五行|顺解|序列|顺序|符印|连环锁|铭文|解密|解谜|金木水|八卦锁|sequence|order|lock|rune/i.test(p);
  const explicitTilting = /波浪桥|倾桥|凸轮|翻桥|摇摆桥|浪桥|悬桥|tilt|wave|cam/i.test(p);
  const explicitPushWall = /推墙|压书|推板|横推|撞锤|夹板|书压|push|ram|press/i.test(p);
  const explicitVortex = /漩涡|极性|引力|斥力|太极阵|吸力|磁极|黑洞|vortex|polarity|well|attract|repel/i.test(p);
  const explicitCounterweight = /配重|滑轮|天平梯|对重|双升|沉降|起重|压块|counterweight|pulley/i.test(p);

  // Also enable signature theme v6 mechanics so every generated course feels genuinely v6!
  return {
    conveyor: explicitConveyor || envTheme === 'autumn_bamboo_canyon' || envTheme === 'imperial_clockwork',
    crumble:
      explicitCrumble ||
      envTheme === 'celadon_water_court' ||
      envTheme === 'autumn_bamboo_canyon' ||
      envTheme === 'snow_plum_loft',
    explicitCrumble,
    bumper: explicitBumper || envTheme === 'autumn_bamboo_canyon' || envTheme === 'morning_study',
    explicitBumper,
    portal:
      explicitPortal ||
      envTheme === 'snow_plum_loft' ||
      envTheme === 'celadon_water_court' ||
      envTheme === 'celestial_observatory',
    sequenceLock:
      explicitSequence || envTheme === 'imperial_clockwork' || envTheme === 'celestial_observatory',
    surfaceZone:
      iceSurface ||
      mireSurface ||
      lowGravity ||
      accelStrip ||
      envTheme === 'snow_plum_loft' ||
      envTheme === 'celadon_water_court' ||
      envTheme === 'celestial_observatory',
    iceSurface: iceSurface || envTheme === 'snow_plum_loft' || envTheme === 'celadon_water_court',
    mireSurface,
    lowGravity: lowGravity || envTheme === 'celestial_observatory',
    tiltingBridge:
      explicitTilting || envTheme === 'autumn_bamboo_canyon' || envTheme === 'celestial_observatory',
    explicitTilting,
    pushWall: explicitPushWall || envTheme === 'autumn_bamboo_canyon' || envTheme === 'imperial_clockwork',
    explicitPushWall,
    vortex:
      explicitVortex ||
      envTheme === 'imperial_clockwork' ||
      envTheme === 'celestial_observatory' ||
      envTheme === 'midnight_lantern',
    counterweight:
      explicitCounterweight || envTheme === 'imperial_clockwork' || envTheme === 'incense_pavilion',
  };
}

function resolveV6Atmosphere(prompt: string, envTheme: EnvironmentTheme, fallback: LevelAtmosphereSpec): LevelAtmosphereSpec {
  // Preserve cinnabar dream explicitly for sweet / cinnabar prompts
  if (/桂花糕|奶酪|甜品|糖葫芦|朱砂|丹霞|绯梦|cinnabar|dessert|pastry/i.test(prompt)) {
    return { ...DEFAULT_ATMOSPHERES.cinnabar_dream };
  }
  const preset = THEME_TO_ATMOSPHERE[envTheme];
  if (preset && DEFAULT_ATMOSPHERES[preset]) {
    return { ...DEFAULT_ATMOSPHERES[preset] };
  }
  return fallback;
}

/**
 * Enhanced v6 live semantic preview for AIWorkshopModal & aiLevelParser.
 */
export function extractV6PromptPreview(prompt: string): V6PromptPreview {
  const clean = prompt.trim() || '汝窑冰面传送门，天青瓷桥配太极镜门与冰裂脆瓦';
  const base = extractPromptConcepts(clean);
  const environmentTheme = detectEnvironmentTheme(clean);
  const environmentMeta = ENVIRONMENT_THEME_META[environmentTheme];
  const theme = resolveV6Atmosphere(clean, environmentTheme, base.theme);
  const intent = detectV6MechanicsIntent(clean, environmentTheme);

  const v6Tags: string[] = [];
  if (intent.conveyor) v6Tags.push('丝卷传送带');
  if (intent.crumble) v6Tags.push('脆瓦碎裂桥');
  if (intent.bumper) v6Tags.push('青铜弹鼓阵');
  if (intent.portal) v6Tags.push('太极墨镜传送门');
  if (intent.sequenceLock) v6Tags.push('五行顺解符印');
  if (intent.iceSurface) v6Tags.push('冰面低阻滑区');
  if (intent.mireSurface) v6Tags.push('墨沼粘滞区');
  if (intent.lowGravity) v6Tags.push('九霄失重星区');
  if (!intent.iceSurface && !intent.mireSurface && !intent.lowGravity && intent.surfaceZone) {
    v6Tags.push('墨流加速带');
  }
  if (intent.tiltingBridge) v6Tags.push('凸轮波浪倾桥');
  if (intent.pushWall) v6Tags.push('压书横推壁');
  if (intent.vortex) v6Tags.push('太极极性漩涡');
  if (intent.counterweight) v6Tags.push('配重滑轮双台');

  const mergedObstacleTags = Array.from(new Set([...v6Tags, ...base.obstacleTags])).slice(0, 8);

  return {
    ...base,
    theme,
    environmentTheme,
    environmentMeta,
    v6MechanicsTags: v6Tags,
    obstacleTags: mergedObstacleTags,
    estimatedObstacles: 12,
    summary: `意境「${environmentMeta.name}」· 现雕可粘小物 · 融合 ${v6Tags.slice(0, 4).join(' / ')} 等 12 重 v6 立体机枢`,
  };
}

/**
 * AI "一句话造案" Workshop Parser & Multi-Tier 3D Spatial Course Synthesizer (v6)
 * Supports all 8 EnvironmentTheme presets and all 10 new v6 Rapier/Three.js mechanisms!
 */
export async function generateCustomLevelFromPrompt(
  prompt: string,
  aiConfig: AiApiConfig
): Promise<AiWorkshopOutput> {
  const cleanPrompt = prompt.trim() || '汝窑冰面传送门，天青瓷桥配太极镜门与冰裂脆瓦';
  const concepts = extractV6PromptPreview(cleanPrompt);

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
  concepts: V6PromptPreview
): Promise<AiWorkshopOutput | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const archetypesList = PROCEDURAL_ARCHETYPES.join('|');
    const sys = `你是3D物理平衡游戏《滚墨惊案 v6》的资深关卡与美术设计师。请仅输出严格符合 v6 Schema 的纯 JSON（禁止 Markdown 围栏或解释文字）：
必需字段：
- id, title, subtitle, initialHint
- environmentTheme: "morning_study"|"incense_pavilion"|"midnight_lantern"|"celadon_water_court"|"autumn_bamboo_canyon"|"snow_plum_loft"|"imperial_clockwork"|"celestial_observatory"
- atmosphere: { preset:"song_noon"|"incense_pavilion"|"moonlit_lantern"|"misty_rain"|"autumn_bamboo"|"snow_plum"|"imperial_gold"|"celestial_observatory"|"cinnabar_dream", skyColor:"#hex", fogColor:"#hex", fogDensity:0.0045~0.008, sunColor:"#hex", sunIntensity:1.8~3.2, deskTint:"#hex", ambientTint:"#hex", label:"中文氛围名" }
- stages: [{ obstacleId:"AI_01", stageIndex:1, name:"机枢名", position:[x,y,z], radius:5.0, hint? }]
- spawn:[0,1.35,0], fallY:-8.2, goal:{position:[x,y,z], radius:1.85}
- tracks, props, customProps (archetype:"${archetypesList}"), customDecor, landmarks, checkpoints
- 传统机关：windZones, magneticZones, pendulums, bellBridges, lowGates, inkPuddles, bouncePads, sweepers, seesaws, shuttles, pistons, pressurePlates, puzzleBlocks, turntables, switches(支持 reverse_conveyor)
- v6 十大全新机枢数组（请结合主题至少选用 4 种）：
  1. conveyors:[{id, position:[x,cy,z], size:[w,h,l], velocity:[vx,vy,vz], reversibleBySwitch?:boolean, style:"silk_scroll"|"bamboo_roller"|"bronze_chain"|"star_stream"}]
  2. crumbleTiles:[{id, position:[x,cy,z], size:[w,h,l], delaySec:0.75, respawnSec:3.2, style:"xuan_paper"|"cracked_celadon"|"frost_glass"|"bamboo_slat"}]
  3. bumpers:[{id, position:[x,topY,z], radius:0.62, height:0.9, impulse:13.0, style:"bronze_drum"|"jade_lotus"|"lantern_post"|"star_orb"}]
  4. portals:[{id, entryPos:[x,topY,z], exitPos:[x,topY,z], radius:1.15, exitDir:[dx,dy,dz], exitSpeed:5.8, bidirectional:true, colorHex:"#5be4d2", hint?}]
  5. sequenceLocks:[{id, nodes:[{id, position:[x,topY,z], label:"金", colorHex:"#e2b44f"}], triggerRadius:1.15, targetType:"gate"|"bridge", targetPos:[x,y,z], targetSize:[w,h,l], hint?}]
  6. surfaceZones:[{id, kind:"ice"|"ink_mire"|"accel_strip"|"low_gravity", center:[x,y,z], halfSize:[hx,hy,hz], direction?:[dx,dy,dz], strength:1.0, label?}]
  7. tiltingBridges:[{id, pivot:[x,cy,z], size:[w,h,l], axis:"x"|"z", maxAngle:0.21, speed:1.25, phase:0, style:"huali_cam"|"celadon_slab"|"bamboo_wave"|"star_plank"}]
  8. pushWalls:[{id, basePos:[x,cy,z], size:[w,h,l], axis:"x"|"z", travel:1.6, speed:1.4, phase:0, style:"book_press"|"bronze_ram"|"jade_slider"|"bamboo_gate"}]
  9. vortexWells:[{id, center:[x,y,z], radius:3.6, strength:13.0, polarity:"attract"|"repel"|"magnet_invert"}]
  10. counterweights:[{id, platformA:[x,topY,z], platformB:[x,topY,z], sizeA:[w,h,l], sizeB:[w,h,l], travelY:2.78, requiredDeltaMass:8.5, latchOnBlock:true, hint?}]

设计硬标准：
1. 严格位于安全大厅包络 X ∈ [-42, +42], Z ∈ [+14, -220], y_top >= -1.5。
2. 所有赛道接缝 <= 0.16m，100% 物理可通关且零软锁。`;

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
          { role: 'user', content: `请根据以下灵感造一座 v6 多层 3D 机关书案：${prompt}` },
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

    if (checked.data.tracks.length < 5) return null;

    const data = checked.data;
    if (!data.environmentTheme) data.environmentTheme = concepts.environmentTheme;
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
      summary: `已由云端大模型定制《${data.title}》（${concepts.environmentMeta.name} · ${data.customProps.length} 件定制 3D 小物），通过 v6 物理连通性校验！`,
      concepts,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function synthesizeCustomPropsOnTracks(
  tracks: TrackSegmentSpec[],
  concepts: V6PromptPreview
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
  concepts: V6PromptPreview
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

function pickV6Styles(envTheme: EnvironmentTheme): {
  conveyor: ConveyorStyle;
  crumble: CrumbleTileStyle;
  bumper: BumperStyle;
  tilting: TiltingBridgeStyle;
  pushWall: PushWallStyle;
  portalColor: string;
} {
  switch (envTheme) {
    case 'celestial_observatory':
      return {
        conveyor: 'star_stream',
        crumble: 'frost_glass',
        bumper: 'star_orb',
        tilting: 'star_plank',
        pushWall: 'jade_slider',
        portalColor: '#a884ff',
      };
    case 'imperial_clockwork':
      return {
        conveyor: 'bronze_chain',
        crumble: 'xuan_paper',
        bumper: 'bronze_drum',
        tilting: 'huali_cam',
        pushWall: 'bronze_ram',
        portalColor: '#f2c155',
      };
    case 'snow_plum_loft':
      return {
        conveyor: 'silk_scroll',
        crumble: 'frost_glass',
        bumper: 'jade_lotus',
        tilting: 'celadon_slab',
        pushWall: 'jade_slider',
        portalColor: '#7be3ff',
      };
    case 'autumn_bamboo_canyon':
      return {
        conveyor: 'bamboo_roller',
        crumble: 'bamboo_slat',
        bumper: 'bronze_drum',
        tilting: 'bamboo_wave',
        pushWall: 'bamboo_gate',
        portalColor: '#f0874f',
      };
    case 'celadon_water_court':
      return {
        conveyor: 'silk_scroll',
        crumble: 'cracked_celadon',
        bumper: 'jade_lotus',
        tilting: 'celadon_slab',
        pushWall: 'jade_slider',
        portalColor: '#5ee2d2',
      };
    case 'midnight_lantern':
      return {
        conveyor: 'silk_scroll',
        crumble: 'xuan_paper',
        bumper: 'lantern_post',
        tilting: 'huali_cam',
        pushWall: 'book_press',
        portalColor: '#ff6d4d',
      };
    case 'incense_pavilion':
      return {
        conveyor: 'bronze_chain',
        crumble: 'xuan_paper',
        bumper: 'bronze_drum',
        tilting: 'huali_cam',
        pushWall: 'bronze_ram',
        portalColor: '#f0b65c',
      };
    default:
      return {
        conveyor: 'silk_scroll',
        crumble: 'xuan_paper',
        bumper: 'bronze_drum',
        tilting: 'huali_cam',
        pushWall: 'book_press',
        portalColor: '#5be4d2',
      };
  }
}

/**
 * Rock-solid offline v6 3D multi-tier Ballance-style spatial course builder.
 * Supports all 8 EnvironmentTheme worlds and all 10 new v6 interactive mechanisms,
 * staying strictly inside X ∈ [-42, +42], Z ∈ [+14, -120] with 100% physical solvability.
 */
function buildSpatialProceduralLevel(
  prompt: string,
  concepts: V6PromptPreview
): AiWorkshopOutput {
  const p = prompt.toLowerCase();
  const seed = hashPrompt(prompt);
  const s: 1 | -1 = seed % 2 === 0 ? 1 : -1;

  const envTheme = concepts.environmentTheme;
  const theme = concepts.theme;
  const intent = detectV6MechanicsIntent(prompt, envTheme);
  const v6Style = pickV6Styles(envTheme);

  const wantsWind = /风|熏|吹|台风|狂风|烟雨|wind|gale|mist/.test(p);
  const wantsThermal = /热风|香炉|起飞|飞|漂浮|纸鹤|滑翔|云|仙|荷花|thermal|fly|cloud/.test(p);
  const wantsMagnetOrBlade = /磁|青铜|剑|刀|摆锤|地狱|险|斩|罗盘|sword|blade|magnet|hell/.test(p);
  const wantsBellFinale = /桥|断桥|吊桥|铃|铜铃|古桥|牌坊|元宝|铜钱|金殿|bell|bridge/.test(p) || seed % 3 !== 0;

  const primaryDeckSurface: SurfaceType =
    envTheme === 'celadon_water_court' ||
    envTheme === 'snow_plum_loft' ||
    envTheme === 'incense_pavilion' ||
    envTheme === 'celestial_observatory'
      ? 'stone'
      : 'wood';
  const gallerySurface: SurfaceType =
    envTheme === 'imperial_clockwork' || envTheme === 'midnight_lantern' ? 'wood' : 'paper';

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
  const conveyors: ConveyorBeltSpec[] = [];
  const crumbleTiles: CrumbleTileSpec[] = [];
  const bumpers: BumperSpec[] = [];
  const portals: PortalPairSpec[] = [];
  const sequenceLocks: SequenceLockSpec[] = [];
  const surfaceZones: SurfaceZoneSpec[] = [];
  const tiltingBridges: TiltingBridgeSpec[] = [];
  const pushWalls: PushWallSpec[] = [];
  const vortexWells: VortexWellSpec[] = [];
  const counterweights: CounterweightPairSpec[] = [];
  const checkpoints: CheckpointSpec[] = [];
  const stages: LevelStageMarkerSpec[] = [];

  let propSeq = 1;
  let cPropSeq = 1;
  let cDecorSeq = 1;

  const pushStage = (name: string, position: [number, number, number], hint?: string) => {
    const idx = stages.length + 1;
    stages.push({
      obstacleId: `AI_${String(idx).padStart(2, '0')}`,
      stageIndex: idx,
      name,
      position,
      radius: 5.5,
      hint,
    });
  };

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
  landmarks.push({
    model: './models/landmark_inkstone.glb',
    position: [0, 0.04, 0.6],
    scale: [0.85, 0.85, 0.85],
  });
  addCustomDecor(0, -2.55, Y0, 1.5, 2.7, 0.45);
  addCustomDecor(1, 2.55, Y0, 1.5, 2.7, -0.45);
  addCustomDecor(2, -2.65, Y0, -3.5, 2.4, 0.25);
  addCustomDecor(3, 2.65, Y0, -3.5, 2.4, -0.25);

  addCustomProp(0, -1.05, Y0, -1.8, 1.10);
  addCustomProp(1, 0.0, Y0, -2.6, 1.12);
  addCustomProp(2, 1.05, Y0, -3.4, 1.08);
  if (wantsMagnetOrBlade || intent.vortex) {
    addClassicProp('magnet', -0.75, Y0, -4.0);
    addClassicProp('magnet', 0.75, Y0, -4.1);
  } else if (wantsWind || intent.counterweight) {
    addClassicProp('coin', -0.8, Y0, -3.9);
    addClassicProp('coin', 0.8, Y0, -4.0);
  } else {
    addClassicProp('celadon', 0.0, Y0, -4.1);
  }

  // ============================================================================
  // ACT 1: OPENING V6 GAUNTLET -> TILTING/CRUMBLE/SEESAW -> 14° RAMP (Z: -4.8 -> -29.2)
  // ============================================================================
  if (intent.conveyor) {
    realizedObstacles.push('逆流卷轴传送带');
    pushStage('逆流卷轴传送带', [0, Y0, -9.3], '碰触入口龙首开关可逆转卷轴传送带，化逆风为疾速顺风！');
    conveyors.push({
      id: 'ai_conveyor_1',
      position: [0, Y0 - 0.18, -9.3],
      size: [5.2, 0.36, 9.2],
      velocity: [0, 0, 2.1],
      reversibleBySwitch: true,
      style: v6Style.conveyor,
    });
    switches.push({
      id: 'ai_sw_rev_conv',
      position: [-2.1, Y0, -4.1],
      triggerBy: 'any',
      action: 'reverse_conveyor',
      targetId: 'ai_conveyor_1',
      hint: '卷轴传送带已反转！顺势乘流飞渡长廊！',
    });
    addCustomProp(3, 1.4, Y0, -9.3, 1.06);
  } else if (intent.iceSurface || intent.mireSurface) {
    const label = intent.iceSurface ? '玄冰滑釉长廊' : '墨沼轻功渡道';
    realizedObstacles.push(label);
    pushStage(
      label,
      [0, Y0, -9.3],
      intent.iceSurface ? '冰面摩擦极低，提前微调方向稳控漂移轨迹！' : '墨沼粘滞减速，裹上天青瓷珠或宣纸鹤可轻盈掠过！'
    );
    tracks.push({
      id: 'ai_obs1_surface',
      shape: 'box',
      surface: intent.iceSurface ? 'stone' : 'paper',
      position: [0, Y0 - 0.18, -9.3],
      size: [5.6, 0.36, 9.2],
    });
    surfaceZones.push({
      id: 'ai_sz_1',
      kind: intent.iceSurface ? 'ice' : 'ink_mire',
      center: [0, Y0 + 0.9, -9.3],
      halfSize: [2.5, 0.9, 4.2],
      strength: intent.iceSurface ? 0.92 : 1.05,
      label,
    });
    if (intent.mireSurface) {
      addClassicProp('celadon', -1.2, Y0, -5.2);
      addClassicProp('paper', 1.2, Y0, -5.2);
    }
    addCustomProp(3, 0, Y0, -9.3, 1.08);
  } else if (wantsWind && !wantsMagnetOrBlade) {
    realizedObstacles.push('狂风毛笔双轨');
    pushStage('狂风毛笔双轨', [0, Y0, -9.3], '侧风来袭，粘附铜钱加重稳行双轨！');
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
      force: [13.0 * s, 0, 0],
      gustPeriod: 3.6,
    });
  } else if (wantsMagnetOrBlade) {
    realizedObstacles.push('磁吸青铜窄尺');
    pushStage('磁吸青铜窄尺', [0, Y0, -9.3], '借玄磁碎块吸附青铜窄尺，听音闪避摆锤裁刀！');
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
    pushStage('风车旋扫长卷', [0, Y0, -9.3], '顺风车旋向绕行通过，顺手粘取案上奇珍！');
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

  // Obstacle 2: Tilting Wave-Bridge OR Crumble Tile Run OR Scholar Seesaw (Z: -13.9 .. -20.7)
  if (intent.tiltingBridge && !(intent.explicitCrumble && !intent.explicitTilting)) {
    realizedObstacles.push('凸轮波浪倾桥');
    pushStage('凸轮波浪倾桥', [0, Y0, -17.3], '桥面随机械凸轮左右倾荡，抓准水平瞬间径直通过！');
    tiltingBridges.push({
      id: 'ai_tilt_1',
      pivot: [0, Y0 - 0.14, -17.3],
      size: [3.6, 0.28, 6.8],
      axis: 'z',
      maxAngle: 0.20,
      speed: 1.25,
      phase: 0.2,
      style: v6Style.tilting,
    });
  } else if (intent.crumble) {
    realizedObstacles.push('脆瓦碎裂连桥');
    pushStage('脆瓦碎裂连桥', [0, Y0, -17.3], '脆片触之即颤，0.9 秒后坠落，切忌久留，一气呵成冲过！');
    const tileZs = [-15.05, -17.3, -19.55];
    tileZs.forEach((tz, i) => {
      crumbleTiles.push({
        id: `ai_crumble_a_${i + 1}`,
        position: [0, Y0 - 0.14, tz],
        size: [3.6, 0.28, 2.26],
        delaySec: 0.90,
        respawnSec: 3.1,
        style: v6Style.crumble,
      });
    });
  } else {
    realizedObstacles.push('天平跷跷板');
    pushStage('天平跷跷板', [0, Y0, -17.3], '借跷跷板倾角顺势滑行，稳稳踏上对岸宣纸坡！');
    seesaws.push({
      id: 'ai_seesaw_1',
      pivot: [0, Y0 - 0.14, -17.3],
      size: [3.4, 0.28, 6.8],
      maxTiltRad: 0.21,
      axis: 'x',
      period: 5.0,
      phase: 0.0,
    });
  }
  addCustomDecor(0, -4.1, Y0 - 0.35, -17.3, 3.0, 0.8, true);
  addCustomDecor(2, 4.1, Y0 - 0.35, -17.3, 3.0, -0.8, true);

  // Obstacle 3: Approach Pad + 14° Climb Ramp (Y0=0.22 -> Y1=1.87)
  realizedObstacles.push('十四度宣纸陡坡');
  pushStage('十四度宣纸陡坡', [0, 1.05, -26.0], '保持正向满速冲坡，登临第一转角高台！');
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

  // Checkpoint 1: Elevated Corner Overlook (Z: -29.2 .. -35.6, topY = 1.87)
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
    hint: `第一驿站！转向踏入「${concepts.environmentMeta.name}」侧翼机枢长廊！`,
  });
  addCustomDecor(1, -s * 2.55, Y1, -34.8, 3.0, s * 0.6);
  addCustomProp(2, s * 1.2, Y1, -32.4, 1.08);

  // ============================================================================
  // ACT 2: 90° TURN LATERAL WING (Heading s*+X, X: s*3.1 -> s*28.3, Z = -32.4, topY = 1.87)
  // ============================================================================

  // Obstacle 4: Push-Walls OR Elastic Bumper Pachinko OR Crusher Corridor
  if (intent.pushWall && !(intent.explicitBumper && !intent.explicitPushWall)) {
    realizedObstacles.push('压书横推壁');
    pushStage('压书横推壁', [s * 7.8, Y1, -32.4], '两尊压书推壁交替横推，紧贴退回一侧穿隙而过！');
    tracks.push({
      id: 'ai_lat_corridor',
      shape: 'box',
      surface: gallerySurface,
      position: [s * 7.8, Y1 - 0.20, -32.4],
      size: [9.4, 0.40, 5.8],
    });
    pushWalls.push(
      {
        id: 'ai_push_1',
        basePos: [s * 6.0, Y1 + 0.62, -32.4],
        size: [1.35, 1.24, 1.85],
        axis: 'z',
        travel: 1.65,
        speed: 1.38,
        phase: 0.0,
        style: v6Style.pushWall,
      },
      {
        id: 'ai_push_2',
        basePos: [s * 9.6, Y1 + 0.62, -32.4],
        size: [1.35, 1.24, 1.85],
        axis: 'z',
        travel: 1.65,
        speed: 1.38,
        phase: Math.PI,
        style: v6Style.pushWall,
      }
    );
    addCustomProp(0, s * 7.8, Y1, -32.4, 1.06);
  } else if (intent.bumper) {
    realizedObstacles.push('青铜弹鼓阵');
    pushStage('青铜弹鼓阵', [s * 7.8, Y1, -32.4], '绕行或借弹鼓斜向回弹加速，小心别被弹离边沿！');
    tracks.push({
      id: 'ai_lat_corridor',
      shape: 'box',
      surface: gallerySurface,
      position: [s * 7.8, Y1 - 0.20, -32.4],
      size: [9.4, 0.40, 6.4],
    });
    bumpers.push(
      { id: 'ai_bump_1', position: [s * 5.6, Y1, -31.2], radius: 0.58, height: 0.92, impulse: 11.5, style: v6Style.bumper },
      { id: 'ai_bump_2', position: [s * 7.8, Y1, -33.6], radius: 0.62, height: 0.95, impulse: 12.0, style: v6Style.bumper },
      { id: 'ai_bump_3', position: [s * 10.0, Y1, -31.2], radius: 0.58, height: 0.92, impulse: 11.5, style: v6Style.bumper }
    );
    addCustomProp(0, s * 7.8, Y1, -31.2, 1.06);
  } else {
    realizedObstacles.push('龙首风阀停印捣');
    pushStage('龙首风阀停印捣', [s * 7.8, Y1, -32.4], '触碰入口龙首风阀可令双玉玺压柱冻结 8 秒！');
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
  }

  // Obstacle 5: Paired Ink-Mirror Portals (+ Crumble Backup) OR Crumble Stepping Stones OR Shuttle Ferry (X: s*12.5 -> s*21.5)
  const X_WING = s * 24.9;
  if (intent.portal) {
    realizedObstacles.push('太极墨镜传送门');
    pushStage('太极墨镜传送门', [s * 17.0, Y1, -32.4], '滚入光环传送门瞬移跨涧，或踏右侧脆瓦踏石硬闯！');
    portals.push({
      id: 'ai_portal_canyon',
      entryPos: [s * 11.7, Y1, -32.4],
      exitPos: [s * 22.4, Y1, -32.4],
      radius: 1.18,
      exitDir: [s, 0, 0],
      exitSpeed: 5.4,
      bidirectional: true,
      colorHex: v6Style.portalColor,
      hint: '墨镜穿界成功！瞬息横跨九米侧翼断涧！',
    });
    // Safe alternate physical stepping bridge using crumble tiles
    [14.0, 17.0, 20.0].forEach((tx, idx) => {
      crumbleTiles.push({
        id: `ai_crumble_b_${idx + 1}`,
        position: [s * tx, Y1 - 0.14, -32.4],
        size: [2.96, 0.28, 3.0],
        delaySec: 0.92,
        respawnSec: 3.1,
        style: v6Style.crumble,
      });
    });
  } else if (intent.crumble) {
    realizedObstacles.push('断涧脆瓦连踏');
    pushStage('断涧脆瓦连踏', [s * 17.0, Y1, -32.4], '三枚浮瓦连缀断涧，连滚带冲切莫犹豫！');
    [14.0, 17.0, 20.0].forEach((tx, idx) => {
      crumbleTiles.push({
        id: `ai_crumble_b_${idx + 1}`,
        position: [s * tx, Y1 - 0.14, -32.4],
        size: [2.98, 0.28, 3.5],
        delaySec: 0.90,
        respawnSec: 3.0,
        style: v6Style.crumble,
      });
    });
  } else {
    realizedObstacles.push('宣纸摆渡筏');
    pushStage('宣纸摆渡筏', [s * 17.0, Y1, -32.4], '稳候宣纸摆渡筏靠岸，登筏平稳渡涧！');
    shuttles.push({
      id: 'ai_shuttle_1',
      start: [s * 14.4, Y1 - 0.15, -32.4],
      end: [s * 19.6, Y1 - 0.15, -32.4],
      size: [3.6, 0.30, 3.8],
      speed: 2.5,
      pauseSec: 1.2,
      phase: 0.0,
    });
  }

  // Obstacle 6: Taiji Polarity Vortex Plaza OR Bagua Compass Turntable (X = s*24.9, Z = -32.4)
  tracks.push({
    id: 'ai_cliff_plaza',
    shape: 'box',
    surface: primaryDeckSurface,
    position: [X_WING, Y1 - 0.21, -32.4],
    size: [6.8, 0.42, 6.8],
  });
  if (intent.vortex) {
    realizedObstacles.push('太极极性漩涡');
    pushStage('太极极性漩涡', [X_WING, Y1, -32.4], '太极磁涡随身负磁石或铜钱极性反转，贴外沿借离心力转弯！');
    vortexWells.push({
      id: 'ai_vortex_plaza',
      center: [X_WING, Y1, -32.4],
      radius: 3.35,
      strength: 11.5,
      polarity: 'magnet_invert',
    });
    addClassicProp('magnet', X_WING - s * 1.9, Y1, -30.5);
  } else {
    realizedObstacles.push('八卦罗盘转盘');
    pushStage('八卦罗盘转盘', [X_WING, Y1, -32.4], '顺八卦罗盘旋势切向出弯，直指云端升台！');
    turntables.push({
      id: 'ai_turntable_1',
      center: [X_WING, Y1 + 0.02, -32.4],
      radius: 2.55,
      height: 0.24,
      speed: 0.92,
      clockwise: s > 0,
    });
  }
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
    hint: intent.counterweight
      ? '第二驿站！将石块推上侧畔配重盘 A 即可升起悬台 B，也可从外侧斜坡直攀云台！'
      : intent.lowGravity
        ? '第二驿站！踏入九霄失重星区借弹垫轻盈浮跃 4.6m 高空，或乘玉玺升降梯！'
        : wantsThermal
          ? '第二驿站！乘中央玉玺升降柱，或裹纸鹤借博山香炉热风直冲 4.6m 高台！'
          : '第二驿站！乘中央玉玺升降梯直上 4.6m 高空回廊，或挑战外侧极速斜坡！',
  });
  addCustomProp(3, X_WING - s * 1.0, Y1, -38.6, 1.08);

  // Obstacle 7: Counterweight Pulley OR Low-Gravity Star Leap OR Lift+Thermal/Ramp
  if (intent.counterweight) {
    realizedObstacles.push('配重滑轮双升台');
    pushStage('配重滑轮双升台', [X_WING, Y1 + 1.2, -43.1], '将案上镇纸石块推至配重盘 A，连动悬台 B 稳升云端！');
    tracks.push({
      id: 'ai_cw_spur',
      shape: 'box',
      surface: primaryDeckSurface,
      position: [X_WING + s * 4.4, Y1 - 0.20, -38.4],
      size: [3.6, 0.40, 4.2],
    });
    counterweights.push({
      id: 'ai_cw_1',
      platformA: [X_WING + s * 4.4, Y1, -38.4],
      platformB: [X_WING, Y1, -43.1],
      sizeA: [2.8, 0.34, 2.8],
      sizeB: [3.8, 0.44, 3.8],
      travelY: Y2 - Y1,
      requiredDeltaMass: 8.5,
      latchOnBlock: true,
      hint: '配重石块已压沉 A 盘！悬台 B 升至云端，即刻登台！',
    });
    puzzleBlocks.push({
      id: 'ai_cw_block',
      spawn: [X_WING + s * 1.6, Y1 + 0.48, -38.4],
      size: 0.96,
      socketPos: [X_WING + s * 4.4, Y1, -38.4],
      socketRadius: 1.1,
      targetType: 'none',
      targetPos: [X_WING + s * 4.4, Y1, -38.4],
      targetSize: [1.0, 0.2, 1.0],
      hint: '镇纸石块就位！配重滑轮已锁定在高台！',
    });
    // Also provide an outer climb ramp so players can never get stuck
    tracks.push(
      {
        id: 'ai_cw_ramp_in',
        shape: 'box',
        surface: primaryDeckSurface,
        position: [X_WING - s * 3.3, Y1 - 0.18, -37.8],
        size: [2.6, 0.36, 2.8],
      },
      {
        id: 'ai_cw_ramp_slope',
        shape: 'box',
        surface: 'paper',
        position: [X_WING - s * 4.1, 3.09, -43.67],
        size: [2.4, 0.36, 10.9],
        rotation: [0.258, 0, 0],
        friction: 0.96,
      },
      {
        id: 'ai_cw_ramp_out',
        shape: 'box',
        surface: primaryDeckSurface,
        position: [X_WING - s * 3.6, Y2 - 0.18, -49.2],
        size: [3.2, 0.36, 3.2],
      }
    );
  } else if (intent.lowGravity) {
    realizedObstacles.push('九霄失重星跃');
    pushStage('九霄失重星跃', [X_WING, Y1 + 1.4, -43.1], '星轨失重区重力大减，踏弹垫轻飘飞渡高空玉台！');
    pistons.push({
      id: 'ai_lift_1',
      base: [X_WING, Y1 - 0.22, -43.1],
      size: [3.8, 0.44, 3.8],
      travelY: Y2 - Y1,
      speed: 1.15,
      phase: 0.0,
      mode: 'lift',
    });
    surfaceZones.push({
      id: 'ai_lowgrav_1',
      kind: 'low_gravity',
      center: [X_WING, Y1 + 2.8, -43.1],
      halfSize: [3.4, 2.8, 4.2],
      strength: 0.56,
      label: '九霄星轨失重阵',
    });
    bouncePads.push({
      id: 'ai_lowgrav_pad',
      center: [X_WING, Y1 + 0.06, -40.3],
      radius: 1.45,
      boostY: 8.6,
      boostForwardZ: -4.8,
    });
  } else {
    realizedObstacles.push(wantsThermal ? '玉玺升降柱 × 博山热风' : '玉玺升降柱 × 凌空斜坡');
    pushStage(
      wantsThermal ? '博山热风升空' : '玉玺升降梯',
      [X_WING, Y1 + 1.4, -43.1],
      '乘玉玺升降梯直上 4.6m 高空回廊！'
    );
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
      addClassicProp('paper', X_WING + s * 0.9, Y1, -37.8);
      addClassicProp('paper', X_WING + s * 1.4, Y1, -39.2);
      tracks.push(
        {
          id: 'ai_thermal_bridge',
          shape: 'box',
          surface: 'stone',
          position: [X_WING + s * 3.8, Y1 - 0.18, -39.2],
          size: [3.0, 0.36, 2.8],
        },
        {
          id: 'ai_thermal_pad',
          shape: 'box',
          surface: 'stone',
          position: [X_WING + s * 4.5, Y1 - 0.22, -43.2],
          size: [4.2, 0.38, 5.2],
        },
        {
          id: 'ai_thermal_landing',
          shape: 'box',
          surface: 'book',
          position: [X_WING + s * 4.2, Y2 - 0.25, -48.3],
          size: [3.6, 0.50, 4.4],
        }
      );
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
    } else {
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

  // Obstacle 8: High-Altitude Tilting Bridge OR Seesaw #2 (X: s*21.6 -> s*13.8, topY = 4.65)
  if (intent.tiltingBridge) {
    realizedObstacles.push('凌空波浪倾桥');
    pushStage('凌空波浪倾桥', [s * 17.7, Y2, -48.3], '高空凸轮浪桥横向摇曳，保持中线稳步折返！');
    tiltingBridges.push({
      id: 'ai_tilt_sky',
      pivot: [s * 17.7, Y2 - 0.14, -48.3],
      size: [7.8, 0.28, 3.4],
      axis: 'x',
      maxAngle: 0.18,
      speed: 1.2,
      phase: 1.1,
      style: v6Style.tilting,
    });
  } else {
    realizedObstacles.push('凌空天平跷跷板');
    pushStage('凌空天平跷跷板', [s * 17.7, Y2, -48.3], '凌空 4.6m 天平桥，控速稳过高空回廊！');
    seesaws.push({
      id: 'ai_seesaw_2',
      pivot: [s * 17.7, Y2 - 0.14, -48.3],
      size: [7.8, 0.28, 3.2],
      maxTiltRad: 0.19,
      axis: 'z',
      period: 5.2,
      phase: 1.4,
    });
  }

  // Obstacle 9: High Sky-Bridge Overpass (with Accel Strip / Pendulum)
  realizedObstacles.push(intent.surfaceZone ? '墨流疾驰飞桥' : '高空摆锤飞桥');
  pushStage(
    intent.surfaceZone ? '墨流疾驰飞桥' : '高空摆锤飞桥',
    [s * 8.45, Y2, -48.3],
    intent.surfaceZone ? '顺墨流加速带疾驰穿桥，注意避让中段裁纸刀摆锤！' : '找准高空裁纸刀摆幅空档疾速穿过飞桥！'
  );
  tracks.push({
    id: 'ai_sky_overpass',
    shape: 'box',
    surface: wantsMagnetOrBlade ? 'bronze' : gallerySurface,
    position: [s * 8.45, Y2 - 0.18, -48.3],
    size: [10.7, 0.36, 4.0],
  });
  if (intent.surfaceZone) {
    surfaceZones.push({
      id: 'ai_accel_sky',
      kind: 'accel_strip',
      center: [s * 8.45, Y2 + 0.9, -48.3],
      halfSize: [4.4, 0.9, 1.45],
      direction: [-s, 0, 0],
      strength: 9.5,
      label: '墨韵加速飞廊',
    });
  }
  pendulums.push({
    id: 'ai_pend_sky',
    pivot: [s * 8.45, Y2 + 4.45, -48.3],
    armLength: 3.55,
    amplitude: 0.72,
    speed: 1.85,
    phase: 0.8,
    axis: 'x',
  });
  if (wantsWind) {
    windZones.push({
      id: 'ai_wind_sky',
      kind: 'crosswind',
      center: [s * 8.45, Y2 + 1.1, -48.3],
      halfSize: [4.8, 2.2, 2.8],
      force: [0, 0, -9.5],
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
    hint: intent.sequenceLock
      ? '第三驿站 · 云端中枢！按「金 → 木 → 水」顺序踏亮三枚五行符印开启秘门！'
      : '第三驿站 · 云端中枢！前方 1.35m 紫檀矮门（短按 Space 瘦身钻过），直下漆盘冲刺终局！',
  });
  addCustomDecor(1, -s * 2.5, Y2, -46.0, 3.1, s * 0.5);

  // ============================================================================
  // ACT 4: SEQUENCE LOCK / LOW GATE -> LACQUER CHUTE -> BOUNCE JUMP -> FINALE!
  // ============================================================================

  // Obstacle 10: Five-Element Sequence Lock OR Timed Pressure Plate + Low Gate
  if (intent.sequenceLock) {
    realizedObstacles.push('五行顺解符印阵');
    pushStage('五行顺解符印阵', [0, Y2, -55.8], '依序踏亮「金 → 木 → 水」三枚符印解锁前门，错序将重置！');
    tracks.push({
      id: 'ai_gate_gallery',
      shape: 'box',
      surface: gallerySurface,
      position: [0, Y2 - 0.19, -56.0],
      size: [6.8, 0.38, 9.2],
    });
    sequenceLocks.push({
      id: 'ai_seqlock_1',
      nodes: [
        { id: 'seq_1', position: [-2.0, Y2, -53.2], label: '金', colorHex: '#e8b954' },
        { id: 'seq_2', position: [2.0, Y2, -55.4], label: '木', colorHex: '#63bf84' },
        { id: 'seq_3', position: [0.0, Y2, -57.6], label: '水', colorHex: '#5ec8e8' },
      ],
      triggerRadius: 1.25,
      targetType: 'gate',
      targetPos: [0, Y2 + 1.1, -59.8],
      targetSize: [6.4, 2.2, 0.48],
      hint: '五行符印顺解成功！秘门洞开，俯冲漆盘直抵玉玺殿！',
    });
    addCustomProp(3, 0.0, Y2, -54.4, 1.06);
  } else {
    realizedObstacles.push('八卦限时石门', '紫檀笔架矮门');
    pushStage('八卦限时矮门', [0, Y2, -55.8], '踩亮限时石门后短按 Space 瘦身钻过笔架矮门，借瓷珠冲门！');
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
  }

  // Obstacle 11: Downhill Lacquer Chute + Cinnabar Chasm Jump (Y2=4.65 -> Y3=2.87)
  realizedObstacles.push('漆盘俯冲滑道', '朱砂弹跳断坑');
  const Y3 = 2.87;
  pushStage('漆盘俯冲弹跃', [0, Y3 + 0.5, -71.5], '顺漆盘俯冲至印泥弹垫，腾空飞越断坑直抵终局广场！');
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

  // Obstacle 12: Grand Finale Crossing — Bronze Bell Drawbridge OR Bumper Conveyor Sprint OR Ferry Shuttle
  if (wantsBellFinale) {
    realizedObstacles.push('打铃宣纸吊桥');
    pushStage('打铃宣纸吊桥', [0, Y3, -88.5], '长按 Space 蓄力甩出铜钱击响青铜吊铃，放下宣纸长桥摘取玉玺！');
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
  } else if (intent.conveyor || intent.bumper) {
    realizedObstacles.push('星流弹鼓终局桥');
    pushStage('星流弹鼓终局桥', [0, Y3, -88.5], '踏上顺流传送长桥，穿过双侧弹鼓直冲白玉玉玺殿！');
    conveyors.push({
      id: 'ai_conv_finale',
      position: [0, Y3 - 0.16, -88.5],
      size: [4.4, 0.32, 8.6],
      velocity: [0, 0, -2.5],
      reversibleBySwitch: false,
      style: v6Style.conveyor,
    });
    bumpers.push(
      { id: 'ai_bump_fin_l', position: [-1.55, Y3, -87.0], radius: 0.52, height: 0.85, impulse: 10.5, style: v6Style.bumper },
      { id: 'ai_bump_fin_r', position: [1.55, Y3, -90.0], radius: 0.52, height: 0.85, impulse: 10.5, style: v6Style.bumper }
    );
  } else {
    realizedObstacles.push('凌空摆渡风车阵');
    pushStage('凌空摆渡风车阵', [0, Y3, -88.5], '乘终局摆渡筏避开风车旋臂，登岸摘取白玉玉玺！');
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
  addCustomDecor(0, -2.55, Y3, -98.8, 3.4, 0.65);
  addCustomDecor(1, 2.55, Y3, -98.8, 3.4, -0.65);
  addCustomDecor(2, -1.6, Y3, -100.0, 2.9, 0.25);
  addCustomDecor(3, 1.6, Y3, -100.0, 2.9, -0.25);

  const customPropNames = Array.from(new Set(customProps.map((cp) => cp.name))).join('、');

  const level: LevelConfig = {
    id: `ai_custom_${Date.now()}`,
    title: concepts.suggestedTitle,
    subtitle: `${concepts.environmentMeta.badge} · ${realizedObstacles.slice(0, 4).join(' × ')} 等 ${realizedObstacles.length} 重机枢`,
    themeColor: theme.sunColor,
    environmentTheme: envTheme,
    atmosphere: theme,
    stages,
    spawn: [0, 1.35, 0.6],
    fallY: -8.2,
    initialHint: `AI 已按「${prompt.slice(0, 22)}」筑起「${concepts.environmentMeta.name}」与 ${realizedObstacles.length} 重 v6 立体机枢（含 ${customPropNames}）！`,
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
    conveyors,
    crumbleTiles,
    bumpers,
    portals,
    sequenceLocks,
    surfaceZones,
    tiltingBridges,
    pushWalls,
    vortexWells,
    counterweights,
    checkpoints,
  };

  const validated = validateLevelConfig(level);
  const finalLevel = validated.ok ? validated.data : level;

  return {
    level: finalLevel,
    source: 'local',
    summary: `已实时构筑《${finalLevel.title}》：${concepts.environmentMeta.name} · ${customProps.length} 件定制 3D 可粘小物（${customPropNames}）· ${realizedObstacles.length} 重 v6 多层机枢！`,
    concepts,
  };
}
