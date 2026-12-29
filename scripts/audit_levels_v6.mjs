#!/usr/bin/env node
/**
 * Inkroll Desk v6 — Automated Math, Geometry, Zero-Clipping & Solvability Auditor
 * Pure Node ESM, zero external dependencies.
 *
 * Audits src/levels/level_01.json .. level_08.json (or a subset via CLI args) across:
 *   1. Exact schema conformance (all 24 mechanism types: 14 v5 + 10 v6) & unique IDs
 *   2. Exact 15 unique stages per chapter -> 120 unique OBS_001..OBS_120 cross-checked vs src/levels/obstacleCatalog.ts
 *   3. 8 completely differentiated environmentTheme values (zero duplicates across chapters)
 *   4. Study hall perimeter & vertical safety envelope: X in [-44, +44], Z in [-240, +16], y_top >= -2.0, fallY == -8.2
 *   5. All 4 Legacy Regression Test Anchors (L1 Test 1 & Test 2, L2 Test 3A, L3 Test 3B)
 *   6. Navigability graph & seam continuity (gap <= 0.16m, vertical step <= 0.16m, full spawn -> goal reachability
 *      across tracks, bridges, seesaws, shuttles, lifts, turntables, conveyors, crumbleTiles, tiltingBridges,
 *      counterweights, portals, bouncePads, and thermals)
 *   7. 3D SAT OBB zero-clipping audit across static tracks, moving mechanisms, gates, pistons, pushWalls,
 *      switches, puzzleBlocks, sockets, bumpers, portals, sequenceLocks, bells/gantries, landmarks, checkpoints, props
 *   8. Overpass vertical clearance >= 3.4m wherever upper & lower paths overlap in XZ
 *   9. Solvability & zero-softlock audit across all 24 mechanism families!
 *
 * Usage:
 *   node scripts/audit_levels_v6.mjs                # audit all 8 levels + cross-chapter 120-obstacle uniqueness
 *   node scripts/audit_levels_v6.mjs 1 2 3 4        # audit specific chapter numbers (skip missing future chapters)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// ---------- Schema Constants ----------

const VALID_SURFACES = new Set(['wood', 'paper', 'bronze', 'brush', 'book', 'stone', 'bridge']);
const VALID_SHAPES = new Set(['box', 'brush_pair']);
const VALID_PROPS = new Set(['coin', 'cinnabar', 'paper', 'bamboo', 'celadon', 'magnet']);
const VALID_TRIG = new Set(['any', 'projectile', 'bump']);
const VALID_ACT = new Set([
  'reverse_wind',
  'disable_wind',
  'pause_piston',
  'open_gate',
  'extend_bridge',
  'reverse_conveyor',
]);
const VALID_PLATE_TARGETS = new Set(['gate', 'bridge', 'lift']);
const VALID_BLOCK_TARGETS = new Set(['gate', 'bridge', 'none']);
const VALID_SEQLOCK_TARGETS = new Set(['gate', 'bridge']);

const VALID_ENV_THEMES = new Set([
  'morning_study',
  'incense_pavilion',
  'midnight_lantern',
  'celadon_water_court',
  'autumn_bamboo_canyon',
  'snow_plum_loft',
  'imperial_clockwork',
  'celestial_observatory',
]);

const VALID_CONVEYOR_STYLES = new Set(['silk_scroll', 'bamboo_roller', 'bronze_chain', 'star_stream']);
const VALID_CRUMBLE_STYLES = new Set(['xuan_paper', 'cracked_celadon', 'frost_glass', 'bamboo_slat']);
const VALID_BUMPER_STYLES = new Set(['bronze_drum', 'jade_lotus', 'lantern_post', 'star_orb']);
const VALID_SURFACE_ZONE_KINDS = new Set(['ice', 'ink_mire', 'accel_strip', 'low_gravity']);
const VALID_TILTING_STYLES = new Set(['huali_cam', 'celadon_slab', 'bamboo_wave', 'star_plank']);
const VALID_PUSHWALL_STYLES = new Set(['book_press', 'bronze_ram', 'jade_slider', 'bamboo_gate']);
const VALID_VORTEX_POLARITIES = new Set(['attract', 'repel', 'magnet_invert']);

const ALLOWED_TOP_KEYS = new Set([
  'id', 'title', 'subtitle', 'themeColor', 'atmosphere', 'environmentTheme',
  'spawn', 'fallY', 'goal', 'stages',
  'tracks', 'props', 'customProps', 'landmarks', 'customDecor',
  'windZones', 'magneticZones', 'pendulums', 'bellBridges', 'lowGates',
  'inkPuddles', 'bouncePads', 'sweepers', 'seesaws', 'shuttles', 'pistons',
  'pressurePlates', 'puzzleBlocks', 'turntables', 'switches',
  'conveyors', 'crumbleTiles', 'bumpers', 'portals', 'sequenceLocks',
  'surfaceZones', 'tiltingBridges', 'pushWalls', 'vortexWells', 'counterweights',
  'checkpoints', 'initialHint',
]);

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

const CHAPTER_SPECS = [
  { num: 1, file: 'src/levels/level_01.json', id: 'level_01', theme: 'morning_study', obsStart: 1, obsEnd: 15 },
  { num: 2, file: 'src/levels/level_02.json', id: 'level_02', theme: 'incense_pavilion', obsStart: 16, obsEnd: 30 },
  { num: 3, file: 'src/levels/level_03.json', id: 'level_03', theme: 'midnight_lantern', obsStart: 31, obsEnd: 45 },
  { num: 4, file: 'src/levels/level_04.json', id: 'level_04', theme: 'celadon_water_court', obsStart: 46, obsEnd: 60 },
  { num: 5, file: 'src/levels/level_05.json', id: 'level_05', theme: 'autumn_bamboo_canyon', obsStart: 61, obsEnd: 75 },
  { num: 6, file: 'src/levels/level_06.json', id: 'level_06', theme: 'snow_plum_loft', obsStart: 76, obsEnd: 90 },
  { num: 7, file: 'src/levels/level_07.json', id: 'level_07', theme: 'imperial_clockwork', obsStart: 91, obsEnd: 105 },
  { num: 8, file: 'src/levels/level_08.json', id: 'level_08', theme: 'celestial_observatory', obsStart: 106, obsEnd: 120 },
];

// ---------- Obstacle Catalog Reader ----------

function loadObstacleCatalogIds() {
  const catalogPath = path.join(ROOT, 'src', 'levels', 'obstacleCatalog.ts');
  if (!fs.existsSync(catalogPath)) return null;
  const text = fs.readFileSync(catalogPath, 'utf8');
  const ids = new Set();
  const re = /['"](OBS_\d{3})['"]/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    ids.add(m[1]);
  }
  return ids;
}

// ---------- 3D Math Utilities ----------

function isVec3(v) {
  return Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
}

function isPosNum(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

function eulerXYZMatrix(rx = 0, ry = 0, rz = 0) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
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

function makeOBB(center, size, rot = [0, 0, 0]) {
  const M = eulerXYZMatrix(rot[0], rot[1], rot[2]);
  const axes = [
    [M[0][0], M[1][0], M[2][0]],
    [M[0][1], M[1][1], M[2][1]],
    [M[0][2], M[1][2], M[2][2]],
  ];
  const half = [size[0] * 0.5, size[1] * 0.5, size[2] * 0.5];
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

function obbPenetrationDepth(A, B) {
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

function sampleBoxTopY(position, size, rotation, x, z, marginXZ = 0.02) {
  const rot = rotation ?? [0, 0, 0];
  const [cx, cy, cz] = position;
  const [w, h, l] = size;
  const halfX = w * 0.5;
  const halfY = h * 0.5;
  const halfZ = l * 0.5;

  if (Math.abs(rot[0]) < 1e-5 && Math.abs(rot[1]) < 1e-5 && Math.abs(rot[2]) < 1e-5) {
    if (Math.abs(x - cx) <= halfX + marginXZ && Math.abs(z - cz) <= halfZ + marginXZ) {
      return cy + halfY;
    }
    return null;
  }
  const M = eulerXYZMatrix(rot[0], rot[1], rot[2]);
  const n = [M[0][1], M[1][1], M[2][1]];
  if (Math.abs(n[1]) < 0.25) return null;
  const p0 = [cx + n[0] * halfY, cy + n[1] * halfY, cz + n[2] * halfY];
  const y = p0[1] - (n[0] * (x - p0[0]) + n[2] * (z - p0[2])) / n[1];
  const loc = matTMulVec(M, [x - cx, y - cy, z - cz]);
  if (Math.abs(loc[0]) <= halfX + marginXZ && Math.abs(loc[2]) <= halfZ + marginXZ) {
    return y;
  }
  return null;
}

function sampleTrackTopY(track, x, z, marginXZ = 0.02) {
  if (track.shape === 'brush_pair') {
    const [spacing, rad, len] = track.size;
    const halfW = spacing * 0.5 + rad;
    const halfL = len * 0.5;
    if (
      Math.abs(x - track.position[0]) <= halfW + marginXZ &&
      Math.abs(z - track.position[2]) <= halfL + marginXZ
    ) {
      const rSum = BALL_RADIUS + rad;
      const halfSep = spacing * 0.5;
      const cradleOffset = Math.sqrt(Math.max(0, rSum * rSum - halfSep * halfSep)) - BALL_RADIUS;
      return track.position[1] + cradleOffset;
    }
    return null;
  }
  return sampleBoxTopY(track.position, track.size, track.rotation, x, z, marginXZ);
}

function rectXZRelation(A, B) {
  const gapX = Math.max(0, Math.max(A.minX - B.maxX, B.minX - A.maxX));
  const gapZ = Math.max(0, Math.max(A.minZ - B.maxZ, B.minZ - A.maxZ));
  const gap = Math.hypot(gapX, gapZ);
  const ovX = Math.max(0, Math.min(A.maxX, B.maxX) - Math.max(A.minX, B.minX));
  const ovZ = Math.max(0, Math.min(A.maxZ, B.maxZ) - Math.max(A.minZ, B.minZ));
  return { gap, gapX, gapZ, ovX, ovZ, overlaps: ovX > 0 && ovZ > 0 };
}

function circleRectXZGap(cx, cz, r, rect) {
  const nearestX = Math.max(rect.minX, Math.min(cx, rect.maxX));
  const nearestZ = Math.max(rect.minZ, Math.min(cz, rect.maxZ));
  const dist = Math.hypot(cx - nearestX, cz - nearestZ);
  return { gap: Math.max(0, dist - r), overlap: Math.max(0, r - dist), nearestX, nearestZ };
}

// ---------- Walkable Surface Collection (all v5 + v6 walkable surfaces!) ----------

function makeBoxSurfaceNode(id, kind, isDynamic, position, size, rotation, raw) {
  const rot = rotation ?? [0, 0, 0];
  const obb = makeOBB(position, size, rot);
  const [w, h, l] = size;
  const corners = [
    [-w * 0.5, h * 0.5, -l * 0.5],
    [w * 0.5, h * 0.5, -l * 0.5],
    [-w * 0.5, h * 0.5, l * 0.5],
    [w * 0.5, h * 0.5, l * 0.5],
  ].map((c) => {
    const wv = matMulVec(obb.M, c);
    return [position[0] + wv[0], position[1] + wv[1], position[2] + wv[2]];
  });
  const ys = corners.map((c) => c[1]);
  return {
    id,
    kind,
    isDynamic,
    obb,
    rect: obb.aabb,
    topYMin: Math.min(...ys),
    topYMax: Math.max(...ys),
    sampleTopY: (x, z, m = 0.02) => sampleBoxTopY(position, size, rot, x, z, m),
    raw,
  };
}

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
      nodes.push(makeBoxSurfaceNode(t.id, 'track_box', false, t.position, t.size, t.rotation, t));
    }
  }

  // v6: Conveyors (static walkable moving-surface decks)
  for (const cv of level.conveyors ?? []) {
    nodes.push(makeBoxSurfaceNode(cv.id, 'conveyor', false, cv.position, cv.size, cv.rotation, cv));
  }

  // v6: Crumble Tiles (fragile walkable tiles)
  for (const ct of level.crumbleTiles ?? []) {
    nodes.push(makeBoxSurfaceNode(ct.id, 'crumble_tile', true, ct.position, ct.size, ct.rotation ?? [0, 0, 0], ct));
  }

  // v6: Tilting Bridges (motorized cam-tilting decks)
  for (const tb of level.tiltingBridges ?? []) {
    nodes.push(makeBoxSurfaceNode(tb.id, 'tilting_bridge', true, tb.pivot, tb.size, [0, 0, 0], tb));
  }

  // Seesaws
  for (const ss of level.seesaws ?? []) {
    nodes.push(makeBoxSurfaceNode(ss.id, 'seesaw', true, ss.pivot, ss.size, [0, 0, 0], ss));
  }

  // Shuttles
  for (const sh of level.shuttles ?? []) {
    const [w, h, l] = sh.size;
    const startNode = makeBoxSurfaceNode(
      `${sh.id}@start`, 'shuttle', true,
      [sh.start[0], sh.start[1] - h * 0.5, sh.start[2]], sh.size, [0, 0, 0], sh
    );
    startNode.mechId = sh.id;
    startNode.pairedId = `${sh.id}@end`;
    const endNode = makeBoxSurfaceNode(
      `${sh.id}@end`, 'shuttle', true,
      [sh.end[0], sh.end[1] - h * 0.5, sh.end[2]], sh.size, [0, 0, 0], sh
    );
    endNode.mechId = sh.id;
    endNode.pairedId = `${sh.id}@start`;
    nodes.push(startNode, endNode);
  }

  // Piston Lifts
  for (const pt of level.pistons ?? []) {
    if (pt.mode !== 'lift') continue;
    const [w, h, l] = pt.size;
    const botY = pt.base[1];
    const topY = pt.base[1] + pt.travelY;
    const botNode = makeBoxSurfaceNode(
      `${pt.id}@bot`, 'lift', true,
      [pt.base[0], botY - h * 0.5, pt.base[2]], pt.size, [0, 0, 0], pt
    );
    botNode.mechId = pt.id;
    botNode.pairedId = `${pt.id}@top`;
    const topNode = makeBoxSurfaceNode(
      `${pt.id}@top`, 'lift', true,
      [pt.base[0], topY - h * 0.5, pt.base[2]], pt.size, [0, 0, 0], pt
    );
    topNode.mechId = pt.id;
    topNode.pairedId = `${pt.id}@bot`;
    nodes.push(botNode, topNode);
  }

  // v6: Coupled Counterweight Pulley Lifts (platformA descends, platformB rises by travelY!)
  for (const cw of level.counterweights ?? []) {
    const hA = cw.sizeA[1];
    const hB = cw.sizeB[1];
    const aRest = makeBoxSurfaceNode(
      `${cw.id}@A_rest`, 'counterweight', true,
      [cw.platformA[0], cw.platformA[1] - hA * 0.5, cw.platformA[2]], cw.sizeA, [0, 0, 0], cw
    );
    aRest.mechId = cw.id;
    const bRest = makeBoxSurfaceNode(
      `${cw.id}@B_rest`, 'counterweight', true,
      [cw.platformB[0], cw.platformB[1] - hB * 0.5, cw.platformB[2]], cw.sizeB, [0, 0, 0], cw
    );
    bRest.mechId = cw.id;
    bRest.pairedId = `${cw.id}@B_top`;
    const bTop = makeBoxSurfaceNode(
      `${cw.id}@B_top`, 'counterweight', true,
      [cw.platformB[0], cw.platformB[1] + cw.travelY - hB * 0.5, cw.platformB[2]], cw.sizeB, [0, 0, 0], cw
    );
    bTop.mechId = cw.id;
    bTop.pairedId = `${cw.id}@B_rest`;
    nodes.push(aRest, bRest, bTop);
  }

  // Turntables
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

  // Bell Drawbridges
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
    nodes.push(makeBoxSurfaceNode(`bridge:${bb.id}`, 'bell_bridge', true, center, bb.bridgeSize, [0, 0, 0], bb));
  }

  // Linked bridges from puzzleBlocks, pressurePlates, switches, sequenceLocks
  for (const pb of level.puzzleBlocks ?? []) {
    if (pb.targetType === 'bridge') {
      nodes.push(makeBoxSurfaceNode(`bridge:${pb.id}`, 'linked_bridge', true, pb.targetPos, pb.targetSize, pb.targetRot, pb));
    }
  }
  for (const pp of level.pressurePlates ?? []) {
    if (pp.targetType === 'bridge') {
      nodes.push(makeBoxSurfaceNode(`bridge:${pp.id}`, 'linked_bridge', true, pp.targetPos, pp.targetSize, pp.targetRot, pp));
    } else if (pp.targetType === 'lift') {
      const h = pp.targetSize[1];
      const travel = pp.liftTravelY ?? 2.8;
      const botNode = makeBoxSurfaceNode(
        `lift:${pp.id}@bot`, 'lift', true,
        [pp.targetPos[0], pp.targetPos[1] - h * 0.5, pp.targetPos[2]], pp.targetSize, pp.targetRot, pp
      );
      botNode.mechId = `lift:${pp.id}`;
      botNode.pairedId = `lift:${pp.id}@top`;
      const topNode = makeBoxSurfaceNode(
        `lift:${pp.id}@top`, 'lift', true,
        [pp.targetPos[0], pp.targetPos[1] + travel - h * 0.5, pp.targetPos[2]], pp.targetSize, pp.targetRot, pp
      );
      topNode.mechId = `lift:${pp.id}`;
      topNode.pairedId = `lift:${pp.id}@bot`;
      nodes.push(botNode, topNode);
    }
  }
  for (const sw of level.switches ?? []) {
    if (sw.action === 'extend_bridge' && sw.targetPos && sw.targetSize) {
      nodes.push(makeBoxSurfaceNode(`bridge:${sw.id}`, 'linked_bridge', true, sw.targetPos, sw.targetSize, sw.targetRot, sw));
    }
  }
  for (const sl of level.sequenceLocks ?? []) {
    if (sl.targetType === 'bridge') {
      nodes.push(makeBoxSurfaceNode(`bridge:${sl.id}`, 'linked_bridge', true, sl.targetPos, sl.targetSize, sl.targetRot, sl));
    }
  }

  return nodes;
}

/** Find supporting static surface (track or conveyor or counterweight rest platform) closest below yRef */
function findSupportingSurface(staticDecks, x, z, yRef = null, marginXZ = 0.05) {
  let best = null;
  let bestScore = Infinity;
  for (const s of staticDecks) {
    const ty = s.sampleTopY(x, z, marginXZ);
    if (ty === null) continue;
    const score = yRef === null ? 0 : Math.abs(yRef - ty);
    if (score < bestScore) {
      bestScore = score;
      best = { surface: s, topY: ty };
    }
  }
  return best;
}

// ---------- Per-Level Audit ----------

function auditLevel(chapterSpec, catalogIds, globalObsSet, globalThemesSet) {
  const errors = [];
  const warnings = [];
  const notes = [];
  const levelPath = path.join(ROOT, chapterSpec.file);

  if (!fs.existsSync(levelPath)) {
    return { id: chapterSpec.id, missing: true, errors: [`Missing file: ${chapterSpec.file}`], warnings, notes };
  }

  let level;
  try {
    level = JSON.parse(fs.readFileSync(levelPath, 'utf8'));
  } catch (e) {
    return { id: chapterSpec.id, errors: [`Invalid JSON: ${e.message}`], warnings, notes };
  }

  // 1. Top-level Schema & Keys
  for (const k of Object.keys(level)) {
    if (!ALLOWED_TOP_KEYS.has(k)) {
      errors.push(`[Schema] Unknown top-level key "${k}" not in LevelConfig`);
    }
  }
  if (level.id !== chapterSpec.id) errors.push(`[Schema] Expected id="${chapterSpec.id}", got "${level.id}"`);
  if (typeof level.title !== 'string' || !level.title.trim()) errors.push('[Schema] Missing title');
  if (!isVec3(level.spawn)) errors.push('[Schema] Invalid spawn vec3');
  if (level.fallY !== -8.2) errors.push(`[Schema] fallY must be -8.2, got ${level.fallY}`);
  if (!level.goal || !isVec3(level.goal.position) || !isPosNum(level.goal.radius)) {
    errors.push('[Schema] Invalid goal specification');
  }

  // Environment theme uniqueness
  if (!VALID_ENV_THEMES.has(level.environmentTheme)) {
    errors.push(`[Theme] Invalid or missing environmentTheme="${level.environmentTheme}" (expected "${chapterSpec.theme}")`);
  } else {
    if (level.environmentTheme !== chapterSpec.theme) {
      errors.push(`[Theme] Expected environmentTheme="${chapterSpec.theme}", got "${level.environmentTheme}"`);
    }
    if (globalThemesSet.has(level.environmentTheme)) {
      errors.push(`[Theme] Duplicate environmentTheme "${level.environmentTheme}" across chapters`);
    }
    globalThemesSet.add(level.environmentTheme);
  }

  // Stages (exact 15 unique OBS_xxx matching chapter range + catalog!)
  const stages = level.stages ?? [];
  if (!Array.isArray(stages) || stages.length !== 15) {
    errors.push(`[Stages] Expected exactly 15 unique stages, got ${Array.isArray(stages) ? stages.length : 'missing'}`);
  } else {
    const localObs = new Set();
    const seenIdx = new Set();
    for (let i = 0; i < stages.length; i++) {
      const st = stages[i];
      if (!st || typeof st !== 'object') {
        errors.push(`[Stages] Stage #${i + 1} is not an object`);
        continue;
      }
      const m = /^OBS_(\d{3})$/.exec(st.obstacleId ?? '');
      if (!m) {
        errors.push(`[Stages] Stage #${i + 1} invalid obstacleId="${st.obstacleId}"`);
      } else {
        const obsNum = Number(m[1]);
        if (obsNum < chapterSpec.obsStart || obsNum > chapterSpec.obsEnd) {
          errors.push(
            `[Stages] ${st.obstacleId} outside Chapter ${chapterSpec.num} range OBS_${String(chapterSpec.obsStart).padStart(3, '0')}..OBS_${String(chapterSpec.obsEnd).padStart(3, '0')}`
          );
        }
        if (localObs.has(st.obstacleId)) {
          errors.push(`[Stages] Duplicate obstacleId "${st.obstacleId}" inside ${level.id}`);
        }
        if (globalObsSet.has(st.obstacleId)) {
          errors.push(`[Stages] Duplicate obstacleId "${st.obstacleId}" across chapters`);
        }
        if (catalogIds && !catalogIds.has(st.obstacleId)) {
          errors.push(`[Stages] ${st.obstacleId} not found in src/levels/obstacleCatalog.ts`);
        }
        localObs.add(st.obstacleId);
        globalObsSet.add(st.obstacleId);
      }
      if (st.stageIndex !== i + 1 || seenIdx.has(st.stageIndex)) {
        errors.push(`[Stages] Stage "${st.obstacleId}" expected stageIndex=${i + 1}, got ${st.stageIndex}`);
      }
      seenIdx.add(st.stageIndex);
      if (typeof st.name !== 'string' || !st.name.trim()) {
        errors.push(`[Stages] Stage "${st.obstacleId}" missing name`);
      }
      if (!isVec3(st.position)) {
        errors.push(`[Stages] Stage "${st.obstacleId}" invalid position`);
      }
    }
  }

  // Unique ID registration across all entities
  const allIds = new Set();
  const windIds = new Set();
  const pistonIds = new Set();
  const conveyorIds = new Set();

  function registerId(id, cat) {
    if (typeof id !== 'string' || !id.trim()) {
      errors.push(`[Schema] Missing id in ${cat}`);
      return;
    }
    if (allIds.has(id)) {
      errors.push(`[Schema] Duplicate id "${id}" (in ${cat})`);
    }
    allIds.add(id);
  }

  // Validate all 24 mechanism schemas
  for (const t of level.tracks ?? []) {
    registerId(t.id, 'tracks');
    if (!VALID_SHAPES.has(t.shape)) errors.push(`[Schema] Invalid track shape "${t.shape}" on ${t.id}`);
    if (!VALID_SURFACES.has(t.surface)) errors.push(`[Schema] Invalid track surface "${t.surface}" on ${t.id}`);
    if (!isVec3(t.position) || !isVec3(t.size) || t.size.some((v) => v <= 0)) errors.push(`[Schema] Invalid pos/size on track ${t.id}`);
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
    if (!isVec3(pp.position) || !isVec3(pp.targetPos) || !isVec3(pp.targetSize)) errors.push(`[Schema] Invalid vec3 on pressurePlate ${pp.id}`);
  }
  for (const pb of level.puzzleBlocks ?? []) {
    registerId(pb.id, 'puzzleBlocks');
    if (!VALID_BLOCK_TARGETS.has(pb.targetType)) errors.push(`[Schema] Invalid targetType on puzzleBlock ${pb.id}`);
    if (!isVec3(pb.spawn) || !isVec3(pb.socketPos) || !isVec3(pb.targetPos) || !isVec3(pb.targetSize)) errors.push(`[Schema] Invalid vec3 on puzzleBlock ${pb.id}`);
  }
  for (const tt of level.turntables ?? []) {
    registerId(tt.id, 'turntables');
    if (!isVec3(tt.center) || !isPosNum(tt.radius) || typeof tt.speed !== 'number') errors.push(`[Schema] Invalid fields on turntable ${tt.id}`);
  }

  // v6 10 new mechanisms schema checks
  for (const cv of level.conveyors ?? []) {
    registerId(cv.id, 'conveyors');
    conveyorIds.add(cv.id);
    if (!isVec3(cv.position) || !isVec3(cv.size) || !isVec3(cv.velocity)) errors.push(`[Schema] Invalid vec3 on conveyor ${cv.id}`);
    if (cv.style && !VALID_CONVEYOR_STYLES.has(cv.style)) errors.push(`[Schema] Invalid style "${cv.style}" on conveyor ${cv.id}`);
  }
  for (const ct of level.crumbleTiles ?? []) {
    registerId(ct.id, 'crumbleTiles');
    if (!isVec3(ct.position) || !isVec3(ct.size)) errors.push(`[Schema] Invalid vec3 on crumbleTile ${ct.id}`);
    if (!isPosNum(ct.delaySec) || ct.delaySec < 0.35) errors.push(`[Softlock] crumbleTile ${ct.id} delaySec=${ct.delaySec} < 0.35s too fast to cross`);
    if (!isPosNum(ct.respawnSec) || ct.respawnSec > 10.0) errors.push(`[Softlock] crumbleTile ${ct.id} respawnSec=${ct.respawnSec} invalid (>10s or missing)`);
    if (ct.style && !VALID_CRUMBLE_STYLES.has(ct.style)) errors.push(`[Schema] Invalid style "${ct.style}" on crumbleTile ${ct.id}`);
  }
  for (const bm of level.bumpers ?? []) {
    registerId(bm.id, 'bumpers');
    if (!isVec3(bm.position) || !isPosNum(bm.radius) || !isPosNum(bm.height) || !isPosNum(bm.impulse)) {
      errors.push(`[Schema] Invalid fields on bumper ${bm.id}`);
    }
    if (bm.style && !VALID_BUMPER_STYLES.has(bm.style)) errors.push(`[Schema] Invalid style "${bm.style}" on bumper ${bm.id}`);
  }
  for (const pr of level.portals ?? []) {
    registerId(pr.id, 'portals');
    if (!isVec3(pr.entryPos) || !isVec3(pr.exitPos) || !isVec3(pr.exitDir)) errors.push(`[Schema] Invalid vec3 on portal ${pr.id}`);
    if (!isPosNum(pr.radius) || vecLen(pr.exitDir) < 0.01) errors.push(`[Schema] Invalid radius/exitDir on portal ${pr.id}`);
  }
  for (const sl of level.sequenceLocks ?? []) {
    registerId(sl.id, 'sequenceLocks');
    if (!Array.isArray(sl.nodes) || sl.nodes.length < 2) errors.push(`[Schema] sequenceLock ${sl.id} must have >= 2 nodes`);
    if (!VALID_SEQLOCK_TARGETS.has(sl.targetType)) errors.push(`[Schema] Invalid targetType on sequenceLock ${sl.id}`);
    if (!isVec3(sl.targetPos) || !isVec3(sl.targetSize)) errors.push(`[Schema] Invalid target on sequenceLock ${sl.id}`);
  }
  for (const sz of level.surfaceZones ?? []) {
    registerId(sz.id, 'surfaceZones');
    if (!VALID_SURFACE_ZONE_KINDS.has(sz.kind)) errors.push(`[Schema] Invalid kind "${sz.kind}" on surfaceZone ${sz.id}`);
    if (!isVec3(sz.center) || !isVec3(sz.halfSize) || typeof sz.strength !== 'number') errors.push(`[Schema] Invalid fields on surfaceZone ${sz.id}`);
  }
  for (const tb of level.tiltingBridges ?? []) {
    registerId(tb.id, 'tiltingBridges');
    if (!isVec3(tb.pivot) || !isVec3(tb.size) || (tb.axis !== 'x' && tb.axis !== 'z')) errors.push(`[Schema] Invalid fields on tiltingBridge ${tb.id}`);
    if (!isPosNum(tb.maxAngle) || tb.maxAngle > 0.48) errors.push(`[Softlock] tiltingBridge ${tb.id} maxAngle=${tb.maxAngle} > 0.48 rad too steep`);
    if (tb.style && !VALID_TILTING_STYLES.has(tb.style)) errors.push(`[Schema] Invalid style "${tb.style}" on tiltingBridge ${tb.id}`);
  }
  for (const pw of level.pushWalls ?? []) {
    registerId(pw.id, 'pushWalls');
    if (!isVec3(pw.basePos) || !isVec3(pw.size) || (pw.axis !== 'x' && pw.axis !== 'z')) errors.push(`[Schema] Invalid fields on pushWall ${pw.id}`);
    if (typeof pw.travel !== 'number' || !isPosNum(pw.speed)) errors.push(`[Schema] Invalid travel/speed on pushWall ${pw.id}`);
    if (pw.style && !VALID_PUSHWALL_STYLES.has(pw.style)) errors.push(`[Schema] Invalid style "${pw.style}" on pushWall ${pw.id}`);
  }
  for (const vw of level.vortexWells ?? []) {
    registerId(vw.id, 'vortexWells');
    if (!isVec3(vw.center) || !isPosNum(vw.radius) || typeof vw.strength !== 'number') errors.push(`[Schema] Invalid fields on vortexWell ${vw.id}`);
    if (!VALID_VORTEX_POLARITIES.has(vw.polarity)) errors.push(`[Schema] Invalid polarity "${vw.polarity}" on vortexWell ${vw.id}`);
  }
  for (const cw of level.counterweights ?? []) {
    registerId(cw.id, 'counterweights');
    if (!isVec3(cw.platformA) || !isVec3(cw.platformB) || !isVec3(cw.sizeA) || !isVec3(cw.sizeB)) {
      errors.push(`[Schema] Invalid vec3 on counterweight ${cw.id}`);
    }
    if (!isPosNum(cw.travelY) || !isPosNum(cw.requiredDeltaMass)) errors.push(`[Schema] Invalid travelY/requiredDeltaMass on counterweight ${cw.id}`);
  }

  // Switches target validation (after windIds, pistonIds, conveyorIds populated!)
  for (const sw of level.switches ?? []) {
    registerId(sw.id, 'switches');
    if (!VALID_TRIG.has(sw.triggerBy)) errors.push(`[Schema] Invalid triggerBy on switch ${sw.id}`);
    if (!VALID_ACT.has(sw.action)) errors.push(`[Schema] Invalid action "${sw.action}" on switch ${sw.id}`);
    const tIds = [...(sw.targetId ? [sw.targetId] : []), ...(sw.targetIds ?? [])];
    if (sw.action === 'reverse_wind' || sw.action === 'disable_wind') {
      if (tIds.length === 0) errors.push(`[Schema] Wind switch ${sw.id} missing targetId`);
      for (const tid of tIds) if (!windIds.has(tid)) errors.push(`[Schema] Switch ${sw.id} unknown windZone "${tid}"`);
    } else if (sw.action === 'pause_piston') {
      if (tIds.length === 0) errors.push(`[Schema] Piston switch ${sw.id} missing targetId`);
      for (const tid of tIds) if (!pistonIds.has(tid)) errors.push(`[Schema] Switch ${sw.id} unknown piston "${tid}"`);
    } else if (sw.action === 'reverse_conveyor') {
      if (tIds.length === 0) errors.push(`[Schema] Conveyor switch ${sw.id} missing targetId`);
      for (const tid of tIds) if (!conveyorIds.has(tid)) errors.push(`[Schema] Switch ${sw.id} unknown conveyor "${tid}"`);
    }
  }

  // Landmark GLB existence check
  const modelsDir = path.join(ROOT, 'public', 'models');
  const existingModels = new Set(fs.existsSync(modelsDir) ? fs.readdirSync(modelsDir) : []);
  for (const lm of level.landmarks ?? []) {
    const file = path.basename(lm.model);
    if (!existingModels.has(file)) {
      errors.push(`[Assets] Landmark references missing GLB: ${lm.model}`);
    }
  }

  // 2. Collect Walkable Surfaces & Verify Study Hall Bounds (X in [-44,44], Z in [-240,16], y_top >= -2.0)
  const surfaces = collectWalkableSurfaces(level);
  const staticDecks = surfaces.filter((s) => !s.isDynamic || s.kind === 'counterweight' || s.kind === 'crumble_tile');
  const solidStaticSurfaces = surfaces.filter((s) => !s.isDynamic);

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minTopY = Infinity, maxTopY = -Infinity;
  for (const s of surfaces) {
    minX = Math.min(minX, s.rect.minX);
    maxX = Math.max(maxX, s.rect.maxX);
    minZ = Math.min(minZ, s.rect.minZ);
    maxZ = Math.max(maxZ, s.rect.maxZ);
    minTopY = Math.min(minTopY, s.topYMin);
    maxTopY = Math.max(maxTopY, s.topYMax);
    if (s.rect.minX < -44 || s.rect.maxX > 44) {
      errors.push(`[Bounds] Surface ${s.id} exceeds X ∈ [-44, +44]: [${s.rect.minX.toFixed(2)}, ${s.rect.maxX.toFixed(2)}]`);
    }
    if (s.rect.minZ < -240 || s.rect.maxZ > 16) {
      errors.push(`[Bounds] Surface ${s.id} exceeds Z ∈ [-240, +16]: [${s.rect.minZ.toFixed(2)}, ${s.rect.maxZ.toFixed(2)}]`);
    }
    if (s.topYMin < -2.0) {
      errors.push(`[Bounds] Surface ${s.id} topY ${s.topYMin.toFixed(2)} < -2.0m safety floor`);
    }
  }

  // 3. Zero-Clipping & Overpass Clearance (>= 3.4m) across Static Tracks & Conveyors
  for (let i = 0; i < solidStaticSurfaces.length; i++) {
    for (let j = i + 1; j < solidStaticSurfaces.length; j++) {
      const A = solidStaticSurfaces[i];
      const B = solidStaticSurfaces[j];
      const rel = rectXZRelation(A.rect, B.rect);
      if (!rel.overlaps) continue;

      const pen = obbPenetrationDepth(A.obb, B.obb);
      const verticalGap = Math.max(A.rect.minY - B.rect.maxY, B.rect.minY - A.rect.maxY);

      if (verticalGap > 0.25) {
        const lower = A.topYMax < B.topYMin ? A : B;
        const upper = lower === A ? B : A;
        const clearance = upper.rect.minY - lower.topYMax;
        if (clearance < 3.4) {
          errors.push(
            `[Overpass] Clearance between ${lower.id} (top=${lower.topYMax.toFixed(2)}) and ${upper.id} (bot=${upper.rect.minY.toFixed(2)}) is ${clearance.toFixed(2)}m < 3.40m`
          );
        }
      } else if (pen > 0.02) {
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
            `[Clipping] Static surface solid overlap between ${A.id} and ${B.id}: SAT pen=${pen.toFixed(3)}m, ovXZ=(${rel.ovX.toFixed(2)}, ${rel.ovZ.toFixed(2)})`
          );
        }
      }
    }
  }

  // 3B. Moving Mechanisms vs Static Surfaces Zero-Clipping
  const movingKinds = new Set(['turntable', 'seesaw', 'shuttle', 'lift', 'tilting_bridge', 'crumble_tile', 'counterweight']);
  for (const dyn of surfaces.filter((s) => movingKinds.has(s.kind))) {
    for (const st of solidStaticSurfaces) {
      if (dyn.isCircle) {
        const cr = circleRectXZGap(dyn.cx, dyn.cz, dyn.radius, st.rect);
        const yOv = Math.min(dyn.rect.maxY, st.rect.maxY) - Math.max(dyn.rect.minY, st.rect.minY);
        if (cr.overlap > 0.02 && yOv > 0.02) {
          errors.push(`[Clipping] Turntable ${dyn.id} clips static surface ${st.id} by ${cr.overlap.toFixed(3)}m`);
        }
      } else {
        const pen = obbPenetrationDepth(dyn.obb, st.obb);
        if (pen > 0.02) {
          errors.push(`[Clipping] Moving ${dyn.kind} ${dyn.id} clips static surface ${st.id} (pen=${pen.toFixed(3)}m)`);
        }
      }
    }
  }

  // Turntable-to-turntable clearance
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

  // Sweeper clearance
  const swList = level.sweepers ?? [];
  for (let i = 0; i < swList.length; i++) {
    const sw = swList[i];
    const sup = findSupportingSurface(staticDecks, sw.pivot[0], sw.pivot[2], sw.pivot[1], 0.5);
    if (sw.axis === 'z' && sup && sw.pivot[1] - sw.armLength < sup.topY + 0.10) {
      errors.push(`[Clipping] Vertical sweeper ${sw.id} arm clips deck (${sup.topY.toFixed(2)})`);
    }
    for (let j = i + 1; j < swList.length; j++) {
      const sw2 = swList[j];
      if (Math.abs(sw.pivot[1] - sw2.pivot[1]) > 1.0) continue;
      const dist = Math.hypot(sw.pivot[0] - sw2.pivot[0], sw.pivot[2] - sw2.pivot[2]);
      if (dist < sw.armLength + sw2.armLength - 0.05) {
        errors.push(`[Clipping] Sweepers ${sw.id} & ${sw2.id} arms intersect (dist=${dist.toFixed(2)}m)`);
      }
    }
  }

  // 4. Navigability Graph & Seam Continuity Audit (Spawn -> Goal + All Static Surfaces Connected!)
  const adj = new Map(surfaces.map((s) => [s.id, []]));
  const addEdge = (a, b, via) => {
    adj.get(a).push({ to: b, via });
    adj.get(b).push({ to: a, via });
  };

  for (const s of surfaces) {
    if (s.pairedId && adj.has(s.pairedId)) {
      adj.get(s.id).push({ to: s.pairedId, via: s.kind });
    }
  }

  for (let i = 0; i < surfaces.length; i++) {
    for (let j = i + 1; j < surfaces.length; j++) {
      const A = surfaces[i];
      const B = surfaces[j];
      if (A.mechId && A.mechId === B.mechId) continue;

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

      // Allow up to 0.35m small stepping gap specifically between crumbleTiles or low-gravity gaps,
      // while enforcing strict <= 0.165m seam for normal tracks/bridges/turntables/conveyors!
      const isCrumblePair = A.kind === 'crumble_tile' || B.kind === 'crumble_tile';
      const maxGap = isCrumblePair ? 0.45 : 0.165;
      if (gap <= maxGap) {
        const yA = A.sampleTopY(samplePt[0], samplePt[1], 0.38);
        const yB = B.sampleTopY(samplePt[0], samplePt[1], 0.38);
        const step =
          yA !== null && yB !== null
            ? Math.abs(yA - yB)
            : Math.min(
                Math.abs(A.topYMin - B.topYMin),
                Math.abs(A.topYMax - B.topYMax),
                Math.abs(A.topYMin - B.topYMax),
                Math.abs(A.topYMax - B.topYMin)
              );
        if (step <= 0.165) {
          addEdge(A.id, B.id, `seam(gap=${gap.toFixed(2)},step=${step.toFixed(2)})`);
        }
      }
    }
  }

  // Add Portal edges + verify entry & exit sit on supporting surfaces (and accept optional ballistic air exit onto landing deck!)
  for (const pr of level.portals ?? []) {
    const supEntry = findSupportingSurface(staticDecks, pr.entryPos[0], pr.entryPos[2], pr.entryPos[1], 0.25);
    const supExit = findSupportingSurface(staticDecks, pr.exitPos[0], pr.exitPos[2], pr.exitPos[1], 0.25);
    if (!supEntry) {
      errors.push(`[Portal] ${pr.id} entryPos ${JSON.stringify(pr.entryPos)} has no supporting track!`);
    } else if (Math.abs(pr.entryPos[1] - supEntry.topY) > 0.45) {
      errors.push(`[Portal] ${pr.id} entryPos.y=${pr.entryPos[1]} misaligned with deck topY=${supEntry.topY.toFixed(2)} (should be floorTopY)`);
    }
    const dLen = vecLen(pr.exitDir);
    const dx = pr.exitDir[0] / dLen;
    const dy = pr.exitDir[1] / dLen;
    const dz = pr.exitDir[2] / dLen;
    const spd = Math.max(pr.exitSpeed ?? 6.2, 4.0);
    let exitNode = supExit?.surface ?? null;

    if (supExit && Math.abs(pr.exitPos[1] - supExit.topY) <= 0.45) {
      // Standard deck exit: verify 1.4m ahead along exitDir stays on walkable surface (or reaches another deck ballistically if upward exitDir!)
      const exX = pr.exitPos[0] + dx * 1.4;
      const exZ = pr.exitPos[2] + dz * 1.4;
      const ahead = findSupportingSurface(surfaces, exX, exZ, supExit.topY, 0.35);
      if (!ahead && dy <= 0.15) {
        errors.push(`[Softlock] Portal ${pr.id} ejects directly off a cliff at [${exX.toFixed(2)}, ${exZ.toFixed(2)}]`);
      }
      if (!ahead && dy > 0.15) {
        // Ballistic roof-launch portal! Verify projectile lands cleanly on a downstream deck!
        const vy = dy * spd;
        let landed = null;
        for (const target of surfaces) {
          if (target.id === supExit.surface.id) continue;
          const dH = target.topYMax - (pr.exitPos[1] + 0.64);
          const disc = vy * vy - 36.0 * dH;
          if (disc < 0) continue;
          const tLand = (vy + Math.sqrt(disc)) / 18.0;
          const damp = (1 - Math.exp(-0.42 * tLand)) / (0.42 * tLand);
          const lx = pr.exitPos[0] + dx * spd * damp * tLand;
          const lz = pr.exitPos[2] + dz * spd * damp * tLand;
          if (lx >= target.rect.minX - 0.5 && lx <= target.rect.maxX + 0.5 && lz >= target.rect.minZ - 0.5 && lz <= target.rect.maxZ + 0.5) {
            landed = target;
            break;
          }
        }
        if (!landed) {
          errors.push(`[Softlock] Ballistic portal ${pr.id} has no valid landing deck along exitDir!`);
        } else {
          adj.get(supExit.surface.id).push({ to: landed.id, via: `portal_launch(${pr.id})` });
        }
      }
    } else if (!supExit) {
      errors.push(`[Portal] ${pr.id} exitPos ${JSON.stringify(pr.exitPos)} has no supporting landing track!`);
    } else {
      errors.push(`[Portal] ${pr.id} exitPos.y=${pr.exitPos[1]} misaligned with deck topY=${supExit.topY.toFixed(2)} (should be floorTopY)`);
    }

    if (supEntry && exitNode) {
      adj.get(supEntry.surface.id).push({ to: exitNode.id, via: `portal(${pr.id})` });
      if (pr.bidirectional) {
        adj.get(exitNode.id).push({ to: supEntry.surface.id, via: `portal_rev(${pr.id})` });
      }
    }
  }

  // Add BouncePad ballistic jump edges + validate jump landings
  for (const bp of level.bouncePads ?? []) {
    const src = findSupportingSurface(staticDecks, bp.center[0], bp.center[2], bp.center[1], 0.5);
    if (!src) {
      errors.push(`[BouncePad] ${bp.id} has no supporting surface beneath ${JSON.stringify(bp.center)}`);
      continue;
    }
    const vy = bp.boostY * 1.28;
    const vz = bp.boostForwardZ * 1.28;
    const peakGain = (vy * vy) / (2 * 18.0);
    let foundLanding = false;
    for (const target of surfaces) {
      if (target.id === src.surface.id) continue;
      if (bp.center[0] < target.rect.minX - 0.5 || bp.center[0] > target.rect.maxX + 0.5) continue;
      const dy = target.topYMax - src.topY;
      if (dy >= peakGain - 0.3) continue;
      const tLand = (vy + Math.sqrt(Math.max(0, vy * vy - 36.0 * dy))) / 18.0;
      const dampAvg = (1 - Math.exp(-0.42 * tLand)) / (0.42 * tLand);
      const zNear = bp.center[2] + vz * dampAvg * tLand * 0.60;
      const zFar = bp.center[2] + vz * dampAvg * tLand * 1.15;
      const minZR = Math.min(zNear, zFar);
      const maxZR = Math.max(zNear, zFar);
      if (maxZR >= target.rect.minZ && minZR <= target.rect.maxZ && target.rect.maxZ < bp.center[2]) {
        foundLanding = true;
        adj.get(src.surface.id).push({ to: target.id, via: `bounce(${bp.id})` });
      }
    }
    if (!foundLanding) {
      errors.push(`[BouncePad] ${bp.id} has no valid ballistic landing track!`);
    }
  }

  // Add Thermal Updraft edges + verify upper terrace reachability & paper crane availability
  for (const wz of level.windZones ?? []) {
    if (wz.kind !== 'thermal') continue;
    const wzRect = {
      minX: wz.center[0] - wz.halfSize[0], maxX: wz.center[0] + wz.halfSize[0],
      minZ: wz.center[2] - wz.halfSize[2], maxZ: wz.center[2] + wz.halfSize[2],
    };
    const wzTop = wz.center[1] + wz.halfSize[1];
    const wzBot = wz.center[1] - wz.halfSize[1];
    const lowerCands = [];
    const upperCands = [];
    for (const st of solidStaticSurfaces) {
      if (!rectXZRelation(wzRect, st.rect).overlaps) continue;
      if (st.topYMax <= wz.center[1] && st.topYMax >= wzBot - 0.5) lowerCands.push(st);
      if (st.topYMin > wz.center[1] - 0.5 && st.topYMax <= wzTop - 0.9) upperCands.push(st);
    }
    if (lowerCands.length === 0 || upperCands.length === 0) {
      errors.push(`[Thermal] ${wz.id} failed to link lower (${lowerCands.length}) to upper (${upperCands.length})`);
    }
    for (const lo of lowerCands) {
      for (const hi of upperCands) {
        if (hi.topYMin - lo.topYMax > 1.0) adj.get(lo.id).push({ to: hi.id, via: `thermal(${wz.id})` });
      }
    }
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

  // Add Low-Gravity / Accel-Strip leap edges where explicit jump gaps exist inside surfaceZones
  for (const sz of level.surfaceZones ?? []) {
    if (sz.kind !== 'low_gravity' && sz.kind !== 'accel_strip') continue;
    const zRect = {
      minX: sz.center[0] - sz.halfSize[0] - 0.5, maxX: sz.center[0] + sz.halfSize[0] + 0.5,
      minZ: sz.center[2] - sz.halfSize[2] - 0.5, maxZ: sz.center[2] + sz.halfSize[2] + 0.5,
    };
    const overlapping = surfaces.filter((s) => rectXZRelation(zRect, s.rect).overlaps);
    for (let i = 0; i < overlapping.length; i++) {
      for (let j = i + 1; j < overlapping.length; j++) {
        const A = overlapping[i], B = overlapping[j];
        const rel = rectXZRelation(A.rect, B.rect);
        const maxJumpGap = sz.kind === 'low_gravity' ? 4.2 : 3.2;
        if (rel.gap <= maxJumpGap && Math.abs(A.topYMax - B.topYMin) <= 1.2) {
          addEdge(A.id, B.id, `zone_${sz.kind}(${sz.id})`);
        }
      }
    }
  }

  // BFS Reachability Check
  const spawnSup = findSupportingSurface(solidStaticSurfaces, level.spawn[0], level.spawn[2], level.spawn[1], 0.5);
  const goalSup = findSupportingSurface(solidStaticSurfaces, level.goal.position[0], level.goal.position[2], level.goal.position[1], 0.5);
  if (!spawnSup) errors.push('[Nav] Spawn point is not above any static track!');
  if (!goalSup) errors.push('[Nav] Goal position is not above any static track!');

  if (spawnSup) {
    const visited = new Set([spawnSup.surface.id]);
    const q = [spawnSup.surface.id];
    while (q.length > 0) {
      const cur = q.shift();
      for (const e of adj.get(cur) ?? []) {
        if (!visited.has(e.to)) {
          visited.add(e.to);
          q.push(e.to);
        }
      }
    }
    if (goalSup && !visited.has(goalSup.surface.id)) {
      errors.push(`[Nav] Goal track "${goalSup.surface.id}" is NOT reachable from spawn "${spawnSup.surface.id}"!`);
    }
    for (const st of solidStaticSurfaces) {
      if (!visited.has(st.id)) {
        errors.push(`[Nav] Disconnected/unreachable track/conveyor "${st.id}" (seam gap > 0.16m or step > 0.16m!)`);
      }
    }
  }

  // Non-bounce bypass check
  if (spawnSup && goalSup && (level.bouncePads ?? []).length > 0) {
    const vNoBounce = new Set([spawnSup.surface.id]);
    const q = [spawnSup.surface.id];
    while (q.length > 0) {
      const cur = q.shift();
      for (const e of adj.get(cur) ?? []) {
        if (e.via.startsWith('bounce(')) continue;
        if (!vNoBounce.has(e.to)) {
          vNoBounce.add(e.to);
          q.push(e.to);
        }
      }
    }
    if (!vNoBounce.has(goalSup.surface.id)) {
      errors.push('[Softlock] Level has a bouncePad with NO non-bounce bypass route to goal!');
    }
  }

  // 5. Detailed Solvability, Placement & Anti-Clipping Checks for ALL Mechanisms

  const gateOBBs = [];

  // 5A. LowGates
  for (const lg of level.lowGates ?? []) {
    if (lg.clearanceHeight < 1.30 || lg.clearanceHeight > 1.45) {
      errors.push(`[LowGate] ${lg.id} clearanceHeight=${lg.clearanceHeight}m outside [1.30, 1.45]m`);
    }
    const sup = findSupportingSurface(staticDecks, lg.center[0], lg.center[2], lg.center[1], 0.1);
    if (!sup || Math.abs(lg.center[1] - sup.topY) > 0.08) {
      errors.push(`[LowGate] ${lg.id} not flush on deck (y=${lg.center[1]}, topY=${sup?.topY})`);
    }
  }

  // 5B. Crusher Pistons
  for (const pt of level.pistons ?? []) {
    if (pt.mode !== 'crusher') continue;
    const sup = findSupportingSurface(staticDecks, pt.base[0], pt.base[2], pt.base[1], 0.1);
    if (!sup || pt.base[1] < sup.topY - 0.02 || pt.base[1] > sup.topY + 0.15) {
      errors.push(`[Piston] Crusher ${pt.id} base.y=${pt.base[1]} misaligned with deck topY=${sup?.topY}`);
    }
  }

  // 5C. PressurePlates
  for (const pp of level.pressurePlates ?? []) {
    const r = pp.radius ?? 1.35;
    const sup = findSupportingSurface(staticDecks, pp.position[0], pp.position[2], pp.position[1], 0.05);
    if (!sup || Math.abs(pp.position[1] - sup.topY) > 0.05) {
      errors.push(`[PressurePlate] ${pp.id} misaligned with deck (y=${pp.position[1]}, topY=${sup?.topY})`);
    } else {
      const trRect = sup.surface.rect;
      if (
        pp.position[0] - r * 0.9 < trRect.minX || pp.position[0] + r * 0.9 > trRect.maxX ||
        pp.position[2] - r * 0.9 < trRect.minZ || pp.position[2] + r * 0.9 > trRect.maxZ
      ) {
        errors.push(`[PressurePlate] ${pp.id} overhangs edge of ${sup.surface.id}`);
      }
    }

    if (pp.targetType === 'gate') {
      const gObb = makeOBB(pp.targetPos, pp.targetSize, pp.targetRot ?? [0, 0, 0]);
      gateOBBs.push({ id: `gate:${pp.id}`, obb: gObb });
      const gSup = findSupportingSurface(staticDecks, pp.targetPos[0], pp.targetPos[2], gObb.aabb.minY, 0.2);
      if (!gSup || Math.abs(gObb.aabb.minY - gSup.topY) > 0.12) {
        errors.push(`[PressurePlate] Gate for ${pp.id} bottom (${gObb.aabb.minY.toFixed(2)}) not flush with deck (${gSup?.topY})`);
      } else {
        const rotY = Math.abs((pp.targetRot ?? [0, 0, 0])[1]);
        const isRot90 = Math.abs(rotY - Math.PI * 0.5) < 0.25;
        const trackSpan = isRot90 ? gSup.surface.rect.maxZ - gSup.surface.rect.minZ : gSup.surface.rect.maxX - gSup.surface.rect.minX;
        const gateSpan = pp.targetSize[0];
        if (gateSpan * 0.5 + 0.30 > trackSpan * 0.5 + 0.08) {
          errors.push(`[Gate] PressurePlate ${pp.id} gate jambs overhang deck`);
        }
        if (trackSpan - gateSpan > 0.95) {
          errors.push(`[PuzzleCheese] PressurePlate ${pp.id} gate (${gateSpan.toFixed(2)}m) too narrow for deck (${trackSpan.toFixed(2)}m)`);
        }
      }
      const plateObb = makeOBB([pp.position[0], pp.position[1] + 0.11, pp.position[2]], [r * 2, 0.22, r * 2]);
      if (obbPenetrationDepth(plateObb, gObb) > 0.02) {
        errors.push(`[Clipping] PressurePlate ${pp.id} clips into its own gate!`);
      }
    }

    if (pp.requiredMass > BASE_BALL_MASS) {
      // Collect props directly nearby (<=12m) OR reachable through a bidirectional portal loop on the same deck!
      const searchOrigins = [{ x: pp.position[0], y: pp.position[1], z: pp.position[2] }];
      for (const pr of level.portals ?? []) {
        if (!pr.bidirectional) continue;
        if (Math.hypot(pr.entryPos[0] - pp.position[0], pr.entryPos[2] - pp.position[2]) <= 12.0 && Math.abs(pr.entryPos[1] - pp.position[1]) <= 1.2) {
          searchOrigins.push({ x: pr.exitPos[0], y: pr.exitPos[1], z: pr.exitPos[2] });
        }
        if (Math.hypot(pr.exitPos[0] - pp.position[0], pr.exitPos[2] - pp.position[2]) <= 12.0 && Math.abs(pr.exitPos[1] - pp.position[1]) <= 1.2) {
          searchOrigins.push({ x: pr.entryPos[0], y: pr.entryPos[1], z: pr.entryPos[2] });
        }
      }
      let availMass = BASE_BALL_MASS;
      const countedPropIds = new Set();
      for (const p of level.props ?? []) {
        if (countedPropIds.has(p.id)) continue;
        const nearAny = searchOrigins.some(
          (o) => Math.hypot(p.position[0] - o.x, p.position[2] - o.z) <= 12.0 && Math.abs(p.position[1] - o.y) <= 1.2
        );
        if (!nearAny) continue;
        if (pp.targetType === 'gate') {
          const nearGate = Math.hypot(p.position[0] - pp.position[0], p.position[2] - pp.position[2]) <= 12.0;
          if (nearGate) {
            const vPG = [pp.targetPos[0] - pp.position[0], pp.targetPos[2] - pp.position[2]];
            const vGP = [p.position[0] - pp.targetPos[0], p.position[2] - pp.targetPos[2]];
            if (vPG[0] * vGP[0] + vPG[1] * vGP[1] > 0.2) continue;
          }
        }
        countedPropIds.add(p.id);
        availMass += PROP_META[p.type].mass;
      }
      for (const pb of level.puzzleBlocks ?? []) {
        if (Math.hypot(pb.spawn[0] - pp.position[0], pb.spawn[2] - pp.position[2]) <= 10.0 && Math.abs(pb.spawn[1] - pp.position[1]) < 1.2) {
          availMass = Math.max(availMass, BLOCK_MASS);
        }
      }
      if (availMass < pp.requiredMass) {
        errors.push(`[Softlock] PressurePlate ${pp.id} requires ${pp.requiredMass}, reachable prior mass=${availMass.toFixed(2)}`);
      }
    }
  }

  // 5D. PuzzleBlocks (spawn & socket inside track, >= 0.90m push clearance around spawn)
  for (const pb of level.puzzleBlocks ?? []) {
    const sz = pb.size ?? 0.96;
    const half = sz * 0.5;
    const supSpawn = findSupportingSurface(staticDecks, pb.spawn[0], pb.spawn[2], pb.spawn[1] - half, 0.05);
    const supSocket = findSupportingSurface(staticDecks, pb.socketPos[0], pb.socketPos[2], pb.socketPos[1], 0.05);
    if (!supSpawn) {
      errors.push(`[PuzzleBlock] ${pb.id} spawn not on supporting deck!`);
    } else {
      const botY = pb.spawn[1] - half;
      if (botY < supSpawn.topY - 0.02 || botY > supSpawn.topY + 0.12) {
        errors.push(`[PuzzleBlock] ${pb.id} spawn bottom (${botY.toFixed(2)}) != topY (${supSpawn.topY.toFixed(2)})`);
      }
      const r = supSpawn.surface.rect;
      const minClear = Math.min(
        (pb.spawn[0] - half) - r.minX,
        r.maxX - (pb.spawn[0] + half),
        (pb.spawn[2] - half) - r.minZ,
        r.maxZ - (pb.spawn[2] + half)
      );
      if (minClear < 0.90) {
        errors.push(`[Softlock] PuzzleBlock ${pb.id} spawn clearance to track edge is ${minClear.toFixed(2)}m < 0.90m`);
      }
    }
    if (pb.targetType !== 'none') {
      if (!supSocket || Math.abs(pb.socketPos[1] - supSocket.topY) > 0.08) {
        errors.push(`[PuzzleBlock] ${pb.id} socket misaligned with supporting deck`);
      } else {
        const r = supSocket.surface.rect;
        if (
          pb.socketPos[0] - half < r.minX - 0.05 || pb.socketPos[0] + half > r.maxX + 0.05 ||
          pb.socketPos[2] - half < r.minZ - 0.05 || pb.socketPos[2] + half > r.maxZ + 0.05
        ) {
          errors.push(`[PuzzleBlock] ${pb.id} socket overhangs ${supSocket.surface.id}`);
        }
      }
    }
    if (pb.targetType === 'gate') {
      const gObb = makeOBB(pb.targetPos, pb.targetSize, pb.targetRot ?? [0, 0, 0]);
      gateOBBs.push({ id: `gate:${pb.id}`, obb: gObb });
      const gSup = findSupportingSurface(staticDecks, pb.targetPos[0], pb.targetPos[2], gObb.aabb.minY, 0.2);
      if (gSup) {
        const rotY = Math.abs((pb.targetRot ?? [0, 0, 0])[1]);
        const isRot90 = Math.abs(rotY - Math.PI * 0.5) < 0.25;
        const trackSpan = isRot90 ? gSup.surface.rect.maxZ - gSup.surface.rect.minZ : gSup.surface.rect.maxX - gSup.surface.rect.minX;
        const gateSpan = pb.targetSize[0];
        if (gateSpan * 0.5 + 0.30 > trackSpan * 0.5 + 0.08) errors.push(`[Gate] PuzzleBlock ${pb.id} gate jambs overhang deck`);
        if (trackSpan - gateSpan > 0.95) errors.push(`[PuzzleCheese] PuzzleBlock ${pb.id} gate too narrow (${gateSpan.toFixed(2)}m vs ${trackSpan.toFixed(2)}m)`);
      }
    }
  }

  // 5E. SequenceLocks (every node on walkable deck + non-overlapping + gate anti-cheese!)
  for (const sl of level.sequenceLocks ?? []) {
    const trigR = sl.triggerRadius ?? 1.0;
    for (let ni = 0; ni < (sl.nodes ?? []).length; ni++) {
      const node = sl.nodes[ni];
      const sup = findSupportingSurface(staticDecks, node.position[0], node.position[2], node.position[1], 0.15);
      if (!sup || Math.abs(node.position[1] - sup.topY) > 0.35) {
        errors.push(`[SequenceLock] ${sl.id} node ${node.id} not flush on deck (y=${node.position[1]}, topY=${sup?.topY})`);
      }
      for (let nj = ni + 1; nj < sl.nodes.length; nj++) {
        const n2 = sl.nodes[nj];
        const d = Math.hypot(node.position[0] - n2.position[0], node.position[2] - n2.position[2]);
        if (d < trigR * 1.8) {
          errors.push(`[SequenceLock] ${sl.id} nodes ${node.id} & ${n2.id} too close (${d.toFixed(2)}m < ${(trigR * 1.8).toFixed(2)}m)`);
        }
      }
    }
    if (sl.targetType === 'gate') {
      const gObb = makeOBB(sl.targetPos, sl.targetSize, sl.targetRot ?? [0, 0, 0]);
      gateOBBs.push({ id: `gate:${sl.id}`, obb: gObb });
      const gSup = findSupportingSurface(staticDecks, sl.targetPos[0], sl.targetPos[2], gObb.aabb.minY, 0.2);
      if (gSup) {
        const rotY = Math.abs((sl.targetRot ?? [0, 0, 0])[1]);
        const isRot90 = Math.abs(rotY - Math.PI * 0.5) < 0.25;
        const trackSpan = isRot90 ? gSup.surface.rect.maxZ - gSup.surface.rect.minZ : gSup.surface.rect.maxX - gSup.surface.rect.minX;
        const gateSpan = sl.targetSize[0];
        if (gateSpan * 0.5 + 0.30 > trackSpan * 0.5 + 0.08) errors.push(`[Gate] SequenceLock ${sl.id} gate jambs overhang deck`);
        if (trackSpan - gateSpan > 0.95) errors.push(`[PuzzleCheese] SequenceLock ${sl.id} gate too narrow (${gateSpan.toFixed(2)}m vs ${trackSpan.toFixed(2)}m)`);
      }
    }
  }

  // Verify no two gates clip into each other
  for (let i = 0; i < gateOBBs.length; i++) {
    for (let j = i + 1; j < gateOBBs.length; j++) {
      const pen = obbPenetrationDepth(gateOBBs[i].obb, gateOBBs[j].obb);
      if (pen > 0.02) errors.push(`[Clipping] Gates ${gateOBBs[i].id} & ${gateOBBs[j].id} intersect (pen=${pen.toFixed(3)}m)`);
    }
  }

  // 5F. Bumpers (on supporting deck, don't block 100% of corridor, no overlap with each other)
  const bumpers = level.bumpers ?? [];
  for (let i = 0; i < bumpers.length; i++) {
    const bm = bumpers[i];
    const sup = findSupportingSurface(staticDecks, bm.position[0], bm.position[2], bm.position[1], 0.1);
    if (!sup || Math.abs(bm.position[1] - sup.topY) > 0.10) {
      errors.push(`[Bumper] ${bm.id} not flush on deck (y=${bm.position[1]}, topY=${sup?.topY})`);
    }
    for (let j = i + 1; j < bumpers.length; j++) {
      const bm2 = bumpers[j];
      if (Math.abs(bm.position[1] - bm2.position[1]) > 1.2) continue;
      const d = Math.hypot(bm.position[0] - bm2.position[0], bm.position[2] - bm2.position[2]);
      if (d < bm.radius + bm2.radius + 0.05) {
        errors.push(`[Clipping] Bumpers ${bm.id} & ${bm2.id} clip (dist=${d.toFixed(2)}m)`);
      }
    }
  }

  // 5G. PushWalls (flush above deck, safe passage clearance, no clipping with gates/switches)
  for (const pw of level.pushWalls ?? []) {
    const botY = pw.basePos[1] - pw.size[1] * 0.5;
    const sup = findSupportingSurface(staticDecks, pw.basePos[0], pw.basePos[2], botY, 0.25);
    if (!sup) {
      errors.push(`[PushWall] ${pw.id} has no supporting deck beneath basePos`);
    } else if (botY < sup.topY - 0.04 || botY > sup.topY + 0.35) {
      errors.push(`[PushWall] ${pw.id} bottom (${botY.toFixed(2)}) misaligned with deck (${sup.topY.toFixed(2)})`);
    }
  }

  // 5H. Counterweights (solvability: mass or puzzleBlock near platformA achieves requiredDeltaMass!)
  for (const cw of level.counterweights ?? []) {
    let avail = BASE_BALL_MASS;
    for (const p of level.props ?? []) {
      const d = Math.hypot(p.position[0] - cw.platformA[0], p.position[2] - cw.platformA[2]);
      if (d <= 14.0 && Math.abs(p.position[1] - cw.platformA[1]) <= 1.5) {
        avail += PROP_META[p.type].mass;
      }
    }
    for (const pb of level.puzzleBlocks ?? []) {
      const d = Math.hypot(pb.spawn[0] - cw.platformA[0], pb.spawn[2] - cw.platformA[2]);
      if (d <= 14.0 && Math.abs(pb.spawn[1] - cw.platformA[1]) <= 1.5) {
        avail = Math.max(avail, BLOCK_MASS);
      }
    }
    if (avail < cw.requiredDeltaMass) {
      errors.push(`[Softlock] Counterweight ${cw.id} requires ${cw.requiredDeltaMass}, reachable mass=${avail.toFixed(2)}`);
    }
  }

  // 5I. Switches (support, >= 3 coins near projectile switches, zero clipping)
  for (const sw of level.switches ?? []) {
    const sup = findSupportingSurface(staticDecks, sw.position[0], sw.position[2], sw.position[1], 0.05);
    if (!sup || Math.abs(sw.position[1] - sup.topY) > 0.05) {
      errors.push(`[Switch] ${sw.id} misaligned with deck (y=${sw.position[1]}, topY=${sup?.topY})`);
    } else {
      const r = sup.surface.rect;
      if (
        sw.position[0] - 0.50 < r.minX || sw.position[0] + 0.50 > r.maxX ||
        sw.position[2] - 0.50 < r.minZ || sw.position[2] + 0.50 > r.maxZ
      ) {
        errors.push(`[Switch] ${sw.id} base overhangs ${sup.surface.id}`);
      }
    }
    if (sw.triggerBy === 'projectile') {
      const coins = (level.props ?? []).filter(
        (p) =>
          p.type === 'coin' &&
          Math.hypot(p.position[0] - sw.position[0], p.position[2] - sw.position[2]) <= 14.0 &&
          Math.abs(p.position[1] - sw.position[1]) <= 1.5
      );
      if (coins.length < 3) {
        errors.push(`[Softlock] Projectile switch ${sw.id} has only ${coins.length} reachable coins within 14m (need >= 3)`);
      }
    }
    const swObb = makeOBB([sw.position[0], sw.position[1] + 1.1, sw.position[2]], [1.1, 2.2, 1.1]);
    for (const g of gateOBBs) {
      if (obbPenetrationDepth(swObb, g.obb) > 0.02) errors.push(`[Clipping] Switch ${sw.id} clips gate ${g.id}`);
    }
    for (const pt of level.pistons ?? []) {
      if (pt.mode !== 'crusher') continue;
      const pObb = makeOBB([pt.base[0], pt.base[1] + pt.size[1] * 0.5, pt.base[2]], pt.size);
      if (obbPenetrationDepth(swObb, pObb) > 0.02) errors.push(`[Clipping] Switch ${sw.id} clips crusher ${pt.id}`);
    }
  }

  // 5J. BellBridges (>= 3 coins, range <= 18m, gantry leg zero-clipping)
  for (const bb of level.bellBridges ?? []) {
    const bells = [bb.bellPivot, ...(bb.extraBellPivots ?? [])];
    const nearbyCoins = (level.props ?? []).filter(
      (p) =>
        p.type === 'coin' &&
        Math.hypot(p.position[0] - bb.bridgePivot[0], p.position[2] - bb.bellPivot[2]) <= 16.0 &&
        Math.abs(p.position[1] - (bb.bridgePivot[1] + 0.08)) <= 1.2
    );
    if (nearbyCoins.length < 3) {
      errors.push(`[Softlock] BellBridge ${bb.id} has only ${nearbyCoins.length} reachable coins on launch deck (need >= 3)`);
    }
    const axis = bb.bridgeAxis === 'x' ? 'x' : 'z';
    const bridgeMinX = bb.bridgePivot[0] - bb.bridgeSize[0] * 0.5;
    const bridgeMaxX = bb.bridgePivot[0] + bb.bridgeSize[0] * 0.5;
    const gantryHalfW = 2.73 * 0.92;
    for (let bi = 0; bi < bells.length; bi++) {
      const bp = bells[bi];
      if (nearbyCoins.length > 0) {
        const minDist = Math.min(...nearbyCoins.map((c) => Math.hypot(c.position[0] - bp[0], c.position[2] - bp[2])));
        if (minDist > 18.0) errors.push(`[BellBridge] ${bb.id} bell too far from launch coins (${minDist.toFixed(1)}m > 18m)`);
      }
      if (axis === 'z') {
        for (const legX of [bp[0] - gantryHalfW, bp[0] + gantryHalfW]) {
          if (legX > bridgeMinX + 0.05 && legX < bridgeMaxX - 0.05) {
            errors.push(`[Clipping] BellBridge ${bb.id} gantry leg x=${legX.toFixed(2)} pierces lowered bridge`);
          }
        }
      }
      for (let bj = bi + 1; bj < bells.length; bj++) {
        const bp2 = bells[bj];
        if (Math.abs(bp[2] - bp2[2]) < 1.25 && Math.abs(bp[0] - bp2[0]) < gantryHalfW * 2) {
          errors.push(`[Clipping] BellBridge ${bb.id} multi-bell gantries overlap in X`);
        }
      }
    }
  }

  // 5K. Pendulums
  for (const pend of level.pendulums ?? []) {
    const sup = findSupportingSurface(staticDecks, pend.pivot[0], pend.pivot[2], pend.pivot[1] - pend.armLength, 0.5);
    if (!sup) {
      errors.push(`[Pendulum] ${pend.id} has no deck beneath swing plane`);
    } else {
      const bladeBottomY = pend.pivot[1] - pend.armLength - 0.36;
      if (bladeBottomY < sup.topY + 0.05) errors.push(`[Clipping] Pendulum ${pend.id} blade clips deck (${bladeBottomY.toFixed(2)} < ${sup.topY.toFixed(2)})`);
      if (bladeBottomY > sup.topY + 0.95) errors.push(`[Pendulum] ${pend.id} blade too high above deck`);
    }
  }

  // 5L. Props non-burial & non-floating
  for (const p of level.props ?? []) {
    const meta = PROP_META[p.type];
    const sup = findSupportingSurface(staticDecks, p.position[0], p.position[2], p.position[1], 0.08);
    if (!sup) {
      errors.push(`[Prop] ${p.id} (${p.type}) at ${JSON.stringify(p.position)} is NOT above any walkable deck!`);
      continue;
    }
    const minY = sup.topY + meta.embedRadius * 0.8;
    const maxY = sup.topY + 0.65;
    if (p.position[1] < minY - 1e-4) {
      errors.push(`[Prop] ${p.id} buried inside ${sup.surface.id}: y=${p.position[1].toFixed(3)} < ${minY.toFixed(3)}`);
    } else if (p.position[1] > maxY) {
      errors.push(`[Prop] ${p.id} floating too high above ${sup.surface.id}: y=${p.position[1].toFixed(3)} > ${maxY.toFixed(3)}`);
    }
  }

  // 5M. Checkpoints & Auto-Lantern safety
  if ((level.checkpoints ?? []).length < 4) {
    errors.push(`[Checkpoints] Expected >= 4 checkpoints per chapter, got ${(level.checkpoints ?? []).length}`);
  }
  for (const cp of level.checkpoints ?? []) {
    const sup = findSupportingSurface(staticDecks, cp.position[0], cp.position[2], cp.position[1] - 0.94, 0.1);
    if (!sup) {
      errors.push(`[Checkpoint] CP#${cp.index} has no supporting deck!`);
      continue;
    }
    const dy = cp.position[1] - sup.topY;
    if (dy < 0.60 || dy > 1.30) errors.push(`[Checkpoint] CP#${cp.index} height above deck ${dy.toFixed(2)}m out of [0.60, 1.30]m`);
    for (const sw of level.sweepers ?? []) {
      if (sw.axis === 'y' && Math.abs(sw.pivot[1] - sup.topY) < 1.5) {
        const d = Math.hypot(cp.position[0] - sw.pivot[0], cp.position[2] - sw.pivot[2]);
        if (d < sw.armLength + 0.35) errors.push(`[Softlock] CP#${cp.index} inside sweeper ${sw.id} sweep`);
      }
    }
    const cpObb = makeOBB([cp.position[0], sup.topY + 0.6, cp.position[2]], [1.0, 1.0, 1.0]);
    for (const g of gateOBBs) {
      if (obbPenetrationDepth(cpObb, g.obb) > 0.02) errors.push(`[Softlock] CP#${cp.index} overlaps gate ${g.id}`);
    }
    const lx = cp.position[0] + 2.15;
    const lz = cp.position[2];
    const lSup = findSupportingSurface(staticDecks, lx, lz, cp.position[1] - 0.92, 0.15);
    if (!lSup) errors.push(`[Checkpoint] CP#${cp.index} auto-lantern [${lx.toFixed(2)}, ${lz.toFixed(2)}] floats off track edge!`);
    for (const lm of level.landmarks ?? []) {
      if (Math.hypot(lm.position[0] - lx, lm.position[2] - lz) < 0.75 && Math.abs(lm.position[1] - sup.topY) < 0.8) {
        errors.push(`[Clipping] Landmark ${path.basename(lm.model)} clips CP#${cp.index} auto-lantern`);
      }
    }
  }

  // 5N. Landmarks deck support & zero clipping
  const DECK_DECOR = new Set([
    'env_desk_lantern.glb', 'env_porcelain_vase.glb', 'env_mini_bonsai.glb',
    'env_celadon_washer.glb', 'env_scholar_scroll_prop.glb', 'env_tea_set.glb', 'env_paper_mountains.glb',
  ]);
  for (const lm of level.landmarks ?? []) {
    const base = path.basename(lm.model);
    if (base === 'env_pagoda_censer.glb') {
      const sx = lm.scale?.[0] ?? 1, sy = lm.scale?.[1] ?? 1, sz = lm.scale?.[2] ?? 1;
      const pObb = makeOBB([lm.position[0], lm.position[1] + 9.5 * sy * 0.5, lm.position[2]], [4.6 * sx, 9.5 * sy, 4.6 * sz]);
      for (const st of solidStaticSurfaces) {
        if (obbPenetrationDepth(pObb, st.obb) > 0.05) errors.push(`[Clipping] Pagoda censer clips ${st.id}`);
      }
    }
    if (DECK_DECOR.has(base)) {
      const sup = findSupportingSurface(staticDecks, lm.position[0], lm.position[2], lm.position[1], 0.15);
      if (!sup) errors.push(`[Landmark] ${base} at ${JSON.stringify(lm.position)} floats off any deck!`);
      else if (Math.abs(lm.position[1] - sup.topY) > 0.12) {
        errors.push(`[Landmark] ${base} y=${lm.position[1]} misaligned with topY=${sup.topY.toFixed(2)}`);
      }
      for (const pp of level.pressurePlates ?? []) {
        if (Math.abs(lm.position[1] - pp.position[1]) < 0.8 && Math.hypot(lm.position[0] - pp.position[0], lm.position[2] - pp.position[2]) < (pp.radius ?? 1.35) + 0.4) {
          errors.push(`[Clipping] Landmark ${base} clips pressurePlate ${pp.id}`);
        }
      }
      for (const pr of level.props ?? []) {
        if (Math.abs(lm.position[1] - pr.position[1]) < 0.8 && Math.hypot(lm.position[0] - pr.position[0], lm.position[2] - pr.position[2]) < 0.55) {
          errors.push(`[Clipping] Landmark ${base} clips prop ${pr.id}`);
        }
      }
    }
    if (
      base !== 'env_arch_bridge.glb' && base !== 'landmark_brush_rack.glb' &&
      base !== 'landmark_inkstone.glb' && base !== 'landmark_censer.glb' &&
      base !== 'landmark_jade_seal.glb' && base !== 'prop_scroll_roller.glb'
    ) {
      for (const pb of level.puzzleBlocks ?? []) {
        if (Math.abs(lm.position[1] - pb.socketPos[1]) < 1.2) {
          if (Math.hypot(lm.position[0] - pb.spawn[0], lm.position[2] - pb.spawn[2]) < 1.4 ||
              Math.hypot(lm.position[0] - pb.socketPos[0], lm.position[2] - pb.socketPos[2]) < 1.2) {
            errors.push(`[Clipping] Landmark ${base} interferes with puzzleBlock ${pb.id}`);
          }
        }
      }
      for (const sw of level.switches ?? []) {
        if (Math.abs(lm.position[1] - sw.position[1]) < 1.2 && Math.hypot(lm.position[0] - sw.position[0], lm.position[2] - sw.position[2]) < 1.1) {
          errors.push(`[Clipping] Landmark ${base} clips switch ${sw.id}`);
        }
      }
    }
  }

  // 6. Legacy 4 Regression Test Anchors (Levels 1-3)
  const propById = new Map((level.props ?? []).map((p) => [p.id, p]));
  const trackById = new Map((level.tracks ?? []).map((t) => [t.id, t]));
  const windById = new Map((level.windZones ?? []).map((w) => [w.id, w]));
  const bellById = new Map((level.bellBridges ?? []).map((b) => [b.id, b]));

  if (level.id === 'level_01') {
    const sc = trackById.get('t1_scroll_main');
    if (!sc || Math.abs(sc.position[1] + sc.size[1] * 0.5 - 0.18) > 1e-4) {
      errors.push('[Regression Test 1] t1_scroll_main missing or y_top != 0.18');
    }
    for (const [cid, ez] of Object.entries({ l1_c1: -5.8, l1_c2: -6.15, l1_c3: -6.5, l1_c4: -6.85 })) {
      const c = propById.get(cid);
      if (!c || c.type !== 'coin' || Math.abs(c.position[2] - ez) > 0.02) errors.push(`[Regression Test 1] ${cid} altered`);
    }
    const sl = trackById.get('t1_xuan_slope_15deg');
    if (!sl || Math.abs(sl.position[2] - -66.4) > 0.05 || !sl.rotation || Math.abs(sl.rotation[0] - 0.2618) > 0.002) {
      errors.push('[Regression Test 2] t1_xuan_slope_15deg missing or altered');
    }
    if (!propById.has('l1_b1')) errors.push('[Regression Test 2] l1_b1 missing');
    const supT2 = findSupportingSurface(solidStaticSurfaces, 0, -62.5, 0.70, 0.1);
    if (!supT2 || Math.abs(supT2.topY - 0.18) > 0.02) errors.push('[Regression Test 2] Launch pad at [0,0.70,-62.5] missing');
  } else if (level.id === 'level_02') {
    const r1 = trackById.get('t2_brush_rail_1');
    const r2 = trackById.get('t2_brush_rail_2');
    const w = windById.get('wind_cross_brush');
    if (!r1 || Math.abs(r1.position[2] - -9.2) > 0.02) errors.push('[Regression Test 3A] t2_brush_rail_1 altered');
    if (!r2 || Math.abs(r2.position[2] - -16.8) > 0.02) errors.push('[Regression Test 3A] t2_brush_rail_2 altered');
    if (!w || Math.abs(w.force[0] - 13.5) > 0.02) errors.push('[Regression Test 3A] wind_cross_brush force.x != +13.5');
    if (!propById.has('l2_c1') || !propById.has('l2_c2')) errors.push('[Regression Test 3A] l2_c1/l2_c2 missing');
  } else if (level.id === 'level_03') {
    const bf = bellById.get('bell_finale');
    if (!bf) {
      errors.push('[Regression Test 3B] bell_finale missing');
    } else {
      // Verify launch deck supports exact relative vector Δ=(+0.20, -2.29, +4.10) from bellPivot!
      const teleX = bf.bellPivot[0] + 0.20;
      const teleY = bf.bellPivot[1] - 2.29;
      const teleZ = bf.bellPivot[2] + 4.10;
      const supT3B = findSupportingSurface(solidStaticSurfaces, teleX, teleZ, teleY, 0.05);
      if (!supT3B || Math.abs((teleY - supT3B.topY) - 0.535) > 0.04) {
        errors.push(`[Regression Test 3B] Launch deck at [${teleX.toFixed(2)}, ${teleZ.toFixed(2)}] topY=${supT3B?.topY} mismatch for teleY=${teleY.toFixed(2)}`);
      }
      for (const cid of ['l3_c6', 'l3_c7', 'l3_c8', 'l3_c9', 'l3_c10', 'l3_c11']) {
        if (!propById.has(cid)) errors.push(`[Regression Test 3B] Missing launch coin ${cid}`);
      }
    }
  }

  // Summary metrics note
  const v6Counts = [
    ['conv', (level.conveyors ?? []).length],
    ['crum', (level.crumbleTiles ?? []).length],
    ['bump', (level.bumpers ?? []).length],
    ['port', (level.portals ?? []).length],
    ['seql', (level.sequenceLocks ?? []).length],
    ['surf', (level.surfaceZones ?? []).length],
    ['tilt', (level.tiltingBridges ?? []).length],
    ['push', (level.pushWalls ?? []).length],
    ['vort', (level.vortexWells ?? []).length],
    ['cwt', (level.counterweights ?? []).length],
  ].filter(([, c]) => c > 0).map(([k, c]) => `${k}=${c}`).join(', ');

  notes.push(
    `Theme=${level.environmentTheme} | Stages=${stages.length}/15 | Checkpoints=${(level.checkpoints ?? []).length} | Envelope X=[${minX.toFixed(1)},${maxX.toFixed(1)}] Z=[${minZ.toFixed(1)},${maxZ.toFixed(1)}] Y=[${minTopY.toFixed(2)},${maxTopY.toFixed(2)}]`
  );
  if (v6Counts) notes.push(`v6 Mechanisms: ${v6Counts}`);

  return { id: level.id, errors, warnings, notes };
}

// ---------- CLI Execution ----------

const cliNums = process.argv.slice(2).map((a) => Number(a)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 8);
const selected = cliNums.length > 0 ? CHAPTER_SPECS.filter((c) => cliNums.includes(c.num)) : CHAPTER_SPECS;

const catalogIds = loadObstacleCatalogIds();
const globalObsSet = new Set();
const globalThemesSet = new Set();
let totalErrors = 0;
let totalWarnings = 0;

console.log('=============================================================================');
console.log('  Inkroll Desk v6 — 8-Chapter / 120-Obstacle Zero-Clipping & Solvability Audit');
console.log('=============================================================================');
if (catalogIds) {
  console.log(`Catalog loaded: ${catalogIds.size} OBS IDs in src/levels/obstacleCatalog.ts`);
} else {
  console.log('Note: src/levels/obstacleCatalog.ts not yet present (skipping catalog cross-check).');
}

for (const spec of selected) {
  const res = auditLevel(spec, catalogIds, globalObsSet, globalThemesSet);
  totalErrors += res.errors.length;
  totalWarnings += res.warnings.length;
  const badge = res.errors.length === 0 ? 'PASS' : 'FAIL';
  console.log(`\n[${badge}] Ch${spec.num} ${res.id} (${spec.file})`);
  for (const n of res.notes) console.log(`  INFO: ${n}`);
  for (const w of res.warnings) console.log(`  WARN: ${w}`);
  for (const e of res.errors) console.log(`  ERR : ${e}`);
}

if (cliNums.length === 0) {
  if (globalObsSet.size !== 120) {
    console.log(`\n[FAIL] Global unique OBS_001..OBS_120 coverage: ${globalObsSet.size}/120`);
    totalErrors++;
  }
  if (globalThemesSet.size !== 8) {
    console.log(`[FAIL] Distinct environmentTheme count: ${globalThemesSet.size}/8`);
    totalErrors++;
  }
}

console.log('\n-----------------------------------------------------------------------------');
console.log(`SUMMARY: ${totalErrors} errors, ${totalWarnings} warnings | Unique OBS=${globalObsSet.size}/${selected.length * 15} | Distinct Themes=${globalThemesSet.size}/${selected.length}`);
console.log('-----------------------------------------------------------------------------');

process.exit(totalErrors === 0 ? 0 : 1);
