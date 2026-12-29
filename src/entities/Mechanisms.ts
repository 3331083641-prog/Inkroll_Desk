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

export interface SweeperRuntime {
  id: string;
  pivot: THREE.Vector3;
  armLength: number;
  armCount: 2 | 4;
  speed: number;
  phase: number;
  axis: 'y' | 'z';
  angle: number;
  visualGroup: THREE.Group;
  pedestalGroup: THREE.Group;
  armBodies: { body: RAPIER.RigidBody; collider: RAPIER.Collider; armAngleOffset: number }[];
  hitCooldown: number;
}

export interface SeesawRuntime {
  id: string;
  pivot: THREE.Vector3;
  size: [number, number, number];
  maxTiltRad: number;
  axis: 'x' | 'z';
  period: number;
  phase: number;
  angle: number;
  angVel: number;
  plankGroup: THREE.Group;
  fulcrumGroup: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  creakCooldown: number;
}

export interface ShuttleRuntime {
  id: string;
  start: THREE.Vector3;
  end: THREE.Vector3;
  size: [number, number, number];
  speed: number;
  pauseSec: number;
  phase: number;
  currentPos: THREE.Vector3;
  prevPos: THREE.Vector3;
  velocity: THREE.Vector3;
  raftGroup: THREE.Group;
  railGroup: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export interface PistonRuntime {
  id: string;
  base: THREE.Vector3;
  size: [number, number, number];
  travelY: number;
  speed: number;
  phase: number;
  mode: 'lift' | 'crusher';
  currentTopY: number;
  prevTopY: number;
  prevPhaseFrac: number;
  pillarGroup: THREE.Group;
  collarGroup: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  hitCooldown: number;
}

export interface MechanismUpdateCallbacks {
  onPuddleHeal: () => void;
  onBouncePad: () => void;
  onSweeperHit?: (impactSpeed: number) => void;
  onSeesawCreak?: () => void;
  onCrusherSlam?: (distToBall: number) => void;
  onCrusherHit?: () => void;
}

export class MechanismSystem {
  public windZones: WindZoneRuntime[] = [];
  public magneticZones: MagneticZoneRuntime[] = [];
  public pendulums: PendulumRuntime[] = [];
  public bellBridges: BellBridgeRuntime[] = [];
  public inkPuddles: InkPuddleRuntime[] = [];
  public lowGates: LowGateRuntime[] = [];
  public bouncePads: BouncePadRuntime[] = [];
  public sweepers: SweeperRuntime[] = [];
  public seesaws: SeesawRuntime[] = [];
  public shuttles: ShuttleRuntime[] = [];
  public pistons: PistonRuntime[] = [];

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

  /**
   * 1. Ballance Rotating Bamboo/Paper Windmill Sweeper (`mech_windmill_sweeper.glb` or procedural fallback)
   * Uses kinematic swept arm colliders + authentic tangential impulse v_tan = omega x r!
   */
  public addSweeper(
    id: string,
    pivot: [number, number, number],
    opts: {
      armLength?: number;
      armCount?: 2 | 4;
      speed?: number;
      phase?: number;
      axis?: 'y' | 'z';
      mesh?: THREE.Object3D | null;
    } = {}
  ): void {
    const armLength = opts.armLength ?? 2.6;
    const armCount: 2 | 4 = opts.armCount === 2 ? 2 : 4;
    const speed = opts.speed ?? 1.15;
    const phase = opts.phase ?? 0;
    const axis: 'y' | 'z' = opts.axis === 'z' ? 'z' : 'y';

    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9b7a42, roughness: 0.34, metalness: 0.84 });
    const rosewoodMat = new THREE.MeshStandardMaterial({ color: 0x432319, roughness: 0.36, metalness: 0.08 });
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x869e6a, roughness: 0.56 });
    const xuanMat = new THREE.MeshStandardMaterial({ color: 0xf5ecd6, roughness: 0.82 });
    const cinnabarMat = new THREE.MeshStandardMaterial({ color: 0xc83e2b, roughness: 0.42 });

    // Static carved rosewood pedestal / mount bracket (never rotates with arms!)
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(pivot[0], pivot[1], pivot[2]);
    if (axis === 'y') {
      const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.42, 8), rosewoodMat);
      basePlinth.position.y = -0.28;
      basePlinth.castShadow = true;
      basePlinth.receiveShadow = true;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.36, 0.14, 8), bronzeMat);
      collar.position.y = -0.06;
      pedestalGroup.add(basePlinth, collar);
    } else {
      // Overhead / side bridge support beam for vertical windmill gate
      const hubPost = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.65, 10), bronzeMat);
      hubPost.rotation.x = Math.PI / 2;
      hubPost.position.z = -0.28;
      pedestalGroup.add(hubPost);
    }
    this.scene.add(pedestalGroup);

    // Rotating Windmill Visual Group (centered at pivot 0,0,0)
    const visualGroup = new THREE.Group();
    visualGroup.position.set(pivot[0], pivot[1], pivot[2]);

    if (opts.mesh && armCount === 4) {
      // Scale GLB (authored at 2.80m per arm = 5.60m span) to match requested armLength
      const s = armLength / 2.8;
      opts.mesh.scale.set(s, 1.0, s);
      if (axis === 'z') {
        // Authoring is horizontal XZ plane; tilt 90 deg around X so arms sweep XY vertical gate plane!
        opts.mesh.rotation.x = Math.PI / 2;
      }
      visualGroup.add(opts.mesh);
    } else {
      // Crisp procedural Song-Ming octagonal bronze hub + 2 or 4 slatted bamboo-Xuan arms tipped in cinnabar
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.36, 8), bronzeMat);
      if (axis === 'z') hub.rotation.x = Math.PI / 2;
      hub.castShadow = true;
      visualGroup.add(hub);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), cinnabarMat);
      if (axis === 'y') finial.position.y = 0.24;
      else finial.position.z = 0.24;
      visualGroup.add(finial);

      const angleStep = (Math.PI * 2) / armCount;
      for (let i = 0; i < armCount; i++) {
        const armHolder = new THREE.Group();
        if (axis === 'y') armHolder.rotation.y = i * angleStep;
        else armHolder.rotation.z = i * angleStep;

        const spar = new THREE.Mesh(new THREE.BoxGeometry(armLength, 0.14, 0.16), bambooMat);
        spar.position.set(armLength * 0.5, 0, 0);
        spar.castShadow = true;
        armHolder.add(spar);

        // Xuan paper lattice vane mounted along spar
        const vane = new THREE.Mesh(new THREE.BoxGeometry(armLength * 0.72, 0.28, 0.045), xuanMat);
        vane.position.set(armLength * 0.52, 0.06, 0.08);
        vane.castShadow = true;
        armHolder.add(vane);

        // Cinnabar warning tip cap showing exact sweep perimeter
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.20), cinnabarMat);
        tip.position.set(armLength - 0.08, 0.02, 0.02);
        tip.castShadow = true;
        armHolder.add(tip);

        visualGroup.add(armHolder);
      }
    }
    this.scene.add(visualGroup);

    // Kinematic swept bar colliders: 1 bar per opposing pair (armCount=2 -> 1 spanning bar, armCount=4 -> 2 orthogonal bars)
    const barCount = armCount === 2 ? 1 : 2;
    const armBodies: SweeperRuntime['armBodies'] = [];
    for (let b = 0; b < barCount; b++) {
      const offset = b * (Math.PI / 2);
      const body = this.physics.world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pivot[0], pivot[1], pivot[2])
      );
      const collider = this.physics.world.createCollider(
        RAPIER.ColliderDesc.roundCuboid(
          Math.max(0.4, armLength - 0.10),
          0.14,
          0.11,
          0.035
        )
          .setFriction(0.25)
          .setRestitution(0.45)
          .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
        body
      );
      this.physics.registerTag(collider, { kind: 'track', surface: 'wood' });
      armBodies.push({ body, collider, armAngleOffset: offset });
    }

    const rt: SweeperRuntime = {
      id,
      pivot: new THREE.Vector3(...pivot),
      armLength,
      armCount,
      speed,
      phase,
      axis,
      angle: phase,
      visualGroup,
      pedestalGroup,
      armBodies,
      hitCooldown: 0,
    };
    this.syncSweeperTransform(rt);
    this.sweepers.push(rt);
  }

  private syncSweeperTransform(sw: SweeperRuntime): void {
    if (sw.axis === 'y') {
      sw.visualGroup.rotation.set(0, sw.angle, 0);
      for (const ab of sw.armBodies) {
        ab.body.setNextKinematicTranslation({ x: sw.pivot.x, y: sw.pivot.y, z: sw.pivot.z });
        ab.body.setNextKinematicRotation(eulerToQuat(0, sw.angle + ab.armAngleOffset, 0));
      }
    } else {
      sw.visualGroup.rotation.set(0, 0, sw.angle);
      for (const ab of sw.armBodies) {
        ab.body.setNextKinematicTranslation({ x: sw.pivot.x, y: sw.pivot.y, z: sw.pivot.z });
        ab.body.setNextKinematicRotation(eulerToQuat(0, 0, sw.angle + ab.armAngleOffset));
      }
    }
  }

  /**
   * 2. Ballance Weight-Reactive Tilting Scholar Balance Seesaw (`mech_seesaw_scale.glb` or procedural fallback)
   * Solves genuine 2nd-order lever torque based on live CompoundInkBall weight offset + massFactor!
   */
  public addSeesaw(
    id: string,
    pivot: [number, number, number],
    size: [number, number, number],
    opts: {
      maxTiltRad?: number;
      axis?: 'x' | 'z';
      period?: number;
      phase?: number;
      mesh?: THREE.Object3D | null;
      plankMat?: THREE.Material;
    } = {}
  ): void {
    const maxTiltRad = opts.maxTiltRad ?? 0.22;
    const axis: 'x' | 'z' = opts.axis === 'z' ? 'z' : 'x';
    const period = opts.period ?? 5.6;
    const phase = opts.phase ?? 0;

    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9b7a42, roughness: 0.32, metalness: 0.85 });
    const rosewoodMat = new THREE.MeshStandardMaterial({ color: 0x432319, roughness: 0.34, metalness: 0.08 });
    const deckMat =
      opts.plankMat ??
      new THREE.MeshStandardMaterial({ color: 0xc29a76, roughness: 0.44, metalness: 0.04 });

    // Static Carved Bronze Cloud-Scroll A-Frame Fulcrum Pedestal (sits cleanly beneath the tilting plank!)
    const fulcrumGroup = new THREE.Group();
    fulcrumGroup.position.set(pivot[0], pivot[1], pivot[2]);
    if (axis === 'z') fulcrumGroup.rotation.y = Math.PI / 2;

    const spanWidth = axis === 'x' ? size[0] : size[2];
    const axle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, spanWidth + 0.56, 12),
      bronzeMat
    );
    axle.rotation.z = Math.PI / 2;
    axle.position.y = -size[1] * 0.5 - 0.04;
    axle.castShadow = true;
    fulcrumGroup.add(axle);

    const dropH = Math.max(1.4, pivot[1] + 8.55);
    for (const sx of [-1, 1]) {
      const sideX = sx * (spanWidth * 0.5 + 0.22);
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.54), bronzeMat);
      cheek.position.set(sideX, -0.32, 0);
      cheek.castShadow = true;
      fulcrumGroup.add(cheek);

      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.26, dropH, 0.32), rosewoodMat);
      pier.position.set(sideX, -0.45 - dropH * 0.5, 0);
      pier.castShadow = true;
      fulcrumGroup.add(pier);
    }
    this.scene.add(fulcrumGroup);

    // Tilting Plank Group (origin at exact fulcrum pivot)
    const plankGroup = new THREE.Group();
    plankGroup.position.set(pivot[0], pivot[1], pivot[2]);

    if (opts.mesh) {
      // GLB authored at [3.00, 0.42, 8.00] with top deck at Y=+0.12 (thickness 0.24)
      const [w, h, l] = size;
      if (axis === 'x') {
        opts.mesh.scale.set(w / 3.0, Math.max(0.75, h / 0.24), l / 8.0);
      } else {
        // Rotate 90 deg around Y so the 8m beam aligns along X axis!
        opts.mesh.rotation.y = Math.PI / 2;
        opts.mesh.scale.set(l / 3.0, Math.max(0.75, h / 0.24), w / 8.0);
      }
      plankGroup.add(opts.mesh);
    } else {
      const [w, h, l] = size;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), deckMat);
      deck.castShadow = true;
      deck.receiveShadow = true;
      plankGroup.add(deck);

      // Decorative brass end caps & subtle side guide curbs
      const isAlongZ = axis === 'x';
      const capW = isAlongZ ? w + 0.06 : 0.22;
      const capL = isAlongZ ? 0.22 : l + 0.06;
      for (const s of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(capW, h + 0.04, capL), bronzeMat);
        if (isAlongZ) cap.position.set(0, 0.01, s * (l * 0.5 - 0.11));
        else cap.position.set(s * (w * 0.5 - 0.11), 0.01, 0);
        plankGroup.add(cap);
      }
    }
    this.scene.add(plankGroup);

    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pivot[0], pivot[1], pivot[2])
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(
        Math.max(0.1, size[0] * 0.5 - 0.025),
        Math.max(0.06, size[1] * 0.5 - 0.02),
        Math.max(0.1, size[2] * 0.5 - 0.025),
        0.02
      )
        .setFriction(0.92)
        .setRestitution(0.08)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: 'wood' });

    const rt: SeesawRuntime = {
      id,
      pivot: new THREE.Vector3(...pivot),
      size,
      maxTiltRad,
      axis,
      period,
      phase,
      angle: 0,
      angVel: 0,
      plankGroup,
      fulcrumGroup,
      body,
      collider,
      creakCooldown: 0,
    };
    this.syncSeesawTransform(rt);
    this.seesaws.push(rt);
  }

  private syncSeesawTransform(ss: SeesawRuntime): void {
    const rx = ss.axis === 'x' ? ss.angle : 0;
    const rz = ss.axis === 'z' ? ss.angle : 0;
    ss.plankGroup.rotation.set(rx, 0, rz);
    ss.body.setNextKinematicTranslation({ x: ss.pivot.x, y: ss.pivot.y, z: ss.pivot.z });
    ss.body.setNextKinematicRotation(eulerToQuat(rx, 0, rz));
  }

  /**
   * 3. Ballance Reciprocating Celadon-Inlaid Xuan Ferry Shuttle Raft (`mech_shuttle_raft.glb` or fallback)
   * Smooth cubic ease-in-out motion with dock pauses + true platform velocity friction carry!
   */
  public addShuttle(
    id: string,
    start: [number, number, number],
    end: [number, number, number],
    size: [number, number, number],
    opts: {
      speed?: number;
      pauseSec?: number;
      phase?: number;
      mesh?: THREE.Object3D | null;
      xuanMat?: THREE.Material;
    } = {}
  ): void {
    const speed = Math.max(0.4, opts.speed ?? 2.6);
    const pauseSec = Math.max(0, opts.pauseSec ?? 1.5);
    const phase = opts.phase ?? 0;

    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9e7d43, roughness: 0.34, metalness: 0.82 });
    const rosewoodMat = new THREE.MeshStandardMaterial({ color: 0x452419, roughness: 0.36 });
    const celadonMat = new THREE.MeshStandardMaterial({ color: 0x8fb2b6, roughness: 0.35, metalness: 0.08 });
    const xuanMat =
      opts.xuanMat ?? new THREE.MeshStandardMaterial({ color: 0xf7efd9, roughness: 0.82 });

    // Subtle brass guide cable / timber rails spanning start <-> end below the ferry deck so path is immediately legible!
    const railGroup = new THREE.Group();
    const sVec = new THREE.Vector3(...start);
    const eVec = new THREE.Vector3(...end);
    const spanVec = eVec.clone().sub(sVec);
    const spanLen = Math.max(0.5, spanVec.length());
    const midPt = sVec.clone().add(eVec).multiplyScalar(0.5);
    const dirNorm = spanVec.clone().normalize();
    const perpXZ = new THREE.Vector3(-dirNorm.z, 0, dirNorm.x).normalize();

    for (const side of [-0.75, 0.75]) {
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, spanLen + 1.4, 8),
        bronzeMat
      );
      cable.position.copy(midPt).addScaledVector(perpXZ, side);
      cable.position.y -= size[1] + 0.14;
      cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirNorm);
      railGroup.add(cable);
    }
    this.scene.add(railGroup);

    // Moving Ferry Raft Visual Group (position represents top walkable deck center!)
    const raftGroup = new THREE.Group();
    raftGroup.position.copy(sVec);

    if (opts.mesh) {
      // GLB authored at [3.40, 0.88, 3.60] with flat walkable deck at Y = 0.0
      opts.mesh.scale.set(size[0] / 3.4, 1.0, size[2] / 3.6);
      raftGroup.add(opts.mesh);
    } else {
      const [w, h, l] = size;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), rosewoodMat);
      hull.position.y = -h * 0.5;
      hull.castShadow = true;
      hull.receiveShadow = true;
      raftGroup.add(hull);

      const celadonRim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.18, 0.05, l - 0.18), celadonMat);
      celadonRim.position.y = -0.01;
      raftGroup.add(celadonRim);

      const xuanDeck = new THREE.Mesh(new THREE.BoxGeometry(w - 0.62, 0.055, l - 0.62), xuanMat);
      xuanDeck.position.y = -0.004;
      xuanDeck.receiveShadow = true;
      raftGroup.add(xuanDeck);

      const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.42, 6), bronzeMat);
          post.position.set(sx * (w * 0.5 - 0.16), 0.21, sz * (l * 0.5 - 0.16));
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), lanternGlowMat);
          lamp.position.set(sx * (w * 0.5 - 0.16), 0.44, sz * (l * 0.5 - 0.16));
          raftGroup.add(post, lamp);
        }
      }
    }
    this.scene.add(raftGroup);

    // Collider positioned with top face strictly aligned to currentPos.y!
    const halfH = size[1] * 0.5;
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(sVec.x, sVec.y - halfH, sVec.z)
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(
        Math.max(0.2, size[0] * 0.5 - 0.025),
        Math.max(0.06, halfH - 0.02),
        Math.max(0.2, size[2] * 0.5 - 0.025),
        0.02
      )
        .setFriction(0.95)
        .setRestitution(0.06)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: 'paper' });

    const rt: ShuttleRuntime = {
      id,
      start: sVec,
      end: eVec,
      size,
      speed,
      pauseSec,
      phase,
      currentPos: sVec.clone(),
      prevPos: sVec.clone(),
      velocity: new THREE.Vector3(),
      raftGroup,
      railGroup,
      body,
      collider,
    };
    this.shuttles.push(rt);
  }

  /**
   * 4. Ballance Rhythmic Carved White-Jade Seal Pillar (`mech_seal_piston.glb` or procedural fallback)
   * Supports both `mode: 'lift'` (vertical elevator with dock pauses) and `mode: 'crusher'` (rhythmic overhead stamp)!
   */
  public addPiston(
    id: string,
    base: [number, number, number],
    size: [number, number, number],
    travelY: number,
    opts: {
      speed?: number;
      phase?: number;
      mode?: 'lift' | 'crusher';
      mesh?: THREE.Object3D | null;
    } = {}
  ): void {
    const speed = Math.max(0.3, opts.speed ?? 1.2);
    const phase = opts.phase ?? 0;
    const mode: 'lift' | 'crusher' = opts.mode === 'crusher' ? 'crusher' : 'lift';

    const jadeMat = new THREE.MeshStandardMaterial({ color: 0xeae5d5, roughness: 0.28, metalness: 0.06 });
    const cinnabarMat = new THREE.MeshStandardMaterial({ color: 0xb83526, roughness: 0.42, metalness: 0.08 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9b7a42, roughness: 0.34, metalness: 0.85 });

    const visualH = mode === 'lift' ? 3.2 : Math.max(1.4, size[1]);

    // Static guide collar framing the seal piston shaft
    const collarGroup = new THREE.Group();
    if (mode === 'lift') {
      collarGroup.position.set(base[0], base[1] - 0.12, base[2]);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(size[0] + 0.36, 0.24, size[2] + 0.36),
        bronzeMat
      );
      collarGroup.add(rim);
    } else {
      // Overhead vermilion mechanical frame collar above the crusher stroke
      collarGroup.position.set(base[0], base[1] + travelY + visualH * 0.55, base[2]);
      const capFrame = new THREE.Mesh(
        new THREE.BoxGeometry(size[0] + 0.42, 0.34, size[2] + 0.42),
        cinnabarMat
      );
      capFrame.castShadow = true;
      collarGroup.add(capFrame);
    }
    this.scene.add(collarGroup);

    // Moving Jade-Seal Pillar Visual Group (centered on pillar center)
    const pillarGroup = new THREE.Group();
    if (opts.mesh) {
      // GLB authored at [2.80, 3.20, 2.80] centered at (0,0,0) with flat top at Y=+1.60
      opts.mesh.scale.set(size[0] / 2.8, visualH / 3.2, size[2] / 2.8);
      pillarGroup.add(opts.mesh);
    } else {
      const colMesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], visualH, size[2]), jadeMat);
      colMesh.castShadow = true;
      colMesh.receiveShadow = true;
      pillarGroup.add(colMesh);

      const band = new THREE.Mesh(
        new THREE.BoxGeometry(size[0] + 0.08, 0.24, size[2] + 0.08),
        cinnabarMat
      );
      band.position.y = mode === 'lift' ? visualH * 0.5 - 0.16 : -visualH * 0.5 + 0.16;
      pillarGroup.add(band);

      const bronzeTrim = new THREE.Mesh(
        new THREE.BoxGeometry(size[0] + 0.12, 0.10, size[2] + 0.12),
        bronzeMat
      );
      bronzeTrim.position.y = mode === 'lift' ? visualH * 0.5 - 0.05 : -visualH * 0.5 + 0.05;
      pillarGroup.add(bronzeTrim);
    }
    this.scene.add(pillarGroup);

    const colliderH = mode === 'lift' ? Math.max(0.36, size[1]) : visualH;
    const initCenterY = mode === 'lift' ? base[1] - colliderH * 0.5 : base[1] + colliderH * 0.5;
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(base[0], initCenterY, base[2])
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(
        Math.max(0.2, size[0] * 0.5 - 0.03),
        Math.max(0.12, colliderH * 0.5 - 0.025),
        Math.max(0.2, size[2] * 0.5 - 0.03),
        0.025
      )
        .setFriction(mode === 'lift' ? 0.94 : 0.35)
        .setRestitution(mode === 'lift' ? 0.06 : 0.30)
        .setCollisionGroups(mode === 'lift' ? INTERACTION_GROUPS.WORLD : INTERACTION_GROUPS.MECHANISM)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: 'stone' });

    const rt: PistonRuntime = {
      id,
      base: new THREE.Vector3(...base),
      size,
      travelY,
      speed,
      phase,
      mode,
      currentTopY: base[1],
      prevTopY: base[1],
      prevPhaseFrac: 0,
      pillarGroup,
      collarGroup,
      body,
      collider,
      hitCooldown: 0,
    };
    this.syncPistonTransform(rt, 0);
    this.pistons.push(rt);
  }

  private syncPistonTransform(pt: PistonRuntime, frac: number): void {
    if (pt.mode === 'lift') {
      const topY = pt.base.y + pt.travelY * frac;
      pt.prevTopY = pt.currentTopY;
      pt.currentTopY = topY;
      const visualH = 3.2;
      const colH = Math.max(0.36, pt.size[1]);
      pt.pillarGroup.position.set(pt.base.x, topY - visualH * 0.5, pt.base.z);
      pt.body.setNextKinematicTranslation({ x: pt.base.x, y: topY - colH * 0.5, z: pt.base.z });
    } else {
      // Crusher: base.y is lowest bottom-face Y (0.04~0.08m above deck); raises to base.y + travelY
      const bottomY = pt.base.y + pt.travelY * frac;
      pt.prevTopY = pt.currentTopY;
      pt.currentTopY = bottomY;
      const visualH = Math.max(1.4, pt.size[1]);
      const centerY = bottomY + visualH * 0.5;
      pt.pillarGroup.position.set(pt.base.x, centerY, pt.base.z);
      pt.body.setNextKinematicTranslation({ x: pt.base.x, y: centerY, z: pt.base.z });
    }
  }

  public update(
    dt: number,
    ball: CompoundInkBall,
    callbacks: MechanismUpdateCallbacks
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

    // 8. Rotating Bamboo/Xuan Windmill Sweepers — authentic tangential impulse v_tan = omega x r!
    for (const sw of this.sweepers) {
      sw.angle += sw.speed * dt;
      this.syncSweeperTransform(sw);
      if (sw.hitCooldown > 0) sw.hitCooldown -= dt;

      if (sw.hitCooldown <= 0) {
        const dx = ballPos.x - sw.pivot.x;
        const dy = ballPos.y - sw.pivot.y;
        const dz = ballPos.z - sw.pivot.z;
        const hitRadius = ball.coreRadius + 0.16;

        let closestDist = Infinity;
        let radialDist = 0;
        let tangX = 0;
        let tangY = 0;
        let tangZ = 0;

        if (sw.axis === 'y' && Math.abs(dy) < ball.coreRadius + 0.34) {
          const rXZ = Math.hypot(dx, dz);
          if (rXZ > 0.25 && rXZ <= sw.armLength + ball.coreRadius * 0.8) {
            const angleStep = (Math.PI * 2) / sw.armCount;
            for (let i = 0; i < sw.armCount; i++) {
              const a = sw.angle + i * angleStep;
              // Local +X arm rotates by Y angle a -> world dir (cos(a), 0, -sin(a))
              const ax = Math.cos(a);
              const az = -Math.sin(a);
              const proj = dx * ax + dz * az;
              if (proj >= 0.1 && proj <= sw.armLength + 0.15) {
                const perp = Math.abs(dx * -az + dz * ax);
                if (perp < closestDist) {
                  closestDist = perp;
                  radialDist = proj;
                  // Derivative of (cos(a), 0, -sin(a)) wrt a is (-sin(a), 0, -cos(a)) * sign(speed)
                  const sgn = sw.speed >= 0 ? 1 : -1;
                  tangX = -Math.sin(a) * sgn;
                  tangY = 0.18;
                  tangZ = -Math.cos(a) * sgn;
                }
              }
            }
          }
        } else if (sw.axis === 'z' && Math.abs(dz) < ball.coreRadius + 0.34) {
          const rXY = Math.hypot(dx, dy);
          if (rXY > 0.25 && rXY <= sw.armLength + ball.coreRadius * 0.8) {
            const angleStep = (Math.PI * 2) / sw.armCount;
            for (let i = 0; i < sw.armCount; i++) {
              const a = sw.angle + i * angleStep;
              // Local +X arm rotates by Z angle a -> world dir (cos(a), sin(a), 0)
              const ax = Math.cos(a);
              const ay = Math.sin(a);
              const proj = dx * ax + dy * ay;
              if (proj >= 0.1 && proj <= sw.armLength + 0.15) {
                const perp = Math.abs(dx * -ay + dy * ax);
                if (perp < closestDist) {
                  closestDist = perp;
                  radialDist = proj;
                  const sgn = sw.speed >= 0 ? 1 : -1;
                  tangX = -Math.sin(a) * sgn;
                  tangY = Math.max(0.15, Math.cos(a) * sgn);
                  tangZ = 0;
                }
              }
            }
          }
        }

        if (closestDist <= hitRadius) {
          const tangSpeed = Math.max(2.6, Math.abs(sw.speed) * Math.max(0.9, radialDist));
          // Authentic momentum transfer scaled gently by inverse massFactor (heavy coins resist sweepers better!)
          const resist = Math.max(0.55, Math.min(1.15, 4.4 / massFactor));
          const impulseMag = Math.min(26.0, tangSpeed * 5.2 * resist);
          ball.body.applyImpulse(
            { x: tangX * impulseMag, y: Math.max(1.2, tangY * impulseMag * 0.45), z: tangZ * impulseMag },
            true
          );
          ball.triggerSquash(-2.6);
          sw.hitCooldown = 0.42;
          callbacks.onSweeperHit?.(tangSpeed);
        }
      }
    }

    // 9. Weight-Reactive Tilting Scholar Balance Seesaws (2nd-order lever dynamics!)
    for (const ss of this.seesaws) {
      if (ss.creakCooldown > 0) ss.creakCooldown -= dt;
      const halfSpan = (ss.axis === 'x' ? ss.size[2] : ss.size[0]) * 0.5;
      const halfCross = (ss.axis === 'x' ? ss.size[0] : ss.size[2]) * 0.5;

      const relX = ballPos.x - ss.pivot.x;
      const relZ = ballPos.z - ss.pivot.z;
      const relY = ballPos.y - ss.pivot.y;

      const leverCoord = ss.axis === 'x' ? relZ : relX;
      const crossCoord = ss.axis === 'x' ? relX : relZ;

      const onPlank =
        Math.abs(leverCoord) <= halfSpan + 0.35 &&
        Math.abs(crossCoord) <= halfCross + 0.35 &&
        relY >= -0.45 &&
        relY <= ball.coreRadius + 0.95;

      // Subtle living breeze baseline oscillation (±0.025 rad) + real gravitational lever torque from ball's offset!
      const breezeTarget = Math.sin((this.time * Math.PI * 2) / ss.period + ss.phase) * 0.028;
      let leverTorque = 0;
      if (onPlank) {
        const normLever = THREE.MathUtils.clamp(leverCoord / halfSpan, -1, 1);
        // For axis='x': +Z end drops when rotation.x > 0 (since y' = -z*sin(rx)), so +leverZ -> +angAcc!
        // For axis='z': +X end drops when rotation.z < 0 (since y' = +x*sin(rz)), so +leverX -> -angAcc!
        const dirSign = ss.axis === 'x' ? 1 : -1;
        const weightGain = THREE.MathUtils.clamp(massFactor / 4.2, 0.85, 2.2);
        leverTorque = dirSign * normLever * weightGain * 1.95;
      }

      const kSpring = 4.2;
      const kDamp = 3.1;
      const angAcc = leverTorque - kSpring * (ss.angle - breezeTarget) - kDamp * ss.angVel;
      const prevSign = Math.sign(ss.angle);
      ss.angVel += angAcc * dt;
      ss.angle += ss.angVel * dt;

      if (ss.angle > ss.maxTiltRad) {
        ss.angle = ss.maxTiltRad;
        if (ss.angVel > 0) ss.angVel *= -0.18;
      } else if (ss.angle < -ss.maxTiltRad) {
        ss.angle = -ss.maxTiltRad;
        if (ss.angVel < 0) ss.angVel *= -0.18;
      }

      // Authentic timber fulcrum creak SFX when ball actively tips the seesaw across center!
      if (onPlank && ss.creakCooldown <= 0 && (Math.abs(ss.angVel) > 0.24 || (prevSign !== 0 && prevSign !== Math.sign(ss.angle)))) {
        ss.creakCooldown = 0.85;
        callbacks.onSeesawCreak?.();
      }

      this.syncSeesawTransform(ss);
    }

    // 10. Reciprocating Xuan-Paper Ferry Shuttles (ease-in-out dock pauses + real friction velocity carry!)
    for (const sh of this.shuttles) {
      sh.prevPos.copy(sh.currentPos);
      const dist = Math.max(0.1, sh.start.distanceTo(sh.end));
      const travelSec = dist / sh.speed;
      const cycleSec = 2 * (travelSec + sh.pauseSec);
      const tMod = (((this.time + sh.phase) % cycleSec) + cycleSec) % cycleSec;

      let u = 0;
      if (tMod < sh.pauseSec) {
        u = 0;
      } else if (tMod < sh.pauseSec + travelSec) {
        const p = (tMod - sh.pauseSec) / travelSec;
        u = p * p * (3 - 2 * p); // smoothstep ease-in-out
      } else if (tMod < 2 * sh.pauseSec + travelSec) {
        u = 1;
      } else {
        const p = (tMod - 2 * sh.pauseSec - travelSec) / travelSec;
        u = 1 - p * p * (3 - 2 * p);
      }

      sh.currentPos.lerpVectors(sh.start, sh.end, u);
      if (dt > 1e-4) {
        sh.velocity.copy(sh.currentPos).sub(sh.prevPos).divideScalar(dt);
      } else {
        sh.velocity.set(0, 0, 0);
      }

      sh.raftGroup.position.copy(sh.currentPos);
      sh.body.setNextKinematicTranslation({
        x: sh.currentPos.x,
        y: sh.currentPos.y - sh.size[1] * 0.5,
        z: sh.currentPos.z,
      });

      // Friction carry: when ball rests on the ferry deck, smoothly couple its XZ position & platform velocity!
      const dx = ballPos.x - sh.currentPos.x;
      const dz = ballPos.z - sh.currentPos.z;
      const dy = ballPos.y - sh.currentPos.y;
      const onDeck =
        Math.abs(dx) <= sh.size[0] * 0.5 + 0.15 &&
        Math.abs(dz) <= sh.size[2] * 0.5 + 0.15 &&
        dy >= -0.15 &&
        dy <= ball.coreRadius + 0.52;

      if (onDeck && sh.velocity.lengthSq() > 0.002) {
        const deltaX = sh.currentPos.x - sh.prevPos.x;
        const deltaZ = sh.currentPos.z - sh.prevPos.z;
        const tr = ball.body.translation();
        // Carry ball cleanly along moving raft (92% static friction grip so slight authentic inertia remains!)
        ball.body.setTranslation(
          { x: tr.x + deltaX * 0.92, y: Math.max(tr.y, sh.currentPos.y + ball.coreRadius - 0.04), z: tr.z + deltaZ * 0.92 },
          true
        );
      }
    }

    // 11. Rhythmic Carved White-Jade Seal Pistons (Vertical Elevators & Rhythmic Crushers!)
    for (const pt of this.pistons) {
      if (pt.hitCooldown > 0) pt.hitCooldown -= dt;

      if (pt.mode === 'lift') {
        // Smooth hold-at-bottom (1.0s) -> rise -> hold-at-top (1.0s) -> descend cycle
        const travelSec = Math.max(1.2, Math.abs(pt.travelY) / Math.max(0.5, pt.speed));
        const pauseSec = 1.05;
        const cycleSec = 2 * (travelSec + pauseSec);
        const tMod = (((this.time + pt.phase) % cycleSec) + cycleSec) % cycleSec;

        let frac = 0;
        if (tMod < pauseSec) {
          frac = 0;
        } else if (tMod < pauseSec + travelSec) {
          const p = (tMod - pauseSec) / travelSec;
          frac = p * p * (3 - 2 * p);
        } else if (tMod < 2 * pauseSec + travelSec) {
          frac = 1;
        } else {
          const p = (tMod - 2 * pauseSec - travelSec) / travelSec;
          frac = 1 - p * p * (3 - 2 * p);
        }

        const prevTopY = pt.currentTopY;
        this.syncPistonTransform(pt, frac);
        const dyLift = pt.currentTopY - prevTopY;

        // Gentle vertical riding support so ink ball rises smoothly without jittering through the jade top!
        const onTop =
          Math.abs(ballPos.x - pt.base.x) <= pt.size[0] * 0.5 + 0.15 &&
          Math.abs(ballPos.z - pt.base.z) <= pt.size[2] * 0.5 + 0.15 &&
          ballPos.y >= pt.currentTopY - 0.35 &&
          ballPos.y <= pt.currentTopY + ball.coreRadius + 0.45;
        if (onTop && Math.abs(dyLift) > 1e-4) {
          const tr = ball.body.translation();
          const minY = pt.currentTopY + ball.coreRadius + 0.01;
          ball.body.setTranslation(
            { x: tr.x, y: dyLift > 0 ? Math.max(tr.y + dyLift, minY) : tr.y + dyLift * 0.85, z: tr.z },
            true
          );
        }
      } else {
        // Crusher mode: snappy drop -> brief floor dwell -> steady hydraulic lift -> top telegraph pause
        const period = Math.max(1.8, (Math.PI * 2) / Math.max(0.4, pt.speed));
        const normT = ((((this.time / period) + pt.phase / (Math.PI * 2)) % 1) + 1) % 1;
        let frac: number;
        if (normT < 0.30) {
          // Suspended high telegraph pause
          frac = 1.0;
        } else if (normT < 0.48) {
          // Accelerating seal stamp slam!
          const p = (normT - 0.30) / 0.18;
          frac = 1.0 - p * p;
        } else if (normT < 0.64) {
          // Rested on desk
          frac = 0.0;
        } else {
          // Smooth rise back up
          const p = (normT - 0.64) / 0.36;
          frac = p * p * (3 - 2 * p);
        }

        // Detect impact bottoming-out edge for tactile desk thud shake!
        if (pt.prevPhaseFrac > 0.04 && frac <= 0.04) {
          const distToBall = Math.hypot(ballPos.x - pt.base.x, ballPos.z - pt.base.z);
          if (distToBall < 14.0) {
            callbacks.onCrusherSlam?.(distToBall);
          }
        }
        pt.prevPhaseFrac = frac;
        this.syncPistonTransform(pt, frac);

        // Safe knock-aside instead of clipping ball through floor when caught beneath descending jade seal!
        const bottomY = pt.currentTopY;
        const underFootprint =
          Math.abs(ballPos.x - pt.base.x) < pt.size[0] * 0.5 + ball.coreRadius * 0.72 &&
          Math.abs(ballPos.z - pt.base.z) < pt.size[2] * 0.5 + ball.coreRadius * 0.72;
        if (underFootprint && bottomY < ballPos.y + ball.coreRadius * 0.85 && pt.hitCooldown <= 0) {
          const dx = ballPos.x - pt.base.x;
          const dz = ballPos.z - pt.base.z;
          const len = Math.hypot(dx, dz);
          const pushX = len > 0.05 ? dx / len : 1.0;
          const pushZ = len > 0.05 ? dz / len : 0.0;
          ball.body.applyImpulse({ x: pushX * 16.5, y: 4.5, z: pushZ * 16.5 }, true);
          ball.triggerSquash(-3.2);
          pt.hitCooldown = 0.55;
          callbacks.onCrusherHit?.();
        }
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
    for (const sw of this.sweepers) {
      this.scene.remove(sw.visualGroup);
      this.scene.remove(sw.pedestalGroup);
    }
    for (const ss of this.seesaws) {
      this.scene.remove(ss.plankGroup);
      this.scene.remove(ss.fulcrumGroup);
    }
    for (const sh of this.shuttles) {
      this.scene.remove(sh.raftGroup);
      this.scene.remove(sh.railGroup);
    }
    for (const pt of this.pistons) {
      this.scene.remove(pt.pillarGroup);
      this.scene.remove(pt.collarGroup);
    }
    this.windZones = [];
    this.magneticZones = [];
    this.pendulums = [];
    this.bellBridges = [];
    this.inkPuddles = [];
    this.lowGates = [];
    this.bouncePads = [];
    this.sweepers = [];
    this.seesaws = [];
    this.shuttles = [];
    this.pistons = [];
  }
}
