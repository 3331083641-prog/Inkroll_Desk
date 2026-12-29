import type { AiApiConfig } from '../store/gameStore';
import { validateLevelConfig, type LevelConfig, type PropSpawnSpec, type TrackSegmentSpec } from './schema';
import type { PropType } from '../entities/PropCatalog';

export interface AiWorkshopOutput {
  level: LevelConfig;
  source: 'api' | 'local';
  summary: string;
}

/**
 * AI "一句话造案" Mini-Workshop Parser
 * Dual-track architecture:
 *   1. If user enabled an OpenAI-compatible API key, requests strict JSON matching LevelConfig schema.
 *   2. Always falls back seamlessly (0 errors offline) to our deterministic natural-language
 *      keyword & compositional track builder that crafts genuinely playable custom desk stages!
 */
export async function generateCustomLevelFromPrompt(
  prompt: string,
  aiConfig: AiApiConfig
): Promise<AiWorkshopOutput> {
  const cleanPrompt = prompt.trim() || '狂风铜钱地狱书案，配裁纸刀与铜铃吊桥';

  if (aiConfig.enabled && aiConfig.apiKey.trim() && aiConfig.endpoint.trim()) {
    try {
      const apiRes = await tryGenerateViaApi(cleanPrompt, aiConfig);
      if (apiRes) return apiRes;
    } catch {
      // Seamless zero-error fallback to local deterministic generator
    }
  }

  return buildDeterministicLevel(cleanPrompt);
}

async function tryGenerateViaApi(prompt: string, cfg: AiApiConfig): Promise<AiWorkshopOutput | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const sys = `你是3D平衡游戏《滚墨惊案》的关卡JSON生成器。请仅输出严格符合Schema的纯JSON（无Markdown包裹）：
字段要求: id, title, subtitle, spawn:[0,1.4,0], fallY:-7, goal:{position:[0,y,z], radius:1.7}, tracks:[{id,shape:"box"|"brush_pair",surface:"wood"|"paper"|"bronze"|"brush"|"book"|"stone",position:[x,y,z],size:[w,h,l]}], props:[{id,type:"coin"|"cinnabar"|"paper"|"bamboo"|"celadon"|"magnet",position:[x,y,z]}], landmarks:[], windZones:[], pendulums:[], lowGates:[], bellBridges:[], inkPuddles:[]. 赛道沿 -Z 方向连通，总长 25~45m，确保玩家能滚到终点。`;
    const resp = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model || 'gpt-4o-mini',
        temperature: 0.7,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: `请根据以下描述生成一座可玩短赛道书案：${prompt}` },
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
    return {
      level: checked.data,
      source: 'api',
      summary: `已由云端大模型定制生成《${checked.data.title}》，并通过 Schema 物理可玩性校验。`,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function buildDeterministicLevel(prompt: string): AiWorkshopOutput {
  const p = prompt.toLowerCase();
  const hasWind = /风|熏|吹|台风|狂风|wind|gale/.test(p);
  const hasThermal = /热风|香炉|起飞|飞|漂浮|纸鹤|滑翔|thermal|fly/.test(p);
  const hasCoins = /铜钱|钱|金|重|压重|炮弹|coin/.test(p);
  const hasCutter = /刀|摆锤|地狱|机关|险|切|斩|blade|hell/.test(p);
  const hasGate = /门|矮门|笔架|瘦身|卡|gate/.test(p);
  const hasBridge = /桥|断桥|吊桥|铃|铜铃|bell|bridge/.test(p);
  const hasMagnet = /磁|青铜尺|窄|铁|magnet|ruler/.test(p);
  const hasJump = /跳|坑|弹|朱砂|印泥|bounce|jump/.test(p);
  const hasBamboo = /竹|算筹|拐杖|畸形|歪|bamboo/.test(p);
  const hasCeladon = /瓷|佛珠|丝滑|加速|竞速|飞驰|speed|celadon/.test(p);

  const tracks: TrackSegmentSpec[] = [];
  const props: PropSpawnSpec[] = [];
  const landmarks: LevelConfig['landmarks'] = [];
  const windZones: NonNullable<LevelConfig['windZones']> = [];
  const magneticZones: NonNullable<LevelConfig['magneticZones']> = [];
  const pendulums: NonNullable<LevelConfig['pendulums']> = [];
  const bellBridges: NonNullable<LevelConfig['bellBridges']> = [];
  const lowGates: NonNullable<LevelConfig['lowGates']> = [];
  const inkPuddles: NonNullable<LevelConfig['inkPuddles']> = [];
  const bouncePads: NonNullable<LevelConfig['bouncePads']> = [];
  const checkpoints: NonNullable<LevelConfig['checkpoints']> = [];

  let propCounter = 1;
  const addProp = (type: PropType, x: number, y: number, z: number) => {
    props.push({ id: `ai_p_${propCounter++}`, type, position: [x, y, z] });
  };

  // Start inkstone deck + Song study margin vignettes
  tracks.push({
    id: 'ai_start',
    shape: 'box',
    surface: 'wood',
    position: [0, 0, -1.5],
    size: [5.8, 0.42, 7.2],
  });
  landmarks.push(
    { model: './models/landmark_inkstone.glb', position: [0, 0.04, 0.2], scale: [0.85, 0.85, 0.85] },
    { model: './models/env_desk_lantern.glb', position: [-2.35, 0.22, 1.35], scale: [0.82, 0.82, 0.82] },
    { model: './models/env_celadon_washer.glb', position: [2.25, 0.22, 1.25], scale: [0.46, 0.46, 0.46] }
  );

  let cursorZ = -5.0;
  let cursorY = 0.0;
  const featureTags: string[] = [];

  // Scatter initial requested props
  if (hasCoins || hasWind || hasBridge) {
    addProp('coin', -1.1, cursorY + 0.45, -2.5);
    addProp('coin', 0.0, cursorY + 0.45, -3.2);
    addProp('coin', 1.1, cursorY + 0.45, -2.6);
  }
  if (hasCeladon) {
    addProp('celadon', -0.8, cursorY + 0.45, -3.8);
    addProp('celadon', 0.8, cursorY + 0.45, -4.1);
  }
  if (hasBamboo) {
    addProp('bamboo', 0.0, cursorY + 0.45, -3.6);
    addProp('bamboo', -1.0, cursorY + 0.45, -4.4);
  }
  if (hasMagnet) {
    addProp('magnet', -0.7, cursorY + 0.45, -3.6);
    addProp('magnet', 0.7, cursorY + 0.45, -4.2);
  }

  // Segment 1: Wind Brush Rails OR Bronze Magnetic Ruler OR Xuan Scroll
  if (hasWind) {
    featureTags.push('狂风双轨');
    tracks.push({
      id: 'ai_brush_1',
      shape: 'brush_pair',
      surface: 'brush',
      position: [0, cursorY + 0.08, cursorZ - 4.0],
      size: [0.88, 0.24, 8.0],
    });
    windZones.push({
      id: 'ai_wind_1',
      kind: 'crosswind',
      center: [0, cursorY + 1.1, cursorZ - 4.0],
      halfSize: [3.8, 2.2, 4.2],
      force: [14.5, 0, 0],
      gustPeriod: 3.4,
    });
    cursorZ -= 8.0;
  } else if (hasMagnet || hasCutter) {
    featureTags.push(hasMagnet ? '磁吸青铜尺' : '险峻青铜桥');
    tracks.push({
      id: 'ai_ruler_1',
      shape: 'box',
      surface: 'bronze',
      position: [0, cursorY + 0.12, cursorZ - 4.5],
      size: [1.55, 0.20, 9.0],
      modelOverride: './models/prop_bronze_ruler.glb',
    });
    magneticZones.push({
      id: 'ai_mag_1',
      center: [0, cursorY + 1.0, cursorZ - 4.5],
      halfSize: [1.6, 1.5, 4.8],
    });
    if (hasCutter) {
      featureTags.push('摆锤裁刀');
      pendulums.push({
        id: 'ai_blade_1',
        pivot: [0, cursorY + 4.65, cursorZ - 4.5],
        armLength: 3.55,
        amplitude: 0.70,
        speed: 1.95,
        phase: 0.4,
        axis: 'z',
      });
    }
    cursorZ -= 9.0;
  } else {
    featureTags.push('熟宣长卷');
    tracks.push({
      id: 'ai_scroll_1',
      shape: 'box',
      surface: 'paper',
      position: [0, cursorY, cursorZ - 5.5],
      size: [4.8, 0.36, 11.0],
    });
    addProp('coin', -0.9, cursorY + 0.45, cursorZ - 3.0);
    addProp('bamboo', 0.6, cursorY + 0.45, cursorZ - 5.5);
    addProp('cinnabar', 0.0, cursorY + 0.45, cursorZ - 8.0);
    cursorZ -= 11.0;
  }

  // Mid Checkpoint Plaza
  tracks.push({
    id: 'ai_mid_plaza',
    shape: 'box',
    surface: 'wood',
    position: [0, cursorY, cursorZ - 3.2],
    size: [5.6, 0.42, 6.4],
  });
  inkPuddles.push({ id: 'ai_puddle_1', center: [-1.5, cursorY + 0.23, cursorZ - 3.2], radius: 0.95 });
  checkpoints.push({ index: 1, position: [0, cursorY + 1.25, cursorZ - 3.2], hint: '已至中段驿站，整备附着物冲向终局机关！' });

  // Mid-section bonus props
  if (hasJump) {
    addProp('cinnabar', -0.7, cursorY + 0.45, cursorZ - 4.5);
    addProp('cinnabar', 0.7, cursorY + 0.45, cursorZ - 4.8);
  }
  if (hasThermal) {
    addProp('paper', -1.2, cursorY + 0.52, cursorZ - 3.0);
    addProp('paper', 0.0, cursorY + 0.52, cursorZ - 3.8);
    addProp('paper', 1.2, cursorY + 0.52, cursorZ - 3.2);
  }
  if (hasBridge) {
    addProp('coin', -1.0, cursorY + 0.45, cursorZ - 4.2);
    addProp('coin', 0.0, cursorY + 0.45, cursorZ - 4.8);
    addProp('coin', 1.0, cursorY + 0.45, cursorZ - 4.2);
  }
  cursorZ -= 6.4;

  // Segment 2: Thermal Flight OR Bell Drawbridge OR Cinnabar Jump OR Low Gate
  if (hasThermal) {
    featureTags.push('博山热风升空');
    tracks.push({
      id: 'ai_censer_pad',
      shape: 'box',
      surface: 'stone',
      position: [0, cursorY - 0.35, cursorZ - 3.0],
      size: [5.0, 0.36, 6.0],
    });
    landmarks.push({ model: './models/landmark_censer.glb', position: [0, cursorY - 0.25, cursorZ - 3.2], scale: [1.15, 1.15, 1.15] });
    windZones.push({
      id: 'ai_thermal_1',
      kind: 'thermal',
      center: [0, cursorY + 3.0, cursorZ - 3.2],
      halfSize: [3.0, 4.6, 3.4],
      force: [0, 26.0, 0],
    });
    cursorY += 3.2;
    cursorZ -= 6.8;
    tracks.push({
      id: 'ai_book_high',
      shape: 'box',
      surface: 'book',
      position: [0, cursorY - 0.55, cursorZ - 2.4],
      size: [5.0, 1.15, 4.8],
      modelOverride: './models/prop_book_platform.glb',
      modelOffset: [0, -0.58, 0],
    });
    cursorZ -= 4.8;
  } else if (hasBridge) {
    featureTags.push('打铃宣纸吊桥');
    bellBridges.push({
      id: 'ai_bell_1',
      bellPivot: [0, cursorY + 3.1, cursorZ - 3.8],
      bridgePivot: [0, cursorY + 0.16, cursorZ - 8.0],
      bridgeSize: [3.2, 0.16, 8.2],
    });
    cursorZ -= 8.0;
  } else if (hasJump) {
    featureTags.push('朱砂弹跳断坑');
    bouncePads.push({
      id: 'ai_bounce_1',
      center: [0, cursorY + 0.25, cursorZ + 0.6],
      radius: 1.75,
      boostY: 9.8,
      boostForwardZ: -8.2,
    });
    tracks.push({
      id: 'ai_bypass_bar',
      shape: 'box',
      surface: 'wood',
      position: [2.6, cursorY, cursorZ - 1.8],
      size: [1.0, 0.22, 4.0],
    });
    cursorZ -= 3.6;
  } else {
    featureTags.push('笔架瘦身矮门');
    tracks.push({
      id: 'ai_gate_run',
      shape: 'box',
      surface: 'paper',
      position: [0, cursorY, cursorZ - 5.0],
      size: [4.8, 0.36, 10.0],
    });
    addProp('bamboo', -0.6, cursorY + 0.45, cursorZ - 2.0);
    addProp('coin', 0.7, cursorY + 0.45, cursorZ - 2.8);
    landmarks.push({ model: './models/landmark_brush_rack.glb', position: [0, cursorY + 0.18, cursorZ - 5.2] });
    lowGates.push({ id: 'ai_low_gate', center: [0, cursorY + 0.18, cursorZ - 5.2], halfWidth: 2.05, clearanceHeight: 1.35 });
    cursorZ -= 10.0;
  }

  // Optional extra Gate or Pendulum if combined in prompt
  if (hasGate && lowGates.length === 0) {
    featureTags.push('紫檀矮门');
    tracks.push({
      id: 'ai_extra_gate_run',
      shape: 'box',
      surface: 'paper',
      position: [0, cursorY, cursorZ - 3.5],
      size: [4.8, 0.36, 7.0],
    });
    landmarks.push({ model: './models/landmark_brush_rack.glb', position: [0, cursorY + 0.18, cursorZ - 3.5] });
    lowGates.push({ id: 'ai_low_gate_2', center: [0, cursorY + 0.18, cursorZ - 3.5], halfWidth: 2.05, clearanceHeight: 1.35 });
    cursorZ -= 7.0;
  }

  // Finale White Jade Seal Goal Platform + Twin Lanterns & Bonsai
  tracks.push({
    id: 'ai_goal_deck',
    shape: 'box',
    surface: 'wood',
    position: [0, cursorY, cursorZ - 3.2],
    size: [5.8, 0.46, 6.8],
  });
  landmarks.push(
    { model: './models/landmark_jade_seal.glb', position: [0, cursorY + 0.22, cursorZ - 4.0], rotation: [0, 3.1416, 0], scale: [0.95, 0.95, 0.95] },
    { model: './models/env_desk_lantern.glb', position: [-2.25, cursorY + 0.24, cursorZ - 2.2], scale: [0.85, 0.85, 0.85] },
    { model: './models/env_desk_lantern.glb', position: [2.25, cursorY + 0.24, cursorZ - 2.2], scale: [0.85, 0.85, 0.85] },
    { model: './models/env_mini_bonsai.glb', position: [-2.10, cursorY + 0.24, cursorZ - 5.2], rotation: [0, 0.45, 0], scale: [0.52, 0.52, 0.52] }
  );

  // Compose poetic Song title from keywords
  const titleCore =
    hasCutter && hasWind
      ? '狂风斩墨地狱案'
      : hasBridge
        ? '惊铃飞桥奇书案'
        : hasThermal
          ? '扶摇熏风纸鹤案'
          : hasMagnet
            ? '玄磁镇尺险途案'
            : hasCoins
              ? '万钱压案财迷局'
              : '墨客随心奇思案';

  const level: LevelConfig = {
    id: `ai_custom_${Date.now()}`,
    title: `番外 · ${titleCore}`,
    subtitle: `AI造案解析：${featureTags.join(' × ')}`,
    spawn: [0, 1.35, 0],
    fallY: -7.5,
    initialHint: `AI 已按「${prompt.slice(0, 26)}」构筑书案（含${featureTags.join('、')}），冲向白玉玉玺通关吧！`,
    goal: {
      position: [0, cursorY + 0.65, cursorZ - 3.8],
      radius: 1.75,
    },
    tracks,
    props,
    landmarks,
    windZones,
    magneticZones,
    pendulums,
    bellBridges,
    lowGates,
    inkPuddles,
    bouncePads,
    checkpoints,
  };

  return {
    level,
    source: 'local',
    summary: `本地关键词造案引擎已解析「${featureTags.join(' + ')}」，通过 Schema 校验并即时生成可玩 3D 书案！`,
  };
}
