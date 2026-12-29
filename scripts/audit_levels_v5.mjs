#!/usr/bin/env node
/**
 * Inkroll Desk v5 — Automated Math, Geometry, Zero-Clipping & Solvability Auditor
 * Pure Node ESM, zero external dependencies.
 *
 * Audits src/levels/level_01.json, level_02.json, level_03.json across:
 *   1. Exact schema conformance & duplicate ID detection
 *   2. Stage/mechanism count >= 20 per level & anti-repetition variety audit
 *   3. Study hall perimeter & vertical safety envelope (X in [-42,42], Z in [-242,12], y_top >= -2.0, fallY == -8.2)
 *   4. 4 Regression Test Anchors (Test 1, Test 2, Test 3A, Test 3B)
 *   5. Navigability graph & seam audit (gap <= 0.16m or valid overlap <= 0.60m, step <= 0.16m, full spawn->goal reachability)
 *   6. Zero clipping / 3D AABB-OBB intersection audit across tracks, gates, pistons, switches, puzzleBlocks,
 *      sockets, bells, sweepers, turntables, seesaws, shuttles, checkpoints/lanterns, landmarks, and props
 *   7. Overpass vertical clearance >= 3.4m wherever upper & lower paths overlap in XZ
 *   8. Solvability & zero-softlock audit:
 *      - PressurePlate requiredMass achievable with reachable prior props (base=4.0, coin=+2.6, magnet=+1.8, cinnabar=+1.1, block=12.0)
 *      - PuzzleBlock spawn & socket inside supporting track with >= 0.9m push clearance around spawn
 *      - Projectile Switch & BellBridge have >= 3 coins reachable on launch deck & valid range <= 22m
 *      - BouncePad ballistic jump reaches landing track + non-bounce bypass exists
 *      - LowGate clearance in [1.30m, 1.45m]
 *      - Thermal updraft reaches upper terrace & >= 2 paper cranes reachable prior
 *      - Every prop sits cleanly on top of a track (trackTopY + radius*0.8 <= y <= trackTopY + 0.65)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const VALID_SURFACES = new Set(['wood', 'paper', 'bronze', 'brush', 'book', 'stone', 'bridge']);
const VALID_SHAPES = new Set(['box', 'brush_pair']);
const VALID_PROPS = new Set(['coin', 'cinnabar', 'paper', 'bamboo', 'celadon', 'magnet']);
const VALID_TRIG = new Set(['any', 'projectile', 'bump']);
const VALID_ACT = new Set(['reverse_wind', 'disable_wind', 'pause_piston', 'open_gate', 'extend_bridge']);
const VALID_PLATE_TARGETS = new Set(['gate', 'bridge', 'lift']);
const VALID_BLOCK_TARGETS = new Set(['gate', 'bridge', 'none']);

const PROP_META = {
  coin: { embedRadius: 0.16, mass: 2.6 },
  cinnabar: { embedRadius: 0.15, mass: 1.1 },
  paper: { embedRadius: 0.18, mass: 0.18 },
  bamboo: { embedRadius: 0.21, mass: 0.85 },
  celadon: { embedRadius: 0.13, mass: 0.7 },
  magnet: { embedRadius: 0.14, mass: 1.8 },
};

const BASE_BALL_MASS = 4.0;
const BLOCK_MASS = 12.0;
const BALL_RADIUS = 0.50;

const EXPECTED_PLANNED_GLBS = new Set([
  'mech_pressure_plate.glb',
  'mech_puzzle_block.glb',
  'mech_turntable_bagua.glb',
  'mech_wind_valve.glb',
  'env_ming_desk_set.glb',
]);

// ---------- 3D Math Utilities ----------

function isVec3(v) {
  return Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
}

/** Euler XYZ rotation matrix (matching Three.js default Euler order 'XYZ') */
function eulerXYZMatrix(rx = 0, ry = 0, rz = 0) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rx * Ry * Rz
  return [
    [cy * cz, -cy * sz, sy],
    [cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy],
    [sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy],
  ];
}

function matMulVec(M, v) {
  return [
    M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
    M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
    M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
  ];
}

function matTMulVec(M, v) {
  return [
    M[0][0] * v[0] + M[1][0] * v[1] + M[2][0] * v[2],
    M[0][1] * v[0] + M[1][1] * v[1] + M[2][1] * v[2],
    M[0][2] * v[0] + M[1][2] * v[1] + M[2][2] * v[2],
  ];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vecLen(v) {
  return Math.hypot(v[0], v[1], v[2]);
}

/** Build an OBB from center, size [w,h,l], rotation [rx,ry,rz] */
function makeOBB(center, size, rot = [0, 0, 0]) {
  const M = eulerXYZMatrix(rot[0], rot[1], rot[2]);
  const axes = [
    [M[0][0], M[1][0], M[2][0]],
    [M[0][1], M[1][1], M[2][1]],
    [M[0][2], M[1][2], M[2][2]],
  ];
  const half = [size[0] * 0.5, size[1] * 0.5, size[2] * 0.5];
  // Compute world AABB
  const ext = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    ext[i] =
      Math.abs(axes[0][i]) * half[0] +
      Math.abs(axes[1][i]) * half[1] +
      Math.abs(axes[2][i]) * half[2];
  }
  const aabb = {
    minX: center[0] - ext[0], maxX: center[0] + ext[0],
    minY: center[1] - ext[1], maxY: center[1] + ext[1],
    minZ: center[2] - ext[2], maxZ: center[2] + ext[2],
  };
  return { center, size, rot, M, axes, half, aabb };
}

/** Separating Axis Theorem (SAT) minimum penetration depth between two 3D OBBs (>0 means intersecting) */
function obbPenetrationDepth(A, B) {
  // Fast AABB reject
  if (
    A.aabb.maxX <= B.aabb.minX || A.aabb.minX >= B.aabb.maxX ||
    A.aabb.maxY <= B.aabb.minY || A.aabb.minY >= B.aabb.maxY ||
    A.aabb.maxZ <= B.aabb.minZ || A.aabb.minZ >= B.aabb.maxZ
  ) {
    return 0;
  }
  const T = [B.center[0] - A.center[0], B.center[1] - A.center[1], B.center[2] - A.center[2]];
  const testAxes = [...A.axes, ...B.axes];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const c = cross3(A.axes[i], B.axes[j]);
      const l = vecLen(c);
      if (l > 1e-5) testAxes.push([c[0] / l, c[1] / l, c[2] / l]);
    }
  }
  let minOverlap = Infinity;
  for (const axis of testAxes) {
    const rA =
      A.half[0] * Math.abs(dot3(A.axes[0], axis)) +
      A.half[1] * Math.abs(dot3(A.axes[1], axis)) +
      A.half[2] * Math.abs(dot3(A.axes[2], axis));
    const rB =
      B.half[0] * Math.abs(dot3(B.axes[0], axis)) +
      B.half[1] * Math.abs(dot3(B.axes[1], axis)) +
      B.half[2] * Math.abs(dot3(B.axes[2], axis));
    const dist = Math.abs(dot3(T, axis));
    const overlap = rA + rB - dist;
    if (overlap <= 0) return 0;
    if (overlap < minOverlap) minOverlap = overlap;
  }
  return minOverlap;
}

/** Exact top surface Y of a track segment at world (x, z), or null if (x, z) outside footprint */
function sampleTrackTopY(track, x, z, marginXZ = 0.02) {
  if (track.shape === 'brush_pair') {
    const [spacing, rad, len] = track.size;
    const halfW = spacing * 0.5 + rad;
    const halfL = len * 0.5;
    if (
      Math.abs(x - track.position[0]) <= halfW + marginXZ &&
      Math.abs(z - track.position[2]) <= halfL + marginXZ
    ) {
      // Ball bottom rests cradled between the two capsules at cy + sqrt((R+rad)^2 - (spacing/2)^2) - R
      const rSum = BALL_RADIUS + rad;
      const halfSep = spacing * 0.5;
      const cradleOffset = Math.sqrt(Math.max(0, rSum * rSum - halfSep * halfSep)) - BALL_RADIUS;
      return track.position[1] + cradleOffset;
    }
    return null;
  }
  const rot = track.rotation ?? [0, 0, 0];
  const [cx, cy, cz] = track.position;
  const [w, h, l] = track.size;
  const halfX = w * 0.5;
  const halfY = h * 0.5;
  const halfZ = l * 0.5;

  if (Math.abs(rot[0]) < 1e-5 && Math.abs(rot[1]) < 1e-5 && Math.abs(rot[2]) < 1e-5) {
    if (Math.abs(x - cx) <= halfX + marginXZ && Math.abs(z - cz) <= halfZ + marginXZ) {
      return cy + halfY;
    }
    return null;
  }

  // Solve for world Y where local point (lx, +halfY, lz) maps to world (x, y, z)
  // Using vertical ray (x, t, z) intersecting top plane of OBB in local space:
  const M = eulerXYZMatrix(rot[0], rot[1], rot[2]);
  // World normal of local +Y axis is col 1 of M: n = [M[0][1], M[1][1], M[2][1]]
  const n = [M[0][1], M[1][1], M[2][1]];
  if (Math.abs(n[1]) < 0.25) return null;
  // Point on top plane: P0 = center + n * halfY
  const p0 = [cx + n[0] * halfY, cy + n[1] * halfY, cz + n[2] * halfY];
  // dot(n, [x - p0x, y - p0y, z - p0z]) = 0 => y = p0y - (n[0]*(x-p0x) + n[2]*(z-p0z)) / n[1]
  const y = p0[1] - (n[0] * (x - p0[0]) + n[2] * (z - p0[2])) / n[1];
  // Transform [x-cx, y-cy, z-cz] to local coords to verify within [-halfX, halfX] x [-halfZ, halfZ]
  const loc = matTMulVec(M, [x - cx, y - cy, z - cz]);
  if (Math.abs(loc[0]) <= halfX + marginXZ && Math.abs(loc[2]) <= halfZ + marginXZ) {
    return y;
  }
  return null;
}

/** 2D horizontal gap & overlap between two XZ rectangles */
function rectXZRelation(A, B) {
  const gapX = Math.max(0, Math.max(A.minX - B.maxX, B.minX - A.maxX));
  const gapZ = Math.max(0, Math.max(A.minZ - B.maxZ, B.minZ - A.maxZ));
  const gap = Math.hypot(gapX, gapZ);
  const ovX = Math.max(0, Math.min(A.maxX, B.maxX) - Math.max(A.minX, B.minX));
  const ovZ = Math.max(0, Math.min(A.maxZ, B.maxZ) - Math.max(A.minZ, B.minZ));
  return { gap, gapX, gapZ, ovX, ovZ, overlaps: ovX > 0 && ovZ > 0 };
}

/** 2D horizontal gap between circle (cx, cz, r) and XZ rectangle */
function circleRectXZGap(cx, cz, r, rect) {
  const nearestX = Math.max(rect.minX, Math.min(cx, rect.maxX));
  const nearestZ = Math.max(rect.minZ, Math.min(cz, rect.maxZ));
  const dist = Math.hypot(cx - nearestX, cz - nearestZ);
  return { gap: Math.max(0, dist - r), overlap: Math.max(0, r - dist), nearestX, nearestZ };
}

/** Build walkable surfaces list for a level (tracks + mechanisms) */
function collectWalkableSurfaces(level) {
  const nodes = [];

  for (const t of level.tracks ?? []) {
    if (t.shape === 'brush_pair') {
      const [spacing, rad, len] = t.size;
      const w = spacing + rad * 2;
      const obb = makeOBB(t.position, [w, rad * 2, len], [0, 0, 0]);
      const rSum = BALL_RADIUS + rad;
      const cradleY = t.position[1] + Math.sqrt(Math.max(0, rSum * rSum - (spacing * 0.5) ** 2)) - BALL_RADIUS;
      nodes.push({
        id: t.id,
        kind: 'track_brush',
        isDynamic: false,
        obb,
        rect: obb.aabb,
        topYMin: cradleY,
        topYMax: cradleY,
        sampleTopY: (x, z, m = 0.02) => sampleTrackTopY(t, x, z, m),
        raw: t,
      });
    } else {
      const rot = t.rotation ?? [0, 0, 0];
      const obb = makeOBB(t.position, t.size, rot);
      // Sample 4 corners of top face to find min/max topY
      const [w, h, l] = t.size;
      const corners = [
        [-w * 0.5, h * 0.5, -l * 0.5],
        [w * 0.5, h * 0.5, -l * 0.5],
        [-w * 0.5, h * 0.5, l * 0.5],
        [w * 0.5, h * 0.5, l * 0.5],
      ].map((c) => {
        const wv = matMulVec(obb.M, c);
        return [t.position[0] + wv[0], t.position[1] + wv[1], t.position[2] + wv[2]];
      });
      const ys = corners.map((c) => c[1]);
      nodes.push({
        id: t.id,
        kind: 'track_box',
        isDynamic: false,
        obb,
        rect: obb.aabb,
        topYMin: Math.min(...ys),
        topYMax: Math.max(...ys),
        sampleTopY: (x, z, m = 0.02) => sampleTrackTopY(t, x, z, m),
        raw: t,
      });
    }
  }

  for (const ss of level.seesaws ?? []) {
    const obb = makeOBB(ss.pivot, ss.size, [0, 0, 0]);
    const topY = ss.pivot[1] + ss.size[1] * 0.5;
    nodes.push({
      id: ss.id,
      kind: 'seesaw',
      isDynamic: true,
      obb,
      rect: obb.aabb,
      topYMin: topY,
      topYMax: topY,
      sampleTopY: (x, z, m = 0.02) =>
        x >= obb.aabb.minX - m && x <= obb.aabb.maxX + m && z >= obb.aabb.minZ - m && z <= obb.aabb.maxZ + m
          ? topY
          : null,
      raw: ss,
    });
  }

  for (const sh of level.shuttles ?? []) {
    // Shuttle carries player cleanly between start dock and end dock
    const [w, h, l] = sh.size;
    const startObb = makeOBB([sh.start[0], sh.start[1] - h * 0.5, sh.start[2]], sh.size);
    const endObb = makeOBB([sh.end[0], sh.end[1] - h * 0.5, sh.end[2]], sh.size);
    nodes.push({
      id: `${sh.id}@start`,
      mechId: sh.id,
      kind: 'shuttle',
      isDynamic: true,
      obb: startObb,
      rect: startObb.aabb,
      topYMin: sh.start[1],
      topYMax: sh.start[1],
      sampleTopY: () => sh.start[1],
      pairedId: `${sh.id}@end`,
      raw: sh,
    });
    nodes.push({
      id: `${sh.id}@end`,
      mechId: sh.id,
      kind: 'shuttle',
      isDynamic: true,
      obb: endObb,
      rect: endObb.aabb,
      topYMin: sh.end[1],
      topYMax: sh.end[1],
      sampleTopY: () => sh.end[1],
      pairedId: `${sh.id}@start`,
      raw: sh,
    });
  }

  for (const pt of level.pistons ?? []) {
    if (pt.mode !== 'lift') continue;
    const [w, h, l] = pt.size;
    const botY = pt.base[1];
    const topY = pt.base[1] + pt.travelY;
    const botObb = makeOBB([pt.base[0], botY - h * 0.5, pt.base[2]], pt.size);
    const topObb = makeOBB([pt.base[0], topY - h * 0.5, pt.base[2]], pt.size);
    nodes.push({
      id: `${pt.id}@bot`,
      mechId: pt.id,
      kind: 'lift',
      isDynamic: true,
      obb: botObb,
      rect: botObb.aabb,
      topYMin: botY,
      topYMax: botY,
      sampleTopY: () => botY,
      pairedId: `${pt.id}@top`,
      raw: pt,
    });
    nodes.push({
      id: `${pt.id}@top`,
      mechId: pt.id,
      kind: 'lift',
      isDynamic: true,
      obb: topObb,
      rect: topObb.aabb,
      topYMin: topY,
      topYMax: topY,
      sampleTopY: () => topY,
      pairedId: `${pt.id}@bot`,
      raw: pt,
    });
  }

  for (const tt of level.turntables ?? []) {
    const h = tt.height ?? 0.28;
    const r = tt.radius;
    const obb = makeOBB([tt.center[0], tt.center[1] - h * 0.5, tt.center[2]], [r * 2, h, r * 2]);
    nodes.push({
      id: tt.id,
      kind: 'turntable',
      isDynamic: true,
      isCircle: true,
      cx: tt.center[0],
      cz: tt.center[2],
      radius: r,
      obb,
      rect: obb.aabb,
      topYMin: tt.center[1],
      topYMax: tt.center[1],
      sampleTopY: (x, z, m = 0.02) =>
        Math.hypot(x - tt.center[0], z - tt.center[2]) <= r + m ? tt.center[1] : null,
      raw: tt,
    });
  }

  for (const bb of level.bellBridges ?? []) {
    const axis = bb.bridgeAxis === 'x' ? 'x' : 'z';
    const dir =
      axis === 'x'
        ? bb.bridgePivot[0] < bb.bellPivot[0] ? 1 : -1
        : bb.bridgePivot[2] < bb.bellPivot[2] ? 1 : -1;
    const halfSpan = dir * (axis === 'x' ? bb.bridgeSize[0] : bb.bridgeSize[2]) * 0.5;
    const center = [
      bb.bridgePivot[0] + (axis === 'x' ? halfSpan : 0),
      bb.bridgePivot[1],
      bb.bridgePivot[2] + (axis === 'z' ? halfSpan : 0),
    ];
    const obb = makeOBB(center, bb.bridgeSize);
    const topY = center[1] + bb.bridgeSize[1] * 0.5;
    nodes.push({
      id: `bridge:${bb.id}`,
      kind: 'bell_bridge',
      isDynamic: true,
      obb,
      rect: obb.aabb,
      topYMin: topY,
      topYMax: topY,
      sampleTopY: () => topY,
      raw: bb,
    });
  }

  for (const pb of level.puzzleBlocks ?? []) {
    if (pb.targetType === 'bridge') {
      const obb = makeOBB(pb.targetPos, pb.targetSize, pb.targetRot ?? [0, 0, 0]);
      const topY = pb.targetPos[1] + pb.targetSize[1] * 0.5;
      nodes.push({
        id: `bridge:${pb.id}`,
        kind: 'linked_bridge',
        isDynamic: true,
        obb,
        rect: obb.aabb,
        topYMin: topY,
        topYMax: topY,
        sampleTopY: () => topY,
        raw: pb,
      });
    }
  }

  for (const pp of level.pressurePlates ?? []) {
    if (pp.targetType === 'bridge') {
      const obb = makeOBB(pp.targetPos, pp.targetSize, pp.targetRot ?? [0, 0, 0]);
      const topY = pp.targetPos[1] + pp.targetSize[1] * 0.5;
      nodes.push({
        id: `bridge:${pp.id}`,
        kind: 'linked_bridge',
        isDynamic: true,
        obb,
        rect: obb.aabb,
        topYMin: topY,
        topYMax: topY,
        sampleTopY: () => topY,
        raw: pp,
      });
    }
  }

  for (const sw of level.switches ?? []) {
    if (sw.action === 'extend_bridge' && sw.targetPos && sw.targetSize) {
      const obb = makeOBB(sw.targetPos, sw.targetSize, sw.targetRot ?? [0, 0, 0]);
      const topY = sw.targetPos[1] + sw.targetSize[1] * 0.5;
      nodes.push({
        id: `bridge:${sw.id}`,
        kind: 'linked_bridge',
        isDynamic: true,
        obb,
        rect: obb.aabb,
        topYMin: topY,
        topYMax: topY,
        sampleTopY: () => topY,
        raw: sw,
      });
    }
  }

  return nodes;
}

/** Find supporting static track(s) at (x, z) closest below yRef */
function findSupportingTrack(tracks, x, z, yRef = null, marginXZ = 0.05) {
  let best = null;
  let bestScore = Infinity;
  for (const t of tracks) {
    const ty = sampleTrackTopY(t, x, z, marginXZ);
    if (ty === null) continue;
    const score = yRef === null ? 0 : Math.abs(yRef - ty);
    if (score < bestScore) {
      bestScore = score;
      best = { track: t, topY: ty };
    }
  }
  return best;
}

/** Count distinct puzzle/obstacle stages & check anti-repetition variety */
function auditStageVariety(level, expectedMinStages, errors, notes) {
  const stages = [];
  // Map every stage-creating feature with a progression key (approximate Z/order)
  for (const t of level.tracks ?? []) {
    if (t.shape === 'brush_pair') stages.push({ type: 'brush_rail', id: t.id, z: t.position[2] });
    else if (t.rotation && Math.abs(t.rotation[0]) >= 0.10) stages.push({ type: 'slope_or_slide', id: t.id, z: t.position[2] });
    else if (t.surface === 'bridge' && Math.max(t.size[0], t.size[2]) >= 8.0) stages.push({ type: 'arch_bridge', id: t.id, z: t.position[2] });
    else if (t.rotation && Math.abs(t.rotation[2]) >= 0.03) stages.push({ type: 'banked_curve', id: t.id, z: t.position[2] });
  }
  for (const wz of level.windZones ?? []) {
    if (wz.kind === 'thermal') stages.push({ type: 'thermal_updraft', id: wz.id, z: wz.center[2] });
    else stages.push({ type: 'crosswind', id: wz.id, z: wz.center[2] });
  }
  for (const mz of level.magneticZones ?? []) stages.push({ type: 'magnetic_ruler', id: mz.id, z: mz.center[2] });
  for (const p of level.pendulums ?? []) stages.push({ type: 'pendulum', id: p.id, z: p.pivot[2] });
  for (const sw of level.sweepers ?? []) stages.push({ type: 'sweeper', id: sw.id, z: sw.pivot[2] });
  for (const ss of level.seesaws ?? []) stages.push({ type: 'seesaw', id: ss.id, z: ss.pivot[2] });
  for (const sh of level.shuttles ?? []) stages.push({ type: 'shuttle', id: sh.id, z: (sh.start[2] + sh.end[2]) * 0.5 });
  for (const pt of level.pistons ?? []) stages.push({ type: pt.mode === 'lift' ? 'jade_lift' : 'jade_crusher', id: pt.id, z: pt.base[2] });
  for (const lg of level.lowGates ?? []) stages.push({ type: 'low_gate', id: lg.id, z: lg.center[2] });
  for (const bp of level.bouncePads ?? []) stages.push({ type: 'bounce_pad', id: bp.id, z: bp.center[2] });
  for (const bb of level.bellBridges ?? []) {
    stages.push({
      type: (bb.extraBellPivots?.length ?? 0) > 0 ? 'dual_bell_bridge' : 'bell_bridge',
      id: bb.id,
      z: bb.bellPivot[2],
    });
  }
  for (const pp of level.pressurePlates ?? []) {
    stages.push({
      type: pp.timedSec ? 'timed_speed_plate' : 'weight_pressure_plate',
      id: pp.id,
      z: pp.position[2],
    });
  }
  for (const pb of level.puzzleBlocks ?? []) stages.push({ type: 'puzzle_block', id: pb.id, z: pb.spawn[2] });
  for (const tt of level.turntables ?? []) stages.push({ type: 'bagua_turntable', id: tt.id, z: tt.center[2] });
  for (const sw of level.switches ?? []) stages.push({ type: 'dragon_switch', id: sw.id, z: sw.position[2] });

  // Deduplicate co-located grouped challenges (e.g., twin pistons / twin pendulums / paired brush rails)
  // while still verifying rich stage count >= expectedMinStages
  const rawMechCount = stages.length;
  const distinctCategories = new Set(stages.map((s) => s.type));

  // Verify all 5 v5 brain-teasing puzzle families exist in each level!
  const requiredV5 = [
    ['pressurePlates', (level.pressurePlates ?? []).length],
    ['puzzleBlocks', (level.puzzleBlocks ?? []).length],
    ['turntables', (level.turntables ?? []).length],
    ['switches', (level.switches ?? []).length],
    ['bellBridges', (level.bellBridges ?? []).length],
  ];
  for (const [name, cnt] of requiredV5) {
    if (cnt < 1) {
      errors.push(`[Variety] Missing required v5 puzzle mechanism family "${name}"`);
    }
  }

  // Check anti-repetition along descending Z progression (ignore multi-unit sets like 3-crusher corridor where 1 switch interacts)
  const ordered = [...stages].sort((a, b) => b.z - a.z);
  const SIMPLE_OBS = new Set(['sweeper', 'pendulum', 'seesaw', 'shuttle', 'crosswind']);
  let runType = null;
  let runLen = 0;
  for (const st of ordered) {
    if (SIMPLE_OBS.has(st.type) && st.type === runType) {
      runLen++;
      if (runLen > 2) {
        errors.push(`[Variety] >2 consecutive simple obstacles of type "${st.type}" ending at ${st.id}`);
      }
    } else {
      runType = st.type;
      runLen = 1;
    }
  }

  if (rawMechCount < expectedMinStages) {
    errors.push(`[Variety] Mechanism/stage count ${rawMechCount} < required ${expectedMinStages}`);
  }
  if (distinctCategories.size < 11) {
    errors.push(`[Variety] Only ${distinctCategories.size} distinct obstacle/puzzle categories (need >= 11)`);
  }

  notes.push(
    `Stages/Mechanisms=${rawMechCount} (categories=${distinctCategories.size}, plates=${(level.pressurePlates ?? []).length}, blocks=${(level.puzzleBlocks ?? []).length}, turntables=${(level.turntables ?? []).length}, switches=${(level.switches ?? []).length}, bells=${(level.bellBridges ?? []).length}, checkpoints=${(level.checkpoints ?? []).length})`
  );
}

// ---------- Main Per-Level Audit ----------

function auditLevel(levelPath, expected) {
  const errors = [];
  const warnings = [];
  const notes = [];

  const rawText = fs.readFileSync(levelPath, 'utf8');
  let level;
  try {
    level = JSON.parse(rawText);
  } catch (e) {
    return { id: path.basename(levelPath), errors: [`Invalid JSON: ${e.message}`], warnings, notes };
  }

  // 1. Schema conformance & unique IDs
  if (level.id !== expected.id) errors.push(`[Schema] Expected id="${expected.id}", got "${level.id}"`);
  if (typeof level.title !== 'string' || !level.title.trim()) errors.push('[Schema] Missing title');
  if (!isVec3(level.spawn)) errors.push('[Schema] Invalid spawn vec3');
  if (level.fallY !== -8.2) errors.push(`[Schema] fallY must be -8.2, got ${level.fallY}`);
  if (!level.goal || !isVec3(level.goal.position) || typeof level.goal.radius !== 'number') {
    errors.push('[Schema] Invalid goal specification');
  }
  if ((level.checkpoints ?? []).length !== expected.checkpoints) {
    errors.push(`[Schema] Expected ${expected.checkpoints} checkpoints, got ${(level.checkpoints ?? []).length}`);
  }

  const allIds = new Set();
  const trackIds = new Set();
  const windIds = new Set();
  const pistonIds = new Set();

  function registerId(id, category) {
    if (typeof id !== 'string' || !id.trim()) {
      errors.push(`[Schema] Missing id in ${category}`);
      return;
    }
    if (allIds.has(id)) {
      errors.push(`[Schema] Duplicate id "${id}" (in ${category})`);
    }
    allIds.add(id);
  }

  for (const t of level.tracks ?? []) {
    registerId(t.id, 'tracks');
    trackIds.add(t.id);
    if (!VALID_SHAPES.has(t.shape)) errors.push(`[Schema] Invalid track shape "${t.shape}" on ${t.id}`);
    if (!VALID_SURFACES.has(t.surface)) errors.push(`[Schema] Invalid track surface "${t.surface}" on ${t.id}`);
    if (!isVec3(t.position) || !isVec3(t.size)) errors.push(`[Schema] Invalid pos/size on track ${t.id}`);
    if (t.size && t.size.some((v) => v <= 0)) errors.push(`[Schema] Non-positive size on track ${t.id}`);
    if (t.rotation && !isVec3(t.rotation)) errors.push(`[Schema] Invalid rotation on track ${t.id}`);
  }
  for (const p of level.props ?? []) {
    registerId(p.id, 'props');
    if (!VALID_PROPS.has(p.type)) errors.push(`[Schema] Invalid prop type "${p.type}" on ${p.id}`);
    if (!isVec3(p.position)) errors.push(`[Schema] Invalid prop position on ${p.id}`);
  }
  for (const wz of level.windZones ?? []) {
    registerId(wz.id, 'windZones');
    windIds.add(wz.id);
    if (wz.kind !== 'crosswind' && wz.kind !== 'thermal') errors.push(`[Schema] Invalid windZone kind on ${wz.id}`);
    if (!isVec3(wz.center) || !isVec3(wz.halfSize) || !isVec3(wz.force)) errors.push(`[Schema] Invalid vec3 on windZone ${wz.id}`);
  }
  for (const mz of level.magneticZones ?? []) {
    registerId(mz.id, 'magneticZones');
    if (!isVec3(mz.center) || !isVec3(mz.halfSize)) errors.push(`[Schema] Invalid vec3 on magneticZone ${mz.id}`);
  }
  for (const p of level.pendulums ?? []) registerId(p.id, 'pendulums');
  for (const sw of level.sweepers ?? []) registerId(sw.id, 'sweepers');
  for (const ss of level.seesaws ?? []) registerId(ss.id, 'seesaws');
  for (const sh of level.shuttles ?? []) registerId(sh.id, 'shuttles');
  for (const pt of level.pistons ?? []) {
    registerId(pt.id, 'pistons');
    pistonIds.add(pt.id);
    if (pt.mode !== 'lift' && pt.mode !== 'crusher') errors.push(`[Schema] Invalid piston mode on ${pt.id}`);
  }
  for (const lg of level.lowGates ?? []) registerId(lg.id, 'lowGates');
  for (const ip of level.inkPuddles ?? []) registerId(ip.id, 'inkPuddles');
  for (const bp of level.bouncePads ?? []) registerId(bp.id, 'bouncePads');
  for (const bb of level.bellBridges ?? []) registerId(bb.id, 'bellBridges');
  for (const pp of level.pressurePlates ?? []) {
    registerId(pp.id, 'pressurePlates');
    if (!VALID_PLATE_TARGETS.has(pp.targetType)) errors.push(`[Schema] Invalid targetType on pressurePlate ${pp.id}`);
    if (!isVec3(pp.position) || !isVec3(pp.targetPos) || !isVec3(pp.targetSize)) {
      errors.push(`[Schema] Invalid vec3 on pressurePlate ${pp.id}`);
    }
  }
  for (const pb of level.puzzleBlocks ?? []) {
    registerId(pb.id, 'puzzleBlocks');
    if (!VALID_BLOCK_TARGETS.has(pb.targetType)) errors.push(`[Schema] Invalid targetType on puzzleBlock ${pb.id}`);
    if (!isVec3(pb.spawn) || !isVec3(pb.socketPos) || !isVec3(pb.targetPos) || !isVec3(pb.targetSize)) {
      errors.push(`[Schema] Invalid vec3 on puzzleBlock ${pb.id}`);
    }
  }
  for (const tt of level.turntables ?? []) {
    registerId(tt.id, 'turntables');
    if (!isVec3(tt.center) || typeof tt.radius !== 'number' || typeof tt.speed !== 'number') {
      errors.push(`[Schema] Invalid fields on turntable ${tt.id}`);
    }
  }
  for (const sw of level.switches ?? []) {
    registerId(sw.id, 'switches');
    if (!VALID_TRIG.has(sw.triggerBy)) errors.push(`[Schema] Invalid triggerBy on switch ${sw.id}`);
    if (!VALID_ACT.has(sw.action)) errors.push(`[Schema] Invalid action on switch ${sw.id}`);
    const tIds = [...(sw.targetId ? [sw.targetId] : []), ...(sw.targetIds ?? [])];
    if (sw.action === 'reverse_wind' || sw.action === 'disable_wind') {
      if (tIds.length === 0) errors.push(`[Schema] Wind switch ${sw.id} missing targetId`);
      for (const tid of tIds) {
        if (!windIds.has(tid)) errors.push(`[Schema] Switch ${sw.id} references unknown windZone "${tid}"`);
      }
    }
    if (sw.action === 'pause_piston') {
      if (tIds.length === 0) errors.push(`[Schema] Piston switch ${sw.id} missing targetId`);
      for (const tid of tIds) {
        if (!pistonIds.has(tid)) errors.push(`[Schema] Switch ${sw.id} references unknown piston "${tid}"`);
      }
    }
  }

  // Verify landmark GLB paths exist in public/models or planned v5 GLBs
  const modelsDir = path.join(ROOT, 'public', 'models');
  const existingModels = new Set(fs.existsSync(modelsDir) ? fs.readdirSync(modelsDir) : []);
  for (const lm of level.landmarks ?? []) {
    const file = path.basename(lm.model);
    if (!existingModels.has(file) && !EXPECTED_PLANNED_GLBS.has(file)) {
      errors.push(`[Assets] Landmark references missing GLB: ${lm.model}`);
    }
  }

  // 2. Variety & Stage Count Audit
  auditStageVariety(level, expected.minStages, errors, notes);

  // 3. Collect all walkable surfaces & check Study Hall Perimeter Bounds
  const surfaces = collectWalkableSurfaces(level);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minTopY = Infinity, maxTopY = -Infinity;
  for (const s of surfaces) {
    minX = Math.min(minX, s.rect.minX);
    maxX = Math.max(maxX, s.rect.maxX);
    minZ = Math.min(minZ, s.rect.minZ);
    maxZ = Math.max(maxZ, s.rect.maxZ);
    minTopY = Math.min(minTopY, s.topYMin);
    maxTopY = Math.max(maxTopY, s.topYMax);
    if (s.rect.minX < -42 || s.rect.maxX > 42) {
      errors.push(`[Bounds] Surface ${s.id} exceeds Study Hall X envelope [-42, +42]: [${s.rect.minX.toFixed(2)}, ${s.rect.maxX.toFixed(2)}]`);
    }
    if (s.rect.minZ < -242 || s.rect.maxZ > 12) {
      errors.push(`[Bounds] Surface ${s.id} exceeds Study Hall Z envelope [-242, +12]: [${s.rect.minZ.toFixed(2)}, ${s.rect.maxZ.toFixed(2)}]`);
    }
    if (s.topYMin < -2.0) {
      errors.push(`[Bounds] Surface ${s.id} topY ${s.topYMin.toFixed(2)} < -2.0m safety floor`);
    }
  }
  notes.push(
    `Envelope X=[${minX.toFixed(1)}, ${maxX.toFixed(1)}], Z=[${minZ.toFixed(1)}, ${maxZ.toFixed(1)}], Y_top=[${minTopY.toFixed(2)}, ${maxTopY.toFixed(2)}]`
  );

  // 4. Zero-Clipping & Overpass Clearance Audit across ALL Static Tracks
  const staticSurfaces = surfaces.filter((s) => !s.isDynamic);
  for (let i = 0; i < staticSurfaces.length; i++) {
    for (let j = i + 1; j < staticSurfaces.length; j++) {
      const A = staticSurfaces[i];
      const B = staticSurfaces[j];
      const rel = rectXZRelation(A.rect, B.rect);
      if (!rel.overlaps) continue;

      const pen = obbPenetrationDepth(A.obb, B.obb);
      // Determine whether this is an intended shallow seam join (slope/rail/bypass overlap <= 0.65m along one axis)
      // vs an illegal clipping intersection vs an overpass!
      const verticalGap = Math.max(A.rect.minY - B.rect.maxY, B.rect.minY - A.rect.maxY);

      if (verticalGap > 0.25) {
        // Vertical overpass! Verify clearance >= 3.4m between lower topY and upper bottomY!
        const lower = A.topYMax < B.topYMin ? A : B;
        const upper = lower === A ? B : A;
        const clearance = upper.rect.minY - lower.topYMax;
        if (clearance < 3.4) {
          errors.push(
            `[Overpass] Vertical clearance between ${lower.id} (top=${lower.topYMax.toFixed(2)}) and ${upper.id} (bot=${upper.rect.minY.toFixed(2)}) is ${clearance.toFixed(2)}m < 3.40m`
          );
        }
      } else if (pen > 0.02) {
        // Check if it's an intentional seam splice (slope/brush_pair/bypass/deck butt with overlap <= 0.65m in at least one XZ axis)
        const minHorizOv = Math.min(rel.ovX, rel.ovZ);
        const isAllowedJoin =
          minHorizOv <= 0.65 &&
          (A.kind === 'track_brush' ||
            B.kind === 'track_brush' ||
            (A.raw.rotation && A.raw.rotation.some((r) => Math.abs(r) > 0.01)) ||
            (B.raw.rotation && B.raw.rotation.some((r) => Math.abs(r) > 0.01)) ||
            A.raw.surface === 'bronze' ||
            B.raw.surface === 'bronze' ||
            minHorizOv <= 0.35);
        if (!isAllowedJoin) {
          errors.push(
            `[Clipping] Static track solid overlap between ${A.id} and ${B.id}: SAT pen=${pen.toFixed(3)}m, ovXZ=(${rel.ovX.toFixed(2)}, ${rel.ovZ.toFixed(2)})`
          );
        }
      }
    }
  }

  // 4B. Dynamic Moving Mechanisms vs Static Tracks Clipping Check!
  // Turntables, seesaws, shuttles, and lifts MUST NOT solidly intersect stationary tracks!
  for (const dyn of surfaces.filter((s) => s.kind === 'turntable' || s.kind === 'seesaw' || s.kind === 'shuttle' || s.kind === 'lift')) {
    for (const st of staticSurfaces) {
      if (dyn.isCircle) {
        const cr = circleRectXZGap(dyn.cx, dyn.cz, dyn.radius, st.rect);
        const yOverlap = Math.min(dyn.rect.maxY, st.rect.maxY) - Math.max(dyn.rect.minY, st.rect.minY);
        if (cr.overlap > 0.02 && yOverlap > 0.02) {
          errors.push(
            `[Clipping] Rotating turntable ${dyn.id} clips static track ${st.id} by ${cr.overlap.toFixed(3)}m`
          );
        }
      } else {
        const pen = obbPenetrationDepth(dyn.obb, st.obb);
        if (pen > 0.02) {
          errors.push(
            `[Clipping] Moving ${dyn.kind} ${dyn.id} clips static track ${st.id} (pen=${pen.toFixed(3)}m)`
          );
        }
      }
    }
  }

  // Check turntable-to-turntable clearance (dual gears must not clip!)
  const tts = surfaces.filter((s) => s.kind === 'turntable');
  for (let i = 0; i < tts.length; i++) {
    for (let j = i + 1; j < tts.length; j++) {
      const dist = Math.hypot(tts[i].cx - tts[j].cx, tts[i].cz - tts[j].cz);
      const sumR = tts[i].radius + tts[j].radius;
      if (dist < sumR - 0.01 && Math.abs(tts[i].topYMin - tts[j].topYMin) < 0.5) {
        errors.push(`[Clipping] Turntables ${tts[i].id} & ${tts[j].id} overlap by ${(sumR - dist).toFixed(3)}m`);
      }
    }
  }

  // Check sweeper-to-sweeper arm clearance & vertical sweeper floor clearance
  const swList = level.sweepers ?? [];
  for (let i = 0; i < swList.length; i++) {
    const sw = swList[i];
    const sup = findSupportingTrack(level.tracks, sw.pivot[0], sw.pivot[2], sw.pivot[1], 0.5);
    if (sw.axis === 'z' && sup) {
      const lowestTipY = sw.pivot[1] - sw.armLength;
      if (lowestTipY < sup.topY + 0.10) {
        errors.push(
          `[Clipping] Vertical sweeper ${sw.id} lowest arm tip (${lowestTipY.toFixed(2)}) clips deck (${sup.topY.toFixed(2)})`
        );
      }
    }
    for (let j = i + 1; j < swList.length; j++) {
      const sw2 = swList[j];
      if (Math.abs(sw.pivot[1] - sw2.pivot[1]) > 1.0) continue;
      const dist = Math.hypot(sw.pivot[0] - sw2.pivot[0], sw.pivot[2] - sw2.pivot[2]);
      if (dist < sw.armLength + sw2.armLength - 0.05) {
        errors.push(
          `[Clipping] Sweepers ${sw.id} & ${sw2.id} arms intersect (dist=${dist.toFixed(2)}m < sumLen=${(sw.armLength + sw2.armLength).toFixed(2)}m)`
        );
      }
    }
  }

  // 5. Navigability Graph & Seam Continuity Audit (Spawn -> Goal + All Static Tracks Connected!)
  const adj = new Map(surfaces.map((s) => [s.id, []]));
  const addEdge = (a, b, via) => {
    adj.get(a).push({ to: b, via });
    adj.get(b).push({ to: a, via });
  };

  // Pair shuttle start<->end and lift bot<->top
  for (const s of surfaces) {
    if (s.pairedId && adj.has(s.pairedId)) {
      adj.get(s.id).push({ to: s.pairedId, via: s.kind });
    }
  }

  // Check geometric adjacency seams between all walkable surfaces
  for (let i = 0; i < surfaces.length; i++) {
    for (let j = i + 1; j < surfaces.length; j++) {
      const A = surfaces[i];
      const B = surfaces[j];
      if (A.mechId && A.mechId === B.mechId) continue; // same shuttle/lift endpoints

      let gap = Infinity;
      let samplePt = null;

      if (A.isCircle && B.isCircle) {
        const d = Math.hypot(A.cx - B.cx, A.cz - B.cz);
        gap = Math.max(0, d - (A.radius + B.radius));
        const t = d > 1e-5 ? A.radius / d : 0.5;
        samplePt = [A.cx + (B.cx - A.cx) * t, A.cz + (B.cz - A.cz) * t];
      } else if (A.isCircle || B.isCircle) {
        const C = A.isCircle ? A : B;
        const R = A.isCircle ? B : A;
        const cr = circleRectXZGap(C.cx, C.cz, C.radius, R.rect);
        gap = cr.gap;
        samplePt = [cr.nearestX, cr.nearestZ];
      } else {
        const rel = rectXZRelation(A.rect, B.rect);
        gap = rel.gap;
        const sx = rel.ovX > 0
          ? (Math.max(A.rect.minX, B.rect.minX) + Math.min(A.rect.maxX, B.rect.maxX)) * 0.5
          : A.rect.maxX <= B.rect.minX ? (A.rect.maxX + B.rect.minX) * 0.5 : (B.rect.maxX + A.rect.minX) * 0.5;
        const sz = rel.ovZ > 0
          ? (Math.max(A.rect.minZ, B.rect.minZ) + Math.min(A.rect.maxZ, B.rect.maxZ)) * 0.5
          : A.rect.maxZ <= B.rect.minZ ? (A.rect.maxZ + B.rect.minZ) * 0.5 : (B.rect.maxZ + A.rect.minZ) * 0.5;
        samplePt = [sx, sz];
      }

      if (gap <= 0.165) {
        // Evaluate vertical step at the junction point!
        const yA = A.sampleTopY(samplePt[0], samplePt[1], 0.35);
        const yB = B.sampleTopY(samplePt[0], samplePt[1], 0.35);
        const step =
          yA !== null && yB !== null
            ? Math.abs(yA - yB)
            : Math.min(Math.abs(A.topYMin - B.topYMin), Math.abs(A.topYMax - B.topYMax), Math.abs(A.topYMin - B.topYMax), Math.abs(A.topYMax - B.topYMin));

        if (step <= 0.165) {
          addEdge(A.id, B.id, `seam(gap=${gap.toFixed(2)},step=${step.toFixed(2)})`);
        }
      }
    }
  }

  // Add directed BouncePad ballistic jump edges + validate jump physics!
  for (const bp of level.bouncePads ?? []) {
    const src = findSupportingTrack(level.tracks, bp.center[0], bp.center[2], bp.center[1], 0.5);
    if (!src) {
      errors.push(`[BouncePad] ${bp.id} has no supporting track beneath ${JSON.stringify(bp.center)}`);
      continue;
    }
    const vy = bp.boostY * 1.28;
    const vz = bp.boostForwardZ * 1.28;
    const peakGain = (vy * vy) / (2 * 18.0);
    let foundLanding = false;
    for (const target of staticSurfaces) {
      if (target.id === src.track.id) continue;
      if (bp.center[0] < target.rect.minX - 0.5 || bp.center[0] > target.rect.maxX + 0.5) continue;
      const dy = target.topYMax - src.topY;
      if (dy >= peakGain - 0.3) continue;
      const tLand = (vy + Math.sqrt(Math.max(0, vy * vy - 36.0 * dy))) / 18.0;
      // Account for linear damping 0.42 during airborne arc
      const dampAvg = (1 - Math.exp(-0.42 * tLand)) / (0.42 * tLand);
      const landZ = bp.center[2] + vz * dampAvg * tLand;
      // Also check lightly steered range [0.70x .. 1.15x] of damped distance
      const zNear = bp.center[2] + vz * dampAvg * tLand * 0.65;
      const zFar = bp.center[2] + vz * dampAvg * tLand * 1.12;
      const minZReach = Math.min(zNear, zFar);
      const maxZReach = Math.max(zNear, zFar);
      if (maxZReach >= target.rect.minZ && minZReach <= target.rect.maxZ && target.rect.maxZ < bp.center[2]) {
        foundLanding = true;
        adj.get(src.track.id).push({ to: target.id, via: `bounce(${bp.id},landZ=${landZ.toFixed(1)})` });
      }
    }
    if (!foundLanding) {
      errors.push(`[BouncePad] ${bp.id} has no valid ballistic landing track!`);
    }
  }

  // Add directed Thermal Updraft edges + verify upper terrace reachability!
  for (const wz of level.windZones ?? []) {
    if (wz.kind !== 'thermal') continue;
    const wzRect = {
      minX: wz.center[0] - wz.halfSize[0], maxX: wz.center[0] + wz.halfSize[0],
      minZ: wz.center[2] - wz.halfSize[2], maxZ: wz.center[2] + wz.halfSize[2],
    };
    const wzTop = wz.center[1] + wz.halfSize[1];
    const wzBot = wz.center[1] - wz.halfSize[1];
    const lowerCandidates = [];
    const upperCandidates = [];
    for (const st of staticSurfaces) {
      if (!rectXZRelation(wzRect, st.rect).overlaps) continue;
      if (st.topYMax <= wz.center[1] && st.topYMax >= wzBot - 0.5) lowerCandidates.push(st);
      if (st.topYMin > wz.center[1] - 0.5 && st.topYMax <= wzTop - 1.0) upperCandidates.push(st);
    }
    if (lowerCandidates.length === 0 || upperCandidates.length === 0) {
      errors.push(
        `[Thermal] ${wz.id} failed to link lower apron (${lowerCandidates.length}) to upper terrace (${upperCandidates.length})`
      );
    }
    for (const lo of lowerCandidates) {
      for (const hi of upperCandidates) {
        if (hi.topYMin - lo.topYMax > 1.0) {
          adj.get(lo.id).push({ to: hi.id, via: `thermal(${wz.id})` });
        }
      }
    }
  }

  // BFS reachability from spawn track!
  const spawnSup = findSupportingTrack(level.tracks, level.spawn[0], level.spawn[2], level.spawn[1], 0.5);
  const goalSup = findSupportingTrack(level.tracks, level.goal.position[0], level.goal.position[2], level.goal.position[1], 0.5);
  if (!spawnSup) errors.push('[Nav] Spawn point is not above any track!');
  if (!goalSup) errors.push('[Nav] Goal position is not above any track!');

  const visited = new Set();
  if (spawnSup) {
    const queue = [spawnSup.track.id];
    visited.add(spawnSup.track.id);
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const edge of adj.get(cur) ?? []) {
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
    if (goalSup && !visited.has(goalSup.track.id)) {
      errors.push(`[Nav] Goal track "${goalSup.track.id}" is NOT reachable from spawn "${spawnSup.track.id}"!`);
    }
    for (const st of staticSurfaces) {
      if (!visited.has(st.id)) {
        errors.push(`[Nav] Disconnected/unreachable track segment: "${st.id}" (possible seam gap > 0.16m or step > 0.16m!)`);
      }
    }
  }

  // Verify BouncePad bypass exists (graph still reaches goal EVEN IF bouncePad edges are removed!)
  if (spawnSup && goalSup && (level.bouncePads ?? []).length > 0) {
    const vNoBounce = new Set([spawnSup.track.id]);
    const q = [spawnSup.track.id];
    while (q.length > 0) {
      const cur = q.shift();
      for (const edge of adj.get(cur) ?? []) {
        if (edge.via.startsWith('bounce(')) continue;
        if (!vNoBounce.has(edge.to)) {
          vNoBounce.add(edge.to);
          q.push(edge.to);
        }
      }
    }
    if (!vNoBounce.has(goalSup.track.id)) {
      errors.push('[Softlock] Level has a bouncePad with NO non-bounce bypass route to goal!');
    }
  }

  // 6. Detailed Mechanism Placement, Anti-Clipping & Solvability Audits

  // Collect all fixed obstacle footprints on decks (gates, switches, crushers, lowGates, checkpoint lanterns)
  const deckObstacles = [];

  // 6A. LowGates
  for (const lg of level.lowGates ?? []) {
    if (lg.clearanceHeight < 1.30 || lg.clearanceHeight > 1.45) {
      errors.push(`[LowGate] ${lg.id} clearanceHeight=${lg.clearanceHeight}m outside [1.30, 1.45]m`);
    }
    const sup = findSupportingTrack(level.tracks, lg.center[0], lg.center[2], lg.center[1], 0.1);
    if (!sup || Math.abs(lg.center[1] - sup.topY) > 0.08) {
      errors.push(`[LowGate] ${lg.id} not flush on track top (y=${lg.center[1]}, trackTop=${sup?.topY})`);
    }
    deckObstacles.push({ id: lg.id, kind: 'lowGate', x: lg.center[0], y: lg.center[1], z: lg.center[2], rx: lg.halfWidth, rz: 0.45 });
  }

  // 6B. Crusher Pistons
  for (const pt of level.pistons ?? []) {
    if (pt.mode !== 'crusher') continue;
    const sup = findSupportingTrack(level.tracks, pt.base[0], pt.base[2], pt.base[1], 0.1);
    if (!sup) {
      errors.push(`[Piston] Crusher ${pt.id} not above a track!`);
    } else if (pt.base[1] < sup.topY - 0.02 || pt.base[1] > sup.topY + 0.15) {
      errors.push(`[Piston] Crusher ${pt.id} base.y=${pt.base[1]} misaligned with deck topY=${sup.topY}`);
    }
    deckObstacles.push({ id: pt.id, kind: 'crusher', x: pt.base[0], y: pt.base[1], z: pt.base[2], rx: pt.size[0] * 0.5, rz: pt.size[2] * 0.5 });
  }

  // 6C. PressurePlates (Support, Gate Fit, & Mass Solvability!)
  const gateOBBs = [];
  for (const pp of level.pressurePlates ?? []) {
    const r = pp.radius ?? 1.35;
    const sup = findSupportingTrack(level.tracks, pp.position[0], pp.position[2], pp.position[1], 0.05);
    if (!sup) {
      errors.push(`[PressurePlate] ${pp.id} is not on a track!`);
    } else {
      if (Math.abs(pp.position[1] - sup.topY) > 0.05) {
        errors.push(`[PressurePlate] ${pp.id} y=${pp.position[1]} != trackTopY=${sup.topY}`);
      }
      // Check plate fits inside track footprint
      const trRect = makeOBB(sup.track.position, sup.track.size, sup.track.rotation ?? [0, 0, 0]).aabb;
      if (
        pp.position[0] - r * 0.9 < trRect.minX || pp.position[0] + r * 0.9 > trRect.maxX ||
        pp.position[2] - r * 0.9 < trRect.minZ || pp.position[2] + r * 0.9 > trRect.maxZ
      ) {
        errors.push(`[PressurePlate] ${pp.id} overhangs edge of track ${sup.track.id}`);
      }
    }

    // Check gate OBB if targetType === 'gate'
    if (pp.targetType === 'gate') {
      const gObb = makeOBB(pp.targetPos, pp.targetSize, pp.targetRot ?? [0, 0, 0]);
      gateOBBs.push({ id: `gate:${pp.id}`, obb: gObb });
      const gBot = gObb.aabb.minY;
      const gSup = findSupportingTrack(level.tracks, pp.targetPos[0], pp.targetPos[2], gBot, 0.2);
      if (!gSup || Math.abs(gBot - gSup.topY) > 0.12) {
        errors.push(`[PressurePlate] Gate for ${pp.id} bottom (${gBot.toFixed(2)}) not flush with deck (${gSup?.topY})`);
      }
      // Check gate jambs sit cleanly on deck AND gate seals corridor against ball-sneak bypass!
      if (gSup) {
        const trRect = makeOBB(gSup.track.position, gSup.track.size, gSup.track.rotation ?? [0, 0, 0]).aabb;
        const rotY = Math.abs((pp.targetRot ?? [0, 0, 0])[1]);
        const isRot90 = Math.abs(rotY - Math.PI * 0.5) < 0.25;
        const trackSpan = isRot90 ? trRect.maxZ - trRect.minZ : trRect.maxX - trRect.minX;
        const gateSpan = pp.targetSize[0];
        const jambHalf = gateSpan * 0.5 + 0.30;
        const trackHalf = trackSpan * 0.5;
        if (jambHalf > trackHalf + 0.08) {
          errors.push(`[Gate] PressurePlate ${pp.id} gate jambs (half=${jambHalf.toFixed(2)}) overhang deck (half=${trackHalf.toFixed(2)})`);
        }
        if (trackSpan - gateSpan > 0.95) {
          errors.push(`[PuzzleCheese] PressurePlate ${pp.id} gate (${gateSpan.toFixed(2)}m) too narrow for deck (${trackSpan.toFixed(2)}m) — player can bypass!`);
        }
      }
      // Check plate doesn't overlap its own gate
      const plateObb = makeOBB([pp.position[0], pp.position[1] + 0.11, pp.position[2]], [r * 2, 0.22, r * 2]);
      if (obbPenetrationDepth(plateObb, gObb) > 0.02) {
        errors.push(`[Clipping] PressurePlate ${pp.id} clips into its own gate!`);
      }
    }

    // Mass Solvability Check: props on same/nearby prior deck within 12m before gate + base ball mass (4.0)
    // (or puzzleBlock on same deck = 12.0)
    if (pp.requiredMass > BASE_BALL_MASS) {
      let availMass = BASE_BALL_MASS;
      for (const p of level.props ?? []) {
        const d = Math.hypot(p.position[0] - pp.position[0], p.position[2] - pp.position[2]);
        const dy = Math.abs(p.position[1] - pp.position[1]);
        if (d <= 12.0 && dy <= 1.2) {
          // Ensure prop is NOT behind the gate!
          if (pp.targetType === 'gate') {
            const vPlateToGate = [pp.targetPos[0] - pp.position[0], pp.targetPos[2] - pp.position[2]];
            const vGateToProp = [p.position[0] - pp.targetPos[0], p.position[2] - pp.targetPos[2]];
            const dot = vPlateToGate[0] * vGateToProp[0] + vPlateToGate[1] * vGateToProp[1];
            if (dot > 0.2) continue; // prop is past the gate
          }
          availMass += PROP_META[p.type].mass;
        }
      }
      for (const pb of level.puzzleBlocks ?? []) {
        if (Math.hypot(pb.spawn[0] - pp.position[0], pb.spawn[2] - pp.position[2]) <= 10.0 && Math.abs(pb.spawn[1] - pp.position[1]) < 1.2) {
          availMass = Math.max(availMass, BLOCK_MASS);
        }
      }
      if (availMass < pp.requiredMass) {
        errors.push(
          `[Softlock] PressurePlate ${pp.id} requires mass=${pp.requiredMass}, but reachable prior mass is only ${availMass.toFixed(2)}`
        );
      }
    }
  }

  // 6D. PuzzleBlocks (Spawn & Socket Inside Track, >= 0.9m Push Clearance Around Spawn!)
  for (const pb of level.puzzleBlocks ?? []) {
    const sz = pb.size ?? 0.96;
    const half = sz * 0.5;
    const supSpawn = findSupportingTrack(level.tracks, pb.spawn[0], pb.spawn[2], pb.spawn[1] - half, 0.05);
    const supSocket = findSupportingTrack(level.tracks, pb.socketPos[0], pb.socketPos[2], pb.socketPos[1], 0.05);
    if (!supSpawn) {
      errors.push(`[PuzzleBlock] ${pb.id} spawn is not on a supporting track!`);
    } else {
      const botY = pb.spawn[1] - half;
      if (botY < supSpawn.topY - 0.02 || botY > supSpawn.topY + 0.12) {
        errors.push(`[PuzzleBlock] ${pb.id} spawn bottom (${botY.toFixed(2)}) misaligned with trackTopY (${supSpawn.topY.toFixed(2)})`);
      }
      const trRect = makeOBB(supSpawn.track.position, supSpawn.track.size, supSpawn.track.rotation ?? [0, 0, 0]).aabb;
      const clearW = (pb.spawn[0] - half) - trRect.minX;
      const clearE = trRect.maxX - (pb.spawn[0] + half);
      const clearN = (pb.spawn[2] - half) - trRect.minZ;
      const clearS = trRect.maxZ - (pb.spawn[2] + half);
      const minEdgeClear = Math.min(clearW, clearE, clearN, clearS);
      if (minEdgeClear < 0.90) {
        errors.push(
          `[Softlock] PuzzleBlock ${pb.id} spawn clearance to track edge is ${minEdgeClear.toFixed(2)}m < 0.90m (W=${clearW.toFixed(2)}, E=${clearE.toFixed(2)}, N=${clearN.toFixed(2)}, S=${clearS.toFixed(2)})`
        );
      }
    }
    if (!supSocket) {
      errors.push(`[PuzzleBlock] ${pb.id} socket is not on a supporting track!`);
    } else {
      if (Math.abs(pb.socketPos[1] - supSocket.topY) > 0.05) {
        errors.push(`[PuzzleBlock] ${pb.id} socket y=${pb.socketPos[1]} != trackTopY=${supSocket.topY}`);
      }
      const trRect = makeOBB(supSocket.track.position, supSocket.track.size, supSocket.track.rotation ?? [0, 0, 0]).aabb;
      if (
        pb.socketPos[0] - half < trRect.minX || pb.socketPos[0] + half > trRect.maxX ||
        pb.socketPos[2] - half < trRect.minZ || pb.socketPos[2] + half > trRect.maxZ
      ) {
        errors.push(`[PuzzleBlock] ${pb.id} socket overhangs track ${supSocket.track.id}`);
      }
    }
    if (pb.targetType === 'gate') {
      const gObb = makeOBB(pb.targetPos, pb.targetSize, pb.targetRot ?? [0, 0, 0]);
      gateOBBs.push({ id: `gate:${pb.id}`, obb: gObb });
      const gSup = findSupportingTrack(level.tracks, pb.targetPos[0], pb.targetPos[2], gObb.aabb.minY, 0.2);
      if (gSup) {
        const trRect = makeOBB(gSup.track.position, gSup.track.size, gSup.track.rotation ?? [0, 0, 0]).aabb;
        const rotY = Math.abs((pb.targetRot ?? [0, 0, 0])[1]);
        const isRot90 = Math.abs(rotY - Math.PI * 0.5) < 0.25;
        const trackSpan = isRot90 ? trRect.maxZ - trRect.minZ : trRect.maxX - trRect.minX;
        const gateSpan = pb.targetSize[0];
        if (gateSpan * 0.5 + 0.30 > trackSpan * 0.5 + 0.08) {
          errors.push(`[Gate] PuzzleBlock ${pb.id} gate jambs overhang deck`);
        }
        if (trackSpan - gateSpan > 0.95) {
          errors.push(`[PuzzleCheese] PuzzleBlock ${pb.id} gate (${gateSpan.toFixed(2)}m) too narrow for deck (${trackSpan.toFixed(2)}m) — player can bypass!`);
        }
      }
    }
  }

  // Verify no two gates clip into each other!
  for (let i = 0; i < gateOBBs.length; i++) {
    for (let j = i + 1; j < gateOBBs.length; j++) {
      const pen = obbPenetrationDepth(gateOBBs[i].obb, gateOBBs[j].obb);
      if (pen > 0.02) {
        errors.push(`[Clipping] Gates ${gateOBBs[i].id} and ${gateOBBs[j].id} intersect (pen=${pen.toFixed(3)}m)`);
      }
    }
  }

  // 6E. Switches (Support, No Overlap, & >= 3 Coins Nearby for Projectile Switches!)
  for (const sw of level.switches ?? []) {
    const sup = findSupportingTrack(level.tracks, sw.position[0], sw.position[2], sw.position[1], 0.05);
    if (!sup) {
      errors.push(`[Switch] ${sw.id} is not on a supporting track!`);
    } else {
      if (Math.abs(sw.position[1] - sup.topY) > 0.05) {
        errors.push(`[Switch] ${sw.id} y=${sw.position[1]} != trackTopY=${sup.topY}`);
      }
      const trRect = makeOBB(sup.track.position, sup.track.size, sup.track.rotation ?? [0, 0, 0]).aabb;
      if (
        sw.position[0] - 0.50 < trRect.minX || sw.position[0] + 0.50 > trRect.maxX ||
        sw.position[2] - 0.50 < trRect.minZ || sw.position[2] + 0.50 > trRect.maxZ
      ) {
        errors.push(`[Switch] ${sw.id} base overhangs track ${sup.track.id}`);
      }
    }
    if (sw.triggerBy === 'projectile') {
      const nearbyCoins = (level.props ?? []).filter(
        (p) =>
          p.type === 'coin' &&
          Math.hypot(p.position[0] - sw.position[0], p.position[2] - sw.position[2]) <= 12.0 &&
          Math.abs(p.position[1] - sw.position[1]) <= 1.2
      );
      if (nearbyCoins.length < 3) {
        errors.push(
          `[Softlock] Projectile switch ${sw.id} has only ${nearbyCoins.length} reachable coins within 12m (need >= 3)`
        );
      }
    }
    // Verify switch does not collide with any crusher or gate
    const swObb = makeOBB([sw.position[0], sw.position[1] + 1.1, sw.position[2]], [1.1, 2.2, 1.1]);
    for (const g of gateOBBs) {
      if (obbPenetrationDepth(swObb, g.obb) > 0.02) {
        errors.push(`[Clipping] Switch ${sw.id} clips gate ${g.id}`);
      }
    }
    for (const pt of level.pistons ?? []) {
      if (pt.mode !== 'crusher') continue;
      const pObb = makeOBB([pt.base[0], pt.base[1] + pt.size[1] * 0.5, pt.base[2]], pt.size);
      if (obbPenetrationDepth(swObb, pObb) > 0.02) {
        errors.push(`[Clipping] Switch ${sw.id} clips crusher ${pt.id}`);
      }
    }
  }

  // 6F. BellBridges (>= 3 Coins on Launch Deck, Valid Range <= 22m, & Gantry Leg Zero-Clipping!)
  for (const bb of level.bellBridges ?? []) {
    const bells = [bb.bellPivot, ...(bb.extraBellPivots ?? [])];
    const nearbyCoins = (level.props ?? []).filter(
      (p) =>
        p.type === 'coin' &&
        Math.hypot(p.position[0] - bb.bridgePivot[0], p.position[2] - bb.bellPivot[2]) <= 16.0 &&
        Math.abs(p.position[1] - (bb.bridgePivot[1] + 0.08)) <= 1.2
    );
    if (nearbyCoins.length < 3) {
      errors.push(
        `[Softlock] BellBridge ${bb.id} has only ${nearbyCoins.length} reachable coins on launch deck (need >= 3)`
      );
    }
    const bridgeMinX = bb.bridgePivot[0] - bb.bridgeSize[0] * 0.5;
    const bridgeMaxX = bb.bridgePivot[0] + bb.bridgeSize[0] * 0.5;
    const gantryHalfW = 2.73 * 0.92; // env_pendulum_gantry scaled 0.92
    for (let bi = 0; bi < bells.length; bi++) {
      const bp = bells[bi];
      if (nearbyCoins.length > 0) {
        const minDist = Math.min(...nearbyCoins.map((c) => Math.hypot(c.position[0] - bp[0], c.position[2] - bp[2])));
        if (minDist > 18.0) {
          errors.push(`[BellBridge] ${bb.id} bell at ${JSON.stringify(bp)} too far from launch coins (${minDist.toFixed(1)}m > 18m)`);
        }
      }
      // Verify gantry side legs at bp[0] ± gantryHalfW do NOT pierce through the lowered bridge deck!
      for (const legX of [bp[0] - gantryHalfW, bp[0] + gantryHalfW]) {
        if (legX > bridgeMinX + 0.05 && legX < bridgeMaxX - 0.05) {
          errors.push(
            `[Clipping] BellBridge ${bb.id} gantry leg at x=${legX.toFixed(2)} pierces lowered bridge x=[${bridgeMinX.toFixed(2)}, ${bridgeMaxX.toFixed(2)}]`
          );
        }
      }
      // Verify twin bell gantries do not clip each other!
      for (let bj = bi + 1; bj < bells.length; bj++) {
        const bp2 = bells[bj];
        if (Math.abs(bp[2] - bp2[2]) < 1.25 && Math.abs(bp[0] - bp2[0]) < gantryHalfW * 2) {
          errors.push(
            `[Clipping] BellBridge ${bb.id} twin bell gantries overlap in X (sep=${Math.abs(bp[0] - bp2[0]).toFixed(2)}m < ${(gantryHalfW * 2).toFixed(2)}m)`
          );
        }
      }
    }
  }

  // 6G. Thermal Paper-Crane Availability Audit
  for (const wz of level.windZones ?? []) {
    if (wz.kind !== 'thermal') continue;
    const nearbyCranes = (level.props ?? []).filter(
      (p) =>
        p.type === 'paper' &&
        Math.hypot(p.position[0] - wz.center[0], p.position[2] - wz.center[2]) <= 14.0 &&
        p.position[1] <= wz.center[1]
    );
    if (nearbyCranes.length < 2) {
      errors.push(`[Softlock] Thermal ${wz.id} has only ${nearbyCranes.length} reachable paper cranes prior (need >= 2)`);
    }
  }

  // 6H. Props Support & Zero-Burial / Zero-Floating Audit
  for (const p of level.props ?? []) {
    const meta = PROP_META[p.type];
    const sup = findSupportingTrack(level.tracks, p.position[0], p.position[2], p.position[1], 0.05);
    if (!sup) {
      errors.push(`[Prop] ${p.id} (${p.type}) at ${JSON.stringify(p.position)} is NOT above any track!`);
      continue;
    }
    const minY = sup.topY + meta.embedRadius * 0.8;
    const maxY = sup.topY + 0.65;
    if (p.position[1] < minY - 1e-4) {
      errors.push(
        `[Prop] ${p.id} (${p.type}) buried inside track ${sup.track.id}: y=${p.position[1].toFixed(3)} < minY=${minY.toFixed(3)} (topY=${sup.topY.toFixed(3)})`
      );
    } else if (p.position[1] > maxY) {
      errors.push(
        `[Prop] ${p.id} (${p.type}) floating too high above ${sup.track.id}: y=${p.position[1].toFixed(3)} > maxY=${maxY.toFixed(3)}`
      );
    }
  }

  // 6I. Checkpoints & Auto-Spawned Lantern Support + No-Overlap Audit
  for (const cp of level.checkpoints ?? []) {
    const sup = findSupportingTrack(level.tracks, cp.position[0], cp.position[2], cp.position[1] - 0.94, 0.1);
    if (!sup) {
      errors.push(`[Checkpoint] CP#${cp.index} at ${JSON.stringify(cp.position)} has no supporting track!`);
      continue;
    }
    const dy = cp.position[1] - sup.topY;
    if (dy < 0.60 || dy > 1.30) {
      errors.push(`[Checkpoint] CP#${cp.index} height above deck is ${dy.toFixed(2)}m (expected 0.60..1.30m)`);
    }
    // Verify checkpoint is safe from sweepers, crushers, and closed gates!
    for (const sw of level.sweepers ?? []) {
      if (sw.axis !== 'y') continue;
      if (Math.abs(sw.pivot[1] - sup.topY) < 1.5) {
        const d = Math.hypot(cp.position[0] - sw.pivot[0], cp.position[2] - sw.pivot[2]);
        if (d < sw.armLength + 0.35) {
          errors.push(`[Softlock] CP#${cp.index} sits inside sweeper ${sw.id} arm sweep (dist=${d.toFixed(2)}m < ${(sw.armLength + 0.35).toFixed(2)}m)`);
        }
      }
    }
    for (const pt of level.pistons ?? []) {
      if (pt.mode !== 'crusher') continue;
      if (
        Math.abs(cp.position[0] - pt.base[0]) < pt.size[0] * 0.5 + 0.6 &&
        Math.abs(cp.position[2] - pt.base[2]) < pt.size[2] * 0.5 + 0.6 &&
        Math.abs(sup.topY - pt.base[1]) < 0.6
      ) {
        errors.push(`[Softlock] CP#${cp.index} overlaps crusher ${pt.id}`);
      }
    }
    const cpObb = makeOBB([cp.position[0], sup.topY + 0.6, cp.position[2]], [1.0, 1.0, 1.0]);
    for (const g of gateOBBs) {
      if (obbPenetrationDepth(cpObb, g.obb) > 0.02) {
        errors.push(`[Softlock] CP#${cp.index} overlaps gate ${g.id}`);
      }
    }

    // Check auto-spawned lantern at [cp.x + 2.15, cp.y - 0.92, cp.z]
    const lx = cp.position[0] + 2.15;
    const lz = cp.position[2];
    const lSup = findSupportingTrack(level.tracks, lx, lz, cp.position[1] - 0.92, 0.1);
    if (!lSup) {
      errors.push(`[Checkpoint] CP#${cp.index} auto-lantern at [${lx.toFixed(2)}, ${lz.toFixed(2)}] floats off track edge!`);
    }
    // Check auto-lantern doesn't collide with puzzleBlocks, switches, pressurePlates, or sweepers
    for (const pb of level.puzzleBlocks ?? []) {
      const d = Math.hypot(lx - pb.spawn[0], lz - pb.spawn[2]);
      if (Math.abs(sup.topY - pb.socketPos[1]) < 0.8 && d < 1.1) {
        errors.push(`[Clipping] CP#${cp.index} auto-lantern interferes with puzzleBlock ${pb.id} spawn`);
      }
    }
    for (const sw of level.switches ?? []) {
      const d = Math.hypot(lx - sw.position[0], lz - sw.position[2]);
      if (Math.abs(sup.topY - sw.position[1]) < 0.8 && d < 1.0) {
        errors.push(`[Clipping] CP#${cp.index} auto-lantern clips switch ${sw.id}`);
      }
    }
    // Check no manual landmark placed directly on top of the auto-lantern
    for (const lm of level.landmarks ?? []) {
      const d = Math.hypot(lm.position[0] - lx, lm.position[2] - lz);
      if (d < 0.75 && Math.abs(lm.position[1] - sup.topY) < 0.8) {
        errors.push(`[Clipping] Landmark ${lm.model} clips CP#${cp.index} auto-lantern (dist=${d.toFixed(2)}m)`);
      }
    }
  }

  // 6J. Pendulum Blade Clearance Audit
  for (const pend of level.pendulums ?? []) {
    const sup = findSupportingTrack(level.tracks, pend.pivot[0], pend.pivot[2], pend.pivot[1] - pend.armLength, 0.5);
    if (!sup) {
      errors.push(`[Pendulum] ${pend.id} has no track beneath its swing plane`);
    } else {
      const bladeBottomY = pend.pivot[1] - pend.armLength - 0.36;
      if (bladeBottomY < sup.topY + 0.05) {
        errors.push(`[Clipping] Pendulum ${pend.id} blade bottom (${bladeBottomY.toFixed(2)}) clips track top (${sup.topY.toFixed(2)})`);
      }
      if (bladeBottomY > sup.topY + 0.95) {
        errors.push(`[Pendulum] ${pend.id} blade bottom (${bladeBottomY.toFixed(2)}) too high above track (${sup.topY.toFixed(2)}) to threaten ball`);
      }
    }
  }

  // 6K. Landmarks Support, Zero-Floating & Obstacle Clearance Check
  const DECK_DECOR_MODELS = new Set([
    'env_desk_lantern.glb',
    'env_porcelain_vase.glb',
    'env_mini_bonsai.glb',
    'env_celadon_washer.glb',
    'env_scholar_scroll_prop.glb',
    'env_tea_set.glb',
    'env_paper_mountains.glb',
  ]);
  for (const lm of level.landmarks ?? []) {
    const base = path.basename(lm.model);
    if (base === 'env_pagoda_censer.glb') {
      const sx = (lm.scale?.[0] ?? 1);
      const sy = (lm.scale?.[1] ?? 1);
      const sz = (lm.scale?.[2] ?? 1);
      const pagodaObb = makeOBB(
        [lm.position[0], lm.position[1] + 9.5 * sy * 0.5, lm.position[2]],
        [4.6 * sx, 9.5 * sy, 4.6 * sz]
      );
      for (const st of staticSurfaces) {
        if (obbPenetrationDepth(pagodaObb, st.obb) > 0.05) {
          errors.push(`[Clipping] Pagoda censer at ${JSON.stringify(lm.position)} clips track ${st.id}`);
        }
      }
    }
    if (DECK_DECOR_MODELS.has(base)) {
      const sup = findSupportingTrack(level.tracks, lm.position[0], lm.position[2], lm.position[1], 0.15);
      if (!sup) {
        errors.push(`[Landmark] Deck decor ${base} at ${JSON.stringify(lm.position)} floats off any track!`);
      } else if (Math.abs(lm.position[1] - sup.topY) > 0.12) {
        errors.push(
          `[Landmark] Deck decor ${base} at ${JSON.stringify(lm.position)} misaligned with deck topY=${sup.topY.toFixed(2)}`
        );
      }
      // Check against sweepers, pressurePlates, props, gates
      for (const pp of level.pressurePlates ?? []) {
        const d = Math.hypot(lm.position[0] - pp.position[0], lm.position[2] - pp.position[2]);
        if (Math.abs(lm.position[1] - pp.position[1]) < 0.8 && d < (pp.radius ?? 1.35) + 0.4) {
          errors.push(`[Clipping] Landmark ${base} clips pressurePlate ${pp.id} (dist=${d.toFixed(2)}m)`);
        }
      }
      for (const sw of level.sweepers ?? []) {
        if (sw.axis !== 'y') continue;
        const d = Math.hypot(lm.position[0] - sw.pivot[0], lm.position[2] - sw.pivot[2]);
        if (Math.abs(lm.position[1] - sw.pivot[1]) < 1.5 && d < sw.armLength + 0.35) {
          errors.push(`[Clipping] Landmark ${base} inside sweeper ${sw.id} arm sweep (dist=${d.toFixed(2)}m)`);
        }
      }
      for (const pr of level.props ?? []) {
        const d = Math.hypot(lm.position[0] - pr.position[0], lm.position[2] - pr.position[2]);
        if (Math.abs(lm.position[1] - pr.position[1]) < 0.8 && d < 0.55) {
          errors.push(`[Clipping] Landmark ${base} clips prop ${pr.id} (dist=${d.toFixed(2)}m)`);
        }
      }
    }
    if (
      base === 'env_arch_bridge.glb' ||
      base === 'landmark_brush_rack.glb' ||
      base === 'landmark_inkstone.glb' ||
      base === 'landmark_censer.glb' ||
      base === 'landmark_jade_seal.glb' ||
      base === 'prop_scroll_roller.glb'
    ) {
      continue;
    }
    for (const pb of level.puzzleBlocks ?? []) {
      const dSpawn = Math.hypot(lm.position[0] - pb.spawn[0], lm.position[2] - pb.spawn[2]);
      const dSock = Math.hypot(lm.position[0] - pb.socketPos[0], lm.position[2] - pb.socketPos[2]);
      if (Math.abs(lm.position[1] - pb.socketPos[1]) < 1.2 && (dSpawn < 1.4 || dSock < 1.2)) {
        errors.push(`[Clipping] Landmark ${base} interferes with puzzleBlock ${pb.id} (dSpawn=${dSpawn.toFixed(2)}, dSock=${dSock.toFixed(2)})`);
      }
    }
    for (const sw of level.switches ?? []) {
      const d = Math.hypot(lm.position[0] - sw.position[0], lm.position[2] - sw.position[2]);
      if (Math.abs(lm.position[1] - sw.position[1]) < 1.2 && d < 1.1) {
        errors.push(`[Clipping] Landmark ${base} clips switch ${sw.id} (dist=${d.toFixed(2)}m)`);
      }
    }
  }

  // 6L. Verify unknown/typo top-level keys
  const ALLOWED_TOP_KEYS = new Set([
    'id', 'title', 'subtitle', 'themeColor', 'atmosphere', 'spawn', 'fallY', 'goal',
    'tracks', 'props', 'customProps', 'landmarks', 'customDecor', 'windZones',
    'magneticZones', 'pendulums', 'bellBridges', 'lowGates', 'inkPuddles', 'bouncePads',
    'sweepers', 'seesaws', 'shuttles', 'pistons', 'pressurePlates', 'puzzleBlocks',
    'turntables', 'switches', 'checkpoints', 'initialHint',
  ]);
  for (const k of Object.keys(level)) {
    if (!ALLOWED_TOP_KEYS.has(k)) {
      errors.push(`[Schema] Unknown top-level key "${k}" not in LevelConfig`);
    }
  }

  // 7. Regression Test Anchors Verification (Section V)
  const propById = new Map((level.props ?? []).map((p) => [p.id, p]));
  const trackById = new Map((level.tracks ?? []).map((t) => [t.id, t]));
  const windById = new Map((level.windZones ?? []).map((w) => [w.id, w]));
  const bellById = new Map((level.bellBridges ?? []).map((b) => [b.id, b]));

  if (level.id === 'level_01') {
    // Test 1: l1_c1..c4 at z=-5.80..-6.85 on y_top=0.18 straight scroll
    const sc = trackById.get('t1_scroll_main');
    if (!sc || Math.abs(sc.position[1] + sc.size[1] * 0.5 - 0.18) > 1e-4) {
      errors.push('[Regression Test 1] t1_scroll_main missing or y_top != 0.18');
    }
    const expectedZ = { l1_c1: -5.8, l1_c2: -6.15, l1_c3: -6.5, l1_c4: -6.85 };
    for (const [cid, ez] of Object.entries(expectedZ)) {
      const c = propById.get(cid);
      if (!c || c.type !== 'coin' || Math.abs(c.position[2] - ez) > 0.02) {
        errors.push(`[Regression Test 1] ${cid} missing or moved from z=${ez}`);
      }
    }
    // Test 2: t1_xuan_slope_15deg at z=-63.3..-69.5, rot[0.2618,0,0], l1_c1..c3 & l1_b1 present
    const sl = trackById.get('t1_xuan_slope_15deg');
    if (
      !sl ||
      Math.abs(sl.position[2] - -66.4) > 0.05 ||
      !sl.rotation ||
      Math.abs(sl.rotation[0] - 0.2618) > 0.002
    ) {
      errors.push('[Regression Test 2] t1_xuan_slope_15deg missing or altered');
    }
    if (!propById.has('l1_b1')) errors.push('[Regression Test 2] l1_b1 missing');
    const supT2 = findSupportingTrack(level.tracks, 0, -62.5, 0.70, 0.1);
    if (!supT2 || Math.abs(supT2.topY - 0.18) > 0.02) {
      errors.push('[Regression Test 2] Start launch pad at [0, 0.70, -62.5] missing or y_top != 0.18');
    }
  } else if (level.id === 'level_02') {
    // Test 3A: t2_brush_rail_1/2 at z=-9.2, -16.8, wind_cross_brush +13.5, l2_c1..c2 present
    const r1 = trackById.get('t2_brush_rail_1');
    const r2 = trackById.get('t2_brush_rail_2');
    const w = windById.get('wind_cross_brush');
    if (!r1 || Math.abs(r1.position[2] - -9.2) > 0.02) errors.push('[Regression Test 3A] t2_brush_rail_1 altered');
    if (!r2 || Math.abs(r2.position[2] - -16.8) > 0.02) errors.push('[Regression Test 3A] t2_brush_rail_2 altered');
    if (!w || Math.abs(w.force[0] - 13.5) > 0.02) errors.push('[Regression Test 3A] wind_cross_brush force.x != +13.5');
    if (!propById.has('l2_c1') || !propById.has('l2_c2')) errors.push('[Regression Test 3A] l2_c1 or l2_c2 missing');
  } else if (level.id === 'level_03') {
    // Test 3B: bell_finale at [0, 10.78, -221.5], launch deck top y_top=7.955 covering [0.20, 8.49, -217.4] with l3_c6..c11
    const bf = bellById.get('bell_finale');
    if (
      !bf ||
      Math.abs(bf.bellPivot[0] - 0) > 1e-3 ||
      Math.abs(bf.bellPivot[1] - 10.78) > 1e-3 ||
      Math.abs(bf.bellPivot[2] - -221.5) > 1e-3
    ) {
      errors.push('[Regression Test 3B] bell_finale bellPivot != [0, 10.78, -221.5]');
    } else {
      // Exact relative vector from teleport [0.20, 8.49, -217.4] to bellPivot [0, 10.78, -221.5]
      const dx = 0.20 - bf.bellPivot[0];
      const dy = 8.49 - bf.bellPivot[1];
      const dz = -217.4 - bf.bellPivot[2];
      if (Math.abs(dx - 0.20) > 0.01 || Math.abs(dy - -2.29) > 0.01 || Math.abs(dz - 4.10) > 0.01) {
        errors.push(`[Regression Test 3B] Relative vector mismatch: (${dx.toFixed(2)}, ${dy.toFixed(2)}, ${dz.toFixed(2)})`);
      }
    }
    const supT3B = findSupportingTrack(level.tracks, 0.20, -217.4, 8.49, 0.02);
    if (!supT3B || Math.abs(supT3B.topY - 7.955) > 0.01) {
      errors.push(`[Regression Test 3B] Launch deck at [0.20, -217.4] topY=${supT3B?.topY} != 7.955`);
    }
    for (const cid of ['l3_c6', 'l3_c7', 'l3_c8', 'l3_c9', 'l3_c10', 'l3_c11']) {
      if (!propById.has(cid)) errors.push(`[Regression Test 3B] Missing launch coin ${cid}`);
    }
  }

  return { id: level.id, errors, warnings, notes };
}

// ---------- CLI Execution ----------

const TARGETS = [
  { file: 'src/levels/level_01.json', id: 'level_01', minStages: 20, checkpoints: 5 },
  { file: 'src/levels/level_02.json', id: 'level_02', minStages: 21, checkpoints: 6 },
  { file: 'src/levels/level_03.json', id: 'level_03', minStages: 23, checkpoints: 7 },
];

let totalErrors = 0;
let totalWarnings = 0;

console.log('========================================================================');
console.log('  Inkroll Desk v5 — Automated Math / Zero-Clipping / Solvability Audit');
console.log('========================================================================');

for (const t of TARGETS) {
  const fullPath = path.join(ROOT, t.file);
  const res = auditLevel(fullPath, t);
  totalErrors += res.errors.length;
  totalWarnings += res.warnings.length;

  const badge = res.errors.length === 0 ? 'PASS' : 'FAIL';
  console.log(`\n[${badge}] ${res.id} (${t.file})`);
  for (const n of res.notes) console.log(`  INFO: ${n}`);
  for (const w of res.warnings) console.log(`  WARN: ${w}`);
  for (const e of res.errors) console.log(`  ERR : ${e}`);
}

console.log('\n------------------------------------------------------------------------');
console.log(`SUMMARY: ${totalErrors} errors, ${totalWarnings} warnings across ${TARGETS.length} levels.`);
console.log('------------------------------------------------------------------------');

process.exit(totalErrors === 0 ? 0 : 1);
