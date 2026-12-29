import { create } from 'zustand';
import type { PropType } from '../entities/PropCatalog';
import type { LevelConfig } from '../levels/schema';
import {
  DEFAULT_LIVE_TUNING,
  type LivePhysicsTuning,
  type MountId,
} from '../core/physicsConfig';

export type GamePhase = 'title' | 'loading' | 'playing' | 'paused' | 'victory' | 'workshop';

export interface AttachedPropInfo {
  id: string;
  type: PropType;
  label: string;
}

export interface DanmakuItem {
  id: number;
  text: string;
  mood: 'tease' | 'hype' | 'warn' | 'wisdom';
  createdAt: number;
}

export interface SkillPopupItem {
  id: number;
  stamp: string;
  title: string;
  sub: string;
  createdAt: number;
}

export interface PhysicsDebugStats {
  fps: number;
  activeColliders: number;
  baselineColliders: number;
  activeBodies: number;
  horizSpeed: number;
  unstickMultiplier: number;
  isUnsticking: boolean;
  virtualComMm: number;
  coreRadius: number;
  envelopeRadius: number;
  activeProjectiles: number;
  renderPipelineInfo: string;
}

export interface PosterResult {
  imageDataUrl: string;
  title: string;
  poem: string;
  sealText: string;
  grade: '甲上' | '甲等' | '乙上' | '奇珍';
  levelTitle: string;
  elapsedTime: number;
  falls: number;
  propCounts: Record<PropType, number>;
  eccentricityPeak: number;
}

export interface AiApiConfig {
  enabled: boolean;
  endpoint: string;
  apiKey: string;
  model: string;
}

export interface ActiveEffects {
  heavy: boolean;
  bouncy: boolean;
  buoyant: boolean;
  wobbly: boolean;
  smooth: boolean;
  magnetic: boolean;
}

const DEFAULT_AI_CONFIG: AiApiConfig = {
  enabled: false,
  endpoint: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  model: 'gpt-4o-mini',
};

const DEFAULT_DEBUG_STATS: PhysicsDebugStats = {
  fps: 60,
  activeColliders: 0,
  baselineColliders: 0,
  activeBodies: 0,
  horizSpeed: 0,
  unstickMultiplier: 1.0,
  isUnsticking: false,
  virtualComMm: 0,
  coreRadius: 0.5,
  envelopeRadius: 0.5,
  activeProjectiles: 0,
  renderPipelineInfo: 'N8AO + AGX + Bloom + SMAA',
};

function loadAiConfig(): AiApiConfig {
  try {
    const raw = localStorage.getItem('inkroll_ai_config');
    if (raw) return { ...DEFAULT_AI_CONFIG, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors in restricted WebViews
  }
  return DEFAULT_AI_CONFIG;
}

interface GameState {
  phase: GamePhase;
  loadingProgress: number;
  loadingText: string;
  currentLevelIndex: number; // 0..7 or -1 for AI custom level
  currentLevelTitle: string;
  currentLevelSubtitle: string;
  currentStageIndex: number; // 1..15
  currentObstacleId: string;
  currentObstacleName: string;
  totalStages: number; // default 15
  customLevel: LevelConfig | null;
  customPropNames: string[];
  activeAtmosphereLabel: string;
  menuOpen: boolean;

  elapsedTime: number;
  falls: number;
  checkpointIndex: number;
  inkRadiusRatio: number; // 0.55 ~ 1.0
  eccentricity: number; // 0 ~ 1
  eccentricityPeak: number;
  speed: number;
  chargeRatio: number; // 0 ~ 1
  isCharging: boolean;
  nearLowGate: boolean;
  inWindZone: boolean;
  inMagneticField: boolean;
  bellRung: boolean;
  bridgeLowered: boolean;
  hintBanner: string;
  activeTimedSec: number | null;
  activeTimedLabel: string;

  attachedProps: AttachedPropInfo[];
  propCounts: Record<PropType, number>;
  activeEffects: ActiveEffects;

  activeMountId: MountId;
  liveTuning: LivePhysicsTuning;
  physicsDebug: boolean;
  debugStats: PhysicsDebugStats;
  regressionRunning: boolean;
  regressionReport: string;
  skillPopup: SkillPopupItem | null;

  danmaku: DanmakuItem[];
  poster: PosterResult | null;
  muted: boolean;
  bgmEnabled: boolean;
  aiConfig: AiApiConfig;

  setPhase: (phase: GamePhase) => void;
  setLoading: (progress: number, text: string) => void;
  setLevelMeta: (index: number, title: string, subtitle: string) => void;
  setCurrentStage: (stageIndex: number, obstacleId: string, name: string, totalStages?: number) => void;
  setCustomLevel: (level: LevelConfig | null) => void;
  setCustomPropNames: (names: string[]) => void;
  setActiveAtmosphereLabel: (label: string) => void;
  setMenuOpen: (open: boolean) => void;
  updateTelemetry: (patch: Partial<Pick<
    GameState,
    | 'elapsedTime'
    | 'falls'
    | 'checkpointIndex'
    | 'inkRadiusRatio'
    | 'eccentricity'
    | 'eccentricityPeak'
    | 'speed'
    | 'chargeRatio'
    | 'isCharging'
    | 'nearLowGate'
    | 'inWindZone'
    | 'inMagneticField'
    | 'bellRung'
    | 'bridgeLowered'
    | 'hintBanner'
    | 'activeTimedSec'
    | 'activeTimedLabel'
    | 'attachedProps'
    | 'propCounts'
    | 'activeEffects'
    | 'debugStats'
  >>) => void;
  setActiveMountId: (mountId: MountId) => void;
  setLiveTuning: (patch: Partial<LivePhysicsTuning>) => void;
  resetLiveTuning: () => void;
  togglePhysicsDebug: () => void;
  setPhysicsDebug: (enabled: boolean) => void;
  setRegressionState: (running: boolean, report?: string) => void;
  pushSkillPopup: (stamp: string, title: string, sub: string) => void;
  pushDanmaku: (text: string, mood?: DanmakuItem['mood']) => void;
  clearDanmaku: () => void;
  setPoster: (poster: PosterResult | null) => void;
  toggleMute: () => void;
  toggleBgm: () => void;
  setAiConfig: (cfg: Partial<AiApiConfig>) => void;
  resetRunStats: () => void;
}

const EMPTY_COUNTS: Record<PropType, number> = {
  coin: 0,
  cinnabar: 0,
  paper: 0,
  bamboo: 0,
  celadon: 0,
  magnet: 0,
};

let danmakuSeq = 1;
let skillSeq = 1;

export const useGameStore = create<GameState>((set) => ({
  phase: 'title',
  loadingProgress: 0,
  loadingText: '研墨铺宣中…',
  currentLevelIndex: 0,
  currentLevelTitle: '第一回 · 初出砚池',
  currentLevelSubtitle: '端砚启程 · 甩钱瘦身钻笔架',
  currentStageIndex: 1,
  currentObstacleId: '',
  currentObstacleName: '',
  totalStages: 15,
  customLevel: null,
  customPropNames: [],
  activeAtmosphereLabel: '宋韵暖午 · 宣窗斜阳',
  menuOpen: false,

  elapsedTime: 0,
  falls: 0,
  checkpointIndex: 0,
  inkRadiusRatio: 1,
  eccentricity: 0,
  eccentricityPeak: 0,
  speed: 0,
  chargeRatio: 0,
  isCharging: false,
  nearLowGate: false,
  inWindZone: false,
  inMagneticField: false,
  bellRung: false,
  bridgeLowered: false,
  hintBanner: '',
  activeTimedSec: null,
  activeTimedLabel: '',

  attachedProps: [],
  propCounts: { ...EMPTY_COUNTS },
  activeEffects: {
    heavy: false,
    bouncy: false,
    buoyant: false,
    wobbly: false,
    smooth: false,
    magnetic: false,
  },

  activeMountId: 'ink',
  liveTuning: { ...DEFAULT_LIVE_TUNING },
  physicsDebug: false,
  debugStats: { ...DEFAULT_DEBUG_STATS },
  regressionRunning: false,
  regressionReport: '',
  skillPopup: null,

  danmaku: [],
  poster: null,
  muted: false,
  bgmEnabled: true,
  aiConfig: loadAiConfig(),

  setPhase: (phase) => set({ phase }),
  setLoading: (loadingProgress, loadingText) => set({ loadingProgress, loadingText }),
  setLevelMeta: (currentLevelIndex, currentLevelTitle, currentLevelSubtitle) =>
    set({ currentLevelIndex, currentLevelTitle, currentLevelSubtitle }),
  setCurrentStage: (stageIndex, obstacleId, name, totalStages) =>
    set((s) => ({
      currentStageIndex: stageIndex,
      currentObstacleId: obstacleId,
      currentObstacleName: name,
      totalStages: totalStages !== undefined ? totalStages : s.totalStages,
    })),
  setCustomLevel: (customLevel) => set({ customLevel }),
  setCustomPropNames: (customPropNames) => set({ customPropNames }),
  setActiveAtmosphereLabel: (activeAtmosphereLabel) => set({ activeAtmosphereLabel }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  updateTelemetry: (patch) => set(patch),
  setActiveMountId: (activeMountId) => set({ activeMountId }),
  setLiveTuning: (patch) =>
    set((s) => ({ liveTuning: { ...s.liveTuning, ...patch } })),
  resetLiveTuning: () => set({ liveTuning: { ...DEFAULT_LIVE_TUNING } }),
  togglePhysicsDebug: () => set((s) => ({ physicsDebug: !s.physicsDebug })),
  setPhysicsDebug: (physicsDebug) => set({ physicsDebug }),
  setRegressionState: (regressionRunning, report) =>
    set((s) => ({
      regressionRunning,
      regressionReport: report !== undefined ? report : s.regressionReport,
    })),
  pushSkillPopup: (stamp, title, sub) =>
    set({
      skillPopup: {
        id: skillSeq++,
        stamp,
        title,
        sub,
        createdAt: performance.now(),
      },
    }),
  pushDanmaku: (text, mood = 'tease') =>
    set((state) => {
      const next: DanmakuItem = {
        id: danmakuSeq++,
        text,
        mood,
        createdAt: performance.now(),
      };
      return { danmaku: [...state.danmaku.slice(-2), next] };
    }),
  clearDanmaku: () => set({ danmaku: [], skillPopup: null }),
  setPoster: (poster) => set({ poster }),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  toggleBgm: () => set((s) => ({ bgmEnabled: !s.bgmEnabled })),
  setAiConfig: (cfg) =>
    set((s) => {
      const merged = { ...s.aiConfig, ...cfg };
      try {
        localStorage.setItem('inkroll_ai_config', JSON.stringify(merged));
      } catch {
        // ignore
      }
      return { aiConfig: merged };
    }),
  resetRunStats: () =>
    set({
      elapsedTime: 0,
      falls: 0,
      checkpointIndex: 0,
      currentStageIndex: 1,
      currentObstacleId: '',
      currentObstacleName: '',
      totalStages: 15,
      inkRadiusRatio: 1,
      eccentricity: 0,
      eccentricityPeak: 0,
      speed: 0,
      chargeRatio: 0,
      isCharging: false,
      nearLowGate: false,
      inWindZone: false,
      inMagneticField: false,
      bellRung: false,
      bridgeLowered: false,
      hintBanner: '',
      activeTimedSec: null,
      activeTimedLabel: '',
      attachedProps: [],
      propCounts: { ...EMPTY_COUNTS },
      activeEffects: {
        heavy: false,
        bouncy: false,
        buoyant: false,
        wobbly: false,
        smooth: false,
        magnetic: false,
      },
      skillPopup: null,
      poster: null,
    }),
}));
