import type { PropType } from '../entities/PropCatalog';

export type SurfaceType = 'wood' | 'paper' | 'bronze' | 'brush' | 'book' | 'stone' | 'bridge';

export interface TrackSegmentSpec {
  id: string;
  shape: 'box' | 'brush_pair';
  surface: SurfaceType;
  position: [number, number, number];
  size: [number, number, number]; // [width, height, length] (for brush_pair: [railSpacing, radius, length])
  rotation?: [number, number, number];
  modelOverride?: string;
  modelOffset?: [number, number, number];
  modelRotation?: [number, number, number];
  modelScale?: [number, number, number];
  hasSideRails?: boolean;
  friction?: number;
}

export interface PropSpawnSpec {
  id: string;
  type: PropType;
  position: [number, number, number];
}

export interface LandmarkDecorSpec {
  model: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

export interface WindZoneSpec {
  id: string;
  kind: 'crosswind' | 'thermal';
  center: [number, number, number];
  halfSize: [number, number, number];
  force: [number, number, number];
  gustPeriod?: number;
}

export interface MagneticZoneSpec {
  id: string;
  center: [number, number, number];
  halfSize: [number, number, number];
}

export interface PendulumSpec {
  id: string;
  pivot: [number, number, number];
  armLength: number;
  amplitude: number;
  speed: number;
  phase: number;
  axis?: 'z' | 'x';
}

export interface BellBridgeSpec {
  id: string;
  bellPivot: [number, number, number];
  bridgePivot: [number, number, number];
  bridgeSize: [number, number, number];
}

export interface LowGateSpec {
  id: string;
  center: [number, number, number];
  halfWidth: number;
  clearanceHeight: number;
}

export interface InkPuddleSpec {
  id: string;
  center: [number, number, number];
  radius: number;
}

export interface BouncePadSpec {
  id: string;
  center: [number, number, number];
  radius: number;
  boostY: number;
  boostForwardZ: number;
}

export interface CheckpointSpec {
  index: number;
  position: [number, number, number];
  hint?: string;
}

export interface LevelConfig {
  id: string;
  title: string;
  subtitle: string;
  themeColor?: string;
  spawn: [number, number, number];
  fallY: number;
  goal: {
    position: [number, number, number];
    radius: number;
  };
  tracks: TrackSegmentSpec[];
  props: PropSpawnSpec[];
  landmarks: LandmarkDecorSpec[];
  windZones?: WindZoneSpec[];
  magneticZones?: MagneticZoneSpec[];
  pendulums?: PendulumSpec[];
  bellBridges?: BellBridgeSpec[];
  lowGates?: LowGateSpec[];
  inkPuddles?: InkPuddleSpec[];
  bouncePads?: BouncePadSpec[];
  checkpoints?: CheckpointSpec[];
  initialHint?: string;
}

const VALID_PROPS = new Set<string>(['coin', 'cinnabar', 'paper', 'bamboo', 'celadon', 'magnet']);
const VALID_SURFACES = new Set<string>(['wood', 'paper', 'bronze', 'brush', 'book', 'stone', 'bridge']);

function isVec3(v: unknown): v is [number, number, number] {
  return Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
}

/** Strict runtime validator for both authored JSON levels and AI-generated custom levels */
export function validateLevelConfig(raw: unknown): { ok: true; data: LevelConfig } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: '关卡配置不是合法 JSON 对象' };
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.title !== 'string') {
    return { ok: false, error: '缺少关卡 id 或 title 字段' };
  }
  if (!isVec3(obj.spawn)) return { ok: false, error: 'spawn 坐标必须为 [x,y,z] 数字三元组' };
  if (!obj.goal || typeof obj.goal !== 'object' || !isVec3((obj.goal as Record<string, unknown>).position)) {
    return { ok: false, error: 'goal.position 坐标非法' };
  }
  if (!Array.isArray(obj.tracks) || obj.tracks.length === 0) {
    return { ok: false, error: 'tracks 至少需要 1 段可通行赛道' };
  }
  for (const t of obj.tracks) {
    if (!t || typeof t !== 'object') return { ok: false, error: '存在无效赛道段' };
    const tr = t as Record<string, unknown>;
    if (!VALID_SURFACES.has(String(tr.surface))) return { ok: false, error: `未知赛道材质: ${tr.surface}` };
    if (!isVec3(tr.position) || !isVec3(tr.size)) return { ok: false, error: '赛道段坐标或尺寸格式错误' };
  }
  if (!Array.isArray(obj.props)) return { ok: false, error: 'props 必须为数组' };
  for (const p of obj.props) {
    if (!p || typeof p !== 'object') return { ok: false, error: '存在无效小物配置' };
    const pr = p as Record<string, unknown>;
    if (!VALID_PROPS.has(String(pr.type)) || !isVec3(pr.position)) {
      return { ok: false, error: `无效文房小物类型或坐标: ${pr.type}` };
    }
  }
  return { ok: true, data: raw as LevelConfig };
}
