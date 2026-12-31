import type { AiApiConfig } from '../store/gameStore';

export type InkConstructKind =
  | 'ink_bridge'
  | 'ink_wind'
  | 'ink_barrier'
  | 'ink_weight'
  | 'ink_trampoline';

export const INK_CONSTRUCT_KINDS: readonly InkConstructKind[] = [
  'ink_bridge',
  'ink_wind',
  'ink_barrier',
  'ink_weight',
  'ink_trampoline',
] as const;

export interface InkStrokePoint2D {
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
  engineMode: 'local_ai' | 'cloud_llm';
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

export interface InkConstructMeta {
  kind: InkConstructKind;
  name: string;
  shortName: string;
  sealGlyph: string;
  baseCost: number;
  costLabel: string;
  accentColor: string;
  glowColor: string;
  shortTip: string;
  gestureHint: string;
}

export const INK_CONSTRUCT_META: Record<InkConstructKind, InkConstructMeta> = {
  ink_bridge: {
    kind: 'ink_bridge',
    name: '墨竹飞桥',
    shortName: '墨桥',
    sealGlyph: '桥',
    baseCost: 22,
    costLabel: '-22~38',
    accentColor: '#2e5e4e',
    glowColor: '#d1a854',
    shortTip: '架设曲面墨竹长桥，横渡案头沟壑',
    gestureHint: '跨沟画一条顺畅长线',
  },
  ink_wind: {
    kind: 'ink_wind',
    name: '落墨御风',
    shortName: '御风',
    sealGlyph: '风',
    baseCost: 20,
    costLabel: '-20',
    accentColor: '#3a7989',
    glowColor: '#7fd0df',
    shortTip: '顺笔势生风；画螺旋圈可起上升气流（纸鹤 1.45×）',
    gestureHint: '画带钩箭头、S波纹或螺旋圈',
  },
  ink_barrier: {
    kind: 'ink_barrier',
    name: '画墨为障',
    shortName: '墨障',
    sealGlyph: '障',
    baseCost: 15,
    costLabel: '-15',
    accentColor: '#4c6d75',
    glowColor: '#9cd2cb',
    shortTip: '筑起青瓷高弹墨障，冰面折返借力或阻挡险境',
    gestureHint: '在实地面或险境边画 C 形弧线',
  },
  ink_weight: {
    kind: 'ink_weight',
    name: '点墨成镇',
    shortName: '压石',
    sealGlyph: '镇',
    baseCost: 18,
    costLabel: '-18',
    accentColor: '#3d332d',
    glowColor: '#d8a65a',
    shortTip: '凝结端砚重镇，可压下踏板、撬动跷跷板与配重台',
    gestureHint: '原地画一个紧凑闭合圆圈',
  },
  ink_trampoline: {
    kind: 'ink_trampoline',
    name: '丹墨跃鼓',
    shortName: '跃鼓',
    sealGlyph: '跃',
    baseCost: 20,
    costLabel: '-20',
    accentColor: '#b83b2a',
    glowColor: '#f27c5e',
    shortTip: '化作朱砂丝面弹跳鼓，高抛跃过高墙与深沟',
    gestureHint: '画一个尖锐 V 形折角或弹簧锯齿',
  },
};

export function createEmptyInkConstructCounts(): Record<InkConstructKind, number> {
  return {
    ink_bridge: 0,
    ink_wind: 0,
    ink_barrier: 0,
    ink_weight: 0,
    ink_trampoline: 0,
  };
}

export interface InkStrokeFeatures {
  pointCount2D: number;
  pointCount3D: number;
  arcLength2D: number;
  chordLength2D: number;
  closureRatio: number;
  worldLength: number;
  worldChordLength: number;
  worldClosureRatio: number;
  worldSpanRadius: number;
  aspectRatio: number;
  curvatureRatio: number;
  signedTurnDeg: number;
  totalAbsTurnDeg: number;
  windingLoops: number;
  spiralRadialSpread: number;
  peakCenterInflectionDeg: number;
  peakCenterIndexNorm: number;
  sharpReversalCount: number;
  tipHookDeg: number;
  tipHookIndexNorm: number;
  hasArrowHook: boolean;
  isSWave: boolean;
  isClosedLoop: boolean;
  isSpiral: boolean;
  isVNotch: boolean;
  isSpringZigzag: boolean;
}

export interface InkCreativityStats {
  inkCreatedCount: number;
  inkSpentTotal: number;
  inkRemaining: number;
  constructCounts: Record<InkConstructKind, number>;
  elapsedTime: number;
  falls: number;
}

export interface InkCreativityEvaluation {
  styleTitle: string;
  styleBadge: string;
  poeticReview: string;
}

const RAD_TO_DEG = 180 / Math.PI;
const MAX_STROKE_WORLD_LEN = 16.0;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist2D(a: InkStrokePoint2D, b: InkStrokePoint2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function dist3D(a: InkWorldPoint3D, b: InkWorldPoint3D): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

function computePolylineLength2D(pts: InkStrokePoint2D[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += dist2D(pts[i - 1], pts[i]);
  }
  return len;
}

function computePolylineLength3D(pts: InkWorldPoint3D[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += dist3D(pts[i - 1], pts[i]);
  }
  return len;
}

function resamplePolyline2D(pts: InkStrokePoint2D[], count: number): InkStrokePoint2D[] {
  if (pts.length === 0) return [];
  if (pts.length === 1 || count <= 1) return [{ x: pts[0].x, y: pts[0].y }];

  const totalLen = computePolylineLength2D(pts);
  if (totalLen < 1e-6) {
    return Array.from({ length: count }, () => ({ x: pts[0].x, y: pts[0].y }));
  }

  const out: InkStrokePoint2D[] = [{ x: pts[0].x, y: pts[0].y }];
  const step = totalLen / (count - 1);
  let accum = 0;
  let segIdx = 1;
  let prev = { x: pts[0].x, y: pts[0].y };

  for (let k = 1; k < count - 1; k++) {
    const target = k * step;
    while (segIdx < pts.length) {
      const curr = pts[segIdx];
      const segLen = dist2D(prev, curr);
      if (accum + segLen >= target && segLen > 1e-9) {
        const t = (target - accum) / segLen;
        const interp = {
          x: prev.x + (curr.x - prev.x) * t,
          y: prev.y + (curr.y - prev.y) * t,
        };
        out.push(interp);
        prev = interp;
        accum = target;
        break;
      }
      accum += segLen;
      prev = { x: curr.x, y: curr.y };
      segIdx++;
    }
    if (out.length <= k) {
      const last = pts[pts.length - 1];
      out.push({ x: last.x, y: last.y });
    }
  }

  const last = pts[pts.length - 1];
  out.push({ x: last.x, y: last.y });
  return out;
}

function signedAngleDeg2D(ax: number, ay: number, bx: number, by: number): number {
  const lenA = Math.hypot(ax, ay);
  const lenB = Math.hypot(bx, by);
  if (lenA < 1e-7 || lenB < 1e-7) return 0;
  const cross = ax * by - ay * bx;
  const dot = ax * bx + ay * by;
  return Math.atan2(cross, dot) * RAD_TO_DEG;
}

function maxPerpendicularDistance2D(pts: InkStrokePoint2D[], startIdx: number, endIdx: number): number {
  if (endIdx - startIdx < 2) return 0;
  const a = pts[startIdx];
  const b = pts[endIdx];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const chord = Math.hypot(dx, dy);
  let maxDist = 0;
  if (chord < 1e-6) {
    for (let i = startIdx + 1; i < endIdx; i++) {
      maxDist = Math.max(maxDist, dist2D(a, pts[i]));
    }
    return maxDist;
  }
  for (let i = startIdx + 1; i < endIdx; i++) {
    const px = pts[i].x - a.x;
    const py = pts[i].y - a.y;
    const d = Math.abs(dx * py - dy * px) / chord;
    if (d > maxDist) maxDist = d;
  }
  return maxDist;
}

function normalizeHorizontalDirection(
  from: InkWorldPoint3D,
  to: InkWorldPoint3D
): [number, number, number] {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return [0, 0, -1];
  return [dx / len, 0, dz / len];
}

export function extractInkStrokeFeatures(
  points2D: InkStrokePoint2D[],
  worldPoints3D: InkWorldPoint3D[]
): InkStrokeFeatures {
  // Fallback to XZ projection if 2D points were omitted by a headless physics test
  const raw2D: InkStrokePoint2D[] =
    points2D.length >= 2
      ? points2D
      : worldPoints3D.map((p) => ({ x: p[0], y: p[2] }));

  const worldLength = computePolylineLength3D(worldPoints3D);
  const worldChordLength =
    worldPoints3D.length >= 2
      ? dist3D(worldPoints3D[0], worldPoints3D[worldPoints3D.length - 1])
      : 0;
  const worldClosureRatio = worldLength > 1e-5 ? worldChordLength / worldLength : 1;

  let worldSpanRadius = 0;
  if (worldPoints3D.length > 0) {
    let cx = 0;
    let cz = 0;
    for (const p of worldPoints3D) {
      cx += p[0];
      cz += p[2];
    }
    cx /= worldPoints3D.length;
    cz /= worldPoints3D.length;
    for (const p of worldPoints3D) {
      worldSpanRadius = Math.max(worldSpanRadius, Math.hypot(p[0] - cx, p[2] - cz));
    }
  }

  const arcLength2D = computePolylineLength2D(raw2D);
  const chordLength2D = raw2D.length >= 2 ? dist2D(raw2D[0], raw2D[raw2D.length - 1]) : 0;
  const closureRatio = arcLength2D > 1e-6 ? chordLength2D / arcLength2D : 1;

  if (raw2D.length < 3 || arcLength2D < 1e-5) {
    return {
      pointCount2D: raw2D.length,
      pointCount3D: worldPoints3D.length,
      arcLength2D,
      chordLength2D,
      closureRatio,
      worldLength,
      worldChordLength,
      worldClosureRatio,
      worldSpanRadius,
      aspectRatio: 1,
      curvatureRatio: 0,
      signedTurnDeg: 0,
      totalAbsTurnDeg: 0,
      windingLoops: 0,
      spiralRadialSpread: 0,
      peakCenterInflectionDeg: 0,
      peakCenterIndexNorm: 0.5,
      sharpReversalCount: 0,
      tipHookDeg: 0,
      tipHookIndexNorm: 1,
      hasArrowHook: false,
      isSWave: false,
      isClosedLoop: false,
      isSpiral: false,
      isVNotch: false,
      isSpringZigzag: false,
    };
  }

  const N = 32;
  const resampled = resamplePolyline2D(raw2D, N);

  // Bounding box & aspect ratio
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let meanX = 0;
  let meanY = 0;
  for (const p of resampled) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    meanX += p.x;
    meanY += p.y;
  }
  meanX /= N;
  meanY /= N;
  const bboxW = Math.max(maxX - minX, 1e-6);
  const bboxH = Math.max(maxY - minY, 1e-6);
  const aspectRatio = Math.max(bboxW, bboxH) / Math.min(bboxW, bboxH);

  // Maximum perpendicular sagitta relative to chord (bounded gracefully for nearly-closed loops)
  const maxSagitta = maxPerpendicularDistance2D(resampled, 0, N - 1);
  const curvatureDenom = Math.max(chordLength2D, arcLength2D * 0.55, 1e-6);
  const curvatureRatio = maxSagitta / curvatureDenom;

  // Step-by-step signed turning angle & cumulative positive/negative bends
  let signedTurnDeg = 0;
  let totalAbsTurnDeg = 0;
  for (let i = 1; i < N - 1; i++) {
    const ax = resampled[i].x - resampled[i - 1].x;
    const ay = resampled[i].y - resampled[i - 1].y;
    const bx = resampled[i + 1].x - resampled[i].x;
    const by = resampled[i + 1].y - resampled[i].y;
    const ang = signedAngleDeg2D(ax, ay, bx, by);
    signedTurnDeg += ang;
    totalAbsTurnDeg += Math.abs(ang);
  }
  const windingLoops = Math.abs(signedTurnDeg) / 360;

  // Radial variation from centroid (separates spiral coil from round circle)
  const radii: number[] = resampled.map((p) => Math.hypot(p.x - meanX, p.y - meanY));
  const meanR = radii.reduce((s, r) => s + r, 0) / N;
  const startR = (radii[0] + radii[1] + radii[2]) / 3;
  const endR = (radii[N - 1] + radii[N - 2] + radii[N - 3]) / 3;
  const spiralRadialSpread = meanR > 1e-6 ? Math.abs(endR - startR) / meanR : 0;

  // Local multi-scale inflection angles (k = 2 and k = 3) for crisp corner / V-notch / hook detection
  const localTurns: number[] = new Array(N).fill(0);
  for (let i = 2; i < N - 2; i++) {
    const a2x = resampled[i].x - resampled[i - 2].x;
    const a2y = resampled[i].y - resampled[i - 2].y;
    const b2x = resampled[i + 2].x - resampled[i].x;
    const b2y = resampled[i + 2].y - resampled[i].y;
    const t2 = signedAngleDeg2D(a2x, a2y, b2x, b2y);

    let tBest = t2;
    if (i >= 3 && i < N - 3) {
      const a3x = resampled[i].x - resampled[i - 3].x;
      const a3y = resampled[i].y - resampled[i - 3].y;
      const b3x = resampled[i + 3].x - resampled[i].x;
      const b3y = resampled[i + 3].y - resampled[i].y;
      const t3 = signedAngleDeg2D(a3x, a3y, b3x, b3y);
      if (Math.abs(t3) > Math.abs(t2)) tBest = t3;
    }
    localTurns[i] = tBest;
  }

  // Find global sharpest corner & separate center V-notch (t in [0.22, 0.66]) vs tip arrow-hook (t >= 0.67)
  let peakCenterInflectionDeg = 0;
  let peakCenterIdx = Math.floor(N / 2);
  const centerStart = Math.max(3, Math.floor(N * 0.22));
  const centerEnd = Math.min(N - 5, Math.floor(N * 0.66));
  for (let i = centerStart; i <= centerEnd; i++) {
    const mag = Math.abs(localTurns[i]);
    if (mag > peakCenterInflectionDeg) {
      peakCenterInflectionDeg = mag;
      peakCenterIdx = i;
    }
  }
  const peakCenterIndexNorm = peakCenterIdx / (N - 1);

  // Peak tip hook inflection (t in [0.67, 0.94]) for arrowhead wind
  let tipHookDeg = 0;
  let tipHookIdx = N - 1;
  const hookStart = Math.floor(N * 0.67);
  const hookEnd = N - 3;
  for (let i = hookStart; i <= hookEnd; i++) {
    const mag = Math.abs(localTurns[i]);
    if (mag > tipHookDeg) {
      tipHookDeg = mag;
      tipHookIdx = i;
    }
  }
  const tipHookIndexNorm = tipHookIdx / (N - 1);

  // Check if shaft strictly before the tip hook (excluding k=3 corner stencil) is straight/smooth
  let hasArrowHook = false;
  if (tipHookDeg >= 90 && tipHookIdx >= Math.floor(N * 0.67)) {
    const shaftChord = dist2D(resampled[0], resampled[tipHookIdx]);
    const shaftSagitta = maxPerpendicularDistance2D(resampled, 0, tipHookIdx);
    const shaftCurv = shaftChord > 1e-6 ? shaftSagitta / shaftChord : 1;
    let maxShaftInteriorTurn = 0;
    const shaftInteriorEnd = Math.max(3, tipHookIdx - 4);
    for (let i = 3; i <= shaftInteriorEnd; i++) {
      const mag = Math.abs(localTurns[i]);
      if (mag > maxShaftInteriorTurn) maxShaftInteriorTurn = mag;
    }
    if (shaftCurv < 0.24 && maxShaftInteriorTurn < 68) {
      hasArrowHook = true;
    }
  }

  // Count distinct sharp alternating corner peaks (spring zigzag: W / M / N)
  const peakIndices: { idx: number; sign: number; mag: number }[] = [];
  for (let i = 3; i < N - 3; i++) {
    const mag = Math.abs(localTurns[i]);
    if (
      mag >= 72 &&
      mag >= Math.abs(localTurns[i - 1]) &&
      mag >= Math.abs(localTurns[i + 1])
    ) {
      const sign = localTurns[i] >= 0 ? 1 : -1;
      const lastPeak = peakIndices[peakIndices.length - 1];
      if (!lastPeak || i - lastPeak.idx >= 3) {
        peakIndices.push({ idx: i, sign, mag });
      } else if (mag > lastPeak.mag) {
        peakIndices[peakIndices.length - 1] = { idx: i, sign, mag };
      }
    }
  }
  let sharpReversalCount = 0;
  for (let i = 1; i < peakIndices.length; i++) {
    if (peakIndices[i].sign !== peakIndices[i - 1].sign) {
      sharpReversalCount++;
    }
  }

  // Smooth S-wave detection (two opposing smooth lobes, not sharp zigzag or closed circle)
  let posSmoothTurn = 0;
  let negSmoothTurn = 0;
  let firstHalfTurn = 0;
  let secondHalfTurn = 0;
  const mid = Math.floor(N / 2);
  for (let i = 2; i < N - 2; i += 2) {
    const ax = resampled[i].x - resampled[i - 2].x;
    const ay = resampled[i].y - resampled[i - 2].y;
    const bx = resampled[i + 2].x - resampled[i].x;
    const by = resampled[i + 2].y - resampled[i].y;
    const ang = signedAngleDeg2D(ax, ay, bx, by);
    if (ang > 4) posSmoothTurn += ang;
    else if (ang < -4) negSmoothTurn += -ang;
    if (i < mid) firstHalfTurn += ang;
    else secondHalfTurn += ang;
  }

  const isSpiral =
    windingLoops >= 1.42 ||
    (windingLoops >= 1.12 && spiralRadialSpread >= 0.36 && closureRatio >= 0.18);

  const isClosedLoop =
    !isSpiral &&
    closureRatio < 0.36 &&
    windingLoops >= 0.68 &&
    totalAbsTurnDeg >= 220;

  const isSpringZigzag = !isClosedLoop && !isSpiral && sharpReversalCount >= 2;

  const isVNotch =
    !isClosedLoop &&
    !isSpiral &&
    !hasArrowHook &&
    (peakCenterInflectionDeg >= 95 || isSpringZigzag);

  const isSWave =
    !isClosedLoop &&
    !isSpiral &&
    !hasArrowHook &&
    !isVNotch &&
    posSmoothTurn >= 46 &&
    negSmoothTurn >= 46 &&
    firstHalfTurn * secondHalfTurn < -650 &&
    closureRatio >= 0.42;

  return {
    pointCount2D: raw2D.length,
    pointCount3D: worldPoints3D.length,
    arcLength2D,
    chordLength2D,
    closureRatio,
    worldLength,
    worldChordLength,
    worldClosureRatio,
    worldSpanRadius,
    aspectRatio,
    curvatureRatio,
    signedTurnDeg,
    totalAbsTurnDeg,
    windingLoops,
    spiralRadialSpread,
    peakCenterInflectionDeg,
    peakCenterIndexNorm,
    sharpReversalCount,
    tipHookDeg,
    tipHookIndexNorm,
    hasArrowHook,
    isSWave,
    isClosedLoop,
    isSpiral,
    isVNotch,
    isSpringZigzag,
  };
}

export function computeInkCost(kind: InkConstructKind, worldLength: number): number {
  switch (kind) {
    case 'ink_bridge':
      return Math.round(clamp(20 + Math.min(worldLength, MAX_STROKE_WORLD_LEN) * 1.4, 22, 38));
    case 'ink_wind':
      return 20;
    case 'ink_barrier':
      return 15;
    case 'ink_weight':
      return 18;
    case 'ink_trampoline':
      return 20;
  }
}

export function validateStrokeForKind(
  kind: InkConstructKind,
  worldLength: number,
  pointCount: number
): { valid: boolean; invalidReason?: string } {
  if (pointCount < 2 || !Number.isFinite(worldLength)) {
    return { valid: false, invalidReason: '落墨未成形，请按住拖动一笔' };
  }
  const minLen = kind === 'ink_weight' || kind === 'ink_trampoline' ? 0.45 : 1.6;
  if (worldLength < minLen) {
    return {
      valid: false,
      invalidReason:
        minLen < 1
          ? `笔迹过短（需至少 ${minLen.toFixed(2)} 米），请稍拉大一笔`
          : `笔迹过短（${INK_CONSTRUCT_META[kind].shortName}需至少 ${minLen.toFixed(1)} 米），请拉长一笔`,
    };
  }
  if (worldLength > MAX_STROKE_WORLD_LEN) {
    return {
      valid: false,
      invalidReason: `墨迹过长（上限 ${MAX_STROKE_WORLD_LEN} 米），请收短笔势再落墨`,
    };
  }
  return { valid: true };
}

function buildKindCopy(
  kind: InkConstructKind,
  isUpdraft: boolean,
  context: InkSceneContext,
  features: InkStrokeFeatures,
  forced: boolean
): { title: string; subtitle: string; anlingQuote: string; reason: string } {
  if (kind === 'ink_bridge') {
    const title = context.spansGap ? '墨竹飞桥 · 横空渡壑' : '墨竹飞桥';
    const subtitle = `曲径墨竹桥 · 长 ${features.worldLength.toFixed(1)}m`;
    const anlingQuote = context.spansGap
      ? '一笔横架松烟桥，深沟化坦途，好胆色！'
      : '竹影随毫铺案面，这桥修得比官窑匠人还稳！';
    const reason = forced
      ? '玩家指定「桥」印，按笔迹走势架设墨竹飞桥'
      : context.spansGap || context.overVoidFraction >= 0.25
        ? '识别到跨越悬空沟壑的舒展长笔，化作墨竹飞桥'
        : '识别到平滑开敞长笔，沿轨迹凝成墨竹飞桥';
    return { title, subtitle, anlingQuote, reason };
  }

  if (kind === 'ink_wind') {
    const title = isUpdraft ? '落墨御风 · 扶摇直上' : '落墨御风';
    const subtitle = isUpdraft
      ? '螺旋上升气旋 · 纸鹤加持 1.45×'
      : context.hasPaperCrane
        ? '顺势疾风道 · 纸鹤协同 1.45×'
        : '顺势松烟疾风道';
    const anlingQuote = isUpdraft
      ? '笔端生出松烟旋风，送小狸奴扶摇上青云！'
      : '一笔勾风顺势走，这股墨风刮得甚合吾意！';
    const reason = forced
      ? isUpdraft
        ? '玩家指定「风」印并绘螺旋气旋，唤起上升气流'
        : '玩家指定「风」印，顺笔势生出定向疾风'
      : isUpdraft
        ? '识别到螺旋笔势，凝聚松烟上升气旋'
        : features.hasArrowHook
          ? '识别到带锋箭头笔势，沿箭向吹起御风'
          : '识别到流云 S 波纹笔势，化作顺向墨风';
    return { title, subtitle, anlingQuote, reason };
  }

  if (kind === 'ink_barrier') {
    const title = context.nearIceOrMire ? '画墨为障 · 冰面折锋' : '画墨为障';
    const subtitle = '青瓷高弹墨障 · 借力护案';
    const anlingQuote = context.nearIceOrMire
      ? '冰案滑溜莫惊慌，一弧青瓷障立定乾坤！'
      : '画弧成障弹力足，既可挡险又能借力折返！';
    const reason = forced
      ? '玩家指定「障」印，沿笔迹立起青瓷高弹墨障'
      : context.nearHazard
        ? '识别到险境旁的弧形笔势，筑起青瓷挡险墨障'
        : '识别到实地面 C 形弧笔，化作青瓷回弹墨障';
    return { title, subtitle, anlingQuote, reason };
  }

  if (kind === 'ink_weight') {
    const title =
      context.nearPressurePlate || context.nearCounterweight
        ? '点墨成镇 · 压枢启关'
        : '点墨成镇';
    const subtitle = '端砚玄石镇纸 · 12kg 实压机关';
    const anlingQuote =
      context.nearPressurePlate || context.nearCounterweight
        ? '圆墨落处化端砚镇纸，压得机关咔哒作响！'
        : '画圆凝墨千钧重，端溪老石镇书案！';
    const reason = forced
      ? '玩家指定「镇」印，凝落沉重端砚镇石'
      : context.nearPressurePlate || context.nearCounterweight
        ? '识别到机关旁的闭合圆笔，凝结重镇石压动机关'
        : '识别到紧凑闭合圆笔，凝成端砚镇纸重块';
    return { title, subtitle, anlingQuote, reason };
  }

  // ink_trampoline
  const title = '丹墨跃鼓';
  const subtitle = '朱砂丝面弹鼓 · 腾空跃障';
  const anlingQuote = '一折丹墨化春鼓，咚然一声送狸奴上房揭瓦！';
  const reason = forced
    ? '玩家指定「跃」印，落子朱砂弹跳鼓'
    : features.isSpringZigzag
      ? '识别到弹簧锯齿笔势，化作丹墨跃鼓'
      : '识别到中段尖锐 V/U 折角，化作丹墨弹跳鼓';
  return { title, subtitle, anlingQuote, reason };
}

function computeSuggestedDirection(
  kind: InkConstructKind,
  isUpdraft: boolean,
  worldPoints3D: InkWorldPoint3D[],
  features: InkStrokeFeatures,
  context: InkSceneContext
): [number, number, number] {
  if (kind === 'ink_wind' && isUpdraft) {
    return [0, 1, 0];
  }
  if (worldPoints3D.length < 2) {
    return [0, 0, -1];
  }

  // For arrow-hook strokes, compute wind direction along the shaft before the barb!
  if (kind === 'ink_wind' && features.hasArrowHook) {
    const shaftEndIdx = clamp(
      Math.round(features.tipHookIndexNorm * (worldPoints3D.length - 1)),
      1,
      worldPoints3D.length - 1
    );
    return normalizeHorizontalDirection(worldPoints3D[0], worldPoints3D[shaftEndIdx]);
  }

  // For trampoline, aim gently away from ball toward the stroke centroid (or along stroke start->end)
  if (kind === 'ink_trampoline') {
    let cx = 0;
    let cz = 0;
    for (const p of worldPoints3D) {
      cx += p[0];
      cz += p[2];
    }
    cx /= worldPoints3D.length;
    cz /= worldPoints3D.length;
    const dx = cx - context.ballPos[0];
    const dz = cz - context.ballPos[2];
    if (Math.hypot(dx, dz) > 0.35) {
      return normalizeHorizontalDirection(context.ballPos, [cx, context.ballPos[1], cz]);
    }
  }

  return normalizeHorizontalDirection(
    worldPoints3D[0],
    worldPoints3D[worldPoints3D.length - 1]
  );
}

/**
 * Instant zero-latency offline geometric + 3D context AI classifier for「一笔成案」.
 */
export function recognizeInkIntentLocal(
  points2D: InkStrokePoint2D[],
  worldPoints3D: InkWorldPoint3D[],
  context: InkSceneContext,
  forcedKind?: InkConstructKind | null
): InkIntentResult {
  const features = extractInkStrokeFeatures(points2D, worldPoints3D);
  const pointCount = Math.max(points2D.length, worldPoints3D.length);

  if (forcedKind) {
    const isUpdraft =
      forcedKind === 'ink_wind' &&
      (features.isSpiral || (features.windingLoops >= 0.9 && features.closureRatio < 0.42));
    const check = validateStrokeForKind(forcedKind, features.worldLength, pointCount);
    const inkCost = computeInkCost(forcedKind, features.worldLength);
    const copy = buildKindCopy(forcedKind, isUpdraft, context, features, true);
    const suggestedDirection = computeSuggestedDirection(
      forcedKind,
      isUpdraft,
      worldPoints3D,
      features,
      context
    );
    return {
      kind: forcedKind,
      confidence: 0.99,
      engineMode: 'local_ai',
      inkCost,
      title: copy.title,
      subtitle: copy.subtitle,
      anlingQuote: copy.anlingQuote,
      reason: copy.reason,
      worldLength: Number(features.worldLength.toFixed(2)),
      isUpdraft,
      suggestedDirection,
      valid: check.valid,
      invalidReason: check.invalidReason,
    };
  }

  // Score each of the 5 physical constructs by fusing 2D/3D stroke geometry + 3D scene priors
  const scores: Record<InkConstructKind, number> = {
    ink_bridge: 0.18,
    ink_wind: 0.1,
    ink_barrier: 0.12,
    ink_weight: 0.08,
    ink_trampoline: 0.08,
  };

  // 1. ink_weight: closed compact loop (or tight circle near pressure plate / counterweight)
  if (features.isClosedLoop) {
    scores.ink_weight += 0.78;
    if (features.worldSpanRadius <= 2.6) scores.ink_weight += 0.12;
  } else if (features.closureRatio < 0.42 && features.windingLoops >= 0.58 && !features.isSpiral) {
    scores.ink_weight += 0.54;
  }
  if (context.nearPressurePlate || context.nearCounterweight) {
    if (features.closureRatio < 0.48 || features.worldSpanRadius <= 1.8) {
      scores.ink_weight += 0.34;
    } else {
      scores.ink_weight += 0.1;
    }
  }
  if (context.spansGap && context.overVoidFraction > 0.5 && !context.nearPressurePlate && !context.nearCounterweight) {
    scores.ink_weight -= 0.32;
  }

  // 2. ink_trampoline: sharp V/U bounce notch near middle OR spring zigzag
  if (features.isSpringZigzag) {
    scores.ink_trampoline += 0.86;
  } else if (features.isVNotch) {
    scores.ink_trampoline += 0.82;
    if (features.peakCenterInflectionDeg >= 110) scores.ink_trampoline += 0.12;
  } else if (
    !features.isClosedLoop &&
    !features.isSpiral &&
    !features.hasArrowHook &&
    features.peakCenterInflectionDeg >= 82 &&
    features.curvatureRatio >= 0.24
  ) {
    scores.ink_trampoline += 0.46;
  }

  // 3. ink_wind: spiral coil (updraft), arrowhead hook, or smooth S-wave
  let isUpdraft = false;
  if (features.isSpiral) {
    scores.ink_wind += 0.88;
    isUpdraft = true;
  }
  if (features.hasArrowHook) {
    scores.ink_wind += 0.84;
  }
  if (features.isSWave) {
    scores.ink_wind += 0.78;
  }
  if (context.nearWindZone || context.hasPaperCrane) {
    scores.ink_wind += 0.22;
    if (features.isSpiral || (features.windingLoops >= 1.0 && features.closureRatio >= 0.15)) {
      isUpdraft = true;
      scores.ink_wind += 0.18;
    }
  }

  // 4. ink_barrier: smooth C-arc curve on/near solid track, ice, or hazard (not spanning a chasm)
  if (
    !features.isClosedLoop &&
    !features.isSpiral &&
    !features.isVNotch &&
    !features.hasArrowHook &&
    !features.isSWave
  ) {
    if (features.curvatureRatio >= 0.16 && !context.spansGap && context.overVoidFraction < 0.35) {
      scores.ink_barrier += 0.72 + Math.min(0.16, (features.curvatureRatio - 0.16) * 0.6);
    } else if (features.curvatureRatio >= 0.13 && (context.nearIceOrMire || context.nearHazard) && !context.spansGap) {
      scores.ink_barrier += 0.56;
    }
  }
  if ((context.nearIceOrMire || context.nearHazard) && !context.spansGap && context.overVoidFraction < 0.2) {
    scores.ink_barrier += 0.18;
  }
  if (context.spansGap || context.overVoidFraction >= 0.35) {
    scores.ink_barrier -= 0.34;
  }

  // 5. ink_bridge: open path spanning a gap or long straight/gently curved bridgeable stroke
  if (!features.isClosedLoop && !features.isSpiral && !features.isVNotch && !features.hasArrowHook && !features.isSWave) {
    if (context.spansGap) {
      scores.ink_bridge += 0.74;
    } else if (context.overVoidFraction >= 0.25) {
      scores.ink_bridge += 0.58;
    }
    if (features.worldLength >= 2.2 && features.curvatureRatio < 0.16) {
      scores.ink_bridge += 0.58;
    } else if (features.worldLength >= 1.6 && features.curvatureRatio < 0.16) {
      scores.ink_bridge += 0.42;
    }
    if (features.closureRatio >= 0.72) {
      scores.ink_bridge += 0.1;
    }
  }

  // Pick winning construct kind
  let bestKind: InkConstructKind = 'ink_bridge';
  let bestScore = -Infinity;
  let secondScore = -Infinity;
  for (const k of INK_CONSTRUCT_KINDS) {
    const s = scores[k];
    if (s > bestScore) {
      secondScore = bestScore;
      bestScore = s;
      bestKind = k;
    } else if (s > secondScore) {
      secondScore = s;
    }
  }

  const margin = Math.max(0, bestScore - Math.max(0, secondScore));
  const confidence = Number(clamp(0.58 + margin * 0.65, 0.55, 0.98).toFixed(2));
  const finalUpdraft = bestKind === 'ink_wind' ? isUpdraft : false;
  const check = validateStrokeForKind(bestKind, features.worldLength, pointCount);
  const inkCost = computeInkCost(bestKind, features.worldLength);
  const copy = buildKindCopy(bestKind, finalUpdraft, context, features, false);
  const suggestedDirection = computeSuggestedDirection(
    bestKind,
    finalUpdraft,
    worldPoints3D,
    features,
    context
  );

  return {
    kind: bestKind,
    confidence,
    engineMode: 'local_ai',
    inkCost,
    title: copy.title,
    subtitle: copy.subtitle,
    anlingQuote: copy.anlingQuote,
    reason: copy.reason,
    worldLength: Number(features.worldLength.toFixed(2)),
    isUpdraft: finalUpdraft,
    suggestedDirection,
    valid: check.valid,
    invalidReason: check.invalidReason,
  };
}

function isValidConstructKind(value: unknown): value is InkConstructKind {
  return typeof value === 'string' && (INK_CONSTRUCT_KINDS as readonly string[]).includes(value);
}

/**
 * Dual-mode AI intent recognizer: instant offline local classifier + optional live Cloud LLM
 * semantic enhancement (strict 3200ms timeout & safe fallback to local_ai).
 */
export async function recognizeInkIntentAsync(
  points2D: InkStrokePoint2D[],
  worldPoints3D: InkWorldPoint3D[],
  context: InkSceneContext,
  aiConfig: AiApiConfig,
  forcedKind?: InkConstructKind | null
): Promise<InkIntentResult> {
  const localRes = recognizeInkIntentLocal(points2D, worldPoints3D, context, forcedKind);

  if (
    forcedKind ||
    !localRes.valid ||
    !aiConfig.enabled ||
    !aiConfig.apiKey.trim() ||
    !aiConfig.endpoint.trim()
  ) {
    return localRes;
  }

  const features = extractInkStrokeFeatures(points2D, worldPoints3D);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);

  try {
    const payloadSummary = {
      geometry: {
        worldLengthM: Number(features.worldLength.toFixed(2)),
        closureRatio: Number(features.closureRatio.toFixed(2)),
        curvatureRatio: Number(features.curvatureRatio.toFixed(2)),
        windingLoops: Number(features.windingLoops.toFixed(2)),
        peakCenterInflectionDeg: Math.round(features.peakCenterInflectionDeg),
        hasArrowHook: features.hasArrowHook,
        isSWave: features.isSWave,
        isClosedLoop: features.isClosedLoop,
        isSpiral: features.isSpiral,
        isVNotch: features.isVNotch,
      },
      scene: {
        chapterTitle: context.chapterTitle,
        obstacleName: context.obstacleName,
        spansGap: context.spansGap,
        overVoidFraction: Number(context.overVoidFraction.toFixed(2)),
        nearIceOrMire: context.nearIceOrMire,
        nearWindZone: context.nearWindZone,
        nearPressurePlate: context.nearPressurePlate,
        nearCounterweight: context.nearCounterweight,
        nearHazard: context.nearHazard,
        hasPaperCrane: context.hasPaperCrane,
      },
      localGuess: localRes.kind,
    };

    const resp = await fetch(aiConfig.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiConfig.apiKey}`,
      },
      body: JSON.stringify({
        model: aiConfig.model || 'gpt-4o-mini',
        temperature: 0.35,
        max_tokens: 140,
        messages: [
          {
            role: 'system',
            content:
              '你是《滚墨惊案》「一笔成案」AI 笔意判官。根据玩家手绘几何特征与3D文房场景，从 ["ink_bridge","ink_wind","ink_barrier","ink_weight","ink_trampoline"] 中选出最合理的一项，返回严格 JSON：{"kind":"枚举值","title":"4-10字宋风造物名","anlingQuote":"不超过22字的幽默朱批评语","reason":"不超过24字的判定依据"}。不要输出任何多余解释。',
          },
          {
            role: 'user',
            content: JSON.stringify(payloadSummary),
          },
        ],
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);
    if (!resp.ok) return localRes;

    const data = await resp.json();
    const rawText: string = data?.choices?.[0]?.message?.content ?? '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return localRes;

    const parsed = JSON.parse(jsonMatch[0]);
    if (!isValidConstructKind(parsed.kind)) return localRes;

    const chosenKind = parsed.kind;
    const pointCount = Math.max(points2D.length, worldPoints3D.length);
    const check = validateStrokeForKind(chosenKind, features.worldLength, pointCount);
    if (!check.valid) return localRes;

    const isUpdraft =
      chosenKind === 'ink_wind' &&
      (features.isSpiral || (features.windingLoops >= 1.0 && features.closureRatio >= 0.15));
    const inkCost = computeInkCost(chosenKind, features.worldLength);
    const fallbackCopy = buildKindCopy(chosenKind, isUpdraft, context, features, false);
    const suggestedDirection = computeSuggestedDirection(
      chosenKind,
      isUpdraft,
      worldPoints3D,
      features,
      context
    );

    const title =
      typeof parsed.title === 'string' && parsed.title.trim().length >= 2
        ? parsed.title.trim().slice(0, 14)
        : fallbackCopy.title;
    const anlingQuote =
      typeof parsed.anlingQuote === 'string' && parsed.anlingQuote.trim().length >= 4
        ? parsed.anlingQuote.trim().replace(/^["「]|["」]$/g, '').slice(0, 32)
        : fallbackCopy.anlingQuote;
    const reason =
      typeof parsed.reason === 'string' && parsed.reason.trim().length >= 4
        ? parsed.reason.trim().slice(0, 34)
        : fallbackCopy.reason;

    return {
      kind: chosenKind,
      confidence: Math.max(localRes.confidence, 0.92),
      engineMode: 'cloud_llm',
      inkCost,
      title,
      subtitle: fallbackCopy.subtitle,
      anlingQuote,
      reason,
      worldLength: Number(features.worldLength.toFixed(2)),
      isUpdraft,
      suggestedDirection,
      valid: true,
    };
  } catch {
    clearTimeout(timer);
    return localRes;
  }
}

/**
 * Evaluates the player's creative calligraphy style for the Victory Poster & HUD summary.
 */
export function evaluateInkCreativity(stats: InkCreativityStats): InkCreativityEvaluation {
  const { inkCreatedCount, inkRemaining, constructCounts, falls } = stats;

  if (inkCreatedCount <= 0) {
    return {
      styleTitle: '素手宗师',
      styleBadge: '不借一墨',
      poeticReview: '一滴未落而踏平案头机枢，纯凭身法滚圆通关，端的是素手宗师气象！',
    };
  }

  const usedKinds = INK_CONSTRUCT_KINDS.filter((k) => (constructCounts[k] ?? 0) > 0);
  let topKind: InkConstructKind = usedKinds[0] ?? 'ink_bridge';
  let topCount = -1;
  for (const k of INK_CONSTRUCT_KINDS) {
    const c = constructCounts[k] ?? 0;
    if (c > topCount) {
      topCount = c;
      topKind = k;
    }
  }

  if (usedKinds.length >= 3 && inkCreatedCount >= 3) {
    return {
      styleTitle: '神笔造化',
      styleBadge: '一笔成案',
      poeticReview: `桥风障镇跃随心化生，${inkCreatedCount}笔写就奇思绝艺，案头万物皆听君号令！`,
    };
  }

  if (inkCreatedCount <= 2 && inkRemaining >= 65 && falls === 0) {
    return {
      styleTitle: '惜墨如金',
      styleBadge: '留白圣手',
      poeticReview: `仅落${inkCreatedCount}笔便定乾坤，剩墨盈砚毫发无损，深得宋画留白三昧！`,
    };
  }

  switch (topKind) {
    case 'ink_bridge':
      return {
        styleTitle: '墨桥飞渡',
        styleBadge: '架墨通幽',
        poeticReview: '挥毫架起墨竹飞桥，化书案沟壑为坦途，颇有清明上河虹桥遗韵。',
      };
    case 'ink_wind':
      return {
        styleTitle: '借风御墨',
        styleBadge: '笔底生风',
        poeticReview: '一笔勾动松烟清风，顺势御风而行，连博山熏炉都要甘拜下风！',
      };
    case 'ink_weight':
      return {
        styleTitle: '点石成金',
        styleBadge: '落墨千钧',
        poeticReview: '画圆凝成端砚重镇，巧压机枢破铜关，此乃真正的下笔如有神！',
      };
    case 'ink_trampoline':
      return {
        styleTitle: '丹墨惊鸿',
        styleBadge: '跃鼓凌云',
        poeticReview: '丹墨跃鼓一震冲霄，腾云越障如惊鸿照影，小狸奴直呼过瘾！',
      };
    case 'ink_barrier':
      return {
        styleTitle: '画障折锋',
        styleBadge: '青瓷护案',
        poeticReview: '寥寥弧墨筑起青瓷弹障，冰面借力折返如行云流水，妙到毫巅！',
      };
  }
}
