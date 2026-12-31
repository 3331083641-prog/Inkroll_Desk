import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from './PhysicsWorld';
import { INTERACTION_GROUPS } from './physicsConfig';
import type { CompoundInkBall } from './CompoundInkBall';
import { getSoftGlowSpriteTexture, type ExternalWeightBody } from '../entities/Mechanisms';
import type { InkConstructKind } from '../store/gameStore';

export type InkWorldPoint3D = [number, number, number];

export interface InkSpawnSpec {
  kind: InkConstructKind;
  inkCost: number;
  title: string;
  isUpdraft?: boolean;
  suggestedDirection?: [number, number, number];
}

export interface InkConstructUpdateCallbacks {
  onTrampolineBounce?: (constructId: string) => void;
  onBarrierBounce?: (constructId: string) => void;
  onWeightAutoDissolved?: (constructId: string) => void;
}

interface BurstEffect {
  group: THREE.Group;
  ring: THREE.Mesh;
  drops: { mesh: THREE.Mesh; vel: THREE.Vector3 }[];
  age: number;
  maxAge: number;
}

interface BaseInkConstruct {
  id: string;
  kind: InkConstructKind;
  inkCost: number;
  title: string;
  group: THREE.Group;
  bodies: RAPIER.RigidBody[];
  growthProgress: number; // 0 -> 1 over 0.52s
  originPos: THREE.Vector3;
}

interface InkBridgeConstruct extends BaseInkConstruct {
  kind: 'ink_bridge';
}

interface InkWindConstruct extends BaseInkConstruct {
  kind: 'ink_wind';
  points: THREE.Vector3[];
  forceVec: THREE.Vector3;
  isUpdraft: boolean;
  corridorRadius: number;
  particles: THREE.Points;
  basePositions: Float32Array;
  ribbons: THREE.Group;
  boundsMin: THREE.Vector3;
  boundsMax: THREE.Vector3;
}

interface InkBarrierConstruct extends BaseInkConstruct {
  kind: 'ink_barrier';
  points: THREE.Vector3[];
  glowMat: THREE.MeshPhysicalMaterial;
  hitFlash: number;
  hitCooldown: number;
}

interface InkWeightConstruct extends BaseInkConstruct {
  kind: 'ink_weight';
  body: RAPIER.RigidBody;
  size: number;
  mass: number;
  meshRoot: THREE.Group;
}

interface InkTrampolineConstruct extends BaseInkConstruct {
  kind: 'ink_trampoline';
  center: THREE.Vector3;
  radius: number;
  height: number;
  forwardDir: THREE.Vector3;
  drumHead: THREE.Mesh;
  ringMat: THREE.MeshPhysicalMaterial;
  bounceAnim: number;
  cooldown: number;
}

type InkConstructRuntime =
  | InkBridgeConstruct
  | InkWindConstruct
  | InkBarrierConstruct
  | InkWeightConstruct
  | InkTrampolineConstruct;

const HALL_MIN_X = -44.0;
const HALL_MAX_X = 44.0;
const HALL_MIN_Z = -240.0;
const HALL_MAX_Z = 16.0;
const HALL_MIN_Y = -6.5;
const HALL_MAX_Y = 14.0;

function clampPointToHall(p: THREE.Vector3): THREE.Vector3 {
  return new THREE.Vector3(
    THREE.MathUtils.clamp(p.x, HALL_MIN_X, HALL_MAX_X),
    THREE.MathUtils.clamp(p.y, HALL_MIN_Y, HALL_MAX_Y),
    THREE.MathUtils.clamp(p.z, HALL_MIN_Z, HALL_MAX_Z)
  );
}

/**
 * InkConstructManager — Runtime 3D Rapier + Three.js Spawner for v7「一笔成案 · Ink to World」.
 * Manages up to 6 active player-drawn constructs (`ink_bridge`, `ink_wind`, `ink_barrier`,
 * `ink_weight`, `ink_trampoline`), smooth 0.52s calligraphic growth animations, live 3D drawing
 * ribbon preview, undo/dissolve with 75% ink refund, and 100% deterministic Rapier cleanup!
 */
export class InkConstructManager {
  public readonly maxConstructs = 6;
  private scene: THREE.Scene;
  private physics: PhysicsWorld;
  private constructs: InkConstructRuntime[] = [];
  private bursts: BurstEffect[] = [];
  private seq = 1;
  private time = 0;

  // Live 3D ink-gold ribbon guide while the player drags a stroke
  private previewGroup: THREE.Group;
  private previewLine: THREE.Line;
  private previewDots: THREE.InstancedMesh;
  private previewDotDummy = new THREE.Object3D();

  // Shared materials & drop geometry
  private inkBambooMat: THREE.MeshPhysicalMaterial;
  private inkLacquerMat: THREE.MeshPhysicalMaterial;
  private inkGoldMat: THREE.MeshPhysicalMaterial;
  private inkStoneMat: THREE.MeshPhysicalMaterial;
  private inkCeladonMat: THREE.MeshPhysicalMaterial;
  private inkCinnabarMat: THREE.MeshPhysicalMaterial;
  private dropGeo: THREE.SphereGeometry;
  private dropMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.scene = scene;
    this.physics = physics;

    this.inkBambooMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b4d38,
      roughness: 0.42,
      metalness: 0.08,
      clearcoat: 0.48,
      clearcoatRoughness: 0.22,
    });
    this.inkLacquerMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1719,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 0.92,
      clearcoatRoughness: 0.09,
    });
    this.inkGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6b85c,
      emissive: new THREE.Color(0xc99334),
      emissiveIntensity: 1.35,
      roughness: 0.26,
      metalness: 0.82,
      clearcoat: 0.35,
    });
    this.inkStoneMat = new THREE.MeshPhysicalMaterial({
      color: 0x26262e,
      roughness: 0.30,
      metalness: 0.22,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
    });
    this.inkCeladonMat = new THREE.MeshPhysicalMaterial({
      color: 0x76b0b2,
      roughness: 0.20,
      metalness: 0.12,
      clearcoat: 0.88,
      clearcoatRoughness: 0.10,
    });
    this.inkCinnabarMat = new THREE.MeshPhysicalMaterial({
      color: 0xc83a27,
      emissive: new THREE.Color(0xa62a1a),
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.10,
      clearcoat: 0.65,
    });

    this.dropGeo = new THREE.SphereGeometry(0.065, 6, 5);
    this.dropMat = new THREE.MeshStandardMaterial({
      color: 0x15161b,
      roughness: 0.12,
      metalness: 0.18,
    });

    // Live 3D stroke preview ribbon (zero per-frame allocations)
    this.previewGroup = new THREE.Group();
    const maxPreviewPts = 64;
    const posArr = new Float32Array(maxPreviewPts * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    lineGeo.setDrawRange(0, 0);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xf4c45c,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
    });
    this.previewLine = new THREE.Line(lineGeo, lineMat);
    this.previewLine.renderOrder = 20;
    this.previewGroup.add(this.previewLine);

    const dotGeo = new THREE.SphereGeometry(0.09, 8, 6);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xffe296,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    this.previewDots = new THREE.InstancedMesh(dotGeo, dotMat, maxPreviewPts);
    this.previewDots.count = 0;
    this.previewDots.renderOrder = 20;
    this.previewGroup.add(this.previewDots);
    this.previewGroup.visible = false;
    this.scene.add(this.previewGroup);
  }

  public getActiveCount(): number {
    return this.constructs.length;
  }

  public setPreviewStroke(worldPoints: InkWorldPoint3D[], colorHex = 0xf4c45c): void {
    if (worldPoints.length < 2) {
      this.clearPreviewStroke();
      return;
    }
    const maxPts = 64;
    const count = Math.min(maxPts, worldPoints.length);
    const posAttr = this.previewLine.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const idx =
        count === worldPoints.length
          ? i
          : Math.min(worldPoints.length - 1, Math.round((i / (count - 1)) * (worldPoints.length - 1)));
      const p = worldPoints[idx];
      posAttr.setXYZ(i, p[0], p[1] + 0.12, p[2]);
      this.previewDotDummy.position.set(p[0], p[1] + 0.12, p[2]);
      const t = i / Math.max(1, count - 1);
      const s = 0.65 + Math.sin(t * Math.PI) * 0.65;
      this.previewDotDummy.scale.setScalar(s);
      this.previewDotDummy.updateMatrix();
      this.previewDots.setMatrixAt(i, this.previewDotDummy.matrix);
    }
    posAttr.needsUpdate = true;
    this.previewLine.geometry.setDrawRange(0, count);
    (this.previewLine.material as THREE.LineBasicMaterial).color.setHex(colorHex);
    this.previewDots.count = count;
    this.previewDots.instanceMatrix.needsUpdate = true;
    (this.previewDots.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    this.previewGroup.visible = true;
  }

  public clearPreviewStroke(): void {
    this.previewGroup.visible = false;
    this.previewLine.geometry.setDrawRange(0, 0);
    this.previewDots.count = 0;
  }

  /** Returns active dynamic ink_weight bodies so Mechanisms.ts lets them press plates, seesaws & counterweights! */
  public getDynamicWeightBodies(): ExternalWeightBody[] {
    const out: ExternalWeightBody[] = [];
    for (const c of this.constructs) {
      if (c.kind !== 'ink_weight') continue;
      if (!this.physics.world.getRigidBody(c.body.handle)) continue;
      const tr = c.body.translation();
      out.push({
        pos: new THREE.Vector3(tr.x, tr.y, tr.z),
        mass: c.mass,
        size: c.size,
        body: c.body,
      });
    }
    return out;
  }

  private spawnInkBurst(pos: THREE.Vector3, accentHex: number, isDissolve = false): void {
    const group = new THREE.Group();
    group.position.copy(pos);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.54, 28),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);

    const drops: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];
    const dropCount = isDissolve ? 12 : 10;
    for (let i = 0; i < dropCount; i++) {
      const ang = (i / dropCount) * Math.PI * 2 + Math.random() * 0.4;
      const spd = isDissolve ? 1.8 + Math.random() * 2.4 : 2.2 + Math.random() * 2.8;
      const m = new THREE.Mesh(this.dropGeo, this.dropMat);
      m.position.set(Math.cos(ang) * 0.35, 0.12, Math.sin(ang) * 0.35);
      m.scale.setScalar(0.75 + Math.random() * 0.65);
      group.add(m);
      drops.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.6 + Math.random() * 2.8, Math.sin(ang) * spd),
      });
    }

    this.scene.add(group);
    this.bursts.push({ group, ring, drops, age: 0, maxAge: 0.72 });
  }

  private resampleCurvePoints(
    rawPoints: InkWorldPoint3D[],
    minLen: number,
    maxLen: number,
    minSegs: number,
    maxSegs: number
  ): THREE.Vector3[] {
    const clean: THREE.Vector3[] = [];
    for (const rp of rawPoints) {
      const v = clampPointToHall(new THREE.Vector3(rp[0], rp[1], rp[2]));
      if (clean.length === 0 || clean[clean.length - 1].distanceTo(v) > 0.14) {
        clean.push(v);
      }
    }
    if (clean.length === 0) return [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -minLen)];
    if (clean.length === 1) {
      return [clean[0].clone(), clean[0].clone().add(new THREE.Vector3(0, 0, -minLen))];
    }

    const curve = new THREE.CatmullRomCurve3(clean, false, 'centripetal', 0.5);
    const totalLen = Math.max(0.01, curve.getLength());
    const clampedLen = THREE.MathUtils.clamp(totalLen, minLen, maxLen);
    const maxU = totalLen > maxLen ? maxLen / totalLen : 1.0;

    const segCount = THREE.MathUtils.clamp(Math.round(clampedLen / 0.95), minSegs, maxSegs);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segCount; i++) {
      const u = (i / segCount) * maxU;
      pts.push(clampPointToHall(curve.getPointAt(THREE.MathUtils.clamp(u, 0, 1))));
    }

    // If drawn stroke was slightly shorter than minLen, extend smoothly along end tangent
    if (totalLen < minLen && pts.length >= 2) {
      const start = pts[0].clone();
      const endDir = pts[pts.length - 1].clone().sub(start);
      if (endDir.lengthSq() < 1e-4) endDir.set(0, 0, -1);
      endDir.normalize();
      const scale = minLen / Math.max(0.1, totalLen);
      for (let i = 1; i < pts.length; i++) {
        pts[i].copy(start).addScaledVector(pts[i].clone().sub(start), scale);
        pts[i].copy(clampPointToHall(pts[i]));
      }
    }
    return pts;
  }

  private removeConstructInternal(idx: number, showDissolveBurst: boolean): InkConstructRuntime | null {
    if (idx < 0 || idx >= this.constructs.length) return null;
    const [removed] = this.constructs.splice(idx, 1);
    if (showDissolveBurst) {
      this.spawnInkBurst(removed.originPos, 0x9ec8cf, true);
    }
    this.scene.remove(removed.group);
    for (const body of removed.bodies) {
      this.physics.removeBody(body);
    }
    return removed;
  }

  /** Spawns one of the 5 real 3D Rapier constructs from the player's projected stroke! */
  public spawnConstruct(
    worldPoints: InkWorldPoint3D[],
    spec: InkSpawnSpec,
    ballPos: THREE.Vector3
  ): { id: string; kind: InkConstructKind } | null {
    if (worldPoints.length === 0) return null;

    // Enforce max 6 active constructs cleanly (dissolve oldest first, 0 leaks!)
    while (this.constructs.length >= this.maxConstructs) {
      this.removeConstructInternal(0, true);
    }

    const id = `ink_${spec.kind}_${this.seq++}`;
    let created: InkConstructRuntime;

    switch (spec.kind) {
      case 'ink_bridge':
        created = this.buildInkBridge(id, worldPoints, spec, ballPos);
        this.spawnInkBurst(created.originPos, 0xe6b85c, false);
        break;
      case 'ink_wind':
        created = this.buildInkWind(id, worldPoints, spec);
        this.spawnInkBurst(created.originPos, 0x8ef2dc, false);
        break;
      case 'ink_barrier':
        created = this.buildInkBarrier(id, worldPoints, spec, ballPos);
        this.spawnInkBurst(created.originPos, 0x76d6d2, false);
        break;
      case 'ink_weight':
        created = this.buildInkWeight(id, worldPoints, spec, ballPos);
        this.spawnInkBurst(created.originPos, 0xf2b84b, false);
        break;
      case 'ink_trampoline':
        created = this.buildInkTrampoline(id, worldPoints, spec);
        this.spawnInkBurst(created.originPos, 0xdf4935, false);
        break;
    }

    this.constructs.push(created);
    return { id: created.id, kind: created.kind };
  }

  /** Undo the most recent player-drawn construct and return 75% ink refund amount */
  public undoLastConstruct(): { undone: boolean; refundInk: number; title: string } {
    if (this.constructs.length === 0) {
      return { undone: false, refundInk: 0, title: '' };
    }
    const removed = this.removeConstructInternal(this.constructs.length - 1, true);
    if (!removed) return { undone: false, refundInk: 0, title: '' };
    return {
      undone: true,
      refundInk: Math.round(removed.inkCost * 0.75),
      title: removed.title,
    };
  }

  public clearAllConstructs(showBurst = true): number {
    let refund = 0;
    while (this.constructs.length > 0) {
      const removed = this.removeConstructInternal(this.constructs.length - 1, showBurst);
      if (removed) refund += Math.round(removed.inkCost * 0.5);
    }
    return refund;
  }

  // --------------------------------------------------------------------------
  // 1. INK BRIDGE (墨竹飞桥): Arched Song bamboo-timber CatmullRom spline bridge
  // --------------------------------------------------------------------------
  private buildInkBridge(
    id: string,
    worldPoints: InkWorldPoint3D[],
    spec: InkSpawnSpec,
    ballPos: THREE.Vector3
  ): InkBridgeConstruct {
    const pts = this.resampleCurvePoints(worldPoints, 2.4, 14.5, 5, 14);
    const width = 2.55;
    const thick = 0.24;
    const curbH = 0.14;

    // Gentle classical Song arch crown (+0.18m peak) with +0.018m seam lift to eliminate coplanar Z-fighting with track decks!
    const archPts = pts.map((p, idx) => {
      const u = idx / Math.max(1, pts.length - 1);
      const archLift = Math.sin(u * Math.PI) * Math.min(0.22, pts.length * 0.02);
      const pt = p.clone();
      pt.y += 0.018 + archLift;
      // Never spawn bridge deck penetrating up through the ball's belly!
      if (Math.hypot(pt.x - ballPos.x, pt.z - ballPos.z) < 1.25 && pt.y > ballPos.y - 0.44) {
        pt.y = ballPos.y - 0.48;
      }
      return pt;
    });

    const originPos = archPts[Math.floor(archPts.length / 2)].clone();
    const group = new THREE.Group();
    group.position.copy(originPos);
    const bodies: RAPIER.RigidBody[] = [];

    const up = new THREE.Vector3(0, 1, 0);
    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();

    for (let i = 0; i < archPts.length - 1; i++) {
      const p0 = archPts[i];
      const p1 = archPts[i + 1];
      const segVec = p1.clone().sub(p0);
      const segLen = Math.max(0.25, segVec.length());
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const fwd = segVec.clone().normalize();
      const right = new THREE.Vector3().crossVectors(up, fwd);
      if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
      else right.normalize();
      const segUp = new THREE.Vector3().crossVectors(fwd, right).normalize();
      mat4.makeBasis(right, segUp, fwd);
      quat.setFromRotationMatrix(mat4);

      // Visual deck segment (subtle overlap +0.05m & 2mm parity stagger prevents both cracks & Z-fighting!)
      const visualLen = segLen + 0.05;
      const zFightBias = (i % 2) * 0.002;
      const segGroup = new THREE.Group();
      segGroup.position.copy(mid).sub(originPos);
      segGroup.quaternion.copy(quat);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(width, thick, visualLen), this.inkBambooMat);
      deck.position.y = -thick * 0.5 + zFightBias;
      deck.castShadow = true;
      deck.receiveShadow = true;
      segGroup.add(deck);

      // Glowing gold calligraphy centerline inlay + lacquer curb rails!
      const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, visualLen * 0.96), this.inkGoldMat);
      inlay.position.y = 0.012 + zFightBias;
      segGroup.add(inlay);

      for (const sx of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.16, curbH, visualLen), this.inkLacquerMat);
        curb.position.set(sx * (width * 0.5 - 0.08), curbH * 0.5 - 0.02, 0);
        curb.castShadow = true;
        segGroup.add(curb);
      }

      // Carved cylindrical end-scrolls on entry and exit ends
      if (i === 0 || i === archPts.length - 2) {
        const endZ = i === 0 ? -segLen * 0.5 : segLen * 0.5;
        const scrollBar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.12, width + 0.28, 12),
          this.inkGoldMat
        );
        scrollBar.rotation.z = Math.PI / 2;
        scrollBar.position.set(0, -0.04, endZ);
        segGroup.add(scrollBar);
      }

      group.add(segGroup);

      // Smooth overlapping Rapier cuboid collider aligned to segment tangent!
      const colCenter = mid.clone().addScaledVector(segUp, -thick * 0.5);
      const body = this.physics.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(colCenter.x, colCenter.y, colCenter.z)
          .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
      );
      const br = 0.03;
      const col = this.physics.world.createCollider(
        RAPIER.ColliderDesc.roundCuboid(
          width * 0.5 - br,
          thick * 0.5 - br,
          Math.max(0.1, visualLen * 0.5 - br),
          br
        )
          .setFriction(0.78)
          .setRestitution(0.05)
          .setCollisionGroups(INTERACTION_GROUPS.WORLD)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
        body
      );
      this.physics.registerTag(col, { kind: 'track', surface: 'bridge' });
      bodies.push(body);
    }

    group.scale.set(1, 0.05, 1);
    this.scene.add(group);
    return {
      id,
      kind: 'ink_bridge',
      inkCost: spec.inkCost,
      title: spec.title,
      group,
      bodies,
      growthProgress: 0,
      originPos,
    };
  }

  // --------------------------------------------------------------------------
  // 2. INK WIND (落墨御风): Directional wind stream or ascending updraft vortex
  // --------------------------------------------------------------------------
  private buildInkWind(
    id: string,
    worldPoints: InkWorldPoint3D[],
    spec: InkSpawnSpec
  ): InkWindConstruct {
    const pts = this.resampleCurvePoints(worldPoints, 2.2, 13.5, 4, 12);
    const start = pts[0];
    const end = pts[pts.length - 1];
    const originPos = start.clone().add(end).multiplyScalar(0.5);
    const isUpdraft = Boolean(spec.isUpdraft);

    let dir = new THREE.Vector3();
    if (spec.suggestedDirection) {
      dir.set(...spec.suggestedDirection);
    } else {
      dir.copy(end).sub(start);
    }
    if (!isUpdraft) dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0, isUpdraft ? 1 : 0, isUpdraft ? 0 : -1);
    dir.normalize();

    const forceVec = isUpdraft ? new THREE.Vector3(0, 25.5, 0) : dir.clone().multiplyScalar(18.5);
    const corridorRadius = 2.35;

    const group = new THREE.Group();
    group.position.copy(originPos);

    // Glowing Song wind-sigil ring on floor + calligraphic airflow ribbons!
    const sigilMat = new THREE.MeshPhysicalMaterial({
      color: 0x7ef5dc,
      emissive: new THREE.Color(0x4be0be),
      emissiveIntensity: 1.75,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const sigil = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.92, 24), sigilMat);
    sigil.rotation.x = -Math.PI / 2;
    sigil.position.y = 0.06;
    group.add(sigil);

    const ribbons = new THREE.Group();
    const localPts = pts.map((p) => p.clone().sub(originPos));
    const ribbonCount = isUpdraft ? 2 : 3;
    for (let r = 0; r < ribbonCount; r++) {
      const curvePts: THREE.Vector3[] = [];
      if (isUpdraft) {
        for (let s = 0; s <= 24; s++) {
          const f = s / 24;
          const ang = f * Math.PI * 4 + r * Math.PI;
          const rad = 0.6 + f * 0.95;
          curvePts.push(new THREE.Vector3(Math.cos(ang) * rad, 0.2 + f * 4.8, Math.sin(ang) * rad));
        }
      } else {
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
        const latOff = (r - 1) * 0.75;
        for (let s = 0; s < localPts.length; s++) {
          const p = localPts[s].clone();
          p.addScaledVector(perp, latOff);
          p.y += 0.45 + Math.sin(s * 0.9 + r) * 0.22;
          curvePts.push(p);
        }
      }
      const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 28, 0.055, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: r === 1 ? 0xffe49c : 0x7ef5dc,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      ribbons.add(new THREE.Mesh(tubeGeo, tubeMat));
    }
    group.add(ribbons);

    // Swirling wind particles streaming along forceVec
    const pCount = 54;
    const positions = new Float32Array(pCount * 3);
    const basePositions = new Float32Array(pCount * 3);
    const boundsMin = new THREE.Vector3(Infinity, Infinity, Infinity);
    const boundsMax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (const p of pts) {
      boundsMin.min(p);
      boundsMax.max(p);
    }
    boundsMin.x -= corridorRadius;
    boundsMin.z -= corridorRadius;
    boundsMin.y -= 1.0;
    boundsMax.x += corridorRadius;
    boundsMax.z += corridorRadius;
    boundsMax.y += isUpdraft ? 6.2 : 2.8;

    const spanX = Math.max(2.0, boundsMax.x - boundsMin.x);
    const spanY = Math.max(2.2, boundsMax.y - boundsMin.y);
    const spanZ = Math.max(2.0, boundsMax.z - boundsMin.z);
    for (let i = 0; i < pCount; i++) {
      const px = (Math.random() - 0.5) * spanX * 0.78;
      const py = Math.random() * spanY * 0.85;
      const pz = (Math.random() - 0.5) * spanZ * 0.78;
      positions[i * 3] = basePositions[i * 3] = px;
      positions[i * 3 + 1] = basePositions[i * 3 + 1] = py;
      positions[i * 3 + 2] = basePositions[i * 3 + 2] = pz;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      map: getSoftGlowSpriteTexture(),
      color: isUpdraft ? 0xffd680 : 0x9cf8e4,
      size: 0.42,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    group.add(particles);

    group.scale.set(1, 0.05, 1);
    this.scene.add(group);

    return {
      id,
      kind: 'ink_wind',
      inkCost: spec.inkCost,
      title: spec.title,
      group,
      bodies: [],
      growthProgress: 0,
      originPos,
      points: pts,
      forceVec,
      isUpdraft,
      corridorRadius,
      particles,
      basePositions,
      ribbons,
      boundsMin,
      boundsMax,
    };
  }

  // --------------------------------------------------------------------------
  // 3. INK BARRIER (画墨为障): Curved high-restitution Song celadon-ink deflector wall
  // --------------------------------------------------------------------------
  private buildInkBarrier(
    id: string,
    worldPoints: InkWorldPoint3D[],
    spec: InkSpawnSpec,
    ballPos: THREE.Vector3
  ): InkBarrierConstruct {
    const pts = this.resampleCurvePoints(worldPoints, 2.0, 12.0, 4, 12);
    const height = 1.25;
    const thick = 0.34;
    const originPos = pts[Math.floor(pts.length / 2)].clone();
    const group = new THREE.Group();
    group.position.copy(originPos);
    const bodies: RAPIER.RigidBody[] = [];

    const glowMat = new THREE.MeshPhysicalMaterial({
      color: 0x7ff5dc,
      emissive: new THREE.Color(0x4fd4b8),
      emissiveIntensity: 1.55,
      roughness: 0.18,
      clearcoat: 0.85,
    });

    const up = new THREE.Vector3(0, 1, 0);
    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      // Skip/nudge any segment that would spawn directly inside the ball
      const dBall = Math.hypot(mid.x - ballPos.x, mid.z - ballPos.z);
      if (dBall < 0.72) {
        const pushDir = mid.clone().sub(ballPos).setY(0);
        if (pushDir.lengthSq() < 1e-4) pushDir.set(1, 0, 0);
        pushDir.normalize();
        mid.addScaledVector(pushDir, 0.78 - dBall);
      }

      const segVec = p1.clone().sub(p0);
      const segLen = Math.max(0.25, segVec.length());
      const fwd = segVec.clone().setY(0);
      if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
      fwd.normalize();
      const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
      mat4.makeBasis(right, up, fwd);
      quat.setFromRotationMatrix(mat4);

      const segGroup = new THREE.Group();
      segGroup.position.copy(mid).sub(originPos);
      segGroup.quaternion.copy(quat);

      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(thick, height, segLen + 0.10),
        this.inkCeladonMat
      );
      wall.position.y = height * 0.5;
      wall.castShadow = true;
      wall.receiveShadow = true;
      segGroup.add(wall);

      const topCap = new THREE.Mesh(
        new THREE.BoxGeometry(thick + 0.08, 0.12, segLen + 0.14),
        this.inkGoldMat
      );
      topCap.position.y = height + 0.02;
      segGroup.add(topCap);

      const glowStrip = new THREE.Mesh(
        new THREE.BoxGeometry(thick + 0.05, 0.10, segLen + 0.10),
        glowMat
      );
      glowStrip.position.y = height * 0.55;
      segGroup.add(glowStrip);
      group.add(segGroup);

      const body = this.physics.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(mid.x, mid.y + height * 0.5, mid.z)
          .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
      );
      const br = 0.025;
      const col = this.physics.world.createCollider(
        RAPIER.ColliderDesc.roundCuboid(
          thick * 0.5 - br,
          height * 0.5 - br,
          Math.max(0.1, (segLen + 0.08) * 0.5 - br),
          br
        )
          .setFriction(0.08)
          .setRestitution(0.84)
          .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
          .setCollisionGroups(INTERACTION_GROUPS.WORLD)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
        body
      );
      this.physics.registerTag(col, { kind: 'track', surface: 'stone' });
      bodies.push(body);
    }

    group.scale.set(1, 0.05, 1);
    this.scene.add(group);
    return {
      id,
      kind: 'ink_barrier',
      inkCost: spec.inkCost,
      title: spec.title,
      group,
      bodies,
      growthProgress: 0,
      originPos,
      points: pts,
      glowMat,
      hitFlash: 0,
      hitCooldown: 0,
    };
  }

  // --------------------------------------------------------------------------
  // 4. INK WEIGHT (点墨成镇): Real dynamic Rapier carved inkstone block (mass = 12.0!)
  // --------------------------------------------------------------------------
  private buildInkWeight(
    id: string,
    worldPoints: InkWorldPoint3D[],
    spec: InkSpawnSpec,
    ballPos: THREE.Vector3
  ): InkWeightConstruct {
    const centroid = new THREE.Vector3();
    for (const p of worldPoints) centroid.add(new THREE.Vector3(p[0], p[1], p[2]));
    centroid.divideScalar(Math.max(1, worldPoints.length));
    const safeCenter = clampPointToHall(centroid);

    // Ensure spawned block never intersects the ink ball (>= 1.15m clearance in XZ)
    const dx = safeCenter.x - ballPos.x;
    const dz = safeCenter.z - ballPos.z;
    const dXZ = Math.hypot(dx, dz);
    if (dXZ < 1.15) {
      const pushX = dXZ > 0.02 ? dx / dXZ : 0;
      const pushZ = dXZ > 0.02 ? dz / dXZ : -1;
      safeCenter.x = ballPos.x + pushX * 1.22;
      safeCenter.z = ballPos.z + pushZ * 1.22;
    }

    const size = 0.96;
    const spawnY = safeCenter.y + size * 0.5 + 0.55;
    const originPos = new THREE.Vector3(safeCenter.x, spawnY, safeCenter.z);

    const group = new THREE.Group();
    const meshRoot = new THREE.Group();
    meshRoot.position.copy(originPos);

    const core = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), this.inkStoneMat);
    core.castShadow = true;
    core.receiveShadow = true;
    meshRoot.add(core);

    // Carved gilded bronze bands + glowing "镇" top seal cap
    const bandTop = new THREE.Mesh(new THREE.BoxGeometry(size * 1.04, 0.14, size * 1.04), this.inkGoldMat);
    bandTop.position.y = size * 0.36;
    const bandBot = bandTop.clone();
    bandBot.position.y = -size * 0.36;
    const sealCap = new THREE.Mesh(new THREE.BoxGeometry(size * 0.52, 0.08, size * 0.52), this.inkCinnabarMat);
    sealCap.position.y = size * 0.5 + 0.03;
    meshRoot.add(bandTop, bandBot, sealCap);

    meshRoot.scale.setScalar(0.15);
    group.add(meshRoot);
    this.scene.add(group);

    // Dynamic CCD Rapier RigidBody tuned cleanly to push smoothly AND trigger plates/counterweights/seesaws!
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(originPos.x, originPos.y, originPos.z)
        .setLinearDamping(1.7)
        .setAngularDamping(5.0)
        .setCcdEnabled(true)
        .setCanSleep(false)
    );
    body.lockRotations(true, true);

    const half = size * 0.5;
    const br = 0.03;
    const col = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(half - br, half - br, half - br, br)
        .setMass(1.8) // Gameplay virtual mass = 12.0 for plates/counterweights; physical push mass = 1.8 for crisp rolling!
        .setFriction(0.14)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setRestitution(0.05)
        .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(col, { kind: 'track', surface: 'stone' });

    return {
      id,
      kind: 'ink_weight',
      inkCost: spec.inkCost,
      title: spec.title,
      group,
      bodies: [body],
      growthProgress: 0,
      originPos,
      body,
      size,
      mass: 12.0,
      meshRoot,
    };
  }

  // --------------------------------------------------------------------------
  // 5. INK TRAMPOLINE (丹墨跃鼓): Carved cinnabar-rimmed ink bounce drum!
  // --------------------------------------------------------------------------
  private buildInkTrampoline(
    id: string,
    worldPoints: InkWorldPoint3D[],
    spec: InkSpawnSpec
  ): InkTrampolineConstruct {
    const centroid = new THREE.Vector3();
    for (const p of worldPoints) centroid.add(new THREE.Vector3(p[0], p[1], p[2]));
    centroid.divideScalar(Math.max(1, worldPoints.length));
    const center = clampPointToHall(centroid);

    const first = new THREE.Vector3(...worldPoints[0]);
    const last = new THREE.Vector3(...worldPoints[worldPoints.length - 1]);
    const forwardDir = spec.suggestedDirection
      ? new THREE.Vector3(...spec.suggestedDirection).setY(0)
      : last.clone().sub(first).setY(0);
    if (forwardDir.lengthSq() < 1e-4) forwardDir.set(0, 0, -1);
    forwardDir.normalize();

    const radius = 1.35;
    const height = 0.28;
    const group = new THREE.Group();
    group.position.copy(center);

    const baseDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.08, height, 24),
      this.inkCinnabarMat
    );
    baseDrum.position.y = height * 0.5;
    baseDrum.castShadow = true;
    baseDrum.receiveShadow = true;
    group.add(baseDrum);

    const drumHead = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 0.06, 24),
      this.inkLacquerMat
    );
    drumHead.position.y = height + 0.01;
    drumHead.receiveShadow = true;
    group.add(drumHead);

    const ringMat = new THREE.MeshPhysicalMaterial({
      color: 0xff5a38,
      emissive: new THREE.Color(0xff4c28),
      emissiveIntensity: 1.85,
      roughness: 0.2,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.94, 0.06, 10, 28), ringMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = height + 0.03;
    group.add(rim);

    // Subtle forward chevron sigil showing launch direction
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.52, 4), this.inkGoldMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(forwardDir.x * 0.42, height + 0.06, forwardDir.z * 0.42);
    arrow.rotation.y = Math.atan2(forwardDir.x, forwardDir.z);
    group.add(arrow);

    group.scale.set(1, 0.05, 1);
    this.scene.add(group);

    // Solid drum collider so the ball rides cleanly onto the rim and launches cleanly!
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y + height * 0.5, center.z)
    );
    const col = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cylinder(height * 0.5, radius * 0.96)
        .setFriction(0.55)
        .setRestitution(0.65)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(col, { kind: 'track', surface: 'wood' });

    return {
      id,
      kind: 'ink_trampoline',
      inkCost: spec.inkCost,
      title: spec.title,
      group,
      bodies: [body],
      growthProgress: 0,
      originPos: center.clone(),
      center,
      radius,
      height,
      forwardDir,
      drumHead,
      ringMat,
      bounceAnim: 0,
      cooldown: 0,
    };
  }

  public update(
    dt: number,
    rawDt: number,
    ball: CompoundInkBall,
    fallY: number,
    callbacks: InkConstructUpdateCallbacks = {}
  ): void {
    this.time += rawDt;
    const ballPos = ball.getPosition(new THREE.Vector3());
    const counts = ball.getPropCounts();

    // Animate ink-splash & dissolve bursts (uses rawDt so bursts still feel silky in slow-mo!)
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += rawDt;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.group);
        this.bursts.splice(i, 1);
        continue;
      }
      const p = b.age / b.maxAge;
      const rs = 1.0 + p * 5.2;
      b.ring.scale.set(rs, rs, rs);
      (b.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - p));
      for (const d of b.drops) {
        d.vel.y -= 14.0 * rawDt;
        d.mesh.position.addScaledVector(d.vel, rawDt);
        d.mesh.scale.setScalar(Math.max(0.01, (1 - p) * 1.1));
      }
    }

    for (let i = this.constructs.length - 1; i >= 0; i--) {
      const c = this.constructs[i];

      // 0.52s cubic ease-out 2D -> 3D calligraphic growth animation!
      if (c.growthProgress < 1) {
        c.growthProgress = Math.min(1, c.growthProgress + rawDt / 0.52);
        const ease = 1 - Math.pow(1 - c.growthProgress, 3);
        if (c.kind === 'ink_weight') {
          c.meshRoot.scale.setScalar(0.15 + 0.85 * ease);
        } else {
          c.group.scale.set(1, 0.05 + 0.95 * ease, 1);
        }
      }

      if (c.kind === 'ink_wind') {
        // Animate flowing wind particles & ribbons
        const pAttr = c.particles.geometry.attributes.position as THREE.BufferAttribute;
        const spanX = Math.max(2.0, c.boundsMax.x - c.boundsMin.x);
        const spanY = Math.max(2.2, c.boundsMax.y - c.boundsMin.y);
        const spanZ = Math.max(2.0, c.boundsMax.z - c.boundsMin.z);
        for (let k = 0; k < pAttr.count; k++) {
          let px = pAttr.getX(k) + c.forceVec.x * 0.28 * rawDt;
          let py = pAttr.getY(k) + (c.isUpdraft ? 3.2 : 0.25 * Math.sin(this.time * 4 + k)) * rawDt;
          let pz = pAttr.getZ(k) + c.forceVec.z * 0.28 * rawDt;
          if (Math.abs(px) > spanX * 0.48) px = -Math.sign(px) * spanX * 0.42;
          if (Math.abs(pz) > spanZ * 0.48) pz = -Math.sign(pz) * spanZ * 0.42;
          if (py > spanY * 0.92 || py < -0.2) py = 0.1;
          pAttr.setXYZ(k, px, py, pz);
        }
        pAttr.needsUpdate = true;
        if (c.isUpdraft) c.ribbons.rotation.y += 1.4 * rawDt;

        // Apply active wind force when ball is inside the drawn wind corridor!
        if (
          dt > 0 &&
          ballPos.x >= c.boundsMin.x &&
          ballPos.x <= c.boundsMax.x &&
          ballPos.y >= c.boundsMin.y &&
          ballPos.y <= c.boundsMax.y &&
          ballPos.z >= c.boundsMin.z &&
          ballPos.z <= c.boundsMax.z
        ) {
          let nearLine = false;
          for (const pt of c.points) {
            if (Math.hypot(ballPos.x - pt.x, ballPos.z - pt.z) <= c.corridorRadius) {
              nearLine = true;
              break;
            }
          }
          if (nearLine) {
            const craneBoost = counts.paper > 0 ? 1.45 : 1.0;
            const bodyMass = Math.max(3.5, ball.body.mass());
            if (c.isUpdraft) {
              const lv = ball.body.linvel();
              const maxVy = counts.paper > 0 ? 7.2 : 4.2;
              if (lv.y < maxVy) {
                ball.body.applyImpulse({ x: 0, y: c.forceVec.y * 0.85 * craneBoost * dt, z: 0 }, true);
              }
            } else {
              const imp = bodyMass * 0.72 * craneBoost * dt;
              ball.body.applyImpulse(
                { x: c.forceVec.x * imp, y: 0, z: c.forceVec.z * imp },
                true
              );
            }
          }
        }
      } else if (c.kind === 'ink_barrier') {
        if (c.hitCooldown > 0) c.hitCooldown = Math.max(0, c.hitCooldown - dt);
        if (c.hitFlash > 0) {
          c.hitFlash = Math.max(0, c.hitFlash - rawDt * 3.5);
          c.glowMat.emissiveIntensity = 1.55 + c.hitFlash * 1.4;
        }
        // Detect ball reflection bounce against wall arc for jade chime & glow flash
        if (c.hitCooldown <= 0 && dt > 0) {
          for (const pt of c.points) {
            const dXZ = Math.hypot(ballPos.x - pt.x, ballPos.z - pt.z);
            if (dXZ <= ball.coreRadius + 0.34 && Math.abs(ballPos.y - (pt.y + 0.6)) < 0.95) {
              const lv = ball.body.linvel();
              if (Math.hypot(lv.x, lv.z) > 1.4) {
                c.hitFlash = 1.0;
                c.hitCooldown = 0.32;
                callbacks.onBarrierBounce?.(c.id);
              }
              break;
            }
          }
        }
      } else if (c.kind === 'ink_weight') {
        if (!this.physics.world.getRigidBody(c.body.handle)) continue;
        const tr = c.body.translation();
        const rot = c.body.rotation();
        c.meshRoot.position.set(tr.x, tr.y, tr.z);
        c.meshRoot.quaternion.set(rot.x, rot.y, rot.z, rot.w);
        c.originPos.set(tr.x, tr.y, tr.z);

        // Auto-dissolve cleanly if dropped below fallY (0 leaks!)
        if (tr.y < fallY - 1.0) {
          const deadId = c.id;
          this.removeConstructInternal(i, false);
          callbacks.onWeightAutoDissolved?.(deadId);
        }
      } else if (c.kind === 'ink_trampoline') {
        if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
        if (c.bounceAnim > 0) {
          c.bounceAnim = Math.max(0, c.bounceAnim - rawDt * 4.0);
          const s = 1 + Math.sin(c.bounceAnim * Math.PI) * 0.22;
          c.drumHead.scale.set(s, 1 / s, s);
          c.ringMat.emissiveIntensity = 1.85 + c.bounceAnim * 1.4;
        }
        const dXZ = Math.hypot(ballPos.x - c.center.x, ballPos.z - c.center.z);
        const topY = c.center.y + c.height;
        if (
          c.cooldown <= 0 &&
          dt > 0 &&
          dXZ <= c.radius + 0.18 &&
          ballPos.y >= c.center.y - 0.15 &&
          ballPos.y <= topY + ball.coreRadius + 0.42
        ) {
          const launchVy = counts.cinnabar > 0 ? 13.2 : 11.4;
          const lv = ball.body.linvel();
          ball.body.setLinvel(
            {
              x: lv.x * 0.45 + c.forwardDir.x * 6.8,
              y: launchVy,
              z: lv.z * 0.45 + c.forwardDir.z * 6.8,
            },
            true
          );
          ball.triggerSquash(3.0);
          c.bounceAnim = 1.0;
          c.cooldown = 0.55;
          callbacks.onTrampolineBounce?.(c.id);
        }
      }
    }
  }

  public dispose(): void {
    this.clearPreviewStroke();
    this.scene.remove(this.previewGroup);
    for (const b of this.bursts) {
      this.scene.remove(b.group);
    }
    this.bursts = [];
    while (this.constructs.length > 0) {
      this.removeConstructInternal(this.constructs.length - 1, false);
    }
    this.inkBambooMat.dispose();
    this.inkLacquerMat.dispose();
    this.inkGoldMat.dispose();
    this.inkStoneMat.dispose();
    this.inkCeladonMat.dispose();
    this.inkCinnabarMat.dispose();
    this.dropGeo.dispose();
    this.dropMat.dispose();
  }
}
