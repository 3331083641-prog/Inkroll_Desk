import type { PropType } from '../entities/PropCatalog';

export type SurfaceType = 'wood' | 'paper' | 'bronze' | 'brush' | 'book' | 'stone' | 'bridge';

export type AtmospherePreset =
  | 'song_noon'
  | 'incense_pavilion'
  | 'moonlit_lantern'
  | 'misty_rain'
  | 'autumn_bamboo'
  | 'snow_plum'
  | 'imperial_gold'
  | 'celestial_observatory'
  | 'cinnabar_dream';

export type EnvironmentTheme =
  | 'morning_study'
  | 'incense_pavilion'
  | 'midnight_lantern'
  | 'celadon_water_court'
  | 'autumn_bamboo_canyon'
  | 'snow_plum_loft'
  | 'imperial_clockwork'
  | 'celestial_observatory';

export interface LevelStageMarkerSpec {
  obstacleId: string;
  stageIndex: number;
  name: string;
  position: [number, number, number];
  radius?: number;
  hint?: string;
}

export interface LevelAtmosphereSpec {
  preset: AtmospherePreset;
  skyColor: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  deskTint: string;
  ambientTint: string;
  label: string;
}

export const PROCEDURAL_ARCHETYPES = [
  'sword',
  'lantern',
  'teacup',
  'teapot',
  'plum_branch',
  'lotus',
  'bamboo_grove',
  'chess_piece',
  'abacus',
  'guqin',
  'folding_fan',
  'windmill',
  'bagua_disc',
  'gold_ingot',
  'jade_pendant',
  'pastry_cake',
  'cheese_wheel',
  'candied_haw',
  'ice_crystal',
  'pagoda',
  'pavilion',
  'arch_gate',
  'taihu_rock',
  'koi_fish',
  'scroll_painting',
  'book_tower',
  'war_drum',
  'bronze_ding',
  'cloud_totem',
  'star_orb',
  'bonsai_pine',
  'generic_curio',
] as const;

export type ProceduralArchetype = (typeof PROCEDURAL_ARCHETYPES)[number];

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

export interface CustomPropSpawnSpec {
  id: string;
  name: string;
  archetype: ProceduralArchetype;
  primaryColor: string;
  accentColor: string;
  position: [number, number, number];
  scale?: number;
  basePhysicsType: PropType;
}

export interface LandmarkDecorSpec {
  model: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

export interface CustomDecorSpec {
  id: string;
  name: string;
  archetype: ProceduralArchetype;
  primaryColor: string;
  accentColor: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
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
  /** Optional extra hanging bronze bells for Multi-Bell Resonance Puzzles (all bells must ring to lower the bridge) */
  extraBellPivots?: [number, number, number][];
  bridgePivot: [number, number, number];
  bridgeSize: [number, number, number];
  /** Optional bridge span axis ('z' default, 'x' for lateral chasm bridges) */
  bridgeAxis?: 'z' | 'x';
}

export interface PressurePlateSpec {
  id: string;
  /** Center on walkable floor surface [x, floorTopY, z] */
  position: [number, number, number];
  /** Capture radius on deck (default 1.35m, visual plate ~2.6m) */
  radius?: number;
  /** Required total mass factor (base ball = 4.0, +2.6/coin, +1.8/magnet, +1.1/cinnabar; puzzleBlock = 12.0). Set <= 4.0 with timedSec for a Timed Speed-Gate pad! */
  requiredMass: number;
  /** Default true: stays activated once triggered. Set false for hold-to-open or timedSec window. */
  latch?: boolean;
  /** Optional timed open duration in seconds (for Timed Speed-Gate / Celadon sprint puzzles) */
  timedSec?: number;
  targetType: 'gate' | 'bridge' | 'lift';
  /** Closed center for 'gate'; final deployed walkable center for 'bridge'; resting base top center for 'lift' */
  targetPos: [number, number, number];
  /** [width, height, length] */
  targetSize: [number, number, number];
  /** Optional Euler rotation [rx, ry, rz] */
  targetRot?: [number, number, number];
  /** Optional vertical lift travel for targetType === 'lift' (default 2.8m) */
  liftTravelY?: number;
  hint?: string;
}

export interface PuzzleBlockSpec {
  id: string;
  /** Center of the pushable cube [x, floorTopY + size*0.5, z] */
  spawn: [number, number, number];
  /** Cube side length in meters (default 0.96, matching mech_puzzle_block.glb) */
  size?: number;
  /** Floor socket surface center [x, floorTopY, z] */
  socketPos: [number, number, number];
  /** Snap-lock radius around socketPos (default 0.95m) */
  socketRadius?: number;
  /** Linked mechanism activated when cube locks into socket ('none' if only used on a pressurePlate) */
  targetType: 'gate' | 'bridge' | 'none';
  targetPos: [number, number, number];
  targetSize: [number, number, number];
  targetRot?: [number, number, number];
  hint?: string;
}

export interface TurntableSpec {
  id: string;
  /** Top walkable surface center [x, topY, z] (matches mech_turntable_bagua.glb top deck at Y=0) */
  center: [number, number, number];
  /** Outer disc radius in meters (authored GLB R = 2.6m, scales cleanly to any radius) */
  radius: number;
  /** Disc thickness in meters (default 0.28m) */
  height?: number;
  /** Angular speed magnitude in rad/s (recommended 0.55 ~ 1.35) */
  speed: number;
  /** Rotation direction viewed from above (default true = clockwise) */
  clockwise?: boolean;
}

export interface SwitchSpec {
  id: string;
  /** Base of the dragon-head bronze valve pillar on deck surface [x, floorTopY, z] (matches mech_wind_valve.glb base Y=0) */
  position: [number, number, number];
  triggerBy: 'any' | 'projectile' | 'bump';
  action: 'reverse_wind' | 'disable_wind' | 'pause_piston' | 'open_gate' | 'extend_bridge' | 'reverse_conveyor';
  /** Target windZone, piston, or conveyor id */
  targetId?: string;
  /** Optional multiple target windZone/piston/conveyor ids controlled by one switch */
  targetIds?: string[];
  /** Required for 'open_gate' or 'extend_bridge' */
  targetPos?: [number, number, number];
  targetSize?: [number, number, number];
  targetRot?: [number, number, number];
  /** Optional active duration in seconds (omit or <= 0 for permanent activation/toggle) */
  durationSec?: number;
  hint?: string;
}

// ============================================================================
// V6 10 BRAND-NEW INTERACTIVE PHYSICS & PUZZLE MECHANISM SPECS
// ============================================================================

export type ConveyorStyle = 'silk_scroll' | 'bamboo_roller' | 'bronze_chain' | 'star_stream';

export interface ConveyorBeltSpec {
  id: string;
  /** Center of conveyor box [x, centerY, z] */
  position: [number, number, number];
  /** [width, height, length] */
  size: [number, number, number];
  rotation?: [number, number, number];
  /** World-space surface belt velocity [vx, vy, vz] (m/s) */
  velocity: [number, number, number];
  reversibleBySwitch?: boolean;
  style?: ConveyorStyle;
  obstacleId?: string;
}

export type CrumbleTileStyle = 'xuan_paper' | 'cracked_celadon' | 'frost_glass' | 'bamboo_slat';

export interface CrumbleTileSpec {
  id: string;
  /** Center of fragile tile box [x, centerY, z] */
  position: [number, number, number];
  /** [width, height, length] */
  size: [number, number, number];
  rotation?: [number, number, number];
  /** Seconds after contact before tile drops out (default 0.65s) */
  delaySec?: number;
  /** Seconds after dropping before tile reforms cleanly (default 3.8s) */
  respawnSec?: number;
  style?: CrumbleTileStyle;
  obstacleId?: string;
}

export type BumperStyle = 'bronze_drum' | 'jade_lotus' | 'lantern_post' | 'star_orb';

export interface BumperSpec {
  id: string;
  /** Base center on deck [x, floorTopY, z] */
  position: [number, number, number];
  /** Cylinder radius (default 0.65m) */
  radius?: number;
  /** Bumper column height (default 0.95m) */
  height?: number;
  /** Outward radial impulse kick magnitude (default 14.5) */
  impulse?: number;
  style?: BumperStyle;
  obstacleId?: string;
}

export interface PortalPairSpec {
  id: string;
  /** Entry portal base/center [x, floorTopY, z] */
  entryPos: [number, number, number];
  /** Exit portal base/center [x, floorTopY, z] */
  exitPos: [number, number, number];
  /** Capture radius around portal aperture (default 1.05m) */
  radius?: number;
  /** Exit launch direction vector [dx, dy, dz] */
  exitDir?: [number, number, number];
  /** Minimum exit speed along exitDir (default 6.5 m/s) */
  exitSpeed?: number;
  /** If true, rolling into exitPos also teleports back to entryPos */
  bidirectional?: boolean;
  colorHex?: string;
  hint?: string;
  obstacleId?: string;
}

export interface SequenceLockNodeSpec {
  id: string;
  /** Node pad center on deck [x, floorTopY, z] */
  position: [number, number, number];
  label: string;
  colorHex?: string;
}

export interface SequenceLockSpec {
  id: string;
  /** Ordered sequence of medallions (must touch 0 -> 1 -> ... -> N-1 in exact order!) */
  nodes: SequenceLockNodeSpec[];
  /** Trigger radius around each node (default 1.15m) */
  triggerRadius?: number;
  targetType: 'gate' | 'bridge';
  targetPos: [number, number, number];
  targetSize: [number, number, number];
  targetRot?: [number, number, number];
  hint?: string;
  obstacleId?: string;
}

export type SurfaceZoneKind = 'ice' | 'ink_mire' | 'accel_strip' | 'low_gravity';

export interface SurfaceZoneSpec {
  id: string;
  kind: SurfaceZoneKind;
  center: [number, number, number];
  halfSize: [number, number, number];
  /** Direction vector for 'accel_strip' */
  direction?: [number, number, number];
  /** Effect strength multiplier (default varies by kind) */
  strength?: number;
  label?: string;
  obstacleId?: string;
}

export type TiltingBridgeStyle = 'huali_cam' | 'celadon_slab' | 'bamboo_wave' | 'star_plank';

export interface TiltingBridgeSpec {
  id: string;
  pivot: [number, number, number];
  size: [number, number, number];
  axis?: 'x' | 'z';
  /** Maximum sinusoidal tilt angle in radians (default 0.24) */
  maxAngle?: number;
  /** Angular frequency in rad/s (default 1.35) */
  speed?: number;
  phase?: number;
  style?: TiltingBridgeStyle;
  obstacleId?: string;
}

export type PushWallStyle = 'book_press' | 'bronze_ram' | 'jade_slider' | 'bamboo_gate';

export interface PushWallSpec {
  id: string;
  /** Rest center of sliding ram [x, centerY, z] */
  basePos: [number, number, number];
  size: [number, number, number];
  axis?: 'x' | 'z';
  /** Sinusoidal travel half-amplitude in meters */
  travel: number;
  speed?: number;
  phase?: number;
  style?: PushWallStyle;
  obstacleId?: string;
}

export type VortexPolarity = 'attract' | 'repel' | 'magnet_invert';

export interface VortexWellSpec {
  id: string;
  center: [number, number, number];
  radius: number;
  /** Radial pull/push acceleration force strength (default 14.0) */
  strength?: number;
  polarity?: VortexPolarity;
  affectsOnlyMagnetic?: boolean;
  obstacleId?: string;
}

export interface CounterweightPairSpec {
  id: string;
  /** Resting top surface center of counterweight platform A [x, topY, z] */
  platformA: [number, number, number];
  /** Resting top surface center of linked platform B [x, topY, z] */
  platformB: [number, number, number];
  sizeA: [number, number, number];
  sizeB: [number, number, number];
  /** Vertical displacement magnitude (A descends by travelY, B ascends by travelY) */
  travelY: number;
  /** Mass needed on platformA (base ball=4.0, coin=+2.6, block=12.0) to counterbalance */
  requiredDeltaMass: number;
  /** If true, once a puzzleBlock rests on A, the pulley stays permanently latched */
  latchOnBlock?: boolean;
  hint?: string;
  obstacleId?: string;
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

export interface SweeperSpec {
  id: string;
  pivot: [number, number, number];
  armLength: number;
  armCount?: 2 | 4;
  speed: number;
  phase?: number;
  axis?: 'y' | 'z';
}

export interface SeesawSpec {
  id: string;
  pivot: [number, number, number];
  size: [number, number, number]; // [width, height, length]
  maxTiltRad: number;
  axis?: 'x' | 'z';
  period?: number;
  phase?: number;
}

export interface ShuttleSpec {
  id: string;
  start: [number, number, number];
  end: [number, number, number];
  size: [number, number, number]; // [width, height, length]
  speed: number;
  pauseSec?: number;
  phase?: number;
}

export interface PistonSpec {
  id: string;
  base: [number, number, number];
  size: [number, number, number]; // [width, height, length]
  travelY: number;
  speed: number;
  phase?: number;
  mode: 'lift' | 'crusher';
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
  environmentTheme?: EnvironmentTheme;
  atmosphere?: LevelAtmosphereSpec;
  stages?: LevelStageMarkerSpec[];
  spawn: [number, number, number];
  fallY: number;
  goal: {
    position: [number, number, number];
    radius: number;
  };
  tracks: TrackSegmentSpec[];
  props: PropSpawnSpec[];
  customProps?: CustomPropSpawnSpec[];
  landmarks: LandmarkDecorSpec[];
  customDecor?: CustomDecorSpec[];
  windZones?: WindZoneSpec[];
  magneticZones?: MagneticZoneSpec[];
  pendulums?: PendulumSpec[];
  bellBridges?: BellBridgeSpec[];
  lowGates?: LowGateSpec[];
  inkPuddles?: InkPuddleSpec[];
  bouncePads?: BouncePadSpec[];
  sweepers?: SweeperSpec[];
  seesaws?: SeesawSpec[];
  shuttles?: ShuttleSpec[];
  pistons?: PistonSpec[];
  pressurePlates?: PressurePlateSpec[];
  puzzleBlocks?: PuzzleBlockSpec[];
  turntables?: TurntableSpec[];
  switches?: SwitchSpec[];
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
  checkpoints?: CheckpointSpec[];
  initialHint?: string;
}

export const DEFAULT_ATMOSPHERES: Record<AtmospherePreset, LevelAtmosphereSpec> = {
  song_noon: {
    preset: 'song_noon',
    skyColor: '#3a281c',
    fogColor: '#3a281c',
    fogDensity: 0.0048,
    sunColor: '#fff1d4',
    sunIntensity: 2.85,
    deskTint: '#c9a88e',
    ambientTint: '#d4e6ea',
    label: '晨曦书房 · 宣窗斜阳',
  },
  incense_pavilion: {
    preset: 'incense_pavilion',
    skyColor: '#3e2918',
    fogColor: '#4c321d',
    fogDensity: 0.0058,
    sunColor: '#ffda98',
    sunIntensity: 2.65,
    deskTint: '#bf956a',
    ambientTint: '#f2d3a8',
    label: '博山熏阁 · 沉香琥珀',
  },
  moonlit_lantern: {
    preset: 'moonlit_lantern',
    skyColor: '#131a2c',
    fogColor: '#182138',
    fogDensity: 0.0064,
    sunColor: '#b9d4ff',
    sunIntensity: 1.95,
    deskTint: '#8e849c',
    ambientTint: '#ffb978',
    label: '烛影夜廊 · 宫灯红映',
  },
  misty_rain: {
    preset: 'misty_rain',
    skyColor: '#213538',
    fogColor: '#2b4448',
    fogDensity: 0.0068,
    sunColor: '#d9f2ec',
    sunIntensity: 2.25,
    deskTint: '#9db8b2',
    ambientTint: '#b4dcd6',
    label: '汝窑水榭 · 天青烟雨',
  },
  autumn_bamboo: {
    preset: 'autumn_bamboo',
    skyColor: '#382018',
    fogColor: '#4a291d',
    fogDensity: 0.0056,
    sunColor: '#ffc999',
    sunIntensity: 2.75,
    deskTint: '#be8a68',
    ambientTint: '#f5be95',
    label: '霜枫竹涧 · 丹霞秋林',
  },
  imperial_gold: {
    preset: 'imperial_gold',
    skyColor: '#322011',
    fogColor: '#402916',
    fogDensity: 0.0052,
    sunColor: '#ffe099',
    sunIntensity: 3.05,
    deskTint: '#d6ab74',
    ambientTint: '#ffe8b8',
    label: '典籍机枢 · 御府鎏金',
  },
  snow_plum: {
    preset: 'snow_plum',
    skyColor: '#253042',
    fogColor: '#334157',
    fogDensity: 0.0066,
    sunColor: '#eef5ff',
    sunIntensity: 2.45,
    deskTint: '#bcc8d8',
    ambientTint: '#dce8f6',
    label: '凌雪寒梅 · 素霜冰砚',
  },
  celestial_observatory: {
    preset: 'celestial_observatory',
    skyColor: '#121029',
    fogColor: '#1b163b',
    fogDensity: 0.0050,
    sunColor: '#e8d8ff',
    sunIntensity: 2.35,
    deskTint: '#968bc2',
    ambientTint: '#c8b4ff',
    label: '九霄观星 · 紫微星轨',
  },
  cinnabar_dream: {
    preset: 'cinnabar_dream',
    skyColor: '#38191c',
    fogColor: '#4a2024',
    fogDensity: 0.0064,
    sunColor: '#ffd4b8',
    sunIntensity: 2.65,
    deskTint: '#cf9584',
    ambientTint: '#ffbfa8',
    label: '朱砂幻梦 · 丹霞绯案',
  },
};

export const THEME_TO_ATMOSPHERE: Record<EnvironmentTheme, AtmospherePreset> = {
  morning_study: 'song_noon',
  incense_pavilion: 'incense_pavilion',
  midnight_lantern: 'moonlit_lantern',
  celadon_water_court: 'misty_rain',
  autumn_bamboo_canyon: 'autumn_bamboo',
  snow_plum_loft: 'snow_plum',
  imperial_clockwork: 'imperial_gold',
  celestial_observatory: 'celestial_observatory',
};

const VALID_PROPS = new Set<string>(['coin', 'cinnabar', 'paper', 'bamboo', 'celadon', 'magnet']);
const VALID_SURFACES = new Set<string>(['wood', 'paper', 'bronze', 'brush', 'book', 'stone', 'bridge']);
const VALID_ARCHETYPES = new Set<string>(PROCEDURAL_ARCHETYPES);
const VALID_ATMOSPHERES = new Set<string>(Object.keys(DEFAULT_ATMOSPHERES));
const VALID_ENV_THEMES = new Set<string>(Object.keys(THEME_TO_ATMOSPHERE));

function isVec3(v: unknown): v is [number, number, number] {
  return Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isSafeColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.trim());
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeAtmosphere(raw: unknown): LevelAtmosphereSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const a = raw as Record<string, unknown>;
  const presetKey: AtmospherePreset = VALID_ATMOSPHERES.has(String(a.preset))
    ? (a.preset as AtmospherePreset)
    : 'song_noon';
  const base = DEFAULT_ATMOSPHERES[presetKey];
  return {
    preset: presetKey,
    skyColor: isSafeColor(a.skyColor) ? a.skyColor.trim() : base.skyColor,
    fogColor: isSafeColor(a.fogColor) ? a.fogColor.trim() : base.fogColor,
    fogDensity: isFiniteNum(a.fogDensity) ? clamp(a.fogDensity, 0.001, 0.03) : base.fogDensity,
    sunColor: isSafeColor(a.sunColor) ? a.sunColor.trim() : base.sunColor,
    sunIntensity: isFiniteNum(a.sunIntensity) ? clamp(a.sunIntensity, 0.5, 5.0) : base.sunIntensity,
    deskTint: isSafeColor(a.deskTint) ? a.deskTint.trim() : base.deskTint,
    ambientTint: isSafeColor(a.ambientTint) ? a.ambientTint.trim() : base.ambientTint,
    label: typeof a.label === 'string' && a.label.trim() ? a.label.trim().slice(0, 32) : base.label,
  };
}

function normalizeSweepers(raw: unknown): SweeperSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: SweeperSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] as Record<string, unknown> | null;
    if (!s || typeof s !== 'object' || !isVec3(s.pivot) || !isFiniteNum(s.armLength) || !isFiniteNum(s.speed)) {
      continue;
    }
    out.push({
      id: typeof s.id === 'string' && s.id ? s.id : `sweeper_${i + 1}`,
      pivot: s.pivot,
      armLength: clamp(s.armLength, 0.8, 7.5),
      armCount: s.armCount === 2 ? 2 : 4,
      speed: clamp(s.speed, -4.5, 4.5),
      phase: isFiniteNum(s.phase) ? s.phase : 0,
      axis: s.axis === 'z' ? 'z' : 'y',
    });
  }
  return out;
}

function normalizeSeesaws(raw: unknown): SeesawSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: SeesawSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] as Record<string, unknown> | null;
    if (!s || typeof s !== 'object' || !isVec3(s.pivot) || !isVec3(s.size)) continue;
    if (s.size[0] <= 0 || s.size[1] <= 0 || s.size[2] <= 0) continue;
    out.push({
      id: typeof s.id === 'string' && s.id ? s.id : `seesaw_${i + 1}`,
      pivot: s.pivot,
      size: s.size,
      maxTiltRad: isFiniteNum(s.maxTiltRad) ? clamp(Math.abs(s.maxTiltRad), 0.06, 0.42) : 0.22,
      axis: s.axis === 'z' ? 'z' : 'x',
      period: isFiniteNum(s.period) ? clamp(s.period, 1.5, 16) : 5.0,
      phase: isFiniteNum(s.phase) ? s.phase : 0,
    });
  }
  return out;
}

function normalizeShuttles(raw: unknown): ShuttleSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: ShuttleSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] as Record<string, unknown> | null;
    if (!s || typeof s !== 'object' || !isVec3(s.start) || !isVec3(s.end) || !isVec3(s.size)) continue;
    if (s.size[0] <= 0 || s.size[1] <= 0 || s.size[2] <= 0) continue;
    out.push({
      id: typeof s.id === 'string' && s.id ? s.id : `shuttle_${i + 1}`,
      start: s.start,
      end: s.end,
      size: s.size,
      speed: isFiniteNum(s.speed) ? clamp(Math.abs(s.speed), 0.4, 8.0) : 2.4,
      pauseSec: isFiniteNum(s.pauseSec) ? clamp(s.pauseSec, 0, 5.0) : 1.0,
      phase: isFiniteNum(s.phase) ? s.phase : 0,
    });
  }
  return out;
}

function normalizePistons(raw: unknown): PistonSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: PistonSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i] as Record<string, unknown> | null;
    if (!p || typeof p !== 'object' || !isVec3(p.base) || !isVec3(p.size)) continue;
    if (p.size[0] <= 0 || p.size[1] <= 0 || p.size[2] <= 0) continue;
    out.push({
      id: typeof p.id === 'string' && p.id ? p.id : `piston_${i + 1}`,
      base: p.base,
      size: p.size,
      travelY: isFiniteNum(p.travelY) ? clamp(p.travelY, -8.0, 8.0) : 2.4,
      speed: isFiniteNum(p.speed) ? clamp(Math.abs(p.speed), 0.3, 5.0) : 1.4,
      phase: isFiniteNum(p.phase) ? p.phase : 0,
      mode: p.mode === 'crusher' ? 'crusher' : 'lift',
    });
  }
  return out;
}

function normalizePressurePlates(raw: unknown): PressurePlateSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: PressurePlateSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i] as Record<string, unknown> | null;
    if (!p || typeof p !== 'object' || !isVec3(p.position) || !isVec3(p.targetPos) || !isVec3(p.targetSize)) {
      continue;
    }
    if (p.targetSize[0] <= 0 || p.targetSize[1] <= 0 || p.targetSize[2] <= 0) continue;
    const tType =
      p.targetType === 'bridge' || p.targetType === 'lift' || p.targetType === 'gate'
        ? p.targetType
        : 'gate';
    out.push({
      id: typeof p.id === 'string' && p.id ? p.id : `plate_${i + 1}`,
      position: p.position,
      radius: isFiniteNum(p.radius) ? clamp(p.radius, 0.75, 3.2) : 1.35,
      requiredMass: isFiniteNum(p.requiredMass) ? clamp(p.requiredMass, 1.0, 24.0) : 6.4,
      latch: typeof p.latch === 'boolean' ? p.latch : true,
      timedSec: isFiniteNum(p.timedSec) && p.timedSec > 0 ? clamp(p.timedSec, 1.5, 45.0) : undefined,
      targetType: tType,
      targetPos: p.targetPos,
      targetSize: p.targetSize,
      targetRot: isVec3(p.targetRot) ? p.targetRot : undefined,
      liftTravelY: isFiniteNum(p.liftTravelY) ? clamp(p.liftTravelY, -8.0, 8.0) : undefined,
      hint: typeof p.hint === 'string' && p.hint.trim() ? p.hint.trim() : undefined,
    });
  }
  return out;
}

function normalizePuzzleBlocks(raw: unknown): PuzzleBlockSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: PuzzleBlockSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const b = raw[i] as Record<string, unknown> | null;
    if (!b || typeof b !== 'object' || !isVec3(b.spawn) || !isVec3(b.socketPos)) continue;
    const tType =
      b.targetType === 'gate' || b.targetType === 'bridge' || b.targetType === 'none'
        ? b.targetType
        : 'bridge';
    const targetPos: [number, number, number] = isVec3(b.targetPos) ? b.targetPos : b.socketPos;
    const targetSize: [number, number, number] = isVec3(b.targetSize) ? b.targetSize : [3.2, 0.36, 4.0];
    if (targetSize[0] <= 0 || targetSize[1] <= 0 || targetSize[2] <= 0) continue;
    out.push({
      id: typeof b.id === 'string' && b.id ? b.id : `pblock_${i + 1}`,
      spawn: b.spawn,
      size: isFiniteNum(b.size) ? clamp(b.size, 0.65, 1.45) : 0.96,
      socketPos: b.socketPos,
      socketRadius: isFiniteNum(b.socketRadius) ? clamp(b.socketRadius, 0.55, 2.2) : 0.95,
      targetType: tType,
      targetPos,
      targetSize,
      targetRot: isVec3(b.targetRot) ? b.targetRot : undefined,
      hint: typeof b.hint === 'string' && b.hint.trim() ? b.hint.trim() : undefined,
    });
  }
  return out;
}

function normalizeTurntables(raw: unknown): TurntableSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: TurntableSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i] as Record<string, unknown> | null;
    if (!t || typeof t !== 'object' || !isVec3(t.center) || !isFiniteNum(t.radius) || !isFiniteNum(t.speed)) {
      continue;
    }
    out.push({
      id: typeof t.id === 'string' && t.id ? t.id : `turntable_${i + 1}`,
      center: t.center,
      radius: clamp(t.radius, 1.4, 6.0),
      height: isFiniteNum(t.height) ? clamp(t.height, 0.16, 0.8) : 0.28,
      speed: clamp(Math.abs(t.speed), 0.15, 3.2),
      clockwise: typeof t.clockwise === 'boolean' ? t.clockwise : t.speed >= 0,
    });
  }
  return out;
}

function normalizeSwitches(raw: unknown): SwitchSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const VALID_TRIG = new Set(['any', 'projectile', 'bump']);
  const VALID_ACT = new Set([
    'reverse_wind',
    'disable_wind',
    'pause_piston',
    'open_gate',
    'extend_bridge',
    'reverse_conveyor',
  ]);
  const out: SwitchSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] as Record<string, unknown> | null;
    if (!s || typeof s !== 'object' || !isVec3(s.position)) continue;
    const triggerBy = VALID_TRIG.has(String(s.triggerBy))
      ? (s.triggerBy as SwitchSpec['triggerBy'])
      : 'any';
    const action = VALID_ACT.has(String(s.action))
      ? (s.action as SwitchSpec['action'])
      : 'open_gate';
    const targetIds = Array.isArray(s.targetIds)
      ? s.targetIds.filter((v): v is string => typeof v === 'string' && v.length > 0)
      : undefined;
    out.push({
      id: typeof s.id === 'string' && s.id ? s.id : `switch_${i + 1}`,
      position: s.position,
      triggerBy,
      action,
      targetId: typeof s.targetId === 'string' && s.targetId ? s.targetId : undefined,
      targetIds: targetIds && targetIds.length > 0 ? targetIds : undefined,
      targetPos: isVec3(s.targetPos) ? s.targetPos : undefined,
      targetSize: isVec3(s.targetSize) ? s.targetSize : undefined,
      targetRot: isVec3(s.targetRot) ? s.targetRot : undefined,
      durationSec: isFiniteNum(s.durationSec) && s.durationSec > 0 ? clamp(s.durationSec, 1.5, 45.0) : undefined,
      hint: typeof s.hint === 'string' && s.hint.trim() ? s.hint.trim() : undefined,
    });
  }
  return out;
}

function normalizeStages(raw: unknown): LevelStageMarkerSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: LevelStageMarkerSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] as Record<string, unknown> | null;
    if (!s || typeof s !== 'object' || !isVec3(s.position)) continue;
    out.push({
      obstacleId: typeof s.obstacleId === 'string' && s.obstacleId ? s.obstacleId : `OBS_${String(i + 1).padStart(3, '0')}`,
      stageIndex: isFiniteNum(s.stageIndex) ? Math.max(1, Math.round(s.stageIndex)) : i + 1,
      name: typeof s.name === 'string' && s.name.trim() ? s.name.trim() : `机枢 ${i + 1}`,
      position: s.position,
      radius: isFiniteNum(s.radius) ? clamp(s.radius, 1.5, 16.0) : 5.0,
      hint: typeof s.hint === 'string' && s.hint.trim() ? s.hint.trim() : undefined,
    });
  }
  return out;
}

function normalizeConveyors(raw: unknown): ConveyorBeltSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const STYLES = new Set(['silk_scroll', 'bamboo_roller', 'bronze_chain', 'star_stream']);
  const out: ConveyorBeltSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i] as Record<string, unknown> | null;
    if (!c || typeof c !== 'object' || !isVec3(c.position) || !isVec3(c.size) || !isVec3(c.velocity)) continue;
    if (c.size[0] <= 0 || c.size[1] <= 0 || c.size[2] <= 0) continue;
    out.push({
      id: typeof c.id === 'string' && c.id ? c.id : `conveyor_${i + 1}`,
      position: c.position,
      size: c.size,
      rotation: isVec3(c.rotation) ? c.rotation : undefined,
      velocity: c.velocity,
      reversibleBySwitch: typeof c.reversibleBySwitch === 'boolean' ? c.reversibleBySwitch : true,
      style: STYLES.has(String(c.style)) ? (c.style as ConveyorStyle) : 'silk_scroll',
      obstacleId: typeof c.obstacleId === 'string' ? c.obstacleId : undefined,
    });
  }
  return out;
}

function normalizeCrumbleTiles(raw: unknown): CrumbleTileSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const STYLES = new Set(['xuan_paper', 'cracked_celadon', 'frost_glass', 'bamboo_slat']);
  const out: CrumbleTileSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i] as Record<string, unknown> | null;
    if (!t || typeof t !== 'object' || !isVec3(t.position) || !isVec3(t.size)) continue;
    if (t.size[0] <= 0 || t.size[1] <= 0 || t.size[2] <= 0) continue;
    out.push({
      id: typeof t.id === 'string' && t.id ? t.id : `crumble_${i + 1}`,
      position: t.position,
      size: t.size,
      rotation: isVec3(t.rotation) ? t.rotation : undefined,
      delaySec: isFiniteNum(t.delaySec) ? clamp(t.delaySec, 0.25, 4.0) : 0.68,
      respawnSec: isFiniteNum(t.respawnSec) ? clamp(t.respawnSec, 1.2, 12.0) : 3.6,
      style: STYLES.has(String(t.style)) ? (t.style as CrumbleTileStyle) : 'xuan_paper',
      obstacleId: typeof t.obstacleId === 'string' ? t.obstacleId : undefined,
    });
  }
  return out;
}

function normalizeBumpers(raw: unknown): BumperSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const STYLES = new Set(['bronze_drum', 'jade_lotus', 'lantern_post', 'star_orb']);
  const out: BumperSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const b = raw[i] as Record<string, unknown> | null;
    if (!b || typeof b !== 'object' || !isVec3(b.position)) continue;
    out.push({
      id: typeof b.id === 'string' && b.id ? b.id : `bumper_${i + 1}`,
      position: b.position,
      radius: isFiniteNum(b.radius) ? clamp(b.radius, 0.35, 1.8) : 0.65,
      height: isFiniteNum(b.height) ? clamp(b.height, 0.45, 2.2) : 0.95,
      impulse: isFiniteNum(b.impulse) ? clamp(b.impulse, 4.0, 32.0) : 14.5,
      style: STYLES.has(String(b.style)) ? (b.style as BumperStyle) : 'bronze_drum',
      obstacleId: typeof b.obstacleId === 'string' ? b.obstacleId : undefined,
    });
  }
  return out;
}

function normalizePortals(raw: unknown): PortalPairSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: PortalPairSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i] as Record<string, unknown> | null;
    if (!p || typeof p !== 'object' || !isVec3(p.entryPos) || !isVec3(p.exitPos)) continue;
    out.push({
      id: typeof p.id === 'string' && p.id ? p.id : `portal_${i + 1}`,
      entryPos: p.entryPos,
      exitPos: p.exitPos,
      radius: isFiniteNum(p.radius) ? clamp(p.radius, 0.65, 2.4) : 1.05,
      exitDir: isVec3(p.exitDir) ? p.exitDir : [0, 0, -1],
      exitSpeed: isFiniteNum(p.exitSpeed) ? clamp(p.exitSpeed, 1.5, 18.0) : 6.2,
      bidirectional: Boolean(p.bidirectional),
      colorHex: isSafeColor(p.colorHex) ? p.colorHex.trim() : '#5be4d2',
      hint: typeof p.hint === 'string' && p.hint.trim() ? p.hint.trim() : undefined,
      obstacleId: typeof p.obstacleId === 'string' ? p.obstacleId : undefined,
    });
  }
  return out;
}

function normalizeSequenceLocks(raw: unknown): SequenceLockSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: SequenceLockSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i] as Record<string, unknown> | null;
    if (
      !s ||
      typeof s !== 'object' ||
      !Array.isArray(s.nodes) ||
      s.nodes.length < 2 ||
      !isVec3(s.targetPos) ||
      !isVec3(s.targetSize)
    ) {
      continue;
    }
    const nodes: SequenceLockNodeSpec[] = [];
    for (let j = 0; j < s.nodes.length; j++) {
      const n = s.nodes[j] as Record<string, unknown> | null;
      if (!n || typeof n !== 'object' || !isVec3(n.position)) continue;
      nodes.push({
        id: typeof n.id === 'string' && n.id ? n.id : `node_${j + 1}`,
        position: n.position,
        label: typeof n.label === 'string' && n.label.trim() ? n.label.trim() : String(j + 1),
        colorHex: isSafeColor(n.colorHex) ? n.colorHex.trim() : undefined,
      });
    }
    if (nodes.length < 2) continue;
    out.push({
      id: typeof s.id === 'string' && s.id ? s.id : `seqlock_${i + 1}`,
      nodes,
      triggerRadius: isFiniteNum(s.triggerRadius) ? clamp(s.triggerRadius, 0.7, 2.5) : 1.15,
      targetType: s.targetType === 'bridge' ? 'bridge' : 'gate',
      targetPos: s.targetPos,
      targetSize: s.targetSize,
      targetRot: isVec3(s.targetRot) ? s.targetRot : undefined,
      hint: typeof s.hint === 'string' && s.hint.trim() ? s.hint.trim() : undefined,
      obstacleId: typeof s.obstacleId === 'string' ? s.obstacleId : undefined,
    });
  }
  return out;
}

function normalizeSurfaceZones(raw: unknown): SurfaceZoneSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const KINDS = new Set(['ice', 'ink_mire', 'accel_strip', 'low_gravity']);
  const out: SurfaceZoneSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const z = raw[i] as Record<string, unknown> | null;
    if (!z || typeof z !== 'object' || !isVec3(z.center) || !isVec3(z.halfSize)) continue;
    const kind: SurfaceZoneKind = KINDS.has(String(z.kind)) ? (z.kind as SurfaceZoneKind) : 'ice';
    out.push({
      id: typeof z.id === 'string' && z.id ? z.id : `surfzone_${i + 1}`,
      kind,
      center: z.center,
      halfSize: z.halfSize,
      direction: isVec3(z.direction) ? z.direction : undefined,
      strength: isFiniteNum(z.strength) ? clamp(z.strength, 0.1, 30.0) : 1.0,
      label: typeof z.label === 'string' && z.label.trim() ? z.label.trim() : undefined,
      obstacleId: typeof z.obstacleId === 'string' ? z.obstacleId : undefined,
    });
  }
  return out;
}

function normalizeTiltingBridges(raw: unknown): TiltingBridgeSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const STYLES = new Set(['huali_cam', 'celadon_slab', 'bamboo_wave', 'star_plank']);
  const out: TiltingBridgeSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const b = raw[i] as Record<string, unknown> | null;
    if (!b || typeof b !== 'object' || !isVec3(b.pivot) || !isVec3(b.size)) continue;
    if (b.size[0] <= 0 || b.size[1] <= 0 || b.size[2] <= 0) continue;
    out.push({
      id: typeof b.id === 'string' && b.id ? b.id : `tiltbridge_${i + 1}`,
      pivot: b.pivot,
      size: b.size,
      axis: b.axis === 'z' ? 'z' : 'x',
      maxAngle: isFiniteNum(b.maxAngle) ? clamp(Math.abs(b.maxAngle), 0.05, 0.45) : 0.24,
      speed: isFiniteNum(b.speed) ? clamp(Math.abs(b.speed), 0.2, 4.0) : 1.35,
      phase: isFiniteNum(b.phase) ? b.phase : 0,
      style: STYLES.has(String(b.style)) ? (b.style as TiltingBridgeStyle) : 'huali_cam',
      obstacleId: typeof b.obstacleId === 'string' ? b.obstacleId : undefined,
    });
  }
  return out;
}

function normalizePushWalls(raw: unknown): PushWallSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const STYLES = new Set(['book_press', 'bronze_ram', 'jade_slider', 'bamboo_gate']);
  const out: PushWallSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const w = raw[i] as Record<string, unknown> | null;
    if (!w || typeof w !== 'object' || !isVec3(w.basePos) || !isVec3(w.size) || !isFiniteNum(w.travel)) continue;
    if (w.size[0] <= 0 || w.size[1] <= 0 || w.size[2] <= 0) continue;
    out.push({
      id: typeof w.id === 'string' && w.id ? w.id : `pushwall_${i + 1}`,
      basePos: w.basePos,
      size: w.size,
      axis: w.axis === 'z' ? 'z' : 'x',
      travel: clamp(Math.abs(w.travel), 0.3, 9.0),
      speed: isFiniteNum(w.speed) ? clamp(Math.abs(w.speed), 0.3, 4.5) : 1.5,
      phase: isFiniteNum(w.phase) ? w.phase : 0,
      style: STYLES.has(String(w.style)) ? (w.style as PushWallStyle) : 'book_press',
      obstacleId: typeof w.obstacleId === 'string' ? w.obstacleId : undefined,
    });
  }
  return out;
}

function normalizeVortexWells(raw: unknown): VortexWellSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const POL = new Set(['attract', 'repel', 'magnet_invert']);
  const out: VortexWellSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i] as Record<string, unknown> | null;
    if (!v || typeof v !== 'object' || !isVec3(v.center) || !isFiniteNum(v.radius)) continue;
    out.push({
      id: typeof v.id === 'string' && v.id ? v.id : `vortex_${i + 1}`,
      center: v.center,
      radius: clamp(v.radius, 1.2, 10.0),
      strength: isFiniteNum(v.strength) ? clamp(v.strength, 2.0, 36.0) : 14.0,
      polarity: POL.has(String(v.polarity)) ? (v.polarity as VortexPolarity) : 'attract',
      affectsOnlyMagnetic: Boolean(v.affectsOnlyMagnetic),
      obstacleId: typeof v.obstacleId === 'string' ? v.obstacleId : undefined,
    });
  }
  return out;
}

function normalizeCounterweights(raw: unknown): CounterweightPairSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: CounterweightPairSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i] as Record<string, unknown> | null;
    if (
      !c ||
      typeof c !== 'object' ||
      !isVec3(c.platformA) ||
      !isVec3(c.platformB) ||
      !isVec3(c.sizeA) ||
      !isVec3(c.sizeB) ||
      !isFiniteNum(c.travelY)
    ) {
      continue;
    }
    if (c.sizeA[0] <= 0 || c.sizeA[1] <= 0 || c.sizeA[2] <= 0) continue;
    if (c.sizeB[0] <= 0 || c.sizeB[1] <= 0 || c.sizeB[2] <= 0) continue;
    out.push({
      id: typeof c.id === 'string' && c.id ? c.id : `counterweight_${i + 1}`,
      platformA: c.platformA,
      platformB: c.platformB,
      sizeA: c.sizeA,
      sizeB: c.sizeB,
      travelY: clamp(c.travelY, -7.5, 7.5),
      requiredDeltaMass: isFiniteNum(c.requiredDeltaMass) ? clamp(c.requiredDeltaMass, 1.0, 24.0) : 8.5,
      latchOnBlock: typeof c.latchOnBlock === 'boolean' ? c.latchOnBlock : true,
      hint: typeof c.hint === 'string' && c.hint.trim() ? c.hint.trim() : undefined,
      obstacleId: typeof c.obstacleId === 'string' ? c.obstacleId : undefined,
    });
  }
  return out;
}

function normalizeCustomProps(raw: unknown): CustomPropSpawnSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: CustomPropSpawnSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i] as Record<string, unknown> | null;
    if (!p || typeof p !== 'object' || !isVec3(p.position)) continue;
    const archetype: ProceduralArchetype = VALID_ARCHETYPES.has(String(p.archetype))
      ? (p.archetype as ProceduralArchetype)
      : 'generic_curio';
    const basePhysicsType: PropType = VALID_PROPS.has(String(p.basePhysicsType))
      ? (p.basePhysicsType as PropType)
      : 'coin';
    out.push({
      id: typeof p.id === 'string' && p.id ? p.id : `cprop_${i + 1}`,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 16) : '奇珍文玩',
      archetype,
      primaryColor: isSafeColor(p.primaryColor) ? p.primaryColor.trim() : '#b89452',
      accentColor: isSafeColor(p.accentColor) ? p.accentColor.trim() : '#c84232',
      position: p.position,
      scale: isFiniteNum(p.scale) ? clamp(p.scale, 0.5, 2.2) : 1.0,
      basePhysicsType,
    });
  }
  return out;
}

function normalizeCustomDecor(raw: unknown): CustomDecorSpec[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  const out: CustomDecorSpec[] = [];
  for (let i = 0; i < raw.length; i++) {
    const d = raw[i] as Record<string, unknown> | null;
    if (!d || typeof d !== 'object' || !isVec3(d.position)) continue;
    const archetype: ProceduralArchetype = VALID_ARCHETYPES.has(String(d.archetype))
      ? (d.archetype as ProceduralArchetype)
      : 'generic_curio';
    out.push({
      id: typeof d.id === 'string' && d.id ? d.id : `cdecor_${i + 1}`,
      name: typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 18) : '案畔景致',
      archetype,
      primaryColor: isSafeColor(d.primaryColor) ? d.primaryColor.trim() : '#8aa59a',
      accentColor: isSafeColor(d.accentColor) ? d.accentColor.trim() : '#d6b46c',
      position: d.position,
      rotation: isVec3(d.rotation) ? d.rotation : [0, 0, 0],
      scale: isFiniteNum(d.scale) ? clamp(d.scale, 0.4, 8.0) : 2.4,
    });
  }
  return out;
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

  const goalObj = obj.goal as Record<string, unknown>;
  const normalized: LevelConfig = {
    ...(raw as LevelConfig),
    subtitle: typeof obj.subtitle === 'string' ? obj.subtitle : '',
    fallY: isFiniteNum(obj.fallY) ? obj.fallY : -9.0,
    goal: {
      position: goalObj.position as [number, number, number],
      radius: isFiniteNum(goalObj.radius) ? clamp(goalObj.radius, 0.9, 4.0) : 1.75,
    },
    landmarks: Array.isArray(obj.landmarks) ? (obj.landmarks as LandmarkDecorSpec[]) : [],
  };

  if (typeof obj.environmentTheme === 'string' && VALID_ENV_THEMES.has(obj.environmentTheme)) {
    normalized.environmentTheme = obj.environmentTheme as EnvironmentTheme;
  }
  if (obj.atmosphere !== undefined) normalized.atmosphere = normalizeAtmosphere(obj.atmosphere);
  if (obj.stages !== undefined) normalized.stages = normalizeStages(obj.stages);
  if (obj.sweepers !== undefined) normalized.sweepers = normalizeSweepers(obj.sweepers);
  if (obj.seesaws !== undefined) normalized.seesaws = normalizeSeesaws(obj.seesaws);
  if (obj.shuttles !== undefined) normalized.shuttles = normalizeShuttles(obj.shuttles);
  if (obj.pistons !== undefined) normalized.pistons = normalizePistons(obj.pistons);
  if (obj.pressurePlates !== undefined) normalized.pressurePlates = normalizePressurePlates(obj.pressurePlates);
  if (obj.puzzleBlocks !== undefined) normalized.puzzleBlocks = normalizePuzzleBlocks(obj.puzzleBlocks);
  if (obj.turntables !== undefined) normalized.turntables = normalizeTurntables(obj.turntables);
  if (obj.switches !== undefined) normalized.switches = normalizeSwitches(obj.switches);
  if (obj.conveyors !== undefined) normalized.conveyors = normalizeConveyors(obj.conveyors);
  if (obj.crumbleTiles !== undefined) normalized.crumbleTiles = normalizeCrumbleTiles(obj.crumbleTiles);
  if (obj.bumpers !== undefined) normalized.bumpers = normalizeBumpers(obj.bumpers);
  if (obj.portals !== undefined) normalized.portals = normalizePortals(obj.portals);
  if (obj.sequenceLocks !== undefined) normalized.sequenceLocks = normalizeSequenceLocks(obj.sequenceLocks);
  if (obj.surfaceZones !== undefined) normalized.surfaceZones = normalizeSurfaceZones(obj.surfaceZones);
  if (obj.tiltingBridges !== undefined) normalized.tiltingBridges = normalizeTiltingBridges(obj.tiltingBridges);
  if (obj.pushWalls !== undefined) normalized.pushWalls = normalizePushWalls(obj.pushWalls);
  if (obj.vortexWells !== undefined) normalized.vortexWells = normalizeVortexWells(obj.vortexWells);
  if (obj.counterweights !== undefined) normalized.counterweights = normalizeCounterweights(obj.counterweights);
  if (obj.customProps !== undefined) normalized.customProps = normalizeCustomProps(obj.customProps);
  if (obj.customDecor !== undefined) normalized.customDecor = normalizeCustomDecor(obj.customDecor);

  return { ok: true, data: normalized };
}
