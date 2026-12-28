import * as THREE from 'three';
import { PhysicsWorld, RAPIER, eulerToQuat } from '../core/PhysicsWorld';
import type { CompoundInkBall } from '../core/CompoundInkBall';

export interface WindZoneRuntime {
  id: string;
  kind: 'crosswind' | 'thermal';
  center: THREE.Vector3;
  halfSize: THREE.Vector3;
  force: THREE.Vector3;
  gustPeriod: number;
  particles: THREE.Points;
  basePositions: Float32Array;
}

export interface MagneticZoneRuntime {
  id: string;
  center: THREE.Vector3;
  halfSize: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface PendulumRuntime {
  id: string;
  pivot: THREE.Vector3;
  armLength: number;
  amplitude: number;
  speed: number;
  phase: number;
  axis: 'z' | 'x';
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export interface BellBridgeRuntime {
  id: string;
  bellPivot: THREE.Vector3;
  bellMesh: THREE.Object3D;
  bellBody: RAPIER.RigidBody;
  bellCollider: RAPIER.Collider;
  bellSwingAngle: number;
  bellSwingVel: number;
  rung: boolean;
  bridgePivot: THREE.Vector3;
  bridgeSize: [number, number, number];
  bridgeMesh: THREE.Mesh;
  bridgeBody: RAPIER.RigidBody;
  bridgeCollider: RAPIER.Collider;
  bridgeProgress: number; // 0 = raised, 1 = flat walkable
  shockRing: THREE.Mesh;
  shockAge: number;
}

export interface InkPuddleRuntime {
  id: string;
  center: THREE.Vector3;
  radius: number;
  mesh: THREE.Mesh;
  cooldown: number;
}

export interface LowGateRuntime {
  center: THREE.Vector3;
  halfWidth: number;
  clearanceHeight: number;
  barBody: RAPIER.RigidBody;
}

export interface BouncePadRuntime {
  center: THREE.Vector3;
  radius: number;
  boostY: number;
  boostForwardZ: number;
  cooldown: number;
}

export class MechanismSystem {
  public windZones: WindZoneRuntime[] = [];
  public magneticZones: MagneticZoneRuntime[] = [];
  public pendulums: PendulumRuntime[] = [];
  public bellBridges: BellBridgeRuntime[] = [];
  public inkPuddles: InkPuddleRuntime[] = [];
  public lowGates: LowGateRuntime[] = [];
  public bouncePads: BouncePadRuntime[] = [];

  private scene: THREE.Scene;
  private physics: PhysicsWorld;
  private time = 0;

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.scene = scene;
    this.physics = physics;
  }

  public addWindZone(
    id: string,
    kind: 'crosswind' | 'thermal',
    center: [number, number, number],
    halfSize: [number, number, number],
    force: [number, number, number],
    gustPeriod = 4.2
  ): void {
    const count = kind === 'thermal' ? 90 : 55;
    const positions = new Float32Array(count * 3);
    const basePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const px = (Math.random() * 2 - 1) * halfSize[0];
      const py = (Math.random() * 2 - 1) * halfSize[1];
      const pz = (Math.random() * 2 - 1) * halfSize[2];
      positions[i * 3] = basePositions[i * 3] = px;
      positions[i * 3 + 1] = basePositions[i * 3 + 1] = py;
      positions[i * 3 + 2] = basePositions[i * 3 + 2] = pz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: kind === 'thermal' ? 0xf6c96c : 0xf4ecd8,
      size: kind === 'thermal' ? 0.24 : 0.20,
      transparent: true,
      opacity: kind === 'thermal' ? 0.78 : 0.65,
      depthWrite: false,
    });
    const particles = new THREE.Points(geo, mat);
    particles.position.set(center[0], center[1], center[2]);
    this.scene.add(particles);

    this.windZones.push({
      id,
      kind,
      center: new THREE.Vector3(...center),
      halfSize: new THREE.Vector3(...halfSize),
      force: new THREE.Vector3(...force),
      gustPeriod,
      particles,
      basePositions,
    });
  }

  public addMagneticZone(
    id: string,
    center: [number, number, number],
    halfSize: [number, number, number]
  ): void {
    this.magneticZones.push({
      id,
      center: new THREE.Vector3(...center),
      halfSize: new THREE.Vector3(...halfSize),
      normal: new THREE.Vector3(0, -1, 0),
    });
  }

  public addPendulum(
    id: string,
    pivot: [number, number, number],
    mesh: THREE.Object3D,
    opts: { armLength?: number; amplitude?: number; speed?: number; phase?: number; axis?: 'z' | 'x' } = {}
  ): void {
    const armLength = opts.armLength ?? 3.5;
    const amplitude = opts.amplitude ?? 0.68;
    const speed = opts.speed ?? 1.85;
    const phase = opts.phase ?? 0;
    const axis = opts.axis ?? 'z';

    mesh.position.set(pivot[0], pivot[1], pivot[2]);
    this.scene.add(mesh);

    // Kinematic blade hitbox riding at the pendulum blade tip
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pivot[0], pivot[1] - armLength, pivot[2])
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.65, 0.36, 0.14)
        .setSensor(true)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'cutter_blade', mechId: id });

    this.pendulums.push({
      id,
      pivot: new THREE.Vector3(...pivot),
      armLength,
      amplitude,
      speed,
      phase,
      axis,
      mesh,
      body,
      collider,
    });
  }

  public addBellAndBridge(
    id: string,
    bellPivot: [number, number, number],
    bellMesh: THREE.Object3D,
    bridgePivot: [number, number, number],
    bridgeSize: [number, number, number],
    xuanMat: THREE.Material
  ): void {
    bellMesh.position.set(bellPivot[0], bellPivot[1], bellPivot[2]);
    this.scene.add(bellMesh);

    // Generous bell hitbox slightly larger than visual mouth so aimed coin shots feel rewarding!
    const bellBody = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(bellPivot[0], bellPivot[1] - 0.55, bellPivot[2])
    );
    const bellCollider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.ball(0.75)
        .setRestitution(0.6)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      bellBody
    );
    this.physics.registerTag(bellCollider, { kind: 'bronze_bell', mechId: id });

    // Xuan paper drawbridge hinged at bridgePivot (starts raised at +68 deg, lowers smoothly to 0 deg!)
    const geo = new THREE.BoxGeometry(bridgeSize[0], bridgeSize[1], bridgeSize[2]);
    geo.translate(0, 0, -bridgeSize[2] * 0.5);
    const bridgeMesh = new THREE.Mesh(geo, xuanMat);
    bridgeMesh.castShadow = true;
    bridgeMesh.receiveShadow = true;
    bridgeMesh.position.set(bridgePivot[0], bridgePivot[1], bridgePivot[2]);
    bridgeMesh.rotation.x = 1.18;
    this.scene.add(bridgeMesh);

    const bridgeBody = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(bridgePivot[0], bridgePivot[1], bridgePivot[2])
    );
    const bridgeCollider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(bridgeSize[0] * 0.5, bridgeSize[1] * 0.5, bridgeSize[2] * 0.5)
        .setTranslation(0, 0, -bridgeSize[2] * 0.5)
        .setFriction(0.75)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      bridgeBody
    );
    this.physics.registerTag(bridgeCollider, { kind: 'track', surface: 'bridge' });

    const ringGeo = new THREE.RingGeometry(0.25, 0.42, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf4c45c,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const shockRing = new THREE.Mesh(ringGeo, ringMat);
    shockRing.position.set(bellPivot[0], bellPivot[1] - 0.65, bellPivot[2]);
    this.scene.add(shockRing);

    const bb: BellBridgeRuntime = {
      id,
      bellPivot: new THREE.Vector3(...bellPivot),
      bellMesh,
      bellBody,
      bellCollider,
      bellSwingAngle: 0,
      bellSwingVel: 0,
      rung: false,
      bridgePivot: new THREE.Vector3(...bridgePivot),
      bridgeSize,
      bridgeMesh,
      bridgeBody,
      bridgeCollider,
      bridgeProgress: 0,
      shockRing,
      shockAge: -1,
    };
    this.syncBridgeTransform(bb);
    this.bellBridges.push(bb);
  }

  public ringBell(mechId: string): boolean {
    const bb = this.bellBridges.find((b) => b.id === mechId);
    if (!bb) return false;
    bb.bellSwingVel = 7.5;
    bb.shockAge = 0;
    const firstTime = !bb.rung;
    bb.rung = true;
    return firstTime;
  }

  private syncBridgeTransform(bb: BellBridgeRuntime): void {
    // Smooth ease-out lowering from raised 1.18 rad down to flat 0 rad
    const ease = 1 - Math.pow(1 - bb.bridgeProgress, 3);
    const rx = (1 - ease) * 1.18;
    bb.bridgeMesh.rotation.x = rx;
    const q = eulerToQuat(rx, 0, 0);
    bb.bridgeBody.setNextKinematicTranslation({
      x: bb.bridgePivot.x,
      y: bb.bridgePivot.y,
      z: bb.bridgePivot.z,
    });
    bb.bridgeBody.setNextKinematicRotation(q);
  }

  public addInkPuddle(id: string, center: [number, number, number], radius: number): void {
    const geo = new THREE.CylinderGeometry(radius, radius * 1.06, 0.035, 22);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x141518,
      roughness: 0.12,
      metalness: 0.15,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(center[0], center[1], center[2]);
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    this.inkPuddles.push({
      id,
      center: new THREE.Vector3(...center),
      radius,
      mesh,
      cooldown: 0,
    });
  }

  public addLowGate(center: [number, number, number], halfWidth: number, clearanceHeight: number): void {
    // Physical overhead horizontal crossbar sitting strictly at y = center.y + clearanceHeight!
    const barThick = 0.26;
    const { body } = this.physics.createStaticBox(
      halfWidth,
      barThick * 0.5,
      0.24,
      [center[0], center[1] + clearanceHeight + barThick * 0.5, center[2]],
      [0, 0, 0],
      { friction: 0.4, restitution: 0.35, tag: { kind: 'gate_bar' } }
    );
    // Side pillar colliders so player must pass through the gate arch
    this.physics.createStaticBox(0.24, clearanceHeight * 0.65, 0.42, [center[0] - halfWidth + 0.18, center[1] + clearanceHeight * 0.5, center[2]]);
    this.physics.createStaticBox(0.24, clearanceHeight * 0.65, 0.42, [center[0] + halfWidth - 0.18, center[1] + clearanceHeight * 0.5, center[2]]);

    this.lowGates.push({
      center: new THREE.Vector3(...center),
      halfWidth,
      clearanceHeight,
      barBody: body,
    });
  }

  public addBouncePad(center: [number, number, number], radius: number, boostY: number, boostForwardZ: number): void {
    this.bouncePads.push({
      center: new THREE.Vector3(...center),
      radius,
      boostY,
      boostForwardZ,
      cooldown: 0,
    });
  }

  public update(
    dt: number,
    ball: CompoundInkBall,
    callbacks: {
      onPuddleHeal: () => void;
      onBouncePad: () => void;
    }
  ): { inWind: boolean; inMagnetic: boolean; nearLowGate: boolean; windVec: THREE.Vector3 } {
    this.time += dt;
    const ballPos = ball.getPosition(new THREE.Vector3());
    const windVec = new THREE.Vector3();
    let inWind = false;
    let inMagnetic = false;
    let nearLowGate = false;

    const counts = ball.getPropCounts();
    const massFactor = ball.getTotalMassFactor();

    // 1. Wind & Thermal Updraft Zones
    for (const wz of this.windZones) {
      const gust = wz.kind === 'crosswind' ? 0.65 + 0.45 * Math.sin(this.time * (2 * Math.PI / wz.gustPeriod)) : 1.0;

      // Animate visual wind scraps / incense thermal embers
      const posAttr = wz.particles.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let px = posAttr.getX(i);
        let py = posAttr.getY(i);
        let pz = posAttr.getZ(i);
        if (wz.kind === 'thermal') {
          py += dt * (2.6 + (i % 5) * 0.4);
          const ang = this.time * 1.8 + i * 0.35;
          px = wz.basePositions[i * 3] * 0.85 + Math.cos(ang) * 0.32;
          pz = wz.basePositions[i * 3 + 2] * 0.85 + Math.sin(ang) * 0.32;
          if (py > wz.halfSize.y) py = -wz.halfSize.y;
        } else {
          px += wz.force.x * 0.38 * gust * dt;
          pz += wz.force.z * 0.38 * gust * dt;
          py = wz.basePositions[i * 3 + 1] + Math.sin(this.time * 4 + i) * 0.16;
          if (px > wz.halfSize.x) px = -wz.halfSize.x;
          if (px < -wz.halfSize.x) px = wz.halfSize.x;
          if (pz > wz.halfSize.z) pz = -wz.halfSize.z;
          if (pz < -wz.halfSize.z) pz = wz.halfSize.z;
        }
        posAttr.setXYZ(i, px, py, pz);
      }
      posAttr.needsUpdate = true;

      // Check if ink ball is inside zone
      if (
        Math.abs(ballPos.x - wz.center.x) <= wz.halfSize.x &&
        Math.abs(ballPos.y - wz.center.y) <= wz.halfSize.y &&
        Math.abs(ballPos.z - wz.center.z) <= wz.halfSize.z
      ) {
        inWind = true;
        if (wz.kind === 'crosswind') {
          // Coins strongly resist crosswind! Paper cranes amplify crosswind drift!
          const resistance = Math.max(0.22, 1.0 - counts.coin * 0.28 + counts.paper * 0.35);
          const fx = wz.force.x * gust * resistance * (4.2 / massFactor);
          const fz = wz.force.z * gust * resistance * (4.2 / massFactor);
          ball.body.applyImpulse({ x: fx * dt, y: 0, z: fz * dt }, true);
          windVec.set(fx, 0, fz);
        } else {
          // Thermal updraft (Boshan Censer):
          // Needs >= 2 paper cranes and <= 1 heavy coin to truly soar up to the Song books!
          const buoyancy = ball.getTotalBuoyancy();
          const liftStrength = Math.max(0, 10.0 + buoyancy * 14.5 - counts.coin * 8.0);
          const maxLiftVel = buoyancy >= 2.2 && counts.coin === 0 ? 5.8 : buoyancy >= 1.2 ? 2.4 : 0.4;
          const lv = ball.body.linvel();
          if (lv.y < maxLiftVel) {
            ball.body.applyImpulse({ x: 0, y: liftStrength * dt, z: 0 }, true);
          }
          // Gentle stabilizing funnel toward thermal axis when floating
          if (buoyancy >= 1.6) {
            ball.body.applyImpulse(
              {
                x: (wz.center.x - ballPos.x) * 1.4 * dt,
                y: 0,
                z: (wz.center.z - ballPos.z) * 1.4 * dt,
              },
              true
            );
          }
          windVec.set(0, liftStrength * 0.5, 0);
        }
      }
    }

    // 2. Magnetic Metal Narrow Tracks (Bronze Ruler)
    const magStrength = ball.getMagneticStrength();
    if (magStrength > 0) {
      for (const mz of this.magneticZones) {
        if (
          Math.abs(ballPos.x - mz.center.x) <= mz.halfSize.x &&
          Math.abs(ballPos.y - mz.center.y) <= mz.halfSize.y &&
          Math.abs(ballPos.z - mz.center.z) <= mz.halfSize.z
        ) {
          inMagnetic = true;
          // Normal downward magnetic pull + subtle centering force onto the bronze ruler rail!
          const pullY = -Math.min(36, magStrength) * dt;
          const centerX = (mz.center.x - ballPos.x) * 9.5 * dt;
          ball.body.applyImpulse({ x: centerX, y: pullY, z: 0 }, true);
        }
      }
    }

    // 3. Swinging Paper-Cutter Pendulums
    for (const p of this.pendulums) {
      const ang = Math.sin(this.time * p.speed + p.phase) * p.amplitude;
      if (p.axis === 'z') {
        p.mesh.rotation.z = ang;
        const bx = p.pivot.x + Math.sin(ang) * p.armLength;
        const by = p.pivot.y - Math.cos(ang) * p.armLength;
        p.body.setNextKinematicTranslation({ x: bx, y: by, z: p.pivot.z });
        p.body.setNextKinematicRotation(eulerToQuat(0, 0, ang));
      } else {
        p.mesh.rotation.x = ang;
        const bz = p.pivot.z - Math.sin(ang) * p.armLength;
        const by = p.pivot.y - Math.cos(ang) * p.armLength;
        p.body.setNextKinematicTranslation({ x: p.pivot.x, y: by, z: bz });
        p.body.setNextKinematicRotation(eulerToQuat(ang, 0, 0));
      }
    }

    // 4. Hanging Bronze Bell & Lowering Xuan Drawbridge
    for (const bb of this.bellBridges) {
      // Damped harmonic swing on bell
      const acc = -22.0 * bb.bellSwingAngle - 2.4 * bb.bellSwingVel;
      bb.bellSwingVel += acc * dt;
      bb.bellSwingAngle += bb.bellSwingVel * dt;
      bb.bellMesh.rotation.z = bb.bellSwingAngle;

      if (bb.rung && bb.bridgeProgress < 1) {
        bb.bridgeProgress = Math.min(1, bb.bridgeProgress + dt * 0.58);
        this.syncBridgeTransform(bb);
      }

      if (bb.shockAge >= 0) {
        bb.shockAge += dt;
        const s = 1 + bb.shockAge * 6.5;
        bb.shockRing.scale.set(s, s, s);
        (bb.shockRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - bb.shockAge * 1.3);
        if (bb.shockAge > 0.85) bb.shockAge = -1;
      }
    }

    // 5. Ink Puddles (Restore worn ink core radius!)
    for (const ip of this.inkPuddles) {
      if (ip.cooldown > 0) ip.cooldown -= dt;
      ip.mesh.scale.setScalar(1 + Math.sin(this.time * 3.2) * 0.03);
      const distXZ = Math.hypot(ballPos.x - ip.center.x, ballPos.z - ip.center.z);
      if (ip.cooldown <= 0 && distXZ <= ip.radius + 0.25 && Math.abs(ballPos.y - ip.center.y) < 0.95) {
        if (ball.absorbInk()) {
          ip.cooldown = 3.5;
          callbacks.onPuddleHeal();
        }
      }
    }

    // 6. Cinnabar Jump Pads (gives exhilarating bounce across gaps when holding cinnabar!)
    for (const bp of this.bouncePads) {
      if (bp.cooldown > 0) bp.cooldown -= dt;
      const d = Math.hypot(ballPos.x - bp.center.x, ballPos.z - bp.center.z);
      if (bp.cooldown <= 0 && d <= bp.radius && Math.abs(ballPos.y - bp.center.y) < 0.95) {
        const mult = counts.cinnabar > 0 ? 1.28 : 0.72;
        const lv = ball.body.linvel();
        ball.body.setLinvel(
          { x: lv.x * 0.9, y: bp.boostY * mult, z: Math.min(lv.z, bp.boostForwardZ * mult) },
          true
        );
        bp.cooldown = 0.85;
        callbacks.onBouncePad();
      }
    }

    // 7. Low Gate Proximity Check (triggers cat crouch & helpful HUD cue if oversized!)
    for (const lg of this.lowGates) {
      if (
        Math.abs(ballPos.z - lg.center.z) < 2.8 &&
        Math.abs(ballPos.x - lg.center.x) < lg.halfWidth + 0.8 &&
        Math.abs(ballPos.y - lg.center.y) < 2.2
      ) {
        nearLowGate = true;
      }
    }

    return { inWind, inMagnetic, nearLowGate, windVec };
  }

  public dispose(): void {
    for (const wz of this.windZones) this.scene.remove(wz.particles);
    for (const p of this.pendulums) this.scene.remove(p.mesh);
    for (const bb of this.bellBridges) {
      this.scene.remove(bb.bellMesh);
      this.scene.remove(bb.bridgeMesh);
      this.scene.remove(bb.shockRing);
    }
    for (const ip of this.inkPuddles) this.scene.remove(ip.mesh);
    this.windZones = [];
    this.magneticZones = [];
    this.pendulums = [];
    this.bellBridges = [];
    this.inkPuddles = [];
    this.lowGates = [];
    this.bouncePads = [];
  }
}
