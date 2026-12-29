import * as THREE from 'three';
import { PhysicsWorld, RAPIER, eulerToQuat } from '../core/PhysicsWorld';
import { INTERACTION_GROUPS } from '../core/physicsConfig';
import type { CompoundInkBall } from '../core/CompoundInkBall';

let cachedSoftSpriteTex: THREE.CanvasTexture | null = null;

export function getSoftGlowSpriteTexture(): THREE.CanvasTexture {
  if (cachedSoftSpriteTex) return cachedSoftSpriteTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.35, 'rgba(255, 246, 224, 0.72)');
  g.addColorStop(0.7, 'rgba(255, 232, 185, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 220, 160, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  cachedSoftSpriteTex = new THREE.CanvasTexture(c);
  cachedSoftSpriteTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSoftSpriteTex;
}

export interface PaperScrapVisual {
  mesh: THREE.Mesh;
  localPos: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  phase: number;
}

export interface WindZoneRuntime {
  id: string;
  kind: 'crosswind' | 'thermal';
  center: THREE.Vector3;
  halfSize: THREE.Vector3;
  force: THREE.Vector3;
  gustPeriod: number;
  particles: THREE.Points;
  mistParticles?: THREE.Points;
  helicalRibbons?: THREE.Group;
  paperScraps: PaperScrapVisual[];
  scrapGroup: THREE.Group;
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
  gantry?: THREE.Object3D;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export interface BellBridgeRuntime {
  id: string;
  bellPivot: THREE.Vector3;
  bellMesh: THREE.Object3D;
  gantry?: THREE.Object3D;
  bellBody: RAPIER.RigidBody;
  bellCollider: RAPIER.Collider;
  bellSwingAngle: number;
  bellSwingVel: number;
  rung: boolean;
  bridgePivot: THREE.Vector3;
  bridgeSize: [number, number, number];
  bridgeDirZ: 1 | -1;
  bridgeGroup: THREE.Group;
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
  group: THREE.Group;
  rippleRing: THREE.Mesh;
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
  private magAuraGroup: THREE.Group;
  private time = 0;

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.scene = scene;
    this.physics = physics;

    // Pulsing Azure Magnetic Flux Halo shown beneath the ink ball when magnetically locked onto Bronze Ruler!
    this.magAuraGroup = new THREE.Group();
    const outerMag = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.62, 28),
      new THREE.MeshBasicMaterial({
        color: 0x56aaff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    outerMag.rotation.x = -Math.PI / 2;
    const innerMag = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 24),
      new THREE.MeshBasicMaterial({
        color: 0xa6dcff,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    innerMag.rotation.x = -Math.PI / 2;
    this.magAuraGroup.add(outerMag, innerMag);
    this.magAuraGroup.visible = false;
    this.scene.add(this.magAuraGroup);
  }

  public addWindZone(
    id: string,
    kind: 'crosswind' | 'thermal',
    center: [number, number, number],
    halfSize: [number, number, number],
    force: [number, number, number],
    gustPeriod = 4.2
  ): void {
    const spriteTex = getSoftGlowSpriteTexture();
    const count = kind === 'thermal' ? 110 : 48;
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
      map: spriteTex,
      color: kind === 'thermal' ? 0xffcb74 : 0xf6eedc,
      size: kind === 'thermal' ? 0.52 : 0.34,
      transparent: true,
      opacity: kind === 'thermal' ? 0.78 : 0.55,
      blending: kind === 'thermal' ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(geo, mat);
    particles.position.set(center[0], center[1], center[2]);
    this.scene.add(particles);

    // Optional soft incense smoke mist puffs for Boshan censer thermal, or 3D tumbling Xuan paper scraps for crosswind!
    let mistParticles: THREE.Points | undefined;
    let helicalRibbons: THREE.Group | undefined;
    const scrapGroup = new THREE.Group();
    scrapGroup.position.set(center[0], center[1], center[2]);
    this.scene.add(scrapGroup);
    const paperScraps: PaperScrapVisual[] = [];

    if (kind === 'thermal') {
      const mCount = 38;
      const mPos = new Float32Array(mCount * 3);
      for (let i = 0; i < mCount; i++) {
        const ang = (i / mCount) * Math.PI * 6;
        const r = 0.35 + (i % 5) * 0.22;
        mPos[i * 3] = Math.cos(ang) * r;
        mPos[i * 3 + 1] = ((i / mCount) * 2 - 1) * halfSize[1];
        mPos[i * 3 + 2] = Math.sin(ang) * r;
      }
      const mGeo = new THREE.BufferGeometry();
      mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
      const mMat = new THREE.PointsMaterial({
        map: spriteTex,
        color: 0xd9e4e0,
        size: 1.35,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      mistParticles = new THREE.Points(mGeo, mMat);
      mistParticles.position.set(center[0], center[1], center[2]);
      this.scene.add(mistParticles);

      // 3D Swirling Golden-Celadon Incense Smoke Ribbons rising from the Boshan Censer!
      helicalRibbons = new THREE.Group();
      helicalRibbons.position.set(center[0], center[1], center[2]);
      for (let strand = 0; strand < 2; strand++) {
        const pts: THREE.Vector3[] = [];
        const steps = 36;
        for (let s = 0; s <= steps; s++) {
          const f = s / steps;
          const y = -halfSize[1] * 0.42 + f * halfSize[1] * 1.32;
          const rad = 0.46 + f * 1.15;
          const ang = f * Math.PI * 4.5 + strand * Math.PI;
          pts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.065, 6, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: strand === 0 ? 0xffcf78 : 0xbce0dc,
          transparent: true,
          opacity: strand === 0 ? 0.22 : 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        helicalRibbons.add(new THREE.Mesh(tubeGeo, tubeMat));
      }
      this.scene.add(helicalRibbons);
    } else {
      // 18 tumbling 3D folded Xuan paper scraps blowing across the suspended brush rails!
      const scrapGeo = new THREE.PlaneGeometry(0.28, 0.18, 2, 1);
      // Slight V-fold crease in middle of paper scrap
      const sp = scrapGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < sp.count; vi++) {
        if (Math.abs(sp.getX(vi)) < 0.02) sp.setZ(vi, 0.04);
      }
      scrapGeo.computeVertexNormals();
      const scrapMat = new THREE.MeshStandardMaterial({
        color: 0xf4ead5,
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      for (let i = 0; i < 18; i++) {
        const m = new THREE.Mesh(scrapGeo, scrapMat);
        const lp = new THREE.Vector3(
          (Math.random() * 2 - 1) * halfSize[0],
          (Math.random() * 2 - 1) * halfSize[1] * 0.7,
          (Math.random() * 2 - 1) * halfSize[2]
        );
        m.position.copy(lp);
        m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        scrapGroup.add(m);
        paperScraps.push({
          mesh: m,
          localPos: lp,
          rotSpeed: new THREE.Vector3(2.5 + Math.random() * 3, 3.2 + Math.random() * 3, 1.8 + Math.random() * 2),
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    this.windZones.push({
      id,
      kind,
      center: new THREE.Vector3(...center),
      halfSize: new THREE.Vector3(...halfSize),
      force: new THREE.Vector3(...force),
      gustPeriod,
      particles,
      mistParticles,
      helicalRibbons,
      paperScraps,
      scrapGroup,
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
    opts: {
      armLength?: number;
      amplitude?: number;
      speed?: number;
      phase?: number;
      axis?: 'z' | 'x';
      gantryMesh?: THREE.Object3D;
    } = {}
  ): void {
    const armLength = opts.armLength ?? 3.5;
    const amplitude = opts.amplitude ?? 0.68;
    const speed = opts.speed ?? 1.85;
    const phase = opts.phase ?? 0;
    const axis = opts.axis ?? 'z';

    if (opts.gantryMesh) {
      opts.gantryMesh.position.set(pivot[0], pivot[1] - 4.52, pivot[2]);
      if (axis === 'x') opts.gantryMesh.rotation.y = Math.PI / 2;
      this.scene.add(opts.gantryMesh);
    }

    mesh.position.set(pivot[0], pivot[1], pivot[2]);
    this.scene.add(mesh);

    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pivot[0], pivot[1] - armLength, pivot[2])
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.65, 0.36, 0.14)
        .setSensor(true)
        .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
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
      gantry: opts.gantryMesh,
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
    xuanMat: THREE.Material,
    silkMat: THREE.Material,
    woodMat: THREE.Material,
    gantryMesh?: THREE.Object3D
  ): void {
    if (gantryMesh) {
      gantryMesh.position.set(bellPivot[0], bellPivot[1] - 4.46, bellPivot[2]);
      gantryMesh.scale.set(0.92, 1.0, 0.92);
      this.scene.add(gantryMesh);
    }

    bellMesh.position.set(bellPivot[0], bellPivot[1], bellPivot[2]);
    this.scene.add(bellMesh);

    const bellBody = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(bellPivot[0], bellPivot[1] - 0.55, bellPivot[2])
    );
    const bellCollider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.ball(0.78)
        .setRestitution(0.6)
        .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      bellBody
    );
    this.physics.registerTag(bellCollider, { kind: 'bronze_bell', mechId: id });

    // Determine whether drawbridge is hinged on far chasm bank (extending +Z toward player so bell is 100% unobstructed!)
    // or near bank (extending -Z).
    const bridgeDirZ: 1 | -1 = bridgePivot[2] < bellPivot[2] ? 1 : -1;
    const halfSpanZ = bridgeDirZ * bridgeSize[2] * 0.5;

    // Crafted Xuan Paper Drawbridge with Celadon Silk Brocade Borders & Rosewood Hinge Roller!
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(bridgePivot[0], bridgePivot[1], bridgePivot[2]);

    const mainGeo = new THREE.BoxGeometry(bridgeSize[0], bridgeSize[1], bridgeSize[2]);
    mainGeo.translate(0, 0, halfSpanZ);
    const mainMesh = new THREE.Mesh(mainGeo, xuanMat);
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    bridgeGroup.add(mainMesh);

    // Left & Right Celadon Silk Brocade Mounting Borders + End Scroll Bar
    const trimW = 0.20;
    for (const sx of [-1, 1]) {
      const tGeo = new THREE.BoxGeometry(trimW, bridgeSize[1] + 0.02, bridgeSize[2]);
      tGeo.translate(sx * (bridgeSize[0] * 0.5 - trimW * 0.5), 0.005, halfSpanZ);
      const tm = new THREE.Mesh(tGeo, silkMat);
      tm.castShadow = true;
      bridgeGroup.add(tm);
    }
    const endRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, bridgeSize[0] + 0.36, 14), woodMat);
    endRoller.rotation.z = Math.PI / 2;
    endRoller.position.set(0, 0, bridgeDirZ * bridgeSize[2]);
    endRoller.castShadow = true;
    bridgeGroup.add(endRoller);

    bridgeGroup.rotation.x = -bridgeDirZ * 1.18;
    this.scene.add(bridgeGroup);

    const bridgeBody = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(bridgePivot[0], bridgePivot[1], bridgePivot[2])
    );
    const bridgeCollider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(bridgeSize[0] * 0.5, bridgeSize[1] * 0.5, bridgeSize[2] * 0.5)
        .setTranslation(0, 0, halfSpanZ)
        .setFriction(0.82)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      bridgeBody
    );
    this.physics.registerTag(bridgeCollider, { kind: 'track', surface: 'bridge' });

    const ringGeo = new THREE.RingGeometry(0.25, 0.45, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf6c965,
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
      gantry: gantryMesh,
      bellBody,
      bellCollider,
      bellSwingAngle: 0,
      bellSwingVel: 0,
      rung: false,
      bridgePivot: new THREE.Vector3(...bridgePivot),
      bridgeSize,
      bridgeDirZ,
      bridgeGroup,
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
    const ease = 1 - Math.pow(1 - bb.bridgeProgress, 3);
    const rx = -bb.bridgeDirZ * (1 - ease) * 1.18;
    bb.bridgeGroup.rotation.x = rx;
    const q = eulerToQuat(rx, 0, 0);
    bb.bridgeBody.setNextKinematicTranslation({
      x: bb.bridgePivot.x,
      y: bb.bridgePivot.y,
      z: bb.bridgePivot.z,
    });
    bb.bridgeBody.setNextKinematicRotation(q);
  }

  public addInkPuddle(id: string, center: [number, number, number], radius: number): void {
    const group = new THREE.Group();
    group.position.set(center[0], center[1], center[2]);

    const inkMat = new THREE.MeshStandardMaterial({
      color: 0x111216,
      roughness: 0.08,
      metalness: 0.18,
    });

    // Organic multi-drop wet calligraphy ink splash cluster!
    const lobes: [number, number, number, number][] = [
      [0, 0, radius * 0.92, radius * 0.84],
      [radius * 0.62, radius * 0.34, radius * 0.38, radius * 0.32],
      [-radius * 0.58, -radius * 0.28, radius * 0.42, radius * 0.34],
      [radius * 0.25, -radius * 0.64, radius * 0.28, radius * 0.26],
      [-radius * 0.78, radius * 0.48, radius * 0.18, radius * 0.18],
    ];
    for (const [lx, lz, rx, rz] of lobes) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.05, 0.028, 20), inkMat);
      m.position.set(lx, 0, lz);
      m.scale.set(rx, 1, rz);
      m.receiveShadow = true;
      group.add(m);
    }

    // Subtle glossy wet ink ripple ring
    const rippleRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.48, radius * 0.56, 24),
      new THREE.MeshBasicMaterial({
        color: 0x8faeb2,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      })
    );
    rippleRing.rotation.x = -Math.PI / 2;
    rippleRing.position.y = 0.018;
    group.add(rippleRing);

    this.scene.add(group);

    this.inkPuddles.push({
      id,
      center: new THREE.Vector3(...center),
      radius,
      group,
      rippleRing,
      cooldown: 0,
    });
  }

  public addLowGate(center: [number, number, number], halfWidth: number, clearanceHeight: number): void {
    const barThick = 0.26;
    const { body } = this.physics.createStaticBox(
      halfWidth,
      barThick * 0.5,
      0.24,
      [center[0], center[1] + clearanceHeight + barThick * 0.5, center[2]],
      [0, 0, 0],
      { friction: 0.4, restitution: 0.35, tag: { kind: 'gate_bar' } }
    );
    this.physics.createStaticBox(0.24, clearanceHeight * 0.65, 0.42, [
      center[0] - halfWidth + 0.18,
      center[1] + clearanceHeight * 0.5,
      center[2],
    ]);
    this.physics.createStaticBox(0.24, clearanceHeight * 0.65, 0.42, [
      center[0] + halfWidth - 0.18,
      center[1] + clearanceHeight * 0.5,
      center[2],
    ]);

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
      const gust =
        wz.kind === 'crosswind' ? 0.65 + 0.45 * Math.sin(this.time * ((2 * Math.PI) / wz.gustPeriod)) : 1.0;

      const posAttr = wz.particles.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let px = posAttr.getX(i);
        let py = posAttr.getY(i);
        let pz = posAttr.getZ(i);
        if (wz.kind === 'thermal') {
          py += dt * (2.5 + (i % 5) * 0.42);
          const ang = this.time * 1.9 + i * 0.35;
          const funnel = 0.65 + 0.35 * ((py + wz.halfSize.y) / (wz.halfSize.y * 2));
          px = wz.basePositions[i * 3] * 0.72 * funnel + Math.cos(ang) * 0.36;
          pz = wz.basePositions[i * 3 + 2] * 0.72 * funnel + Math.sin(ang) * 0.36;
          if (py > wz.halfSize.y) py = -wz.halfSize.y;
        } else {
          px += wz.force.x * 0.42 * gust * dt;
          pz += wz.force.z * 0.42 * gust * dt;
          py = wz.basePositions[i * 3 + 1] + Math.sin(this.time * 4 + i) * 0.16;
          if (px > wz.halfSize.x) px = -wz.halfSize.x;
          if (px < -wz.halfSize.x) px = wz.halfSize.x;
          if (pz > wz.halfSize.z) pz = -wz.halfSize.z;
          if (pz < -wz.halfSize.z) pz = wz.halfSize.z;
        }
        posAttr.setXYZ(i, px, py, pz);
      }
      posAttr.needsUpdate = true;

      if (wz.mistParticles) {
        const mAttr = wz.mistParticles.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < mAttr.count; i++) {
          let my = mAttr.getY(i) + dt * 1.55;
          if (my > wz.halfSize.y) my = -wz.halfSize.y;
          const ang = this.time * 1.15 + i * 0.55;
          const rad = 0.45 + ((my + wz.halfSize.y) / (wz.halfSize.y * 2)) * 1.15;
          mAttr.setXYZ(i, Math.cos(ang) * rad, my, Math.sin(ang) * rad);
        }
        mAttr.needsUpdate = true;
      }

      if (wz.helicalRibbons) {
        wz.helicalRibbons.rotation.y = this.time * 0.95;
      }

      for (const sc of wz.paperScraps) {
        sc.localPos.x += wz.force.x * 0.36 * gust * dt;
        sc.localPos.z += wz.force.z * 0.36 * gust * dt;
        sc.localPos.y += Math.sin(this.time * 3.8 + sc.phase) * 0.45 * dt;
        if (sc.localPos.x > wz.halfSize.x) sc.localPos.x = -wz.halfSize.x;
        if (sc.localPos.x < -wz.halfSize.x) sc.localPos.x = wz.halfSize.x;
        sc.mesh.position.copy(sc.localPos);
        sc.mesh.rotation.x += sc.rotSpeed.x * dt;
        sc.mesh.rotation.y += sc.rotSpeed.y * dt;
        sc.mesh.rotation.z += sc.rotSpeed.z * dt;
      }

      if (
        Math.abs(ballPos.x - wz.center.x) <= wz.halfSize.x &&
        Math.abs(ballPos.y - wz.center.y) <= wz.halfSize.y &&
        Math.abs(ballPos.z - wz.center.z) <= wz.halfSize.z
      ) {
        inWind = true;
        if (wz.kind === 'crosswind') {
          const chargeAnchor = ball.isCharging ? 0.15 : 1.0;
          const resistance = Math.max(0.22, 1.0 - counts.coin * 0.28 + counts.paper * 0.35);
          const fx = wz.force.x * gust * resistance * (4.2 / massFactor) * chargeAnchor;
          const fz = wz.force.z * gust * resistance * (4.2 / massFactor) * chargeAnchor;
          ball.body.applyImpulse({ x: fx * dt, y: 0, z: fz * dt }, true);
          windVec.set(fx, 0, fz);
        } else {
          const buoyancy = ball.getTotalBuoyancy();
          const liftStrength = Math.max(0, 10.0 + buoyancy * 14.5 - counts.coin * 8.0);
          const maxLiftVel = buoyancy >= 2.2 && counts.coin === 0 ? 5.8 : buoyancy >= 1.2 ? 2.4 : 0.4;
          const lv = ball.body.linvel();
          if (lv.y < maxLiftVel) {
            ball.body.applyImpulse({ x: 0, y: liftStrength * dt, z: 0 }, true);
          }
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

    // 2. Magnetic Metal Narrow Tracks
    const magStrength = ball.getMagneticStrength();
    if (magStrength > 0) {
      for (const mz of this.magneticZones) {
        if (
          Math.abs(ballPos.x - mz.center.x) <= mz.halfSize.x &&
          Math.abs(ballPos.y - mz.center.y) <= mz.halfSize.y &&
          Math.abs(ballPos.z - mz.center.z) <= mz.halfSize.z
        ) {
          inMagnetic = true;
          const pullY = -Math.min(36, magStrength) * dt;
          const centerX = (mz.center.x - ballPos.x) * 9.5 * dt;
          ball.body.applyImpulse({ x: centerX, y: pullY, z: 0 }, true);
        }
      }
    }

    // Update Magnetic Flux Halo visibility & pulse under the ink ball
    if (inMagnetic) {
      this.magAuraGroup.visible = true;
      this.magAuraGroup.position.set(ballPos.x, ballPos.y - ball.coreRadius + 0.04, ballPos.z);
      const pulse = 0.92 + Math.sin(this.time * 9.0) * 0.14;
      this.magAuraGroup.scale.set(pulse, 1, pulse);
      this.magAuraGroup.rotation.y = this.time * 2.2;
    } else {
      this.magAuraGroup.visible = false;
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

    // 5. Ink Puddles
    for (const ip of this.inkPuddles) {
      if (ip.cooldown > 0) ip.cooldown -= dt;
      const pulse = 0.85 + 0.35 * ((Math.sin(this.time * 2.8) + 1) * 0.5);
      ip.rippleRing.scale.set(pulse, pulse, 1);
      (ip.rippleRing.material as THREE.MeshBasicMaterial).opacity = 0.38 - (pulse - 0.85) * 0.55;

      const distXZ = Math.hypot(ballPos.x - ip.center.x, ballPos.z - ip.center.z);
      if (ip.cooldown <= 0 && distXZ <= ip.radius + 0.25 && Math.abs(ballPos.y - ip.center.y) < 0.95) {
        if (ball.absorbInk()) {
          ip.cooldown = 3.5;
          callbacks.onPuddleHeal();
        }
      }
    }

    // 6. Cinnabar Jump Pads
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

    // 7. Low Gate Proximity Check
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
    this.scene.remove(this.magAuraGroup);
    for (const wz of this.windZones) {
      this.scene.remove(wz.particles);
      if (wz.mistParticles) this.scene.remove(wz.mistParticles);
      if (wz.helicalRibbons) this.scene.remove(wz.helicalRibbons);
      this.scene.remove(wz.scrapGroup);
    }
    for (const p of this.pendulums) {
      this.scene.remove(p.mesh);
      if (p.gantry) this.scene.remove(p.gantry);
    }
    for (const bb of this.bellBridges) {
      this.scene.remove(bb.bellMesh);
      if (bb.gantry) this.scene.remove(bb.gantry);
      this.scene.remove(bb.bridgeGroup);
      this.scene.remove(bb.shockRing);
    }
    for (const ip of this.inkPuddles) this.scene.remove(ip.group);
    this.windZones = [];
    this.magneticZones = [];
    this.pendulums = [];
    this.bellBridges = [];
    this.inkPuddles = [];
    this.lowGates = [];
    this.bouncePads = [];
  }
}
