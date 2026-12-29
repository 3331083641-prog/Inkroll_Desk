import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from './PhysicsWorld';
import {
  CORE_INK_RADIUS,
  DEFAULT_LIVE_TUNING,
  DRIVE_AND_IMBALANCE_CONFIG,
  FLING_CONFIG,
  INK_BODY_CONFIG,
  INTERACTION_GROUPS,
  MIN_INK_RADIUS,
  MOUNT_CATALOG,
  type LivePhysicsTuning,
  type MountId,
} from './physicsConfig';
import { PROP_CATALOG, type PropDefinition, type PropType } from '../entities/PropCatalog';

export const INITIAL_INK_RADIUS = CORE_INK_RADIUS;
export { MIN_INK_RADIUS };

export interface WorldPropEntity {
  id: string;
  type: PropType;
  customName?: string;
  customColorHex?: string;
  customScale?: number;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  mesh: THREE.Object3D;
  spawnPos: THREE.Vector3;
  attached: boolean;
  isProjectile: boolean;
  projectileAge: number;
  immunityTimer: number;
  reattachCooldown: number;
}

export interface AttachedPropNode {
  id: string;
  type: PropType;
  customName?: string;
  customColorHex?: string;
  localPos: THREE.Vector3;
  localQuat: THREE.Quaternion;
  subColliderQuat: THREE.Quaternion;
  collider: RAPIER.Collider;
  mesh: THREE.Object3D;
  attachedAt: number;
}

export interface DebrisParticle {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  ttl: number;
}

export interface AimAssistTarget {
  id: string;
  position: THREE.Vector3;
}

export interface FlingResult {
  mode: 'slim' | 'cannon';
  propId: string;
  propType: PropType;
  spawnPos: THREE.Vector3;
  launchVel: THREE.Vector3;
  aimAssisted: boolean;
}

const CAPSULE_X_ALIGN_QUAT = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(0, 0, 1),
  Math.PI * 0.5
);

export class CompoundInkBall {
  public body: RAPIER.RigidBody;
  public coreCollider: RAPIER.Collider;
  public visualGroup: THREE.Group;
  private spinGroup: THREE.Group;
  public coreMesh: THREE.Object3D;
  public coreRadius: number = INITIAL_INK_RADIUS;

  public attached: AttachedPropNode[] = [];
  public debris: DebrisParticle[] = [];

  // Virtual mass & controlled eccentricity telemetry
  public eccentricity = 0;
  public eccentricityPeak = 0;
  public virtualComLocal = new THREE.Vector3();
  public virtualComWorldOffset = new THREE.Vector3();

  // Anti-stuck auto-climb state machine
  public stuckInputTimer = 0;
  public unstickMultiplier = 1.0;
  public isUnsticking = false;

  // Centrifugal charge & parabolic aim state
  public isCharging = false;
  public chargeTime = 0;
  public readonly maxChargeTime = FLING_CONFIG.maxChargeSec;
  public aimDir = new THREE.Vector3(0, 0, -1);
  private chargeSpinYaw = 0;

  private aimLine: THREE.Line;
  private parabolaLine: THREE.Line;
  private aimDotMesh: THREE.Mesh;
  private comArrow: THREE.ArrowHelper;
  private debugOverlayEnabled = false;

  private splashGeo: THREE.SphereGeometry;
  private crumbGeo: THREE.BoxGeometry;
  private inkDropMat: THREE.MeshStandardMaterial;
  private crumbMatCache = new Map<string, THREE.MeshStandardMaterial>();
  public mountId: MountId = 'ink';
  private lastCrumbPos = new THREE.Vector3(0, -999, 0);
  private squashY = 1.0;
  private squashVel = 0.0;
  private prevLinVelY = 0.0;

  private physics: PhysicsWorld;
  private scene: THREE.Scene;

  // Scratch math objects (zero 60Hz GC pressure)
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _q1 = new THREE.Quaternion();
  private _q2 = new THREE.Quaternion();
  private _m4 = new THREE.Matrix4();

  constructor(
    physics: PhysicsWorld,
    scene: THREE.Scene,
    spawnPos: [number, number, number],
    coreMesh: THREE.Object3D
  ) {
    this.physics = physics;
    this.scene = scene;

    // Main RigidBody with mandatory CCD enabled & calibrated baseline damping
    this.body = physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawnPos[0], spawnPos[1], spawnPos[2])
        .setLinearDamping(INK_BODY_CONFIG.linearDamping)
        .setAngularDamping(INK_BODY_CONFIG.angularDamping)
        .setCcdEnabled(INK_BODY_CONFIG.ccd)
        .setCanSleep(false)
    );

    this.coreCollider = this.createCoreCollider(INITIAL_INK_RADIUS);

    this.visualGroup = new THREE.Group();
    this.visualGroup.name = 'CompoundInkBallGroup';
    this.spinGroup = new THREE.Group();
    this.spinGroup.name = 'CompoundInkSpinGroup';
    this.visualGroup.add(this.spinGroup);

    this.coreMesh = coreMesh;
    this.spinGroup.add(this.coreMesh);
    this.visualGroup.position.set(spawnPos[0], spawnPos[1], spawnPos[2]);
    this.scene.add(this.visualGroup);

    // 1. Ground Xuan-ink dashed tangent aiming line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -6),
    ]);
    const lineMat = new THREE.LineDashedMaterial({
      color: 0x1a1b1e,
      dashSize: 0.30,
      gapSize: 0.16,
      transparent: true,
      opacity: 0.88,
    });
    this.aimLine = new THREE.Line(lineGeo, lineMat);
    this.aimLine.computeLineDistances();
    this.aimLine.visible = false;
    this.scene.add(this.aimLine);

    // 2. 3D Parabolic ballistic trajectory arc preview (cinnabar-gold arc)
    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) arcPts.push(new THREE.Vector3());
    const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
    const arcMat = new THREE.LineBasicMaterial({
      color: 0xc83e2b,
      transparent: true,
      opacity: 0.88,
    });
    this.parabolaLine = new THREE.Line(arcGeo, arcMat);
    this.parabolaLine.visible = false;
    this.scene.add(this.parabolaLine);

    // 3. Target reticle ring at landing / intercept point
    const dotGeo = new THREE.RingGeometry(0.20, 0.34, 24);
    dotGeo.rotateX(-Math.PI / 2);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xc83e2b,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    this.aimDotMesh = new THREE.Mesh(dotGeo, dotMat);
    this.aimDotMesh.visible = false;
    this.scene.add(this.aimDotMesh);

    // 4. 3D Virtual Center-of-Mass Offset Arrow (for F2 Physics Debug View)
    this.comArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(spawnPos[0], spawnPos[1], spawnPos[2]),
      0.5,
      0x00f0ff,
      0.18,
      0.11
    );
    this.comArrow.visible = false;
    this.scene.add(this.comArrow);

    this.splashGeo = new THREE.SphereGeometry(0.048, 6, 5);
    this.crumbGeo = new THREE.BoxGeometry(0.055, 0.032, 0.042);
    this.inkDropMat = new THREE.MeshStandardMaterial({
      color: 0x15161a,
      roughness: 0.12,
      metalness: 0.15,
    });
  }

  private getAccentCrumbMat(hex: string): THREE.MeshStandardMaterial {
    let m = this.crumbMatCache.get(hex);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: 0.42,
        metalness: hex === '#f2c14e' ? 0.78 : 0.15,
      });
      this.crumbMatCache.set(hex, m);
    }
    return m;
  }

  /**
   * Live-swap the rolling vehicle mount ([1-4] keys, inspired by xQc Rolly vehicle switching)
   * without losing momentum or any welded stationery props!
   */
  public setCoreMount(mountId: MountId, newCoreMesh: THREE.Object3D): void {
    this.mountId = mountId;
    this.spinGroup.remove(this.coreMesh);
    this.coreMesh = newCoreMesh;
    const baseScale = this.coreRadius / INITIAL_INK_RADIUS;
    this.coreMesh.scale.setScalar(baseScale);
    this.spinGroup.add(this.coreMesh);
    this.recomputePhysicalProperties();
    this.triggerSquash(2.4);
    const mountDef = MOUNT_CATALOG[mountId];
    this.spawnSplashBurst(this.getPosition(new THREE.Vector3()), mountDef.crumbHex, 10);
  }

  public setDebugOverlayEnabled(enabled: boolean): void {
    this.debugOverlayEnabled = enabled;
    if (!enabled) {
      this.comArrow.visible = false;
      if (!this.isCharging) {
        this.parabolaLine.visible = false;
      }
    }
  }

  public triggerSquash(impulse = -2.4): void {
    this.squashVel = THREE.MathUtils.clamp(this.squashVel + impulse, -6.5, 6.5);
  }

  public spawnSplashBurst(worldPos: THREE.Vector3, accentHex = '#18191d', count = 8): void {
    const accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      roughness: 0.25,
      metalness: 0.35,
    });
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 2.4 + Math.random() * 3.2;
      const m = new THREE.Mesh(this.splashGeo, i % 3 === 0 ? accentMat : this.inkDropMat);
      m.position.set(
        worldPos.x + Math.cos(ang) * 0.22,
        worldPos.y + (Math.random() - 0.2) * 0.18,
        worldPos.z + Math.sin(ang) * 0.22
      );
      m.scale.setScalar(0.65 + Math.random() * 0.72);
      this.scene.add(m);
      this.debris.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.6 + Math.random() * 2.6, Math.sin(ang) * spd),
        rotVel: new THREE.Vector3(8, 10, -7),
        ttl: 0.62 + Math.random() * 0.22,
      });
    }
  }

  private createCoreCollider(radius: number): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.ball(radius)
      .setMass(INK_BODY_CONFIG.baseMass * Math.pow(radius / INITIAL_INK_RADIUS, 2))
      .setFriction(INK_BODY_CONFIG.baseFriction)
      .setRestitution(INK_BODY_CONFIG.baseRestitution)
      .setCollisionGroups(INTERACTION_GROUPS.PLAYER)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const col = this.physics.world.createCollider(desc, this.body);
    this.physics.registerTag(col, { kind: 'player_core' });
    return col;
  }

  public getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    const t = this.body.translation();
    return out.set(t.x, t.y, t.z);
  }

  public getQuaternion(out = new THREE.Quaternion()): THREE.Quaternion {
    const r = this.body.rotation();
    return out.set(r.x, r.y, r.z, r.w);
  }

  public getLinearVelocity(out = new THREE.Vector3()): THREE.Vector3 {
    const v = this.body.linvel();
    return out.set(v.x, v.y, v.z);
  }

  public getAngularVelocity(out = new THREE.Vector3()): THREE.Vector3 {
    const w = this.body.angvel();
    return out.set(w.x, w.y, w.z);
  }

  public getRadiusRatio(): number {
    return this.coreRadius / INITIAL_INK_RADIUS;
  }

  public getEnvelopeRadius(): number {
    let maxR = this.coreRadius;
    for (const a of this.attached) {
      const def = PROP_CATALOG[a.type];
      const d = a.localPos.length() + def.protrusion;
      if (d > maxR) maxR = d;
    }
    return maxR;
  }

  public getPropCounts(): Record<PropType, number> {
    const counts: Record<PropType, number> = {
      coin: 0,
      cinnabar: 0,
      paper: 0,
      bamboo: 0,
      celadon: 0,
      magnet: 0,
    };
    for (const a of this.attached) {
      counts[a.type]++;
    }
    return counts;
  }

  public getTotalBuoyancy(): number {
    let b = 0;
    for (const a of this.attached) {
      b += PROP_CATALOG[a.type].windBuoyancy;
    }
    return b;
  }

  public getTotalMassFactor(): number {
    let extra = 0;
    for (const a of this.attached) {
      extra += PROP_CATALOG[a.type].virtualMass;
    }
    return INK_BODY_CONFIG.baseMass + extra;
  }

  public getMagneticStrength(): number {
    let mag = 0;
    for (const a of this.attached) {
      mag += PROP_CATALOG[a.type].magnetForce;
    }
    return mag;
  }

  /** Build strict primitive Rapier ColliderDesc for any of the 6 stationery props (zero trimesh!) */
  public static buildPropColliderDesc(def: PropDefinition): RAPIER.ColliderDesc {
    const [hx, hy, hz] = def.colliderHalfExtents;
    switch (def.colliderShape) {
      case 'ball':
        return RAPIER.ColliderDesc.ball(hx);
      case 'cylinder':
        return RAPIER.ColliderDesc.cylinder(hx, hy);
      case 'capsule':
        // Capsule halfSegment = hx, radius = hy
        return RAPIER.ColliderDesc.capsule(hx, hy);
      case 'roundCuboid': {
        const br = Math.min(def.colliderBorderRadius ?? 0.024, hx * 0.45, hy * 0.45, hz * 0.45);
        return RAPIER.ColliderDesc.roundCuboid(hx - br, hy - br, hz - br, br);
      }
    }
  }

  /** Compute exact vertical downward reach of an oriented primitive collider in world Y */
  private computeWorldVerticalExtent(def: PropDefinition, worldQuat: THREE.Quaternion): number {
    const [hx, hy, hz] = def.colliderHalfExtents;
    if (def.colliderShape === 'ball') return hx;

    this._m4.makeRotationFromQuaternion(worldQuat);
    const e = this._m4.elements;
    // Row 1 of rotation matrix is world Y projection of local X, Y, Z axes: e[1], e[5], e[9]
    const ayX = Math.abs(e[1]);
    const ayY = Math.abs(e[5]);
    const ayZ = Math.abs(e[9]);

    if (def.colliderShape === 'capsule') {
      // Rapier capsule axis is local Y (after CAPSULE_X_ALIGN_QUAT), with spherical end-caps of radius hy
      return ayY * hx + hy;
    }
    if (def.colliderShape === 'cylinder') {
      const sinTilt = Math.sqrt(Math.max(0, 1 - ayY * ayY));
      return ayY * hx + sinTilt * hy;
    }
    // roundCuboid outer extents are [hx, hy, hz]
    return ayX * hx + ayY * hy + ayZ * hz;
  }

  /**
   * Pain Point 1 Fix:
   * - Same-frame atomic deactivation & removal of old prop rigid body
   * - 15% soft-ink radial embed
   * - Downward floor support raycast + automatic penetration retract (0.05m) & smooth main-body normal lift
   * - Virtual-zero physical sub-collider mass (0.001) so inertia tensor stays rock-stable
   */
  public attachWorldProp(prop: WorldPropEntity, nowSec: number, forcedLocalDir?: THREE.Vector3): boolean {
    if (prop.attached || prop.reattachCooldown > 0 || prop.immunityTimer > 0) return false;
    if (this.attached.length >= INK_BODY_CONFIG.maxAttachedProps) return false;

    const inkPos = this.getPosition(this._v1).clone();
    const inkQuat = this.getQuaternion(this._q1).clone();
    const invInkQuat = this._q2.copy(inkQuat).invert();

    const pTr = prop.body.translation();
    const pRot = prop.body.rotation();
    const worldPropPos = new THREE.Vector3(pTr.x, pTr.y, pTr.z);
    const worldPropQuat = new THREE.Quaternion(pRot.x, pRot.y, pRot.z, pRot.w);

    // 1. ATOMIC deactivation & removal of standalone prop body in the EXACT same physics frame!
    prop.attached = true;
    prop.isProjectile = false;
    prop.body.setEnabled(false);
    this.physics.removeBody(prop.body);
    this.scene.remove(prop.mesh);

    // 2. Compute local direction & orientation relative to inkBody
    const localPos = forcedLocalDir
      ? forcedLocalDir.clone().normalize()
      : worldPropPos.sub(inkPos).applyQuaternion(invInkQuat);
    const localQuat = invInkQuat.clone().multiply(worldPropQuat);

    const def = PROP_CATALOG[prop.type];
    if (!forcedLocalDir && prop.type === 'celadon' && this.virtualComLocal.lengthSq() > 0.0005) {
      // Celadon bead smartly settles opposite the heaviest side to restore roundness!
      const counterDir = this.virtualComLocal.clone().negate().normalize();
      localPos.normalize().lerp(counterDir, 0.65).normalize();
    } else if (localPos.lengthSq() < 1e-5) {
      localPos.set(Math.random() - 0.5, 0.35, Math.random() - 0.5).normalize();
    } else {
      localPos.normalize();
    }

    // 15% soft-ink radial embed (within 12% - 18% target band)
    // Flat bronze coins press flush into the soft pine-soot ink surface so their face normal (+Y)
    // hugs the radial direction rather than standing edge-on like a pole-vault paddle!
    const radialNormal = localPos.clone().normalize();
    if (prop.type === 'coin') {
      const flushQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        radialNormal
      );
      localQuat.slerp(flushQuat, 0.92);
    }

    // Account for flat cylinder chord curvature sqrt((d+h)^2 + r^2) so the coin's outer bronze rim
    // protrudes gently (~1.4cm) outside coreRadius without pole-vault launching at full roll speed,
    // while keeping the visual embossed coin face proudly legible on the soft-ink surface.
    let colliderRadialDist =
      prop.type === 'coin'
        ? Math.max(0.20, this.coreRadius - 0.038)
        : Math.max(0.22, this.coreRadius + def.embedRadius * (1.0 - INK_BODY_CONFIG.embedRatio));
    const visualRadialDist =
      prop.type === 'coin'
        ? Math.max(0.22, this.coreRadius + 0.022)
        : colliderRadialDist;
    localPos.copy(radialNormal).multiplyScalar(colliderRadialDist);
    const visualLocalPos = radialNormal.clone().multiplyScalar(visualRadialDist);

    // Align capsule axis with bamboo counting stick's local X axis!
    const subColliderQuat =
      def.colliderShape === 'capsule'
        ? localQuat.clone().multiply(CAPSULE_X_ALIGN_QUAT)
        : localQuat.clone();

    // 3. Anti-Floor Penetration Check & Smooth Main-Body Normal Lift!
    const support = this.physics.sampleGroundSupport(
      inkPos.x,
      inkPos.y + 0.15,
      inkPos.z,
      this.coreRadius + 0.85,
      this.body
    );
    if (support) {
      const worldSubQuat = inkQuat.clone().multiply(subColliderQuat);
      const subVertReach = this.computeWorldVerticalExtent(def, worldSubQuat);
      let subWorldCenter = inkPos.clone().add(localPos.clone().applyQuaternion(inkQuat));
      let minY = subWorldCenter.y - subVertReach;

      if (minY < support.groundY + 0.004) {
        // First retract sub-collider 0.05m inward toward soft-ink core
        colliderRadialDist = Math.max(0.20, colliderRadialDist - INK_BODY_CONFIG.groundPenetrationRetract);
        localPos.normalize().multiplyScalar(colliderRadialDist);
        subWorldCenter = inkPos.clone().add(localPos.clone().applyQuaternion(inkQuat));
        minY = subWorldCenter.y - subVertReach;

        if (minY < support.groundY + 0.004) {
          const penDelta = Math.min(0.25, support.groundY + 0.006 - minY);
          const ny = Math.max(0.55, support.normal.y);
          inkPos.x += support.normal.x * penDelta;
          inkPos.y += ny * penDelta;
          inkPos.z += support.normal.z * penDelta;
          this.body.setTranslation({ x: inkPos.x, y: inkPos.y, z: inkPos.z }, true);

          // Clamp both downward re-compression and sudden upward pop spikes right after welding
          const lv = this.body.linvel();
          const clampedVy = THREE.MathUtils.clamp(lv.y, 0, 0.85);
          if (lv.y !== clampedVy) {
            this.body.setLinvel({ x: lv.x, y: clampedVy, z: lv.z }, true);
          }
        }
      }
    }

    // 4. Mount primitive sub-collider with virtual-zero physical mass (0.001)
    const subDesc = CompoundInkBall.buildPropColliderDesc(def)
      .setTranslation(localPos.x, localPos.y, localPos.z)
      .setRotation({
        x: subColliderQuat.x,
        y: subColliderQuat.y,
        z: subColliderQuat.z,
        w: subColliderQuat.w,
      })
      .setMass(INK_BODY_CONFIG.subColliderPhysicalMass)
      .setFriction(def.friction)
      .setRestitution(def.restitution)
      .setCollisionGroups(INTERACTION_GROUPS.PLAYER)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

    const subCollider = this.physics.world.createCollider(subDesc, this.body);
    this.physics.registerTag(subCollider, { kind: 'player_attached', propId: prop.id });

    // Mount visual mesh onto spinGroup so visual charge-spin rotates all stuck props together!
    prop.mesh.position.copy(visualLocalPos);
    prop.mesh.quaternion.copy(localQuat);
    prop.mesh.scale.setScalar(prop.customScale ?? 1.0);
    this.spinGroup.add(prop.mesh);

    this.attached.push({
      id: prop.id,
      type: prop.type,
      customName: prop.customName,
      customColorHex: prop.customColorHex,
      localPos,
      localQuat,
      subColliderQuat,
      collider: subCollider,
      mesh: prop.mesh,
      attachedAt: nowSec,
    });

    this.recomputePhysicalProperties();
    this.triggerSquash(-1.8);
    this.spawnSplashBurst(
      inkPos.clone().add(localPos.clone().applyQuaternion(inkQuat)),
      prop.customColorHex ?? def.colorHex,
      7
    );
    return true;
  }

  /**
   * Pain Point 2 Fix:
   * - Accumulates virtual mass vectors in code while keeping Rapier sub-collider mass = 0.001
   * - Dynamically calibrates friction = 1.0, restitution = 0.15 (0.68-0.80 with Cinnabar)
   */
  public recomputePhysicalProperties(): void {
    const counts = this.getPropCounts();
    this.virtualComLocal.set(0, 0, 0);

    let virtualExtraMass = 0;
    let weightedVec = new THREE.Vector3();
    let bambooIrregularity = 0;
    let celadonRelief = 0;

    for (const a of this.attached) {
      const def = PROP_CATALOG[a.type];
      virtualExtraMass += def.virtualMass;
      if (def.eccentricityWeight > 0) {
        weightedVec.addScaledVector(a.localPos, def.virtualMass * (0.65 + def.eccentricityWeight));
      } else {
        celadonRelief += Math.abs(def.eccentricityWeight);
      }
      if (a.type === 'bamboo') bambooIrregularity += 0.20;
    }

    const totalVirtualMass = INK_BODY_CONFIG.baseMass + virtualExtraMass;
    this.virtualComLocal.copy(weightedVec).divideScalar(totalVirtualMass);

    // Normalized eccentricity [0.0, 1.0]
    const rawEcc =
      (this.virtualComLocal.length() / (this.coreRadius * 0.34)) +
      bambooIrregularity -
      celadonRelief * 0.80;
    this.eccentricity = THREE.MathUtils.clamp(rawEcc, 0, 1);
    if (this.eccentricity > this.eccentricityPeak) {
      this.eccentricityPeak = this.eccentricity;
    }

    // Calibrated Core Friction (base 1.0; high grip 1.38 with cinnabar; silky 0.55 with celadon)
    let targetFriction: number = INK_BODY_CONFIG.baseFriction;
    if (counts.cinnabar > 0) {
      targetFriction = INK_BODY_CONFIG.cinnabarFriction;
    } else if (counts.celadon > 0) {
      targetFriction = Math.max(0.48, INK_BODY_CONFIG.baseFriction - counts.celadon * 0.16);
    }

    // Calibrated Core Restitution (base 0.15 + mount extra bounce; dynamic 0.68 - 0.80 with cinnabar!)
    const mountExtraBounce = MOUNT_CATALOG[this.mountId].extraRestitution;
    const targetRestitution =
      counts.cinnabar > 0
        ? THREE.MathUtils.clamp(
            INK_BODY_CONFIG.cinnabarBaseRestitution + (counts.cinnabar - 1) * 0.06 + mountExtraBounce * 0.5,
            INK_BODY_CONFIG.cinnabarBaseRestitution,
            INK_BODY_CONFIG.cinnabarMaxRestitution
          )
        : INK_BODY_CONFIG.baseRestitution + mountExtraBounce;

    this.coreCollider.setFriction(targetFriction);
    this.coreCollider.setRestitution(targetRestitution);

    // Restore calibrated rolling linearDamping (0.35 - 0.50 band) unless currently in 4.0 charge brake!
    if (!this.isCharging) {
      const linDamp = THREE.MathUtils.clamp(
        INK_BODY_CONFIG.linearDamping - counts.celadon * 0.04 + counts.cinnabar * 0.03,
        0.35,
        0.50
      );
      this.body.setLinearDamping(linDamp);
    }
  }

  /**
   * Hybrid 70% Rolling Torque + 30% Horizontal COM Push + Clamped 0.11m-0.15m Virtual COM Wobble
   * + 0.35s (<0.4 m/s) up to 1.8x Auto-Unstick Climbing Boost + Charge Brake (linearDamping = 4.0)
   */
  public applyControlStep(
    inputX: number,
    inputZ: number,
    camForwardXZ: THREE.Vector3,
    camRightXZ: THREE.Vector3,
    dt: number,
    aimTargets: AimAssistTarget[] = [],
    liveTuning: LivePhysicsTuning = DEFAULT_LIVE_TUNING
  ): void {
    const counts = this.getPropCounts();
    const mountDef = MOUNT_CATALOG[this.mountId];

    if (Math.hypot(inputX, inputZ) > 0.15) {
      this.aimDir
        .set(0, 0, 0)
        .addScaledVector(camForwardXZ, -inputZ)
        .addScaledVector(camRightXZ, inputX)
        .normalize();
    } else {
      this.aimDir.copy(camForwardXZ).normalize();
    }

    // Pain Point 3.1: Charging State -> linearDamping = 4.0 brake + visual high-speed spin!
    if (this.isCharging) {
      this.chargeTime = Math.min(this.maxChargeTime, this.chargeTime + dt);
      const ratio = this.chargeTime / this.maxChargeTime;
      this.body.setLinearDamping(INK_BODY_CONFIG.chargeBrakeLinearDamping);

      // Damp angular velocity softly so protruding bamboo/coins don't kick narrow rails off-cliff!
      const av = this.body.angvel();
      this.body.setAngvel({ x: av.x * 0.75, y: av.y * 0.75, z: av.z * 0.75 }, true);

      // Pure visual high-speed spin around Y for exhilarating feedback
      this.chargeSpinYaw += (11.0 + ratio * 18.0) * dt;
      this.spinGroup.rotation.y = this.chargeSpinYaw;

      this.stuckInputTimer = 0;
      this.unstickMultiplier = 1.0;
      this.isUnsticking = false;
      this.updateAimAndParabolaPreview(ratio, aimTargets, true);
      return;
    }

    // Smoothly relax visual spin offset back to 0 after releasing charge
    if (Math.abs(this.chargeSpinYaw) > 0.001) {
      this.chargeSpinYaw *= Math.exp(-14.0 * dt);
      if (Math.abs(this.chargeSpinYaw) < 0.002) this.chargeSpinYaw = 0;
      this.spinGroup.rotation.y = this.chargeSpinYaw;
    }

    this.aimLine.visible = false;
    this.aimDotMesh.visible = false;
    if (this.debugOverlayEnabled) {
      this.updateAimAndParabolaPreview(0.75, aimTargets, false);
    } else {
      this.parabolaLine.visible = false;
    }

    const vel = this.body.linvel();
    const horizSpeed = Math.hypot(vel.x, vel.z);
    const mag = Math.min(1, Math.hypot(inputX, inputZ));

    // Pain Point 2.3: Anti-Stuck Auto-Unstick Monitor (> 0.35s input & horizSpeed < 0.4 m/s -> linear ramp to 1.8x)
    if (mag > 0.15) {
      if (horizSpeed < DRIVE_AND_IMBALANCE_CONFIG.unstickLowSpeedThreshold) {
        this.stuckInputTimer += dt;
      } else if (horizSpeed >= DRIVE_AND_IMBALANCE_CONFIG.unstickRecoverySpeed) {
        this.stuckInputTimer = 0;
      } else {
        this.stuckInputTimer = Math.max(0, this.stuckInputTimer - dt * 1.5);
      }
    } else {
      this.stuckInputTimer = 0;
    }

    if (this.stuckInputTimer > DRIVE_AND_IMBALANCE_CONFIG.unstickInputDelaySec) {
      const ramp = THREE.MathUtils.clamp(
        (this.stuckInputTimer - DRIVE_AND_IMBALANCE_CONFIG.unstickInputDelaySec) /
          DRIVE_AND_IMBALANCE_CONFIG.unstickRampDurationSec,
        0,
        1
      );
      this.unstickMultiplier =
        1.0 + (DRIVE_AND_IMBALANCE_CONFIG.unstickMaxMultiplier - 1.0) * ramp;
      this.isUnsticking = true;
    } else {
      this.unstickMultiplier = 1.0;
      this.isUnsticking = false;
    }

    // Pain Point 2.2: Hybrid 70% Rolling Torque + 30% Horizontal COM Assist Push
    if (mag > 0.04) {
      const moveDir = this._v1
        .set(0, 0, 0)
        .addScaledVector(camForwardXZ, -inputZ)
        .addScaledVector(camRightXZ, inputX);
      if (moveDir.lengthSq() > 1e-4) moveDir.normalize();

      const speedMult =
        (1.0 + counts.celadon * 0.14 + counts.cinnabar * 0.08 - Math.min(0.16, counts.coin * 0.025)) *
        mountDef.driveMult *
        liveTuning.driveMult;
      const totalDrive =
        DRIVE_AND_IMBALANCE_CONFIG.baseDrivePower * speedMult * mag * this.unstickMultiplier;

      // Decompose moveDir into longitudinal vs lateral steering relative to current velocity
      // so each mount ([1-4]) & live Turn-Rate slider exhibits crisp, distinct carving agility!
      const effDir = moveDir.clone();
      const turnMult = mountDef.turnRateMult * liveTuning.turnRateMult;
      if (horizSpeed > 0.8 && Math.abs(turnMult - 1.0) > 0.01) {
        const velDirX = vel.x / horizSpeed;
        const velDirZ = vel.z / horizSpeed;
        const forwardProj = effDir.x * velDirX + effDir.z * velDirZ;
        const latX = effDir.x - velDirX * forwardProj;
        const latZ = effDir.z - velDirZ * forwardProj;
        effDir.x = velDirX * forwardProj + latX * turnMult;
        effDir.z = velDirZ * forwardProj + latZ * turnMult;
      }

      // 70% Camera-relative rolling torque (around Up x effDir) + 30% COM horizontal push
      const torqueImpulse = totalDrive * DRIVE_AND_IMBALANCE_CONFIG.torqueShare * dt;
      const linearImpulse = totalDrive * DRIVE_AND_IMBALANCE_CONFIG.pushShare * dt;
      // Subtle upward micro-unstick normal relief when climbing over a protruding bamboo rod
      const unstickLiftY = this.isUnsticking ? (this.unstickMultiplier - 1.0) * 2.4 * dt : 0;

      this.body.applyTorqueImpulse(
        { x: effDir.z * torqueImpulse, y: 0, z: -effDir.x * torqueImpulse },
        true
      );
      this.body.applyImpulse(
        { x: effDir.x * linearImpulse, y: unstickLiftY, z: effDir.z * linearImpulse },
        true
      );
    }

    // Pain Point 2.1: Clamped Virtual COM Offset (22% - 30% of coreRadius = 0.11m - 0.15m)
    const quat = this.getQuaternion(this._q1);
    if (this.eccentricity > 0.06 && this.virtualComLocal.lengthSq() > 1e-5) {
      const eccWorld = this._v2.copy(this.virtualComLocal).applyQuaternion(quat);
      const minArm = this.coreRadius * DRIVE_AND_IMBALANCE_CONFIG.eccentricityClampMinRatio; // 0.11m
      const maxArm = this.coreRadius * DRIVE_AND_IMBALANCE_CONFIG.eccentricityClampMaxRatio; // 0.15m
      const targetArm = THREE.MathUtils.lerp(minArm * 0.5, maxArm, this.eccentricity);
      const clampedArm = THREE.MathUtils.clamp(targetArm, 0, maxArm);

      eccWorld.normalize().multiplyScalar(clampedArm);
      this.virtualComWorldOffset.copy(eccWorld);

      // Rhythmic comedic wobble torque tau = r_clamped x (0, -g_wobble, 0)
      const gTorque =
        DRIVE_AND_IMBALANCE_CONFIG.wobbleGravityTorque *
        liveTuning.wobbleMult *
        this.eccentricity *
        dt;
      this.body.applyTorqueImpulse(
        { x: -eccWorld.z * gTorque, y: 0, z: eccWorld.x * gTorque },
        true
      );
    } else {
      this.virtualComWorldOffset.set(0, 0, 0);
    }

    // Enforce Maximum Angular Velocity Cap (prevents polygon slippage / wheelspin)
    const av = this.body.angvel();
    const angSpd = Math.hypot(av.x, av.y, av.z);
    const maxAng = DRIVE_AND_IMBALANCE_CONFIG.maxAngularSpeed + counts.celadon * 1.5;
    if (angSpd > maxAng) {
      const k = maxAng / angSpd;
      this.body.setAngvel({ x: av.x * k, y: av.y * k, z: av.z * k }, true);
    }

    // Enforce Maximum Horizontal Linear Speed Cap
    const lv = this.body.linvel();
    const hSpd = Math.hypot(lv.x, lv.z);
    const maxSpd = DRIVE_AND_IMBALANCE_CONFIG.maxLinearSpeed + counts.celadon * 1.4;
    if (hSpd > maxSpd) {
      const k = maxSpd / hSpd;
      this.body.setLinvel({ x: lv.x * k, y: lv.y, z: lv.z * k }, true);
    }
  }

  public triggerCinnabarHop(): boolean {
    const counts = this.getPropCounts();
    if (counts.cinnabar <= 0) return false;
    const lv = this.body.linvel();
    if (Math.abs(lv.y) > 2.0) return false;
    const hopVel = 7.5 + Math.min(2.4, counts.cinnabar * 1.1);
    this.body.setLinvel({ x: lv.x, y: hopVel, z: lv.z }, true);
    this.triggerSquash(3.2);
    this.spawnSplashBurst(this.getPosition(new THREE.Vector3()), '#cc3d29', 10);
    return true;
  }

  public startCharge(): void {
    if (!this.isCharging) {
      this.isCharging = true;
      this.chargeTime = 0;
      this.chargeSpinYaw = 0;
      // Immediately anchor horizontal drift with linearDamping = 4.0 + initial brake clamp
      this.body.setLinearDamping(INK_BODY_CONFIG.chargeBrakeLinearDamping);
      const lv = this.body.linvel();
      this.body.setLinvel({ x: lv.x * 0.18, y: Math.min(0, lv.y), z: lv.z * 0.18 }, true);
    }
  }

  /**
   * Computes safe spawn position & velocity with 10°-15° / 1.5m ray-radius Bronze Bell Magnetism!
   */
  public computeFlingBallistics(
    propType: PropType,
    chargeRatio: number,
    isCannon: boolean,
    aimTargets: AimAssistTarget[]
  ): { spawnPos: THREE.Vector3; launchVel: THREE.Vector3; aimAssisted: boolean } {
    const def = PROP_CATALOG[propType];
    const propHalfExtent = Math.max(...def.colliderHalfExtents);
    const envelopeR = this.getEnvelopeRadius();
    const safeOffset = envelopeR + propHalfExtent + FLING_CONFIG.safeSpawnClearance;

    const ballCenter = this.getPosition(new THREE.Vector3());
    const dir = this.aimDir.clone().setY(0);
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
    dir.normalize();

    if (!isCannon) {
      // Short-press tactical slim-down: safe lateral-forward toss away from narrow path
      const sideDir = new THREE.Vector3(-dir.z, 0, dir.x).normalize().addScaledVector(dir, 0.35).normalize();
      const spawnPos = ballCenter.clone().addScaledVector(sideDir, safeOffset);
      spawnPos.y += 0.14;
      const launchVel = sideDir.multiplyScalar(FLING_CONFIG.slimTossSpeed);
      launchVel.y = FLING_CONFIG.slimTossUpwardVy;
      return { spawnPos, launchVel, aimAssisted: false };
    }

    const spawnPos = ballCenter.clone().addScaledVector(dir, safeOffset);
    spawnPos.y += 0.18;

    // Calibrated 14 - 20 m/s cannon velocity + vy += 3.0 parabolic lift
    const normPower = THREE.MathUtils.clamp(
      (chargeRatio * this.maxChargeTime - FLING_CONFIG.shortPressMaxSec) /
        (FLING_CONFIG.maxChargeSec - FLING_CONFIG.shortPressMaxSec),
      0,
      1
    );
    const speed = THREE.MathUtils.lerp(FLING_CONFIG.launchSpeedMin, FLING_CONFIG.launchSpeedMax, normPower);
    const launchVel = dir.clone().multiplyScalar(speed);
    launchVel.y += FLING_CONFIG.launchUpwardVy;

    // Invisible 10° - 15° / 1.5m ray-radius Bell Magnetism Aim-Assist!
    let bestTarget: AimAssistTarget | null = null;
    let bestScore = Infinity;
    const maxAngleRad = THREE.MathUtils.degToRad(FLING_CONFIG.aimAssistMaxAngleDeg);

    for (const tgt of aimTargets) {
      const toTgt = tgt.position.clone().sub(spawnPos);
      const dist3D = toTgt.length();
      if (dist3D < 1.2 || dist3D > FLING_CONFIG.aimAssistMaxRange) continue;

      const toTgtXZ = new THREE.Vector3(toTgt.x, 0, toTgt.z);
      const distXZ = toTgtXZ.length();
      if (distXZ < 0.5) continue;
      const forwardDot = toTgtXZ.clone().divideScalar(distXZ).dot(dir);
      if (forwardDot <= 0.7) continue;

      const angleRad = Math.acos(THREE.MathUtils.clamp(forwardDot, -1, 1));
      // Perpendicular distance from horizontal aim ray
      const perpXZ = Math.sin(angleRad) * distXZ;

      if (angleRad <= maxAngleRad || perpXZ <= FLING_CONFIG.aimAssistRayRadius) {
        const score = perpXZ + angleRad * 3.0;
        if (score < bestScore) {
          bestScore = score;
          bestTarget = tgt;
        }
      }
    }

    if (bestTarget) {
      // Exact ballistic intercept solver under gravity g = -18 m/s^2!
      const delta = bestTarget.position.clone().sub(spawnPos);
      const tFlight = Math.max(0.22, delta.length() / speed);
      const gAbs = 18.0;
      launchVel.set(
        delta.x / tFlight,
        delta.y / tFlight + 0.5 * gAbs * tFlight,
        delta.z / tFlight
      );
      return { spawnPos, launchVel, aimAssisted: true };
    }

    return { spawnPos, launchVel, aimAssisted: false };
  }

  /**
   * Pain Point 3.2 - 3.4:
   * - Priority shedding queue (<0.3s bamboo/outer clutter first; >=0.3s heavy Kaiyuan coin first)
   * - Explicit sub-collider removal from Rapier World
   * - Zero backward destabilizing recoil on inkBody!
   */
  public releaseFling(aimTargets: AimAssistTarget[] = []): FlingResult | null {
    if (!this.isCharging) return null;
    const heldSec = this.chargeTime;
    const ratio = heldSec / this.maxChargeTime;
    this.isCharging = false;
    this.chargeTime = 0;
    this.aimLine.visible = false;
    this.parabolaLine.visible = this.debugOverlayEnabled;
    this.aimDotMesh.visible = false;

    // Immediately restore calibrated rolling linearDamping (0.42)
    this.recomputePhysicalProperties();

    if (this.attached.length === 0) return null;

    const isCannon = heldSec >= FLING_CONFIG.shortPressMaxSec;

    let bestIdx = 0;
    let bestScore = -1e9;
    for (let i = 0; i < this.attached.length; i++) {
      const a = this.attached[i];
      const def = PROP_CATALOG[a.type];
      const score = isCannon
        ? def.cannonPriority + a.localPos.length() * 12
        : def.slimPriority + a.localPos.length() * 65;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const chosen = this.attached.splice(bestIdx, 1)[0];
    // Explicitly remove welded sub-collider from Rapier World (zero ghost collider leak!)
    this.physics.unregisterCollider(chosen.collider);
    this.spinGroup.remove(chosen.mesh);

    this.recomputePhysicalProperties();

    const { spawnPos, launchVel, aimAssisted } = this.computeFlingBallistics(
      chosen.type,
      ratio,
      isCannon,
      aimTargets
    );

    this.triggerSquash(isCannon ? 2.6 : -1.6);
    this.spawnSplashBurst(
      spawnPos,
      chosen.customColorHex ?? PROP_CATALOG[chosen.type].colorHex,
      isCannon ? 10 : 6
    );

    return {
      mode: isCannon ? 'cannon' : 'slim',
      propId: chosen.id,
      propType: chosen.type,
      spawnPos,
      launchVel,
      aimAssisted,
    };
  }

  /**
   * Shatter all attached sub-colliders cleanly (explicitly removing every sub-collider from Rapier World)
   * and return detached prop IDs so GameEngine restores them cleanly without leaking colliders!
   */
  public shatterAndWear(): string[] {
    const inkPos = this.getPosition(new THREE.Vector3());
    const inkQuat = this.getQuaternion(new THREE.Quaternion());
    const detachedIds: string[] = [];

    for (const a of this.attached) {
      detachedIds.push(a.id);
      this.physics.unregisterCollider(a.collider);
      this.spinGroup.remove(a.mesh);

      // Spawn lightweight purely visual scatter shard while real WorldProp resets cleanly
      const ghostShard = a.mesh.clone(true);
      const worldOffset = a.localPos.clone().applyQuaternion(inkQuat);
      const outDir =
        worldOffset.lengthSq() > 1e-4
          ? worldOffset.clone().normalize()
          : new THREE.Vector3(1, 1, 0).normalize();
      ghostShard.position.copy(inkPos).add(worldOffset);
      this.scene.add(ghostShard);
      this.debris.push({
        mesh: ghostShard,
        vel: outDir.multiplyScalar(6.0 + Math.random() * 4.0).add(new THREE.Vector3(0, 4.8, 0)),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        ttl: 1.5,
      });
    }
    this.attached = [];

    const nextRadius = Math.max(MIN_INK_RADIUS, this.coreRadius * 0.88);
    this.setCoreRadius(nextRadius);
    this.recomputePhysicalProperties();
    return detachedIds;
  }

  public absorbInk(): boolean {
    if (this.coreRadius >= INITIAL_INK_RADIUS - 0.005) return false;
    const nextRadius = Math.min(INITIAL_INK_RADIUS, this.coreRadius * 1.10);
    this.setCoreRadius(nextRadius);
    return true;
  }

  public setCoreRadius(radius: number): void {
    this.coreRadius = THREE.MathUtils.clamp(radius, MIN_INK_RADIUS, INITIAL_INK_RADIUS);
    const scale = this.coreRadius / INITIAL_INK_RADIUS;
    this.coreMesh.scale.setScalar(scale);

    this.physics.unregisterCollider(this.coreCollider);
    this.coreCollider = this.createCoreCollider(this.coreRadius);
    this.recomputePhysicalProperties();
  }

  public teleportTo(pos: [number, number, number]): void {
    this.body.setTranslation({ x: pos[0], y: pos[1], z: pos[2] }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.isCharging = false;
    this.chargeTime = 0;
    this.chargeSpinYaw = 0;
    this.spinGroup.rotation.y = 0;
    this.stuckInputTimer = 0;
    this.unstickMultiplier = 1.0;
    this.isUnsticking = false;
    this.recomputePhysicalProperties();
    this.aimLine.visible = false;
    this.parabolaLine.visible = false;
    this.aimDotMesh.visible = false;
  }

  private updateAimAndParabolaPreview(
    ratio: number,
    aimTargets: AimAssistTarget[],
    showGroundLine: boolean
  ): void {
    const pos = this.getPosition(this._v1);
    const previewType: PropType = this.attached.some((a) => a.type === 'coin')
      ? 'coin'
      : this.attached[0]?.type ?? 'coin';
    const isCannon = ratio * this.maxChargeTime >= FLING_CONFIG.shortPressMaxSec || !showGroundLine;
    const { spawnPos, launchVel, aimAssisted } = this.computeFlingBallistics(
      previewType,
      Math.max(ratio, 0.38),
      isCannon,
      aimTargets
    );

    if (showGroundLine) {
      const len = 3.2 + ratio * 7.8;
      const end = this._v2.copy(pos).addScaledVector(this.aimDir, len);
      const yFloor = pos.y - this.coreRadius + 0.08;
      const positions = this.aimLine.geometry.attributes.position as THREE.BufferAttribute;
      positions.setXYZ(0, pos.x, yFloor, pos.z);
      positions.setXYZ(1, end.x, yFloor + ratio * 0.25, end.z);
      positions.needsUpdate = true;
      this.aimLine.computeLineDistances();
      this.aimLine.visible = true;
    }

    // 25-sample 3D ballistic parabola curve preview under gravity g = -18 m/s^2
    const arcPositions = this.parabolaLine.geometry.attributes.position as THREE.BufferAttribute;
    const totalT = 0.85;
    let endPt = spawnPos.clone();
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * totalT;
      const px = spawnPos.x + launchVel.x * t;
      const py = spawnPos.y + launchVel.y * t - 0.5 * 18.0 * t * t;
      const pz = spawnPos.z + launchVel.z * t;
      arcPositions.setXYZ(i, px, py, pz);
      if (i === 18) endPt.set(px, py, pz);
    }
    arcPositions.needsUpdate = true;
    (this.parabolaLine.material as THREE.LineBasicMaterial).color.setHex(
      aimAssisted ? 0xf6c344 : 0xc83e2b
    );
    this.parabolaLine.visible = true;

    if (showGroundLine) {
      this.aimDotMesh.position.copy(endPt);
      const s = aimAssisted ? 1.35 : 0.8 + ratio * 0.7;
      this.aimDotMesh.scale.set(s, s, s);
      (this.aimDotMesh.material as THREE.MeshBasicMaterial).color.setHex(
        aimAssisted ? 0xf6c344 : 0xc83e2b
      );
      this.aimDotMesh.visible = true;
    }
  }

  public syncVisuals(dt: number): void {
    const p = this.body.translation();
    const r = this.body.rotation();
    this.visualGroup.position.set(p.x, p.y, p.z);
    this.visualGroup.quaternion.set(r.x, r.y, r.z, r.w);

    // Update 3D Virtual COM Offset Arrow when F2 Physics Debug is enabled
    if (this.debugOverlayEnabled) {
      const armLen = this.virtualComWorldOffset.length();
      if (armLen > 0.01) {
        this.comArrow.position.set(p.x, p.y + 0.15, p.z);
        this.comArrow.setDirection(this.virtualComWorldOffset.clone().normalize());
        // Magnify 4.5x visually so 0.11m-0.15m offset arrow is crystal-clear outside the 0.5m ball
        this.comArrow.setLength(Math.max(0.35, armLen * 5.2), 0.18, 0.11);
        this.comArrow.visible = true;
      } else {
        this.comArrow.visible = false;
      }
    }

    // Soft pine-soot ink landing squish & volume-preserving jelly spring
    const lv = this.body.linvel();
    if (this.prevLinVelY < -3.2 && lv.y > -0.8) {
      const impact = THREE.MathUtils.clamp((this.prevLinVelY + 2.0) * 0.52, -4.0, -1.1);
      this.triggerSquash(impact);
      if (this.prevLinVelY < -5.4) {
        this.spawnSplashBurst(new THREE.Vector3(p.x, p.y - this.coreRadius + 0.08, p.z), '#18191d', 7);
      }
    }
    this.prevLinVelY = lv.y;

    const safeDt = Math.min(dt, 0.04);
    const acc = (1.0 - this.squashY) * 195.0 - this.squashVel * 14.5;
    this.squashVel += acc * safeDt;
    this.squashY = THREE.MathUtils.clamp(this.squashY + this.squashVel * safeDt, 0.78, 1.22);
    const baseScale = this.coreRadius / INITIAL_INK_RADIUS;
    const sXZ = 1.0 / Math.sqrt(this.squashY);
    this.coreMesh.scale.set(baseScale * sXZ, baseScale * this.squashY, baseScale * sXZ);

    // Rolly Donut-homage physical pastry / sesame / gold-leaf floor crumbs while rolling!
    const mountDef = MOUNT_CATALOG[this.mountId];
    const hSpd = Math.hypot(lv.x, lv.z);
    if (mountDef.shedsCrumbs && hSpd > 1.35 && Math.abs(lv.y) < 1.5) {
      const curPos = this._v1.set(p.x, p.y, p.z);
      if (curPos.distanceTo(this.lastCrumbPos) > 0.34 && this.debris.length < 48) {
        this.lastCrumbPos.copy(curPos);
        const crumbCount = this.mountId === 'sesame_cake' ? 2 : 1;
        for (let c = 0; c < crumbCount; c++) {
          const isRedSprinkle = this.mountId === 'sesame_cake' && Math.random() < 0.25;
          const mat = this.getAccentCrumbMat(isRedSprinkle ? '#c83e2b' : mountDef.crumbHex);
          const cm = new THREE.Mesh(this.crumbGeo, mat);
          cm.position.set(
            p.x + (Math.random() - 0.5) * 0.36,
            p.y - this.coreRadius + 0.06,
            p.z + (Math.random() - 0.5) * 0.36
          );
          cm.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
          cm.scale.setScalar(0.75 + Math.random() * 0.65);
          this.scene.add(cm);
          this.debris.push({
            mesh: cm,
            vel: new THREE.Vector3(
              -lv.x * 0.16 + (Math.random() - 0.5) * 1.4,
              1.15 + Math.random() * 1.1,
              -lv.z * 0.16 + (Math.random() - 0.5) * 1.4
            ),
            rotVel: new THREE.Vector3(6, 9, -5),
            ttl: 1.35 + Math.random() * 0.45,
          });
        }
      }
    }

    // Sync lightweight visual particles/debris
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.ttl -= dt;
      if (d.ttl <= 0) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
        continue;
      }
      d.vel.y -= 18.0 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;
      if (d.ttl < 0.4) {
        d.mesh.scale.setScalar(Math.max(0.01, d.ttl / 0.4));
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.visualGroup);
    this.scene.remove(this.aimLine);
    this.scene.remove(this.parabolaLine);
    this.scene.remove(this.aimDotMesh);
    this.scene.remove(this.comArrow);
    for (const d of this.debris) {
      this.scene.remove(d.mesh);
    }
    this.debris = [];
    this.attached = [];
  }
}
