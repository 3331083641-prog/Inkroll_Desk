import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from './PhysicsWorld';
import { PROP_CATALOG, type PropType } from '../entities/PropCatalog';

export const INITIAL_INK_RADIUS = 0.50;
export const MIN_INK_RADIUS = INITIAL_INK_RADIUS * 0.55; // 0.275m

export interface WorldPropEntity {
  id: string;
  type: PropType;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  mesh: THREE.Object3D;
  spawnPos: THREE.Vector3;
  attached: boolean;
  reattachCooldown: number;
}

export interface AttachedPropNode {
  id: string;
  type: PropType;
  localPos: THREE.Vector3;
  localQuat: THREE.Quaternion;
  collider: RAPIER.Collider;
  mesh: THREE.Object3D;
  attachedAt: number;
}

export interface ProjectileEntity {
  id: string;
  type: PropType;
  isHeavy: boolean;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  mesh: THREE.Object3D;
  ttl: number;
}

export interface DebrisParticle {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  ttl: number;
}

export interface FlingResult {
  mode: 'slim' | 'cannon';
  propType: PropType;
  worldPos: THREE.Vector3;
  projectile?: ProjectileEntity;
}

export class CompoundInkBall {
  public body: RAPIER.RigidBody;
  public coreCollider: RAPIER.Collider;
  public visualGroup: THREE.Group;
  public coreMesh: THREE.Object3D;
  public coreRadius: number = INITIAL_INK_RADIUS;

  public attached: AttachedPropNode[] = [];
  public projectiles: ProjectileEntity[] = [];
  public debris: DebrisParticle[] = [];

  public eccentricity = 0;
  public eccentricityPeak = 0;
  public eccentricityVecLocal = new THREE.Vector3();

  public isCharging = false;
  public chargeTime = 0;
  public readonly maxChargeTime = 0.85;
  public aimDir = new THREE.Vector3(0, 0, -1);

  private aimLine: THREE.Line;
  private aimDotMesh: THREE.Mesh;
  private lastAttachTime = 0;
  private physics: PhysicsWorld;
  private scene: THREE.Scene;
  private clonePropMesh: (type: PropType) => THREE.Object3D;

  // Reusable scratch vectors to avoid GC pressure at 60Hz
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _q1 = new THREE.Quaternion();
  private _q2 = new THREE.Quaternion();

  constructor(
    physics: PhysicsWorld,
    scene: THREE.Scene,
    spawnPos: [number, number, number],
    coreMesh: THREE.Object3D,
    clonePropMesh: (type: PropType) => THREE.Object3D
  ) {
    this.physics = physics;
    this.scene = scene;
    this.clonePropMesh = clonePropMesh;

    this.body = physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawnPos[0], spawnPos[1], spawnPos[2])
        .setLinearDamping(0.55)
        .setAngularDamping(0.68)
        .setCanSleep(false)
    );

    this.coreCollider = this.createCoreCollider(INITIAL_INK_RADIUS);

    this.visualGroup = new THREE.Group();
    this.visualGroup.name = 'CompoundInkBallGroup';
    this.coreMesh = coreMesh;
    this.visualGroup.add(this.coreMesh);
    this.visualGroup.position.set(spawnPos[0], spawnPos[1], spawnPos[2]);
    this.scene.add(this.visualGroup);

    // Dotted ink tangent aim line (visible while charging centrifugal fling)
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -6),
    ]);
    const lineMat = new THREE.LineDashedMaterial({
      color: 0xc83e2b,
      dashSize: 0.32,
      gapSize: 0.18,
      transparent: true,
      opacity: 0.92,
    });
    this.aimLine = new THREE.Line(lineGeo, lineMat);
    this.aimLine.computeLineDistances();
    this.aimLine.visible = false;
    this.scene.add(this.aimLine);

    const dotGeo = new THREE.RingGeometry(0.18, 0.30, 18);
    dotGeo.rotateX(-Math.PI / 2);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xc83e2b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.aimDotMesh = new THREE.Mesh(dotGeo, dotMat);
    this.aimDotMesh.visible = false;
    this.scene.add(this.aimDotMesh);
  }

  private createCoreCollider(radius: number): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.ball(radius)
      .setMass(4.0 * Math.pow(radius / INITIAL_INK_RADIUS, 2))
      .setFriction(0.75)
      .setRestitution(0.18)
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

  /** Dynamic outer envelope radius used by the Paper Cat and low-gate clearance checks */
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
      extra += PROP_CATALOG[a.type].mass;
    }
    return 4.0 + extra;
  }

  public getMagneticStrength(): number {
    let mag = 0;
    for (const a of this.attached) {
      mag += PROP_CATALOG[a.type].magnetForce;
    }
    return mag;
  }

  /** Weld a colliding world stationery prop onto the ink ball's local coordinate frame */
  public attachWorldProp(prop: WorldPropEntity, nowSec: number): boolean {
    if (prop.attached || prop.reattachCooldown > 0) return false;
    if (nowSec - this.lastAttachTime < 0.065) return false;
    if (this.attached.length >= 16) return false; // cap extreme clutter while allowing hilarious chaos

    const inkPos = this.getPosition(this._v1);
    const inkQuat = this.getQuaternion(this._q1);
    const invInkQuat = this._q2.copy(inkQuat).invert();

    const pTr = prop.body.translation();
    const pRot = prop.body.rotation();
    const worldPropPos = new THREE.Vector3(pTr.x, pTr.y, pTr.z);
    const worldPropQuat = new THREE.Quaternion(pRot.x, pRot.y, pRot.z, pRot.w);

    // Local transform relative to ink ball
    const localPos = worldPropPos.sub(inkPos).applyQuaternion(invInkQuat);
    const localQuat = invInkQuat.clone().multiply(worldPropQuat);

    const def = PROP_CATALOG[prop.type];
    // Celadon bead smartly seeks the opposite side of current eccentricity vector to smooth wobble!
    if (prop.type === 'celadon' && this.eccentricityVecLocal.lengthSq() > 0.01) {
      const counterDir = this.eccentricityVecLocal.clone().negate().normalize();
      localPos.normalize().lerp(counterDir, 0.55).normalize();
    } else if (localPos.lengthSq() < 1e-4) {
      localPos.set(Math.random() - 0.5, 0.4, Math.random() - 0.5).normalize();
    } else {
      localPos.normalize();
    }

    // 12% radial embed into the soft wet pine-soot ink surface for tactile snug fit
    const embedDist = Math.max(0.24, this.coreRadius + def.embedRadius * 0.88 - 0.045);
    localPos.multiplyScalar(embedDist);

    // Destroy original standalone rigid body
    prop.attached = true;
    this.physics.removeBody(prop.body);
    this.scene.remove(prop.mesh);

    // Dynamically create Rapier sub-collider welded directly onto inkBody!
    let subDesc: RAPIER.ColliderDesc;
    const [hx, hy, hz] = def.colliderHalfExtents;
    if (def.colliderShape === 'ball') {
      subDesc = RAPIER.ColliderDesc.ball(hx);
    } else if (def.colliderShape === 'cylinder') {
      subDesc = RAPIER.ColliderDesc.cylinder(hx, hy);
    } else {
      subDesc = RAPIER.ColliderDesc.cuboid(hx, hy, hz);
    }
    // Keep sub-collider mass modest so Rapier's internal COM stays inside our controlled 25~35% clamp
    subDesc
      .setTranslation(localPos.x, localPos.y, localPos.z)
      .setRotation({ x: localQuat.x, y: localQuat.y, z: localQuat.z, w: localQuat.w })
      .setMass(Math.min(0.45, def.mass * 0.16))
      .setFriction(def.friction)
      .setRestitution(def.restitution)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

    const subCollider = this.physics.world.createCollider(subDesc, this.body);
    this.physics.registerTag(subCollider, { kind: 'player_attached', propId: prop.id });

    // Mount mesh onto inkVisualGroup at identical local transform
    prop.mesh.position.copy(localPos);
    prop.mesh.quaternion.copy(localQuat);
    this.visualGroup.add(prop.mesh);

    this.attached.push({
      id: prop.id,
      type: prop.type,
      localPos,
      localQuat,
      collider: subCollider,
      mesh: prop.mesh,
      attachedAt: nowSec,
    });

    this.lastAttachTime = nowSec;
    this.recomputePhysicalProperties();
    return true;
  }

  /** Recompute controlled eccentricity, friction, restitution, and rolling drag from attached traits */
  public recomputePhysicalProperties(): void {
    const counts = this.getPropCounts();
    this.eccentricityVecLocal.set(0, 0, 0);

    let totalWeight = 0;
    let bambooFactor = 0;
    let celadonRelief = 0;
    let frictionSum = 0.72;
    let restitutionMax = 0.18;

    for (const a of this.attached) {
      const def = PROP_CATALOG[a.type];
      if (def.eccentricityWeight > 0) {
        this.eccentricityVecLocal.addScaledVector(a.localPos, def.eccentricityWeight);
        totalWeight += def.eccentricityWeight;
      } else {
        celadonRelief += Math.abs(def.eccentricityWeight);
      }
      if (a.type === 'bamboo') bambooFactor += 0.22;
      frictionSum += (def.friction - 0.65) * 0.25;
      if (def.restitution > restitutionMax) restitutionMax = def.restitution;
    }

    if (totalWeight > 0.01) {
      this.eccentricityVecLocal.divideScalar(Math.max(1.0, totalWeight * 1.4));
    }

    // Raw eccentricity magnitude + bamboo pole irregularity - celadon smoothing
    const rawEcc = this.eccentricityVecLocal.length() * 1.55 + bambooFactor - celadonRelief * 0.85;
    this.eccentricity = THREE.MathUtils.clamp(rawEcc, 0, 1);
    if (this.eccentricity > this.eccentricityPeak) {
      this.eccentricityPeak = this.eccentricity;
    }

    // Apply aggregate surface friction & bounce onto core collider
    const targetFriction = THREE.MathUtils.clamp(
      frictionSum - counts.celadon * 0.16 + counts.cinnabar * 0.35,
      0.16,
      1.65
    );
    const targetRestitution = counts.cinnabar > 0 ? Math.min(0.90, 0.56 + counts.cinnabar * 0.18) : restitutionMax;
    this.coreCollider.setFriction(targetFriction);
    this.coreCollider.setRestitution(targetRestitution);

    // Linear damping drops slightly with celadon beads for silky speed boost!
    const linDamp = THREE.MathUtils.clamp(0.55 - counts.celadon * 0.09 + counts.cinnabar * 0.08, 0.25, 0.85);
    this.body.setLinearDamping(linDamp);
  }

  /** Apply camera-relative player rolling control + clamped eccentricity wobble + anti-stall assist */
  public applyControlStep(
    inputX: number,
    inputZ: number,
    camForwardXZ: THREE.Vector3,
    camRightXZ: THREE.Vector3,
    dt: number
  ): void {
    const counts = this.getPropCounts();

    // Update aiming direction whenever player moves or rotates camera
    if (Math.hypot(inputX, inputZ) > 0.15) {
      this.aimDir
        .set(0, 0, 0)
        .addScaledVector(camForwardXZ, -inputZ)
        .addScaledVector(camRightXZ, inputX)
        .normalize();
    } else {
      this.aimDir.copy(camForwardXZ).normalize();
    }

    if (this.isCharging) {
      this.chargeTime = Math.min(this.maxChargeTime, this.chargeTime + dt);
      const ratio = this.chargeTime / this.maxChargeTime;
      // Brake linear translation while spinning rapidly in place around Y
      const lv = this.body.linvel();
      this.body.setLinvel({ x: lv.x * 0.86, y: lv.y, z: lv.z * 0.86 }, true);
      const spinSpeed = 7.0 + ratio * 15.0;
      this.body.setAngvel({ x: 0, y: spinSpeed, z: 0 }, true);
      this.updateAimLine(ratio);
      return;
    }

    this.aimLine.visible = false;
    this.aimDotMesh.visible = false;

    const mag = Math.min(1, Math.hypot(inputX, inputZ));
    if (mag > 0.04) {
      // Desired world-space movement direction relative to camera
      const moveDir = this._v1
        .set(0, 0, 0)
        .addScaledVector(camForwardXZ, -inputZ)
        .addScaledVector(camRightXZ, inputX);
      if (moveDir.lengthSq() > 1e-4) moveDir.normalize();

      // Speed bonus from celadon smoothness, slight heft from coins, high traction from cinnabar
      const speedMult =
        1.0 + counts.celadon * 0.14 + counts.cinnabar * 0.08 - Math.min(0.22, counts.coin * 0.035);
      const forceMag = 24.5 * speedMult * mag;
      const torqueMag = 14.5 * speedMult * mag;

      // Apply forward impulse + rolling torque (axis = up x moveDir)
      this.body.applyImpulse({ x: moveDir.x * forceMag * dt, y: 0, z: moveDir.z * forceMag * dt }, true);
      this.body.applyTorqueImpulse(
        { x: moveDir.z * torqueMag * dt, y: 0, z: -moveDir.x * torqueMag * dt },
        true
      );

      // Anti-stall assistive torque: if ball is lumpy & moving slowly despite strong input, help it roll over bumps!
      const vel = this.body.linvel();
      const horizSpeed = Math.hypot(vel.x, vel.z);
      if (this.eccentricity > 0.25 && horizSpeed < 2.2) {
        const assist = 12.0 * mag * dt;
        this.body.applyImpulse({ x: moveDir.x * assist, y: 0.65 * dt, z: moveDir.z * assist }, true);
      }
    }

    // Controlled Eccentricity Clamping (25%~35% of coreRadius equivalent physical torque disturbance)
    if (this.eccentricity > 0.08 && this.eccentricityVecLocal.lengthSq() > 1e-4) {
      const quat = this.getQuaternion(this._q1);
      const eccWorld = this._v2.copy(this.eccentricityVecLocal).applyQuaternion(quat);
      // Clamp effective lever arm strictly to 0.30 * coreRadius (golden 25%~35% band)
      const clampedArm = Math.min(eccWorld.length(), this.coreRadius * 0.30);
      if (clampedArm > 0.01) {
        eccWorld.normalize().multiplyScalar(clampedArm);
        // Gravity torque = r x (0, -mg, 0) -> creates hilarious lopsided rhythmic wobble without locking up
        const gTorqueScale = 16.5 * this.eccentricity * dt;
        const tx = -eccWorld.z * gTorqueScale;
        const tz = eccWorld.x * gTorqueScale;
        this.body.applyTorqueImpulse({ x: tx, y: 0, z: tz }, true);
      }
    }

    // Cap extreme runaway speed so controls always stay crisp
    const lv = this.body.linvel();
    const hSpd = Math.hypot(lv.x, lv.z);
    const maxSpd = 12.5 + counts.celadon * 1.4;
    if (hSpd > maxSpd) {
      const k = maxSpd / hSpd;
      this.body.setLinvel({ x: lv.x * k, y: lv.y, z: lv.z * k }, true);
    }
  }

  /** Jump bounce assist when carrying Cinnabar seal paste! */
  public triggerCinnabarHop(): boolean {
    const counts = this.getPropCounts();
    if (counts.cinnabar <= 0) return false;
    const lv = this.body.linvel();
    if (Math.abs(lv.y) > 2.0) return false; // only hop when near ground
    const hopVel = 7.4 + Math.min(2.6, counts.cinnabar * 1.15);
    this.body.setLinvel({ x: lv.x, y: hopVel, z: lv.z }, true);
    return true;
  }

  public startCharge(): void {
    if (!this.isCharging) {
      this.isCharging = true;
      this.chargeTime = 0;
    }
  }

  public releaseFling(): FlingResult | null {
    if (!this.isCharging) return null;
    const ratio = this.chargeTime / this.maxChargeTime;
    this.isCharging = false;
    this.chargeTime = 0;
    this.aimLine.visible = false;
    this.aimDotMesh.visible = false;

    if (this.attached.length === 0) return null;

    const isCannon = ratio >= 0.35;
    // Choose which attached prop to shed or fire
    let bestIdx = 0;
    let bestScore = -1e9;
    for (let i = 0; i < this.attached.length; i++) {
      const a = this.attached[i];
      const def = PROP_CATALOG[a.type];
      const score = isCannon
        ? def.cannonPriority + a.localPos.length() * 10
        : def.slimPriority + a.localPos.length() * 35;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const chosen = this.attached.splice(bestIdx, 1)[0];
    this.physics.unregisterCollider(chosen.collider);
    this.visualGroup.remove(chosen.mesh);

    const inkPos = this.getPosition(new THREE.Vector3());
    const launchDir = this.aimDir.clone().normalize();
    const spawnPos = inkPos.clone().addScaledVector(launchDir, this.coreRadius + 0.38);
    spawnPos.y += isCannon ? 0.32 : 0.18;

    this.recomputePhysicalProperties();

    if (isCannon) {
      // Spawn high-velocity real Rapier projectile RigidBody to hit distant bronze bells!
      const speed = 16.5 + ratio * 11.0; // 16.5 ~ 27.5 m/s
      const upwardArc = 4.2 + ratio * 3.0;
      const projBody = this.physics.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(spawnPos.x, spawnPos.y, spawnPos.z)
          .setLinvel(launchDir.x * speed, upwardArc, launchDir.z * speed)
          .setAngvel({ x: 8, y: 18, z: 6 })
          .setCcdEnabled(true)
      );
      const def = PROP_CATALOG[chosen.type];
      const projCol = this.physics.world.createCollider(
        RAPIER.ColliderDesc.ball(Math.max(0.18, def.embedRadius * 1.15))
          .setMass(def.mass)
          .setRestitution(0.45)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
        projBody
      );
      const isHeavy = chosen.type === 'coin' || chosen.type === 'magnet' || chosen.type === 'cinnabar';
      this.physics.registerTag(projCol, { kind: 'projectile', propId: chosen.id, isHeavy });

      const mesh = this.clonePropMesh(chosen.type);
      mesh.position.copy(spawnPos);
      mesh.scale.setScalar(1.18); // slightly punchy silhouette in flight
      this.scene.add(mesh);

      const proj: ProjectileEntity = {
        id: chosen.id,
        type: chosen.type,
        isHeavy,
        body: projBody,
        collider: projCol,
        mesh,
        ttl: 4.5,
      };
      this.projectiles.push(proj);
      return { mode: 'cannon', propType: chosen.type, worldPos: spawnPos, projectile: proj };
    } else {
      // Short press tactical slim-down: toss prop off to the side so player clears low gates cleanly!
      const sideDir = new THREE.Vector3(-launchDir.z, 0, launchDir.x).normalize();
      if (Math.random() < 0.5) sideDir.negate();
      const mesh = this.clonePropMesh(chosen.type);
      mesh.position.copy(spawnPos);
      this.scene.add(mesh);
      this.debris.push({
        mesh,
        vel: sideDir.multiplyScalar(5.5).add(new THREE.Vector3(0, 3.8, 0)),
        rotVel: new THREE.Vector3(6, 9, -5),
        ttl: 2.2,
      });
      return { mode: 'slim', propType: chosen.type, worldPos: spawnPos };
    }
  }

  /** Shatter all attachments radially and shrink core ink ball by 12% (floor 55%) */
  public shatterAndWear(): number {
    const inkPos = this.getPosition(new THREE.Vector3());
    const inkQuat = this.getQuaternion(new THREE.Quaternion());
    const count = this.attached.length;

    for (const a of this.attached) {
      this.physics.unregisterCollider(a.collider);
      this.visualGroup.remove(a.mesh);

      const worldOffset = a.localPos.clone().applyQuaternion(inkQuat);
      const outDir = worldOffset.lengthSq() > 1e-4 ? worldOffset.clone().normalize() : new THREE.Vector3(1, 1, 0).normalize();
      a.mesh.position.copy(inkPos).add(worldOffset);
      this.scene.add(a.mesh);
      this.debris.push({
        mesh: a.mesh,
        vel: outDir.multiplyScalar(6.5 + Math.random() * 4.5).add(new THREE.Vector3(0, 5.2, 0)),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        ttl: 2.6,
      });
    }
    this.attached = [];

    // Shrink core ink ball radius by 12% down to 55% floor
    const nextRadius = Math.max(MIN_INK_RADIUS, this.coreRadius * 0.88);
    this.setCoreRadius(nextRadius);
    this.recomputePhysicalProperties();
    return count;
  }

  /** Absorb ink from an ink puddle to restore +10% radius (capped at INITIAL_INK_RADIUS) */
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

    // Rebuild core ball collider cleanly at new radius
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
    this.aimLine.visible = false;
    this.aimDotMesh.visible = false;
  }

  private updateAimLine(ratio: number): void {
    const pos = this.getPosition(this._v1);
    const len = 3.2 + ratio * 7.8;
    const end = this._v2.copy(pos).addScaledVector(this.aimDir, len);
    const yFloor = pos.y - this.coreRadius + 0.08;
    const positions = this.aimLine.geometry.attributes.position as THREE.BufferAttribute;
    positions.setXYZ(0, pos.x, yFloor, pos.z);
    positions.setXYZ(1, end.x, yFloor + ratio * 0.45, end.z);
    positions.needsUpdate = true;
    this.aimLine.computeLineDistances();
    this.aimLine.visible = true;

    this.aimDotMesh.position.set(end.x, yFloor + ratio * 0.45, end.z);
    const s = 0.8 + ratio * 0.8;
    this.aimDotMesh.scale.set(s, s, s);
    this.aimDotMesh.visible = true;
  }

  public syncVisuals(dt: number): void {
    const p = this.body.translation();
    const r = this.body.rotation();
    this.visualGroup.position.set(p.x, p.y, p.z);
    this.visualGroup.quaternion.set(r.x, r.y, r.z, r.w);

    // Sync active projectile rigid bodies
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.ttl -= dt;
      if (pr.ttl <= 0) {
        this.physics.removeBody(pr.body);
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }
      const pt = pr.body.translation();
      const pq = pr.body.rotation();
      pr.mesh.position.set(pt.x, pt.y, pt.z);
      pr.mesh.quaternion.set(pq.x, pq.y, pq.z, pq.w);
    }

    // Sync comic flying debris pieces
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
      if (d.ttl < 0.5) {
        d.mesh.scale.setScalar(Math.max(0.01, d.ttl / 0.5));
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.visualGroup);
    this.scene.remove(this.aimLine);
    this.scene.remove(this.aimDotMesh);
    for (const pr of this.projectiles) {
      this.physics.removeBody(pr.body);
      this.scene.remove(pr.mesh);
    }
    for (const d of this.debris) {
      this.scene.remove(d.mesh);
    }
    this.projectiles = [];
    this.debris = [];
    this.attached = [];
  }
}
