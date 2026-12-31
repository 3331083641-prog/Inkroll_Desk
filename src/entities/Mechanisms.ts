import * as THREE from 'three';
import { PhysicsWorld, RAPIER, eulerToQuat } from '../core/PhysicsWorld';
import { INTERACTION_GROUPS } from '../core/physicsConfig';
import type { CompoundInkBall } from '../core/CompoundInkBall';
import type {
  BumperStyle,
  ConveyorStyle,
  CrumbleTileStyle,
  PushWallStyle,
  SequenceLockNodeSpec,
  SurfaceZoneKind,
  TiltingBridgeStyle,
  VortexPolarity,
} from '../levels/schema';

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
  baseForce: THREE.Vector3;
  gustPeriod: number;
  disabled: boolean;
  reversed: boolean;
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

export interface BellNodeRuntime {
  mechId: string;
  pivot: THREE.Vector3;
  mesh: THREE.Object3D;
  gantry?: THREE.Object3D;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  swingAngle: number;
  swingVel: number;
  rung: boolean;
  shockRing: THREE.Mesh;
  shockAge: number;
}

export interface BellRingResult {
  matched: boolean;
  bridgeId: string;
  firstBellRing: boolean;
  rungCount: number;
  totalCount: number;
  bridgeJustUnlocked: boolean;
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
  bells: BellNodeRuntime[];
  rung: boolean;
  bridgePivot: THREE.Vector3;
  bridgeSize: [number, number, number];
  bridgeDirZ: 1 | -1;
  bridgeAxis: 'z' | 'x';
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
  inkRefillCooldown: number;
}

export interface LowGateRuntime {
  center: THREE.Vector3;
  halfWidth: number;
  clearanceHeight: number;
  barBody: RAPIER.RigidBody;
  leftPostBody: RAPIER.RigidBody;
  rightPostBody: RAPIER.RigidBody;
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
  paused: boolean;
  currentFrac: number;
  currentTopY: number;
  prevTopY: number;
  prevPhaseFrac: number;
  pillarGroup: THREE.Group;
  collarGroup: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  hitCooldown: number;
}

export interface LinkedActuatorRuntime {
  kind: 'gate' | 'bridge' | 'lift';
  targetPos: THREE.Vector3;
  targetSize: [number, number, number];
  targetRot: [number, number, number];
  liftTravelY: number;
  meshGroup: THREE.Group;
  ghostGroup?: THREE.Group;
  frameGroup?: THREE.Group;
  emblemMat?: THREE.MeshStandardMaterial;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  progress: number; // 0 = closed/retracted/rest, 1 = open/deployed/raised
  currentTopY: number;
  prevTopY: number;
  liftPhase: number;
}

export interface PressurePlateRuntime {
  id: string;
  position: THREE.Vector3;
  radius: number;
  requiredMass: number;
  latch: boolean;
  timedSec?: number;
  targetType: 'gate' | 'bridge' | 'lift';
  hint?: string;
  baseGroup: THREE.Group;
  plateGroup: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  extraGlowMats: THREE.MeshStandardMaterial[];
  actuator: LinkedActuatorRuntime;
  depressProgress: number;
  active: boolean;
  latched: boolean;
  timerRemaining: number;
  tooLightCooldown: number;
  countdownTickAccum: number;
}

export interface PuzzleBlockRuntime {
  id: string;
  spawn: THREE.Vector3;
  size: number;
  socketPos: THREE.Vector3;
  socketRadius: number;
  targetType: 'gate' | 'bridge' | 'none';
  hint?: string;
  fallY: number;
  dropTimer: number;
  meshGroup: THREE.Group;
  socketGroup: THREE.Group;
  socketRingMat: THREE.MeshStandardMaterial;
  shockRing: THREE.Mesh;
  shockAge: number;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  locked: boolean;
  lockLerp: number;
  lockStartPos: THREE.Vector3;
  actuator?: LinkedActuatorRuntime;
}

export interface TurntableRuntime {
  id: string;
  center: THREE.Vector3;
  radius: number;
  height: number;
  speed: number;
  clockwise: boolean;
  angle: number;
  discGroup: THREE.Group;
  pedestalGroup: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export type SwitchActionType =
  | 'reverse_wind'
  | 'disable_wind'
  | 'pause_piston'
  | 'open_gate'
  | 'extend_bridge'
  | 'reverse_conveyor';

export interface ConveyorBeltRuntime {
  id: string;
  position: THREE.Vector3;
  size: [number, number, number];
  rotation: [number, number, number];
  velocity: THREE.Vector3;
  baseVelocity: THREE.Vector3;
  reversibleBySwitch: boolean;
  reversed: boolean;
  style: ConveyorStyle;
  group: THREE.Group;
  stripeTex: THREE.CanvasTexture;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export interface CrumbleTileRuntime {
  id: string;
  position: THREE.Vector3;
  size: [number, number, number];
  rotation: [number, number, number];
  delaySec: number;
  respawnSec: number;
  style: CrumbleTileStyle;
  state: 'solid' | 'shaking' | 'fallen';
  stateTimer: number;
  group: THREE.Group;
  deckMat: THREE.MeshPhysicalMaterial;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export interface BumperRuntime {
  id: string;
  position: THREE.Vector3;
  radius: number;
  height: number;
  impulse: number;
  style: BumperStyle;
  group: THREE.Group;
  glowMat: THREE.MeshPhysicalMaterial;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  pulseTimer: number;
  hitCooldown: number;
}

export interface PortalPairRuntime {
  id: string;
  entryPos: THREE.Vector3;
  exitPos: THREE.Vector3;
  radius: number;
  exitDir: THREE.Vector3;
  exitSpeed: number;
  bidirectional: boolean;
  colorHex: string;
  hint?: string;
  entryGroup: THREE.Group;
  exitGroup: THREE.Group;
  entryRing: THREE.Mesh;
  exitRing: THREE.Mesh;
  cooldown: number;
}

export interface SequenceLockNodeRuntime {
  id: string;
  position: THREE.Vector3;
  label: string;
  baseColor: number;
  group: THREE.Group;
  ringMat: THREE.MeshPhysicalMaterial;
  beaconMesh: THREE.Mesh;
  lit: boolean;
}

export interface SequenceLockRuntime {
  id: string;
  nodes: SequenceLockNodeRuntime[];
  triggerRadius: number;
  targetType: 'gate' | 'bridge';
  hint?: string;
  nextIndex: number;
  solved: boolean;
  errorFlashTimer: number;
  nodeCooldown: number;
  lastWrongNodeIdx: number;
  actuator: LinkedActuatorRuntime;
}

export interface SurfaceZoneRuntime {
  id: string;
  kind: SurfaceZoneKind;
  center: THREE.Vector3;
  halfSize: THREE.Vector3;
  direction: THREE.Vector3;
  strength: number;
  label: string;
  group: THREE.Group;
  overlayTex?: THREE.CanvasTexture;
  particles?: THREE.Points;
}

export interface TiltingBridgeRuntime {
  id: string;
  pivot: THREE.Vector3;
  size: [number, number, number];
  axis: 'x' | 'z';
  maxAngle: number;
  speed: number;
  phase: number;
  style: TiltingBridgeStyle;
  angle: number;
  deckGroup: THREE.Group;
  supportGroup: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export interface PushWallRuntime {
  id: string;
  basePos: THREE.Vector3;
  size: [number, number, number];
  axis: 'x' | 'z';
  travel: number;
  speed: number;
  phase: number;
  style: PushWallStyle;
  currentPos: THREE.Vector3;
  prevPos: THREE.Vector3;
  wallGroup: THREE.Group;
  railGroup: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  hitCooldown: number;
}

export interface VortexWellRuntime {
  id: string;
  center: THREE.Vector3;
  radius: number;
  strength: number;
  polarity: VortexPolarity;
  affectsOnlyMagnetic: boolean;
  group: THREE.Group;
  swirlGroup: THREE.Group;
  ringMat: THREE.MeshPhysicalMaterial;
}

export interface CounterweightPairRuntime {
  id: string;
  platformA: THREE.Vector3;
  platformB: THREE.Vector3;
  sizeA: [number, number, number];
  sizeB: [number, number, number];
  travelY: number;
  requiredDeltaMass: number;
  latchOnBlock: boolean;
  hint?: string;
  progress: number; // 0 = rest, 1 = A down by travelY & B up by travelY
  latched: boolean;
  active: boolean;
  currentTopA: number;
  currentTopB: number;
  archGroup: THREE.Group;
  groupA: THREE.Group;
  groupB: THREE.Group;
  ropeA: THREE.Mesh;
  ropeB: THREE.Mesh;
  glowMatA: THREE.MeshPhysicalMaterial;
  glowMatB: THREE.MeshPhysicalMaterial;
  bodyA: RAPIER.RigidBody;
  colliderA: RAPIER.Collider;
  bodyB: RAPIER.RigidBody;
  colliderB: RAPIER.Collider;
}

export interface SwitchRuntime {
  id: string;
  position: THREE.Vector3;
  triggerBy: 'any' | 'projectile' | 'bump';
  action: SwitchActionType;
  targetIds: string[];
  durationSec?: number;
  hint?: string;
  baseGroup: THREE.Group;
  vaneGroup: THREE.Group;
  vaneTargetNode: THREE.Object3D;
  vaneBaseRotY: number;
  haloMat: THREE.MeshStandardMaterial;
  shockRing: THREE.Mesh;
  shockAge: number;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  activated: boolean;
  activeTimer: number;
  debounceCooldown: number;
  vaneAngle: number;
  vaneVel: number;
  actuator?: LinkedActuatorRuntime;
}

export interface ExternalWeightBody {
  pos: THREE.Vector3;
  mass: number;
  size: number;
  body?: RAPIER.RigidBody;
}

export interface MechanismUpdateCallbacks {
  onPuddleHeal: () => void;
  onPuddleInkRefill?: (puddleId: string, amount: number) => void;
  onBouncePad: () => void;
  onSweeperHit?: (impactSpeed: number) => void;
  onSeesawCreak?: () => void;
  onCrusherSlam?: (distToBall: number) => void;
  onCrusherHit?: () => void;
  onPlateActivated?: (plateId: string, targetType: 'gate' | 'bridge' | 'lift', timedSec?: number, hint?: string) => void;
  onPlateDeactivated?: (plateId: string) => void;
  onPlateTooLight?: (plateId: string, currentMass: number, requiredMass: number) => void;
  onPlateCountdownTick?: (plateId: string, remainingSec: number) => void;
  onBlockLocked?: (blockId: string, targetType: 'gate' | 'bridge' | 'none', hint?: string) => void;
  onBlockRespawned?: (blockId: string) => void;
  onSwitchTriggered?: (switchId: string, action: SwitchActionType, activated: boolean, durationSec?: number, hint?: string) => void;
  onCrumbleTile?: (tileId: string, dropped: boolean) => void;
  onBumperHit?: (bumperId: string) => void;
  onPortalWarp?: (portalId: string, hint?: string) => void;
  onSequenceStep?: (lockId: string, stepIndex: number, total: number, complete: boolean, hint?: string) => void;
  onSequenceReset?: (lockId: string) => void;
  onCounterweightShift?: (pairId: string, active: boolean, hint?: string) => void;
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
  public pressurePlates: PressurePlateRuntime[] = [];
  public puzzleBlocks: PuzzleBlockRuntime[] = [];
  public turntables: TurntableRuntime[] = [];
  public switches: SwitchRuntime[] = [];
  public conveyors: ConveyorBeltRuntime[] = [];
  public crumbleTiles: CrumbleTileRuntime[] = [];
  public bumpers: BumperRuntime[] = [];
  public portals: PortalPairRuntime[] = [];
  public sequenceLocks: SequenceLockRuntime[] = [];
  public surfaceZones: SurfaceZoneRuntime[] = [];
  public tiltingBridges: TiltingBridgeRuntime[] = [];
  public pushWalls: PushWallRuntime[] = [];
  public vortexWells: VortexWellRuntime[] = [];
  public counterweights: CounterweightPairRuntime[] = [];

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
      baseForce: new THREE.Vector3(...force),
      gustPeriod,
      disabled: false,
      reversed: false,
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
    gantryMesh?: THREE.Object3D,
    opts: {
      extraBells?: { pivot: [number, number, number]; mesh: THREE.Object3D; gantry?: THREE.Object3D }[];
      bridgeAxis?: 'z' | 'x';
    } = {}
  ): void {
    const createBellNode = (
      mechId: string,
      pivot: [number, number, number],
      mesh: THREE.Object3D,
      gantry?: THREE.Object3D
    ): BellNodeRuntime => {
      if (gantry) {
        gantry.position.set(pivot[0], pivot[1] - 4.46, pivot[2]);
        gantry.scale.set(0.92, 1.0, 0.92);
        this.scene.add(gantry);
      }
      mesh.position.set(pivot[0], pivot[1], pivot[2]);
      this.scene.add(mesh);

      const body = this.physics.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(pivot[0], pivot[1] - 0.55, pivot[2])
      );
      const collider = this.physics.world.createCollider(
        RAPIER.ColliderDesc.ball(0.78)
          .setRestitution(0.6)
          .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
        body
      );
      this.physics.registerTag(collider, { kind: 'bronze_bell', mechId });

      const ringGeo = new THREE.RingGeometry(0.25, 0.45, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf6c965,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      });
      const shockRing = new THREE.Mesh(ringGeo, ringMat);
      shockRing.position.set(pivot[0], pivot[1] - 0.65, pivot[2]);
      this.scene.add(shockRing);

      return {
        mechId,
        pivot: new THREE.Vector3(...pivot),
        mesh,
        gantry,
        body,
        collider,
        swingAngle: 0,
        swingVel: 0,
        rung: false,
        shockRing,
        shockAge: -1,
      };
    };

    const primaryNode = createBellNode(id, bellPivot, bellMesh, gantryMesh);
    const bells: BellNodeRuntime[] = [primaryNode];
    (opts.extraBells ?? []).forEach((eb, idx) => {
      bells.push(createBellNode(`${id}::${idx + 1}`, eb.pivot, eb.mesh, eb.gantry));
    });

    const bridgeAxis: 'z' | 'x' = opts.bridgeAxis === 'x' ? 'x' : 'z';
    // Determine whether drawbridge hinges on far bank (+dir toward player) or near bank (-dir)
    const bridgeDirZ: 1 | -1 =
      bridgeAxis === 'x'
        ? bridgePivot[0] < bellPivot[0]
          ? 1
          : -1
        : bridgePivot[2] < bellPivot[2]
          ? 1
          : -1;
    const halfSpan = bridgeDirZ * (bridgeAxis === 'x' ? bridgeSize[0] : bridgeSize[2]) * 0.5;

    // Crafted Xuan Paper Drawbridge with Celadon Silk Brocade Borders & Rosewood Hinge Roller!
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(bridgePivot[0], bridgePivot[1], bridgePivot[2]);

    const mainGeo = new THREE.BoxGeometry(bridgeSize[0], bridgeSize[1], bridgeSize[2]);
    if (bridgeAxis === 'x') mainGeo.translate(halfSpan, 0, 0);
    else mainGeo.translate(0, 0, halfSpan);
    const mainMesh = new THREE.Mesh(mainGeo, xuanMat);
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    bridgeGroup.add(mainMesh);

    // Left & Right Celadon Silk Brocade Mounting Borders + End Scroll Bar
    const trimW = 0.20;
    if (bridgeAxis === 'x') {
      for (const sz of [-1, 1]) {
        const tGeo = new THREE.BoxGeometry(bridgeSize[0], bridgeSize[1] + 0.02, trimW);
        tGeo.translate(halfSpan, 0.005, sz * (bridgeSize[2] * 0.5 - trimW * 0.5));
        const tm = new THREE.Mesh(tGeo, silkMat);
        tm.castShadow = true;
        bridgeGroup.add(tm);
      }
      const endRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, bridgeSize[2] + 0.36, 14), woodMat);
      endRoller.rotation.x = Math.PI / 2;
      endRoller.position.set(bridgeDirZ * bridgeSize[0], 0, 0);
      endRoller.castShadow = true;
      bridgeGroup.add(endRoller);
      bridgeGroup.rotation.z = bridgeDirZ * 1.18;
    } else {
      for (const sx of [-1, 1]) {
        const tGeo = new THREE.BoxGeometry(trimW, bridgeSize[1] + 0.02, bridgeSize[2]);
        tGeo.translate(sx * (bridgeSize[0] * 0.5 - trimW * 0.5), 0.005, halfSpan);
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
    }
    this.scene.add(bridgeGroup);

    const bridgeBody = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(bridgePivot[0], bridgePivot[1], bridgePivot[2])
    );
    const bridgeCollider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(bridgeSize[0] * 0.5, bridgeSize[1] * 0.5, bridgeSize[2] * 0.5)
        .setTranslation(bridgeAxis === 'x' ? halfSpan : 0, 0, bridgeAxis === 'x' ? 0 : halfSpan)
        .setFriction(0.82)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      bridgeBody
    );
    this.physics.registerTag(bridgeCollider, { kind: 'track', surface: 'bridge' });

    const bb: BellBridgeRuntime = {
      id,
      bellPivot: primaryNode.pivot,
      bellMesh: primaryNode.mesh,
      gantry: primaryNode.gantry,
      bellBody: primaryNode.body,
      bellCollider: primaryNode.collider,
      bellSwingAngle: 0,
      bellSwingVel: 0,
      bells,
      rung: false,
      bridgePivot: new THREE.Vector3(...bridgePivot),
      bridgeSize,
      bridgeDirZ,
      bridgeAxis,
      bridgeGroup,
      bridgeBody,
      bridgeCollider,
      bridgeProgress: 0,
      shockRing: primaryNode.shockRing,
      shockAge: -1,
    };
    this.syncBridgeTransform(bb);
    this.bellBridges.push(bb);
  }

  public ringBell(mechId: string): BellRingResult {
    for (const bb of this.bellBridges) {
      const node = bb.bells.find((b) => b.mechId === mechId);
      if (!node) continue;
      node.swingVel = 7.5;
      node.shockAge = 0;
      const firstBellRing = !node.rung;
      node.rung = true;

      const rungCount = bb.bells.filter((b) => b.rung).length;
      const totalCount = bb.bells.length;
      const wasUnlocked = bb.rung;
      if (rungCount >= totalCount) {
        bb.rung = true;
      }
      return {
        matched: true,
        bridgeId: bb.id,
        firstBellRing,
        rungCount,
        totalCount,
        bridgeJustUnlocked: !wasUnlocked && bb.rung,
      };
    }
    return {
      matched: false,
      bridgeId: '',
      firstBellRing: false,
      rungCount: 0,
      totalCount: 0,
      bridgeJustUnlocked: false,
    };
  }

  private syncBridgeTransform(bb: BellBridgeRuntime): void {
    const ease = 1 - Math.pow(1 - bb.bridgeProgress, 3);
    const rx = bb.bridgeAxis === 'z' ? -bb.bridgeDirZ * (1 - ease) * 1.18 : 0;
    const rz = bb.bridgeAxis === 'x' ? bb.bridgeDirZ * (1 - ease) * 1.18 : 0;
    bb.bridgeGroup.rotation.set(rx, 0, rz);
    const q = eulerToQuat(rx, 0, rz);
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
      inkRefillCooldown: 0,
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
    const leftPost = this.physics.createStaticBox(0.24, clearanceHeight * 0.65, 0.42, [
      center[0] - halfWidth + 0.18,
      center[1] + clearanceHeight * 0.5,
      center[2],
    ]);
    const rightPost = this.physics.createStaticBox(0.24, clearanceHeight * 0.65, 0.42, [
      center[0] + halfWidth - 0.18,
      center[1] + clearanceHeight * 0.5,
      center[2],
    ]);

    this.lowGates.push({
      center: new THREE.Vector3(...center),
      halfWidth,
      clearanceHeight,
      barBody: body,
      leftPostBody: leftPost.body,
      rightPostBody: rightPost.body,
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

    const dropH = Math.max(1.4, pivot[1] + 9.55);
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
      paused: false,
      currentFrac: 0,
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

  // ============================================================================
  // V5 BRAIN-TEASING PUZZLE MECHANISMS
  // (Pressure Plates, Pushable Bronze Blocks, Bagua Turntables, Dragon Valve Switches)
  // ============================================================================

  private createLinkedActuator(
    kind: 'gate' | 'bridge' | 'lift',
    targetPos: [number, number, number],
    targetSize: [number, number, number],
    targetRot: [number, number, number] = [0, 0, 0],
    liftTravelY = 2.8,
    materials?: { woodMat?: THREE.Material; bridgeMat?: THREE.Material }
  ): LinkedActuatorRuntime {
    const [w, h, l] = targetSize;
    const [rx, ry, rz] = targetRot;
    const pos = new THREE.Vector3(...targetPos);
    const quat = eulerToQuat(rx, ry, rz);

    const bronzeMat = new THREE.MeshPhysicalMaterial({
      color: 0xa48044,
      roughness: 0.30,
      metalness: 0.86,
      clearcoat: 0.25,
      clearcoatRoughness: 0.26,
    });
    const darkBronzeMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b2c1d,
      roughness: 0.42,
      metalness: 0.68,
      clearcoat: 0.22,
    });
    const hualiPanelMat = new THREE.MeshPhysicalMaterial({
      color: 0x5c2d1d,
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.48,
      clearcoatRoughness: 0.24,
    });
    const rosewoodMat =
      materials?.woodMat ??
      new THREE.MeshPhysicalMaterial({
        color: 0x432016,
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0.46,
        clearcoatRoughness: 0.24,
      });
    const deckMat =
      materials?.bridgeMat ??
      new THREE.MeshPhysicalMaterial({
        color: 0xc29670,
        roughness: 0.42,
        metalness: 0.04,
        clearcoat: 0.42,
        clearcoatRoughness: 0.26,
      });

    const emblemMat = new THREE.MeshPhysicalMaterial({
      color: 0x89d6be,
      emissive: new THREE.Color(kind === 'gate' ? 0xd98a3c : 0x56d8b4),
      emissiveIntensity: kind === 'gate' ? 1.15 : 0.95,
      roughness: 0.18,
      metalness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });

    const meshGroup = new THREE.Group();
    meshGroup.position.copy(pos);
    meshGroup.rotation.set(rx, ry, rz);

    let ghostGroup: THREE.Group | undefined;
    let frameGroup: THREE.Group | undefined;

    if (kind === 'gate') {
      // Ornate Carved Song-Ming Lacquered Huali & Aged-Bronze Courtyard Sluice Gate with Glowing Jade Seal Medallion!
      const corePanel = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.4, w - 0.18), Math.max(0.4, h - 0.18), Math.max(0.16, l * 0.68)),
        hualiPanelMat
      );
      corePanel.castShadow = true;
      corePanel.receiveShadow = true;
      meshGroup.add(corePanel);

      // Perimeter carved rosewood stiles & stepped bronze top/bottom lintel moldings
      const stileW = 0.22;
      for (const sx of [-1, 1]) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(stileW, h, l), rosewoodMat);
        stile.position.x = sx * (w * 0.5 - stileW * 0.5);
        stile.castShadow = true;
        stile.receiveShadow = true;
        meshGroup.add(stile);
      }

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.22, l + 0.12), rosewoodMat);
      topRail.position.y = h * 0.5 - 0.08;
      topRail.castShadow = true;
      meshGroup.add(topRail);

      const topBronzeCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.09, l + 0.16), bronzeMat);
      topBronzeCap.position.y = h * 0.5 + 0.04;
      topBronzeCap.castShadow = true;
      meshGroup.add(topBronzeCap);

      const botRail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.18, l + 0.10), darkBronzeMat);
      botRail.position.y = -h * 0.5 + 0.09;
      meshGroup.add(botRail);

      // Horizontal middle carved timber transom + vertical Ming lattice ribs & gilded bronze studs
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.14, l + 0.04), rosewoodMat);
      midRail.castShadow = true;
      meshGroup.add(midRail);

      const ribCount = Math.max(3, Math.min(7, Math.floor(w / 1.15)));
      const innerSpan = Math.max(0.8, w - 0.72);
      for (let i = 0; i < ribCount; i++) {
        const frac = ribCount === 1 ? 0 : i / (ribCount - 1) - 0.5;
        const rxPos = frac * innerSpan;
        if (Math.abs(rxPos) < Math.min(w, h) * 0.24) continue; // Keep center clear for jade medallion
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.10, h - 0.34, l * 0.88), darkBronzeMat);
        rib.position.x = rxPos;
        rib.castShadow = true;
        meshGroup.add(rib);

        // Paired gilded palace door studs on front & back faces
        for (const sz of [-1, 1]) {
          for (const sy of [-0.48, 0.48]) {
            const stud = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), bronzeMat);
            stud.position.set(rxPos, sy, sz * (l * 0.44));
            meshGroup.add(stud);
          }
        }
      }

      // Carved octagonal bronze boss framing the glowing recessed Imperial Jade Seal Medallion!
      const medR = Math.min(w, h) * 0.23;
      const bossBezel = new THREE.Mesh(new THREE.CylinderGeometry(medR * 1.24, medR * 1.32, l + 0.10, 8), bronzeMat);
      bossBezel.rotation.x = Math.PI / 2;
      bossBezel.castShadow = true;
      meshGroup.add(bossBezel);

      const bossInner = new THREE.Mesh(new THREE.CylinderGeometry(medR * 1.06, medR * 1.06, l + 0.13, 16), darkBronzeMat);
      bossInner.rotation.x = Math.PI / 2;
      meshGroup.add(bossInner);

      const medallion = new THREE.Mesh(new THREE.CylinderGeometry(medR * 0.86, medR * 0.86, l + 0.16, 20), emblemMat);
      medallion.rotation.x = Math.PI / 2;
      meshGroup.add(medallion);

      // Static carved rosewood & bronze jamb pillars with stepped plinths & lotus finial caps flanking the doorway
      frameGroup = new THREE.Group();
      frameGroup.position.copy(pos);
      frameGroup.rotation.set(rx, ry, rz);
      for (const sx of [-1, 1]) {
        const px = sx * (w * 0.5 + 0.22);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, h + 0.44, Math.max(0.48, l + 0.24)), rosewoodMat);
        post.position.set(px, 0.14, 0);
        post.castShadow = true;
        post.receiveShadow = true;

        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, Math.max(0.62, l + 0.36)), darkBronzeMat);
        plinth.position.set(px, -h * 0.5 + 0.08, 0);
        plinth.receiveShadow = true;

        const capCollar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, Math.max(0.56, l + 0.30)), bronzeMat);
        capCollar.position.set(px, h * 0.5 + 0.38, 0);

        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bronzeMat);
        finial.position.set(px, h * 0.5 + 0.56, 0);
        finial.castShadow = true;

        frameGroup.add(post, plinth, capCollar, finial);
      }
      this.scene.add(frameGroup);
    } else if (kind === 'bridge') {
      // Deployable Carved Huali & Bronze Scholar Bridge with individual cross-planks & jade guide inlay
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), deckMat);
      deck.castShadow = true;
      deck.receiveShadow = true;
      meshGroup.add(deck);

      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, h + 0.10, l + 0.04), rosewoodMat);
        rail.position.set(sx * (w * 0.5 - 0.09), 0.03, 0);
        rail.castShadow = true;
        meshGroup.add(rail);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, h + 0.12, l + 0.06), bronzeMat);
        trim.position.set(sx * (w * 0.5 - 0.02), 0.03, 0);
        meshGroup.add(trim);
      }
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h + 0.02, l * 0.94), emblemMat);
      strip.position.y = 0.01;
      meshGroup.add(strip);

      // Translucent golden-jade preview outline at final deployed position while bridge is retracted!
      ghostGroup = new THREE.Group();
      ghostGroup.position.copy(pos);
      ghostGroup.rotation.set(rx, ry, rz);
      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x7be8c8,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
      });
      const ghostMesh = new THREE.Mesh(new THREE.BoxGeometry(w, Math.max(0.14, h * 0.5), l), ghostMat);
      ghostGroup.add(ghostMesh);
      this.scene.add(ghostGroup);
    } else {
      // Activated Vertical Jade-Bronze Elevator Platform (targetPos = resting top surface center)
      const colH = Math.max(2.4, Math.abs(liftTravelY) + 0.8);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), deckMat);
      deck.position.y = -h * 0.5;
      deck.castShadow = true;
      deck.receiveShadow = true;
      meshGroup.add(deck);

      const collar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.14, l + 0.14), bronzeMat);
      collar.position.y = -0.07;
      meshGroup.add(collar);

      const shaft = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, colH, l * 0.62), darkBronzeMat);
      shaft.position.y = -h - colH * 0.5;
      shaft.castShadow = true;
      meshGroup.add(shaft);

      const glowRing = new THREE.Mesh(new THREE.RingGeometry(Math.min(w, l) * 0.25, Math.min(w, l) * 0.36, 24), emblemMat);
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = 0.015;
      meshGroup.add(glowRing);
    }

    this.scene.add(meshGroup);

    // Kinematic collider (1:1 invariant collider count — NEVER added/removed dynamically!)
    const initY =
      kind === 'bridge'
        ? pos.y - 12.0
        : kind === 'lift'
          ? pos.y - h * 0.5
          : pos.y;
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, initY, pos.z).setRotation(quat)
    );
    const br = Math.min(0.025, w * 0.1, h * 0.1, l * 0.1);
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(
        Math.max(0.08, w * 0.5 - br),
        Math.max(0.06, h * 0.5 - br),
        Math.max(0.08, l * 0.5 - br),
        br
      )
        .setFriction(kind === 'gate' ? 0.45 : 0.90)
        .setRestitution(kind === 'gate' ? 0.22 : 0.08)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(
      collider,
      kind === 'gate' ? { kind: 'gate_bar' } : { kind: 'track', surface: kind === 'bridge' ? 'bridge' : 'stone' }
    );

    const act: LinkedActuatorRuntime = {
      kind,
      targetPos: pos,
      targetSize,
      targetRot,
      liftTravelY,
      meshGroup,
      ghostGroup,
      frameGroup,
      emblemMat,
      body,
      collider,
      progress: 0,
      currentTopY: pos.y,
      prevTopY: pos.y,
      liftPhase: 0,
    };
    this.syncLinkedActuator(act);
    return act;
  }

  private syncLinkedActuator(act: LinkedActuatorRuntime): void {
    const ease = act.progress * act.progress * (3 - 2 * act.progress);
    const [rx, ry, rz] = act.targetRot;
    const quat = eulerToQuat(rx, ry, rz);
    const h = act.targetSize[1];

    if (act.kind === 'gate') {
      // Slides smoothly downward below the floor deck when open (progress -> 1)
      const drop = ease * (h + 0.32);
      const cy = act.targetPos.y - drop;
      act.meshGroup.position.set(act.targetPos.x, cy, act.targetPos.z);
      act.body.setNextKinematicTranslation({ x: act.targetPos.x, y: cy, z: act.targetPos.z });
      act.body.setNextKinematicRotation(quat);
      if (act.emblemMat) {
        act.emblemMat.emissive.setHex(act.progress > 0.5 ? 0x56f2bd : 0xd98a3c);
        act.emblemMat.emissiveIntensity = 1.10 + act.progress * 0.90;
      }
    } else if (act.kind === 'bridge') {
      // Rises smoothly from recessed -3.2m up into exact deployed targetPos!
      const riseOffset = (1 - ease) * 3.2;
      const cy = act.targetPos.y - riseOffset;
      act.meshGroup.position.set(act.targetPos.x, cy, act.targetPos.z);
      act.meshGroup.visible = act.progress > 0.01;
      // Keep collider safely out of chasm while fully locked (progress < 0.05) so falling ball never hits invisible pad
      const colY = act.progress < 0.05 ? act.targetPos.y - 12.0 : cy;
      act.body.setNextKinematicTranslation({ x: act.targetPos.x, y: colY, z: act.targetPos.z });
      act.body.setNextKinematicRotation(quat);
      if (act.ghostGroup) {
        act.ghostGroup.visible = act.progress < 0.92;
      }
      if (act.emblemMat) {
        act.emblemMat.emissiveIntensity = 0.4 + ease * 0.95;
      }
    } else {
      // Activated lift cycles smoothly between targetPos.y and targetPos.y + liftTravelY
      const topY = act.targetPos.y + act.liftTravelY * ease;
      act.prevTopY = act.currentTopY;
      act.currentTopY = topY;
      act.meshGroup.position.set(act.targetPos.x, topY, act.targetPos.z);
      act.body.setNextKinematicTranslation({ x: act.targetPos.x, y: topY - h * 0.5, z: act.targetPos.z });
      act.body.setNextKinematicRotation(quat);
      if (act.emblemMat) {
        act.emblemMat.emissiveIntensity = 0.35 + ease * 1.1;
      }
    }
  }

  private disposeLinkedActuator(act: LinkedActuatorRuntime): void {
    this.scene.remove(act.meshGroup);
    if (act.ghostGroup) this.scene.remove(act.ghostGroup);
    if (act.frameGroup) this.scene.remove(act.frameGroup);
    this.physics.removeBody(act.body);
  }

  /**
   * Smoothly drives a LinkedActuator (gate / bridge / lift) with non-crushing gate closing safety:
   * if the ink ball is inside a closing gate doorway, gently nudges the ball to the nearer safe side
   * and holds gate closure until clear so the player can NEVER clip inside a closing gate collider!
   */
  private updateLinkedActuator(
    act: LinkedActuatorRuntime,
    dt: number,
    shouldBeOpen: boolean,
    ball: CompoundInkBall,
    ballPos: THREE.Vector3
  ): void {
    if (act.kind === 'gate') {
      let blockedByBall = false;
      if (!shouldBeOpen && act.progress > 0.04) {
        const ry = act.targetRot[1] || 0;
        const cosY = Math.cos(ry);
        const sinY = Math.sin(ry);
        const relX = ballPos.x - act.targetPos.x;
        const relZ = ballPos.z - act.targetPos.z;
        // Inverse Three.js +Y rotation (world -> local)
        const localX = relX * cosY - relZ * sinY;
        const localZ = relX * sinY + relZ * cosY;
        const halfW = act.targetSize[0] * 0.5 + ball.coreRadius + 0.16;
        const halfL = act.targetSize[2] * 0.5 + ball.coreRadius + 0.24;
        const minY = act.targetPos.y - act.targetSize[1] * 0.5 - 0.35;
        const maxY = act.targetPos.y + act.targetSize[1] * 0.5 + ball.coreRadius + 0.25;

        if (
          Math.abs(localX) <= halfW &&
          Math.abs(localZ) <= halfL &&
          ballPos.y >= minY &&
          ballPos.y <= maxY
        ) {
          blockedByBall = true;
          // Nudge ball cleanly out along the gate's thinner normal axis (safe non-crushing escape!)
          const thinAlongZ = act.targetSize[2] <= act.targetSize[0];
          const pushLocalX = thinAlongZ ? 0 : localX >= 0 ? 1 : -1;
          const pushLocalZ = thinAlongZ ? (localZ >= 0 ? 1 : -1) : 0;
          // Forward Three.js +Y rotation (local -> world)
          const pushWorldX = pushLocalX * cosY + pushLocalZ * sinY;
          const pushWorldZ = -pushLocalX * sinY + pushLocalZ * cosY;
          const tr = ball.body.translation();
          ball.body.setTranslation(
            {
              x: tr.x + pushWorldX * Math.min(0.18, dt * 6.5),
              y: tr.y,
              z: tr.z + pushWorldZ * Math.min(0.18, dt * 6.5),
            },
            true
          );
          ball.body.applyImpulse({ x: pushWorldX * 7.5 * dt, y: 0, z: pushWorldZ * 7.5 * dt }, true);
        }
      }

      if (shouldBeOpen) {
        act.progress = Math.min(1, act.progress + dt * 2.15);
      } else if (!blockedByBall) {
        act.progress = Math.max(0, act.progress - dt * 1.45);
      }
      this.syncLinkedActuator(act);
    } else if (act.kind === 'bridge') {
      const target = shouldBeOpen ? 1 : 0;
      const rate = shouldBeOpen ? 1.55 : 1.1;
      if (act.progress < target) act.progress = Math.min(target, act.progress + dt * rate);
      else if (act.progress > target) act.progress = Math.max(target, act.progress - dt * rate);
      this.syncLinkedActuator(act);
    } else {
      // Activated lift cycles smoothly while active, or returns smoothly to rest when inactive
      if (shouldBeOpen) {
        act.liftPhase += dt * 0.9;
        act.progress = 0.5 - 0.5 * Math.cos(act.liftPhase);
      } else {
        act.progress = Math.max(0, act.progress - dt * 0.85);
      }
      const prevTopY = act.currentTopY;
      this.syncLinkedActuator(act);
      const dyLift = act.currentTopY - prevTopY;
      const onTop =
        Math.abs(ballPos.x - act.targetPos.x) <= act.targetSize[0] * 0.5 + 0.15 &&
        Math.abs(ballPos.z - act.targetPos.z) <= act.targetSize[2] * 0.5 + 0.15 &&
        ballPos.y >= act.currentTopY - 0.35 &&
        ballPos.y <= act.currentTopY + ball.coreRadius + 0.45;
      if (onTop && Math.abs(dyLift) > 1e-4) {
        const tr = ball.body.translation();
        const minY = act.currentTopY + ball.coreRadius + 0.01;
        ball.body.setTranslation(
          { x: tr.x, y: dyLift > 0 ? Math.max(tr.y + dyLift, minY) : tr.y + dyLift * 0.85, z: tr.z },
          true
        );
      }
    }
  }

  /**
   * Puzzle Mechanism 1: Counterweight Bronze Pressure Plate (or Timed Speed-Gate Pad)
   * Depresses physically under heavy ink ball (coins) OR pushable counterweight block!
   */
  public addPressurePlate(
    id: string,
    position: [number, number, number],
    opts: {
      radius?: number;
      requiredMass: number;
      latch?: boolean;
      timedSec?: number;
      targetType: 'gate' | 'bridge' | 'lift';
      targetPos: [number, number, number];
      targetSize: [number, number, number];
      targetRot?: [number, number, number];
      liftTravelY?: number;
      hint?: string;
      mesh?: THREE.Object3D | null;
      woodMat?: THREE.Material;
      bridgeMat?: THREE.Material;
    }
  ): void {
    const radius = opts.radius ?? 1.35;
    const baseGroup = new THREE.Group();
    baseGroup.position.set(position[0], position[1], position[2]);

    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9b7a42, roughness: 0.32, metalness: 0.85 });
    const rosewoodMat = new THREE.MeshStandardMaterial({ color: 0x432319, roughness: 0.36, metalness: 0.08 });
    const isTimedPad = Boolean(opts.timedSec && opts.timedSec > 0 && opts.requiredMass <= 4.2);

    // Outer recessed bronze socket rim (procedural fallback ONLY when mech_pressure_plate.glb is absent!)
    if (!opts.mesh) {
      const rimMesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 1.10, 0.08, 8), rosewoodMat);
      rimMesh.position.y = 0.04;
      rimMesh.receiveShadow = true;
      baseGroup.add(rimMesh);
    }

    // Moving inner scale plate that depresses vertically by -0.10m when weighted!
    const plateGroup = new THREE.Group();
    baseGroup.add(plateGroup);
    const extraGlowMats: THREE.MeshStandardMaterial[] = [];
    let hasGlbGlowRing = false;
    if (opts.mesh) {
      const s = radius / 1.30;
      opts.mesh.scale.set(s, 1.0, s);
      // Separate static Plate_Frame from depressing Plate_Disc & Plate_RingGlow if authored in GLB!
      const frameNodes: THREE.Object3D[] = [];
      const movingNodes: THREE.Object3D[] = [];
      opts.mesh.traverse((child) => {
        if (child === opts.mesh) return;
        const nm = child.name.toLowerCase();
        if (nm.includes('plate_frame')) {
          frameNodes.push(child);
        } else if (nm.includes('plate_disc') || nm.includes('plate_ringglow')) {
          if (!child.parent || !movingNodes.includes(child.parent)) {
            movingNodes.push(child);
          }
          if (nm.includes('plate_ringglow')) {
            hasGlbGlowRing = true;
            child.traverse((sub) => {
              const mesh = sub as THREE.Mesh;
              if (!mesh.isMesh || !mesh.material) return;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              const clonedMats = mats.map((m) => {
                if ('emissive' in m) {
                  const cm = (m as THREE.MeshStandardMaterial).clone();
                  extraGlowMats.push(cm);
                  return cm;
                }
                return m;
              });
              mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
            });
          }
        }
      });

      if (frameNodes.length > 0 && movingNodes.length > 0) {
        // Keep static frame anchored in baseGroup; attach ONLY Plate_Disc & Plate_RingGlow into plateGroup
        baseGroup.add(opts.mesh);
        baseGroup.updateMatrixWorld(true);
        for (const mn of movingNodes) {
          plateGroup.attach(mn);
        }
      } else {
        plateGroup.add(opts.mesh);
      }
    } else {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius * 0.98, 0.14, 8), bronzeMat);
      disc.position.y = 0.07;
      disc.castShadow = true;
      disc.receiveShadow = true;
      plateGroup.add(disc);
    }

    // Luminous Jade/Gold Weight Status Ring (emissive > 1.0 when active so selective bloom makes it glow warmly!)
    const ringMat = new THREE.MeshStandardMaterial({
      color: isTimedPad ? 0xf6c965 : 0x7fd4bc,
      emissive: new THREE.Color(isTimedPad ? 0xe5a438 : 0x4fb89b),
      emissiveIntensity: 0.82,
      roughness: 0.22,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
    if (!hasGlbGlowRing) {
      const statusRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.66, radius * 0.86, 28), ringMat);
      statusRing.rotation.x = -Math.PI / 2;
      statusRing.position.y = opts.mesh ? 0.228 : 0.165;
      plateGroup.add(statusRing);
    }

    this.scene.add(baseGroup);

    const actuator = this.createLinkedActuator(
      opts.targetType,
      opts.targetPos,
      opts.targetSize,
      opts.targetRot ?? [0, 0, 0],
      opts.liftTravelY ?? 2.8,
      { woodMat: opts.woodMat, bridgeMat: opts.bridgeMat }
    );

    this.pressurePlates.push({
      id,
      position: new THREE.Vector3(...position),
      radius,
      requiredMass: opts.requiredMass,
      latch: opts.latch !== false,
      timedSec: opts.timedSec,
      targetType: opts.targetType,
      hint: opts.hint,
      baseGroup,
      plateGroup,
      ringMat,
      extraGlowMats,
      actuator,
      depressProgress: 0,
      active: false,
      latched: false,
      timerRemaining: 0,
      tooLightCooldown: 0,
      countdownTickAccum: 0,
    });
  }

  /**
   * Puzzle Mechanism 2: Pushable Counterweight Bronze-Granite Cube + Carved Floor Socket
   * Real dynamic CCD Rapier roundCuboid with locked pitch/roll so rolling ball pushes it smoothly without tumbling!
   */
  public addPuzzleBlock(
    id: string,
    spawn: [number, number, number],
    socketPos: [number, number, number],
    opts: {
      size?: number;
      socketRadius?: number;
      targetType: 'gate' | 'bridge' | 'none';
      targetPos: [number, number, number];
      targetSize: [number, number, number];
      targetRot?: [number, number, number];
      hint?: string;
      fallY: number;
      mesh?: THREE.Object3D | null;
      woodMat?: THREE.Material;
      bridgeMat?: THREE.Material;
    }
  ): void {
    const size = opts.size ?? 0.96;
    const socketRadius = opts.socketRadius ?? 0.95;

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x363640, roughness: 0.42, metalness: 0.18 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb28b4c, roughness: 0.28, metalness: 0.88 });

    // Dynamic Pushable Cube Visual Group
    const meshGroup = new THREE.Group();
    meshGroup.position.set(spawn[0], spawn[1], spawn[2]);
    if (opts.mesh) {
      const s = size / 0.96;
      opts.mesh.scale.setScalar(s);
      meshGroup.add(opts.mesh);
    } else {
      const core = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), stoneMat);
      core.castShadow = true;
      core.receiveShadow = true;
      meshGroup.add(core);
      // Corner brass bindings
      const trim = new THREE.Mesh(new THREE.BoxGeometry(size * 1.03, size * 0.16, size * 1.03), bronzeMat);
      trim.position.y = size * 0.36;
      const trim2 = trim.clone();
      trim2.position.y = -size * 0.36;
      meshGroup.add(trim, trim2);
    }
    this.scene.add(meshGroup);

    // Real Dynamic CCD Rapier RigidBody (all rotations locked; tuned low-friction Min combine rule for crisp, responsive pushing!)
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn[0], spawn[1], spawn[2])
        .setLinearDamping(1.7)
        .setAngularDamping(5.0)
        .setCcdEnabled(true)
        .setCanSleep(false)
    );
    body.lockRotations(true, true);

    const half = size * 0.5;
    const br = 0.03;
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(half - br, half - br, half - br, br)
        .setMass(1.5)
        .setFriction(0.14)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setRestitution(0.05)
        .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: 'bronze' });

    // Carved Glowing Floor Socket at socketPos
    const socketGroup = new THREE.Group();
    socketGroup.position.set(socketPos[0], socketPos[1], socketPos[2]);
    const sockFrame = new THREE.Mesh(new THREE.BoxGeometry(size + 0.30, 0.06, size + 0.30), bronzeMat);
    sockFrame.position.y = 0.025;
    sockFrame.receiveShadow = true;
    socketGroup.add(sockFrame);

    const socketRingMat = new THREE.MeshStandardMaterial({
      color: 0xf4c96b,
      emissive: new THREE.Color(0xe6aa3a),
      emissiveIntensity: 0.95,
      roughness: 0.25,
      side: THREE.DoubleSide,
    });
    const innerPad = new THREE.Mesh(new THREE.RingGeometry(size * 0.36, size * 0.56, 4), socketRingMat);
    innerPad.rotation.x = -Math.PI / 2;
    innerPad.rotation.z = Math.PI / 4;
    innerPad.position.y = 0.062;
    socketGroup.add(innerPad);
    this.scene.add(socketGroup);

    const shockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.68, 24),
      new THREE.MeshBasicMaterial({
        color: 0x7affc8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.set(socketPos[0], socketPos[1] + 0.14, socketPos[2]);
    this.scene.add(shockRing);

    const actuator =
      opts.targetType !== 'none'
        ? this.createLinkedActuator(
            opts.targetType,
            opts.targetPos,
            opts.targetSize,
            opts.targetRot ?? [0, 0, 0],
            2.8,
            { woodMat: opts.woodMat, bridgeMat: opts.bridgeMat }
          )
        : undefined;

    this.puzzleBlocks.push({
      id,
      spawn: new THREE.Vector3(...spawn),
      size,
      socketPos: new THREE.Vector3(...socketPos),
      socketRadius,
      targetType: opts.targetType,
      hint: opts.hint,
      fallY: opts.fallY,
      dropTimer: 0,
      meshGroup,
      socketGroup,
      socketRingMat,
      shockRing,
      shockAge: -1,
      body,
      collider,
      locked: false,
      lockLerp: 0,
      lockStartPos: new THREE.Vector3(...spawn),
      actuator,
    });
  }

  /**
   * Puzzle Mechanism 3: Rotating Carved Bagua Compass Turntable
   * Smooth kinematic cylinder imparting real tangential surface carry v = omega x r!
   */
  public addTurntable(
    id: string,
    center: [number, number, number],
    radius: number,
    opts: {
      height?: number;
      speed?: number;
      clockwise?: boolean;
      mesh?: THREE.Object3D | null;
      woodMat?: THREE.Material;
    } = {}
  ): void {
    const height = opts.height ?? 0.28;
    const speed = Math.abs(opts.speed ?? 0.85);
    const clockwise = opts.clockwise !== false;

    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb08a48, roughness: 0.30, metalness: 0.85 });
    const rosewoodMat =
      opts.woodMat ?? new THREE.MeshStandardMaterial({ color: 0x4a261a, roughness: 0.36, metalness: 0.08 });
    const jadeMat = new THREE.MeshStandardMaterial({
      color: 0x89c4b4,
      emissive: new THREE.Color(0x3a7d6c),
      emissiveIntensity: 0.45,
      roughness: 0.26,
    });

    // Static Grounded Rosewood Central Pier underneath the turntable
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(center[0], center[1], center[2]);
    const pierH = Math.max(1.2, center[1] + 9.55 - height);
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.88, pierH, 12), rosewoodMat);
    pier.position.y = -height - pierH * 0.5;
    pier.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.44, radius * 0.50, 0.22, 16), bronzeMat);
    collar.position.y = -height - 0.11;
    pedestalGroup.add(pier, collar);
    this.scene.add(pedestalGroup);

    // Rotating Bagua Compass Disc (top walkable deck strictly at Y = 0!)
    const discGroup = new THREE.Group();
    discGroup.position.set(center[0], center[1], center[2]);
    if (opts.mesh) {
      // GLB authored at R = 2.6m, H = 0.28m, top strictly at Y = 0
      opts.mesh.scale.set(radius / 2.6, height / 0.28, radius / 2.6);
      discGroup.add(opts.mesh);
    } else {
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, height, 32), rosewoodMat);
      slab.position.y = -height * 0.5;
      slab.castShadow = true;
      slab.receiveShadow = true;
      discGroup.add(slab);

      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.14, 0.055, 8, 32), bronzeMat);
      outerRing.rotation.x = Math.PI / 2;
      outerRing.position.y = 0.005;
      discGroup.add(outerRing);

      // 8 Bagua cardinal radial spokes + jade chevron tips so rotation direction is instantly legible!
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.84, 0.025, 0.09), bronzeMat);
        spoke.position.set(Math.cos(ang) * radius * 0.46, 0.004, Math.sin(ang) * radius * 0.46);
        spoke.rotation.y = -ang;
        discGroup.add(spoke);
        if (i % 2 === 0) {
          const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), jadeMat);
          arrow.position.set(Math.cos(ang) * (radius - 0.38), 0.02, Math.sin(ang) * (radius - 0.38));
          arrow.rotation.z = clockwise ? -Math.PI / 2 : Math.PI / 2;
          arrow.rotation.y = -ang + Math.PI / 2;
          discGroup.add(arrow);
        }
      }
    }
    this.scene.add(discGroup);

    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(center[0], center[1] - height * 0.5, center[2])
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cylinder(height * 0.5, radius)
        .setFriction(0.88)
        .setRestitution(0.06)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: 'wood' });

    this.turntables.push({
      id,
      center: new THREE.Vector3(...center),
      radius,
      height,
      speed,
      clockwise,
      angle: 0,
      discGroup,
      pedestalGroup,
      body,
      collider,
    });
  }

  /**
   * Puzzle Mechanism 4: Interactive Bronze Dragon-Head Wind/Mechanism Valve Switch
   * Shoot with flung Kaiyuan coin OR bump with ink ball to flip winds, pause crushers, or open gates/bridges!
   */
  public addSwitch(
    id: string,
    position: [number, number, number],
    opts: {
      triggerBy: 'any' | 'projectile' | 'bump';
      action: SwitchActionType;
      targetIds: string[];
      targetPos?: [number, number, number];
      targetSize?: [number, number, number];
      targetRot?: [number, number, number];
      durationSec?: number;
      hint?: string;
      mesh?: THREE.Object3D | null;
      woodMat?: THREE.Material;
      bridgeMat?: THREE.Material;
    }
  ): void {
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xa27e42, roughness: 0.30, metalness: 0.86 });
    const cinnabarMat = new THREE.MeshStandardMaterial({ color: 0xc83e2b, roughness: 0.38, metalness: 0.10 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf6c965,
      emissive: new THREE.Color(0xd99b2e),
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.78,
    });

    const baseGroup = new THREE.Group();
    baseGroup.position.set(position[0], position[1], position[2]);

    const vaneGroup = new THREE.Group();
    let vaneTargetNode: THREE.Object3D = vaneGroup;
    if (opts.mesh) {
      // GLB authored with base at Y = 0, Valve_Base static & Valve_Vane pivoting at (0, 1.75, 0)
      let foundVane: THREE.Object3D | null = null;
      opts.mesh.traverse((child) => {
        if (!foundVane && child.name.toLowerCase().includes('valve_vane')) {
          foundVane = child;
        }
      });
      if (foundVane) {
        baseGroup.add(opts.mesh);
        vaneTargetNode = foundVane;
      } else {
        vaneGroup.add(opts.mesh);
      }
    } else {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.36, 8), bronzeMat);
      plinth.position.y = 0.18;
      plinth.castShadow = true;
      baseGroup.add(plinth);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 1.55, 10), bronzeMat);
      post.position.y = 1.05;
      post.castShadow = true;
      baseGroup.add(post);

      const vane = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.08), cinnabarMat);
      vane.position.set(0.32, 1.75, 0);
      vane.castShadow = true;
      const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 18), goldMat);
      medallion.rotation.x = Math.PI / 2;
      medallion.position.set(0, 1.75, 0);
      vaneGroup.add(vane, medallion);
    }
    baseGroup.add(vaneGroup);

    // Radiant target beacon ring around the valve medallion (y = 1.75) so players spot shootable valves effortlessly!
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xffd268,
      emissive: new THREE.Color(0xf4aa36),
      emissiveIntensity: 1.55,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.036, 8, 28), haloMat);
    halo.position.y = 1.75;
    baseGroup.add(halo);
    this.scene.add(baseGroup);

    const shockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.52, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffe078,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    shockRing.position.set(position[0], position[1] + 1.75, position[2]);
    this.scene.add(shockRing);

    // Fixed body with:
    // 1) Target trigger sphere (R = 0.85m around y + 1.75) for projectile/aim-assist strikes
    // 2) Base pillar cylinder (H = 1.36m, R = 0.44m) for solid presence & bump triggers!
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(position[0], position[1], position[2])
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.ball(0.85)
        .setTranslation(0, 1.75, 0)
        .setSensor(true)
        .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'bronze_bell', mechId: `switch::${id}` });

    const baseCollider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cylinder(0.68, 0.44)
        .setTranslation(0, 0.68, 0)
        .setSensor(false)
        .setRestitution(0.35)
        .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(baseCollider, { kind: 'bronze_bell', mechId: `switch::${id}` });

    let actuator: LinkedActuatorRuntime | undefined;
    if ((opts.action === 'open_gate' || opts.action === 'extend_bridge') && opts.targetPos && opts.targetSize) {
      actuator = this.createLinkedActuator(
        opts.action === 'open_gate' ? 'gate' : 'bridge',
        opts.targetPos,
        opts.targetSize,
        opts.targetRot ?? [0, 0, 0],
        2.8,
        { woodMat: opts.woodMat, bridgeMat: opts.bridgeMat }
      );
    }

    this.switches.push({
      id,
      position: new THREE.Vector3(...position),
      triggerBy: opts.triggerBy,
      action: opts.action,
      targetIds: opts.targetIds,
      durationSec: opts.durationSec,
      hint: opts.hint,
      baseGroup,
      vaneGroup,
      vaneTargetNode,
      vaneBaseRotY: vaneTargetNode.rotation.y,
      haloMat,
      shockRing,
      shockAge: -1,
      body,
      collider,
      activated: false,
      activeTimer: 0,
      debounceCooldown: 0,
      vaneAngle: 0,
      vaneVel: 0,
      actuator,
    });
  }

  private applySwitchEffect(sw: SwitchRuntime, enabled: boolean): void {
    if (sw.action === 'reverse_wind' || sw.action === 'disable_wind') {
      for (const wz of this.windZones) {
        if (sw.targetIds.length > 0 && !sw.targetIds.includes(wz.id)) continue;
        if (sw.action === 'reverse_wind') {
          wz.reversed = enabled;
          wz.force.copy(wz.baseForce).multiplyScalar(enabled ? -1 : 1);
        } else {
          wz.disabled = enabled;
          wz.particles.visible = !enabled;
          if (wz.mistParticles) wz.mistParticles.visible = !enabled;
          if (wz.helicalRibbons) wz.helicalRibbons.visible = !enabled;
          wz.scrapGroup.visible = !enabled;
        }
      }
    } else if (sw.action === 'pause_piston') {
      for (const pt of this.pistons) {
        if (sw.targetIds.length > 0 && !sw.targetIds.includes(pt.id)) continue;
        pt.paused = enabled;
      }
    } else if (sw.action === 'reverse_conveyor') {
      for (const cv of this.conveyors) {
        if (sw.targetIds.length > 0 && !sw.targetIds.includes(cv.id)) continue;
        if (!cv.reversibleBySwitch) continue;
        cv.reversed = enabled;
        cv.velocity.copy(cv.baseVelocity).multiplyScalar(enabled ? -1 : 1);
      }
    }
  }

  public triggerSwitch(
    switchId: string,
    source: 'projectile' | 'bump'
  ): { triggered: boolean; sw?: SwitchRuntime } {
    const sw = this.switches.find((s) => s.id === switchId);
    if (!sw || sw.debounceCooldown > 0) return { triggered: false };
    if (sw.triggerBy === 'projectile' && source !== 'projectile') return { triggered: false };
    if (sw.triggerBy === 'bump' && source !== 'bump') return { triggered: false };

    sw.debounceCooldown = 0.85;
    sw.vaneVel = 14.5;
    sw.shockAge = 0;

    if (sw.durationSec && sw.durationSec > 0) {
      sw.activated = true;
      sw.activeTimer = sw.durationSec;
    } else if (sw.action === 'reverse_wind' || sw.action === 'reverse_conveyor') {
      // Wind-reversing and conveyor-reversing valves toggle cleanly!
      sw.activated = !sw.activated;
    } else {
      sw.activated = true;
    }

    this.applySwitchEffect(sw, sw.activated);
    return { triggered: true, sw };
  }

  // ============================================================================
  // V6 10 BRAND-NEW INTERACTIVE PHYSICS & PUZZLE MECHANISMS
  // (Conveyors, Crumble Tiles, Bumpers, Portals, Sequence Locks,
  //  Surface Zones, Tilting Bridges, Push Walls, Vortex Wells, Counterweights)
  // ============================================================================

  private makeChevronStripTexture(bgHex: string, fgHex: string, accentHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = fgHex;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const yOff of [28, 92]) {
      ctx.beginPath();
      ctx.moveTo(22, yOff + 22);
      ctx.lineTo(64, yOff - 14);
      ctx.lineTo(106, yOff + 22);
      ctx.stroke();
    }
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 10, 128);
    ctx.fillRect(118, 0, 10, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeGlyphBadgeTexture(label: string, fgHex: string, bgHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = fgHex;
    ctx.stroke();
    ctx.fillStyle = fgHex;
    ctx.font = 'bold 54px "STKaiti", "KaiTi", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 2), 64, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /** V6 Mechanism 1: Animated Directional Conveyor Belt (`conveyors`) */
  public addConveyor(
    id: string,
    position: [number, number, number],
    size: [number, number, number],
    velocity: [number, number, number],
    opts: {
      rotation?: [number, number, number];
      reversibleBySwitch?: boolean;
      style?: ConveyorStyle;
    } = {}
  ): void {
    const rot = opts.rotation ?? [0, 0, 0];
    const style: ConveyorStyle = opts.style ?? 'silk_scroll';
    const [w, h, l] = size;

    const palette: Record<ConveyorStyle, [string, string, string, number]> = {
      silk_scroll: ['#e8dcc2', '#b8422b', '#7da2a5', 0x4b261b],
      bamboo_roller: ['#6e8554', '#d8e3b8', '#485a35', 0x3b2a19],
      bronze_chain: ['#3c3123', '#d8a94c', '#8a6830', 0x2a1f16],
      star_stream: ['#211a44', '#a8d8ff', '#e4b8ff', 0x2d2458],
    };
    const [bg, fg, acc, frameHex] = palette[style];
    const stripeTex = this.makeChevronStripTexture(bg, fg, acc);
    const velVec = new THREE.Vector3(...velocity);
    const flowAlongX = Math.abs(velVec.x) > Math.abs(velVec.z);
    if (flowAlongX) {
      stripeTex.center.set(0.5, 0.5);
      stripeTex.rotation = velVec.x >= 0 ? -Math.PI / 2 : Math.PI / 2;
      stripeTex.repeat.set(Math.max(1, Math.round(l / 1.8)), Math.max(1, Math.round(w / 1.8)));
    } else {
      stripeTex.center.set(0.5, 0.5);
      stripeTex.rotation = velVec.z <= 0 ? 0 : Math.PI;
      stripeTex.repeat.set(Math.max(1, Math.round(w / 1.8)), Math.max(1, Math.round(l / 1.8)));
    }

    const group = new THREE.Group();
    group.position.set(...position);
    group.rotation.set(rot[0], rot[1], rot[2]);

    const beltMat = new THREE.MeshPhysicalMaterial({
      map: stripeTex,
      roughness: style === 'star_stream' ? 0.25 : 0.62,
      metalness: style === 'bronze_chain' ? 0.55 : 0.08,
      emissive: style === 'star_stream' ? new THREE.Color(0x526ce8) : new THREE.Color(0x000000),
      emissiveIntensity: style === 'star_stream' ? 0.55 : 0,
      clearcoat: style === 'silk_scroll' ? 0.12 : 0.36,
    });
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: frameHex,
      roughness: 0.36,
      metalness: style === 'bronze_chain' ? 0.72 : 0.16,
      clearcoat: 0.4,
    });
    const rollerMat = new THREE.MeshStandardMaterial({ color: 0xb28b4c, roughness: 0.32, metalness: 0.84 });

    const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), beltMat);
    beltMesh.castShadow = true;
    beltMesh.receiveShadow = true;
    group.add(beltMesh);

    // Side rails & bronze end rollers
    if (flowAlongX) {
      for (const sz of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.08, 0.16), frameMat);
        rail.position.set(0, 0.02, sz * (l * 0.5 + 0.06));
        rail.castShadow = true;
        group.add(rail);
      }
      for (const sx of [-1, 1]) {
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.55, h * 0.55, l + 0.26, 12), rollerMat);
        roller.rotation.x = Math.PI / 2;
        roller.position.set(sx * (w * 0.5), 0, 0);
        group.add(roller);
      }
    } else {
      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, h + 0.08, l + 0.12), frameMat);
        rail.position.set(sx * (w * 0.5 + 0.06), 0.02, 0);
        rail.castShadow = true;
        group.add(rail);
      }
      for (const sz of [-1, 1]) {
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.55, h * 0.55, w + 0.26, 12), rollerMat);
        roller.rotation.z = Math.PI / 2;
        roller.position.set(0, 0, sz * (l * 0.5));
        group.add(roller);
      }
    }
    this.scene.add(group);

    const { body, collider } = this.physics.createStaticBox(w * 0.5, h * 0.5, l * 0.5, position, rot, {
      friction: 0.85,
      borderRadius: 0.022,
      tag: { kind: 'track', surface: style === 'bronze_chain' ? 'bronze' : 'paper' },
    });

    this.conveyors.push({
      id,
      position: new THREE.Vector3(...position),
      size,
      rotation: rot,
      velocity: velVec.clone(),
      baseVelocity: velVec.clone(),
      reversibleBySwitch: opts.reversibleBySwitch !== false,
      reversed: false,
      style,
      group,
      stripeTex,
      body,
      collider,
    });
  }

  /** V6 Mechanism 2: Fragile Timed Crumble Tiles (`crumbleTiles`) — shakes, drops, respawns cleanly (0 collider leak!) */
  public addCrumbleTile(
    id: string,
    position: [number, number, number],
    size: [number, number, number],
    opts: {
      rotation?: [number, number, number];
      delaySec?: number;
      respawnSec?: number;
      style?: CrumbleTileStyle;
    } = {}
  ): void {
    const rot = opts.rotation ?? [0, 0, 0];
    const style: CrumbleTileStyle = opts.style ?? 'xuan_paper';
    const [w, h, l] = size;

    const colors: Record<CrumbleTileStyle, { base: number; trim: number; rough: number; coat: number }> = {
      xuan_paper: { base: 0xefe3c6, trim: 0x7b4c2e, rough: 0.82, coat: 0.05 },
      cracked_celadon: { base: 0x9ac1c2, trim: 0x4b6e72, rough: 0.24, coat: 0.85 },
      frost_glass: { base: 0xd4ecff, trim: 0x7eaac8, rough: 0.14, coat: 0.95 },
      bamboo_slat: { base: 0x8ea367, trim: 0x4e3522, rough: 0.54, coat: 0.22 },
    };
    const pal = colors[style];

    const group = new THREE.Group();
    group.position.set(...position);
    group.rotation.set(rot[0], rot[1], rot[2]);

    const deckMat = new THREE.MeshPhysicalMaterial({
      color: pal.base,
      roughness: pal.rough,
      metalness: 0.05,
      clearcoat: pal.coat,
      clearcoatRoughness: 0.16,
      transparent: true,
      opacity: style === 'frost_glass' ? 0.88 : 1.0,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.45, metalness: 0.22 });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), deckMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);

    // Subtle hairline fracture lines / bamboo slat trim so players instantly recognize fragile platforms!
    const crack1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h + 0.014, 0.055), trimMat);
    crack1.rotation.y = 0.42;
    const crack2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, h + 0.014, 0.045), trimMat);
    crack2.rotation.y = -0.68;
    crack2.position.set(w * 0.1, 0, l * 0.08);
    group.add(crack1, crack2);
    this.scene.add(group);

    // Kinematic body moves cleanly far below floor when fallen (1:1 invariant collider count!)
    const quat = eulerToQuat(rot[0], rot[1], rot[2]);
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(position[0], position[1], position[2])
        .setRotation(quat)
    );
    const br = Math.min(0.022, w * 0.1, h * 0.1, l * 0.1);
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(
        Math.max(0.08, w * 0.5 - br),
        Math.max(0.05, h * 0.5 - br),
        Math.max(0.08, l * 0.5 - br),
        br
      )
        .setFriction(style === 'frost_glass' ? 0.35 : 0.82)
        .setRestitution(0.08)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: style === 'xuan_paper' ? 'paper' : 'stone' });

    this.crumbleTiles.push({
      id,
      position: new THREE.Vector3(...position),
      size,
      rotation: rot,
      delaySec: opts.delaySec ?? 0.68,
      respawnSec: opts.respawnSec ?? 3.6,
      style,
      state: 'solid',
      stateTimer: 0,
      group,
      deckMat,
      body,
      collider,
    });
  }

  /** V6 Mechanism 3: Elastic Radial Rebound Bumpers (`bumpers`) */
  public addBumper(
    id: string,
    position: [number, number, number],
    opts: {
      radius?: number;
      height?: number;
      impulse?: number;
      style?: BumperStyle;
    } = {}
  ): void {
    const radius = opts.radius ?? 0.65;
    const height = opts.height ?? 0.95;
    const impulse = opts.impulse ?? 14.5;
    const style: BumperStyle = opts.style ?? 'bronze_drum';

    const styles: Record<BumperStyle, { body: number; glow: number; metal: number }> = {
      bronze_drum: { body: 0x8f2d22, glow: 0xf4be52, metal: 0.45 },
      jade_lotus: { body: 0x4c8a85, glow: 0x7ff5d4, metal: 0.18 },
      lantern_post: { body: 0x5c2419, glow: 0xffa64d, metal: 0.25 },
      star_orb: { body: 0x342a68, glow: 0xb6a4ff, metal: 0.55 },
    };
    const st = styles[style];

    const group = new THREE.Group();
    group.position.set(position[0], position[1], position[2]);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: st.body,
      roughness: 0.28,
      metalness: st.metal,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
    });
    const glowMat = new THREE.MeshPhysicalMaterial({
      color: st.glow,
      emissive: new THREE.Color(st.glow),
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.2,
      clearcoat: 0.85,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb48c46, roughness: 0.3, metalness: 0.85 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.05, radius * 1.12, 0.16, 16), bronzeMat);
    plinth.position.y = 0.08;
    plinth.castShadow = true;
    group.add(plinth);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, height * 0.74, 20), bodyMat);
    drum.position.y = height * 0.48;
    drum.castShadow = true;
    drum.receiveShadow = true;
    group.add(drum);

    const elasticBand = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.98, 0.095, 10, 24), glowMat);
    elasticBand.rotation.x = Math.PI / 2;
    elasticBand.position.y = height * 0.52;
    group.add(elasticBand);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.78, radius * 0.92, 0.12, 16), bronzeMat);
    cap.position.y = height * 0.90;
    cap.castShadow = true;
    group.add(cap);

    this.scene.add(group);

    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(position[0], position[1] + height * 0.5, position[2])
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.cylinder(height * 0.5, radius)
        .setFriction(0.15)
        .setRestitution(0.92)
        .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: 'bronze' });

    this.bumpers.push({
      id,
      position: new THREE.Vector3(...position),
      radius,
      height,
      impulse,
      style,
      group,
      glowMat,
      body,
      collider,
      pulseTimer: 0,
      hitCooldown: 0,
    });
  }

  /** V6 Mechanism 4: Paired Ink-Mirror / Taiji Spatial Portals (`portals`) */
  public addPortalPair(
    id: string,
    entryPos: [number, number, number],
    exitPos: [number, number, number],
    opts: {
      radius?: number;
      exitDir?: [number, number, number];
      exitSpeed?: number;
      bidirectional?: boolean;
      colorHex?: string;
      hint?: string;
    } = {}
  ): void {
    const radius = opts.radius ?? 1.05;
    const exitDir = new THREE.Vector3(...(opts.exitDir ?? [0, 0, -1]));
    if (exitDir.lengthSq() < 1e-4) exitDir.set(0, 0, -1);
    exitDir.normalize();
    const exitSpeed = opts.exitSpeed ?? 6.2;
    const bidirectional = Boolean(opts.bidirectional);
    const colorHex = opts.colorHex ?? '#5be4d2';

    const buildGateVisual = (pos: [number, number, number], isExitOnly: boolean) => {
      const g = new THREE.Group();
      // Auto-detect whether entryPos/exitPos was authored at floorTopY (default convention)
      // OR at ring center floorTopY + 1.0: sample ground directly beneath pos!
      const gHit = this.physics.sampleGroundSupport(pos[0], pos[1] + 0.6, pos[2], 2.2);
      const isFloatingRingCenter = Boolean(gHit && pos[1] - gHit.groundY > 0.55);
      const floorY = isFloatingRingCenter && gHit ? gHit.groundY : pos[1];
      g.position.set(pos[0], floorY, pos[2]);
      const col = new THREE.Color(colorHex);
      if (isExitOnly) col.offsetHSL(0.08, 0, 0.05);

      const frameMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b2218,
        roughness: 0.32,
        metalness: 0.35,
        clearcoat: 0.55,
      });
      const ringMat = new THREE.MeshPhysicalMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.9,
        roughness: 0.15,
      });
      const discMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 1.12, 0.12, 24), frameMat);
      base.position.y = 0.06;
      base.receiveShadow = true;
      g.add(base);

      const arch = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.92, 0.095, 10, 32), frameMat);
      arch.position.y = radius * 0.96;
      arch.castShadow = true;
      g.add(arch);

      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.80, 0.055, 8, 28), ringMat);
      glowRing.position.y = radius * 0.96;
      g.add(glowRing);

      const vortexDisc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.76, 24), discMat);
      vortexDisc.position.y = radius * 0.96;
      g.add(vortexDisc);

      // Orient gate face roughly toward exitDir XZ so players clearly see the exit direction!
      g.rotation.y = Math.atan2(exitDir.x, exitDir.z);
      this.scene.add(g);
      return { g, glowRing };
    };

    const entryVis = buildGateVisual(entryPos, false);
    const exitVis = buildGateVisual(exitPos, !bidirectional);

    this.portals.push({
      id,
      entryPos: new THREE.Vector3(...entryPos),
      exitPos: new THREE.Vector3(...exitPos),
      radius,
      exitDir,
      exitSpeed,
      bidirectional,
      colorHex,
      hint: opts.hint,
      entryGroup: entryVis.g,
      exitGroup: exitVis.g,
      entryRing: entryVis.glowRing,
      exitRing: exitVis.glowRing,
      cooldown: 0,
    });
  }

  /** V6 Mechanism 5: Ordered Multi-Node Sequence Puzzle Locks (`sequenceLocks`) */
  public addSequenceLock(
    id: string,
    nodes: SequenceLockNodeSpec[],
    targetType: 'gate' | 'bridge',
    targetPos: [number, number, number],
    targetSize: [number, number, number],
    opts: {
      triggerRadius?: number;
      targetRot?: [number, number, number];
      hint?: string;
      woodMat?: THREE.Material;
      bridgeMat?: THREE.Material;
    } = {}
  ): void {
    const triggerRadius = opts.triggerRadius ?? 1.15;
    const defaultColors = ['#4fc49b', '#e5a83b', '#c94c38', '#689de8', '#b77ef2'];
    const nodeRuntimes: SequenceLockNodeRuntime[] = [];

    nodes.forEach((n, idx) => {
      const hexStr = n.colorHex ?? defaultColors[idx % defaultColors.length];
      const baseColor = new THREE.Color(hexStr).getHex();
      const group = new THREE.Group();
      group.position.set(n.position[0], n.position[1], n.position[2]);

      const padMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b2419,
        roughness: 0.36,
        metalness: 0.28,
        clearcoat: 0.45,
      });
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(triggerRadius * 0.88, triggerRadius * 0.96, 0.08, 16), padMat);
      pad.position.y = 0.04;
      pad.receiveShadow = true;
      group.add(pad);

      const ringMat = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        emissive: new THREE.Color(baseColor),
        emissiveIntensity: 0.72,
        roughness: 0.22,
        clearcoat: 0.75,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(triggerRadius * 0.56, triggerRadius * 0.78, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.092;
      group.add(ring);

      const badgeTex = this.makeGlyphBadgeTexture(n.label || String(idx + 1), '#fff4dc', '#261a14');
      const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, side: THREE.DoubleSide });
      const beaconMesh = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), badgeMat);
      beaconMesh.position.y = 1.25;
      group.add(beaconMesh);

      this.scene.add(group);
      nodeRuntimes.push({
        id: n.id,
        position: new THREE.Vector3(...n.position),
        label: n.label || String(idx + 1),
        baseColor,
        group,
        ringMat,
        beaconMesh,
        lit: false,
      });
    });

    const actuator = this.createLinkedActuator(
      targetType,
      targetPos,
      targetSize,
      opts.targetRot ?? [0, 0, 0],
      2.8,
      { woodMat: opts.woodMat, bridgeMat: opts.bridgeMat }
    );

    this.sequenceLocks.push({
      id,
      nodes: nodeRuntimes,
      triggerRadius,
      targetType,
      hint: opts.hint,
      nextIndex: 0,
      solved: false,
      errorFlashTimer: 0,
      nodeCooldown: 0,
      lastWrongNodeIdx: -1,
      actuator,
    });
  }

  /** V6 Mechanism 6: Physics Modifier Surface Zones (`surfaceZones`: ice / ink_mire / accel_strip / low_gravity) */
  public addSurfaceZone(
    id: string,
    kind: SurfaceZoneKind,
    center: [number, number, number],
    halfSize: [number, number, number],
    opts: {
      direction?: [number, number, number];
      strength?: number;
      label?: string;
    } = {}
  ): void {
    const dir = new THREE.Vector3(...(opts.direction ?? [0, 0, -1]));
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
    dir.normalize();
    const strength = opts.strength ?? (kind === 'accel_strip' ? 16.0 : kind === 'low_gravity' ? 0.55 : 1.0);
    const defaultLabels: Record<SurfaceZoneKind, string> = {
      ice: '寒冰滑道 · 惯性漂移',
      ink_mire: '浓墨泥沼 · 粘滞减速（瓷珠/纸鹤轻掠）',
      accel_strip: '飞白疾墨 · 顺势提速',
      low_gravity: '太虚失重 · 轻盈浮跃',
    };
    const label = opts.label ?? defaultLabels[kind];

    const group = new THREE.Group();
    group.position.set(center[0], center[1], center[2]);
    let overlayTex: THREE.CanvasTexture | undefined;
    let particles: THREE.Points | undefined;

    const w = halfSize[0] * 2;
    const l = halfSize[2] * 2;
    const floorOffsetY = -halfSize[1] + 0.04;

    if (kind === 'ice') {
      const iceMat = new THREE.MeshPhysicalMaterial({
        color: 0xcbeeff,
        emissive: new THREE.Color(0x3a7ca5),
        emissiveIntensity: 0.22,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.62,
      });
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, l), iceMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.y = floorOffsetY;
      group.add(sheet);
    } else if (kind === 'ink_mire') {
      const mireMat = new THREE.MeshPhysicalMaterial({
        color: 0x111218,
        roughness: 0.14,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.84,
      });
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mireMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.y = floorOffsetY;
      group.add(sheet);
    } else if (kind === 'accel_strip') {
      overlayTex = this.makeChevronStripTexture('#241c18', '#ffd25a', '#df4935');
      const flowAlongX = Math.abs(dir.x) > Math.abs(dir.z);
      overlayTex.center.set(0.5, 0.5);
      if (flowAlongX) {
        overlayTex.rotation = dir.x >= 0 ? -Math.PI / 2 : Math.PI / 2;
        overlayTex.repeat.set(Math.max(1, Math.round(l / 1.8)), Math.max(1, Math.round(w / 1.8)));
      } else {
        overlayTex.rotation = dir.z <= 0 ? 0 : Math.PI;
        overlayTex.repeat.set(Math.max(1, Math.round(w / 1.8)), Math.max(1, Math.round(l / 1.8)));
      }
      const stripMat = new THREE.MeshPhysicalMaterial({
        map: overlayTex,
        emissive: new THREE.Color(0xe69f2e),
        emissiveIntensity: 0.85,
        roughness: 0.25,
        transparent: true,
        opacity: 0.88,
      });
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, l), stripMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.y = floorOffsetY;
      group.add(sheet);
    } else {
      // Low-gravity astral float zone with glowing lavender floor ring & rising sparkles
      const lowMat = new THREE.MeshBasicMaterial({
        color: 0x9b88ff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, l), lowMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.y = floorOffsetY;
      group.add(sheet);

      const pCount = 42;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() * 2 - 1) * halfSize[0];
        pPos[i * 3 + 1] = (Math.random() * 2 - 1) * halfSize[1];
        pPos[i * 3 + 2] = (Math.random() * 2 - 1) * halfSize[2];
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const pMat = new THREE.PointsMaterial({
        map: getSoftGlowSpriteTexture(),
        color: 0xc8b8ff,
        size: 0.36,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      particles = new THREE.Points(pGeo, pMat);
      group.add(particles);
    }

    this.scene.add(group);
    this.surfaceZones.push({
      id,
      kind,
      center: new THREE.Vector3(...center),
      halfSize: new THREE.Vector3(...halfSize),
      direction: dir,
      strength,
      label,
      group,
      overlayTex,
      particles,
    });
  }

  /** V6 Mechanism 7: Motorized Periodic Cam-Tilting Wave Bridges (`tiltingBridges`) */
  public addTiltingBridge(
    id: string,
    pivot: [number, number, number],
    size: [number, number, number],
    opts: {
      axis?: 'x' | 'z';
      maxAngle?: number;
      speed?: number;
      phase?: number;
      style?: TiltingBridgeStyle;
      woodMat?: THREE.Material;
    } = {}
  ): void {
    const axis: 'x' | 'z' = opts.axis === 'z' ? 'z' : 'x';
    const maxAngle = opts.maxAngle ?? 0.24;
    const speed = opts.speed ?? 1.35;
    const phase = opts.phase ?? 0;
    const style: TiltingBridgeStyle = opts.style ?? 'huali_cam';
    const [w, h, l] = size;

    const styleColors: Record<TiltingBridgeStyle, number> = {
      huali_cam: 0x8d5838,
      celadon_slab: 0x88b0b3,
      bamboo_wave: 0x7c9759,
      star_plank: 0x3f3673,
    };

    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb08b46, roughness: 0.3, metalness: 0.85 });
    const deckMat = new THREE.MeshPhysicalMaterial({
      color: styleColors[style],
      roughness: style === 'celadon_slab' ? 0.22 : 0.42,
      metalness: style === 'star_plank' ? 0.32 : 0.08,
      clearcoat: style === 'celadon_slab' || style === 'star_plank' ? 0.8 : 0.42,
    });

    const supportGroup = new THREE.Group();
    supportGroup.position.set(pivot[0], pivot[1], pivot[2]);
    const axleLen = (axis === 'x' ? w : l) + 0.52;
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, axleLen, 12), bronzeMat);
    if (axis === 'x') axle.rotation.z = Math.PI / 2;
    else axle.rotation.x = Math.PI / 2;
    axle.position.y = -h * 0.5 - 0.06;
    supportGroup.add(axle);

    const dropH = Math.max(1.4, pivot[1] + 9.55);
    for (const s of [-1, 1]) {
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, dropH, 0.28),
        opts.woodMat ?? bronzeMat
      );
      if (axis === 'x') pier.position.set(s * (w * 0.5 + 0.22), -0.32 - dropH * 0.5, 0);
      else pier.position.set(0, -0.32 - dropH * 0.5, s * (l * 0.5 + 0.22));
      pier.castShadow = true;
      supportGroup.add(pier);
    }
    this.scene.add(supportGroup);

    const deckGroup = new THREE.Group();
    deckGroup.position.set(pivot[0], pivot[1], pivot[2]);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), deckMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    deckGroup.add(deck);

    // Bronze cam-drive edge trim distinguishing motorized bridges from passive gravity seesaws
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.04, 0.24), bronzeMat);
    if (axis === 'z') band.rotation.y = Math.PI / 2;
    deckGroup.add(band);
    this.scene.add(deckGroup);

    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pivot[0], pivot[1], pivot[2])
    );
    const br = Math.min(0.024, w * 0.1, h * 0.1, l * 0.1);
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(
        Math.max(0.1, w * 0.5 - br),
        Math.max(0.06, h * 0.5 - br),
        Math.max(0.1, l * 0.5 - br),
        br
      )
        .setFriction(0.92)
        .setRestitution(0.08)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: 'wood' });

    const rt: TiltingBridgeRuntime = {
      id,
      pivot: new THREE.Vector3(...pivot),
      size,
      axis,
      maxAngle,
      speed,
      phase,
      style,
      angle: Math.sin(phase) * maxAngle,
      deckGroup,
      supportGroup,
      body,
      collider,
    };
    const rx = axis === 'x' ? rt.angle : 0;
    const rz = axis === 'z' ? rt.angle : 0;
    deckGroup.rotation.set(rx, 0, rz);
    body.setNextKinematicRotation(eulerToQuat(rx, 0, rz));
    this.tiltingBridges.push(rt);
  }

  /** V6 Mechanism 8: Horizontal Kinematic Sliding Rams / Book Presses (`pushWalls`) */
  public addPushWall(
    id: string,
    basePos: [number, number, number],
    size: [number, number, number],
    travel: number,
    opts: {
      axis?: 'x' | 'z';
      speed?: number;
      phase?: number;
      style?: PushWallStyle;
    } = {}
  ): void {
    const axis: 'x' | 'z' = opts.axis === 'z' ? 'z' : 'x';
    const speed = opts.speed ?? 1.5;
    const phase = opts.phase ?? 0;
    const style: PushWallStyle = opts.style ?? 'book_press';
    const [w, h, l] = size;

    const palette: Record<PushWallStyle, { main: number; accent: number; trim: number; glow: number }> = {
      book_press: { main: 0x3f2318, accent: 0x2c476b, trim: 0xb68d48, glow: 0xe6b450 },
      bronze_ram: { main: 0x4b3822, accent: 0x2b2016, trim: 0xd4a44a, glow: 0xffc65c },
      jade_slider: { main: 0x5c8986, accent: 0x375856, trim: 0xc2d8d4, glow: 0x7ff5d4 },
      bamboo_gate: { main: 0x536c3e, accent: 0x3a2618, trim: 0xc0954d, glow: 0xdbe69c },
    };
    const pal = palette[style];
    const mainMat = new THREE.MeshPhysicalMaterial({
      color: pal.main,
      roughness: 0.34,
      metalness: style === 'bronze_ram' ? 0.72 : 0.14,
      clearcoat: 0.48,
      clearcoatRoughness: 0.22,
    });
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: pal.accent,
      roughness: 0.36,
      metalness: style === 'bronze_ram' ? 0.55 : 0.2,
      clearcoat: 0.45,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: pal.trim,
      roughness: 0.28,
      metalness: 0.85,
      clearcoat: 0.3,
    });
    const glowMat = new THREE.MeshPhysicalMaterial({
      color: pal.glow,
      emissive: new THREE.Color(pal.glow),
      emissiveIntensity: 1.45,
      roughness: 0.2,
      clearcoat: 0.8,
    });

    // Telegraph floor rail showing full horizontal sweep span
    const railGroup = new THREE.Group();
    railGroup.position.set(basePos[0], basePos[1] - h * 0.5 + 0.03, basePos[2]);
    const railSpan = travel * 2 + (axis === 'x' ? w : l);
    const railMesh = new THREE.Mesh(
      new THREE.BoxGeometry(axis === 'x' ? railSpan : 0.28, 0.05, axis === 'z' ? railSpan : 0.28),
      trimMat
    );
    railGroup.add(railMesh);
    this.scene.add(railGroup);

    const wallGroup = new THREE.Group();
    wallGroup.position.set(...basePos);

    // Core carved timber/bronze block
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.92, l * 0.94), mainMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    wallGroup.add(slab);

    // Stepped carved top & bottom moldings
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, l + 0.08), trimMat);
    trimTop.position.y = h * 0.5 - 0.04;
    trimTop.castShadow = true;
    const trimBot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.12, l + 0.06), accentMat);
    trimBot.position.y = -h * 0.5 + 0.06;
    wallGroup.add(trimTop, trimBot);

    // Corner bronze-riveted stiles
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, h * 0.96, 0.14), trimMat);
        post.position.set(sx * (w * 0.5 - 0.06), 0, sz * (l * 0.5 - 0.06));
        post.castShadow = true;
        wallGroup.add(post);
      }
    }

    // Recessed ornamental panel + octagonal gilded boss & glowing jade/amber medallion on the pushing faces!
    const medR = Math.min(w, h, l) * 0.24;
    if (axis === 'x') {
      const recess = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, h * 0.62, Math.max(0.24, l * 0.68)), accentMat);
      wallGroup.add(recess);
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(medR * 1.25, medR * 1.32, w + 0.08, 8), trimMat);
      boss.rotation.z = Math.PI / 2;
      const gem = new THREE.Mesh(new THREE.CylinderGeometry(medR * 0.78, medR * 0.78, w + 0.11, 16), glowMat);
      gem.rotation.z = Math.PI / 2;
      wallGroup.add(boss, gem);
    } else {
      const recess = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.24, w * 0.68), h * 0.62, l + 0.02), accentMat);
      wallGroup.add(recess);
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(medR * 1.25, medR * 1.32, l + 0.08, 8), trimMat);
      boss.rotation.x = Math.PI / 2;
      const gem = new THREE.Mesh(new THREE.CylinderGeometry(medR * 0.78, medR * 0.78, l + 0.11, 16), glowMat);
      gem.rotation.x = Math.PI / 2;
      wallGroup.add(boss, gem);
    }

    this.scene.add(wallGroup);

    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(basePos[0], basePos[1], basePos[2])
    );
    const br = Math.min(0.03, w * 0.1, h * 0.1, l * 0.1);
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(
        Math.max(0.1, w * 0.5 - br),
        Math.max(0.1, h * 0.5 - br),
        Math.max(0.1, l * 0.5 - br),
        br
      )
        .setFriction(0.25)
        .setRestitution(0.32)
        .setCollisionGroups(INTERACTION_GROUPS.MECHANISM)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'track', surface: 'wood' });

    const baseVec = new THREE.Vector3(...basePos);
    this.pushWalls.push({
      id,
      basePos: baseVec,
      size,
      axis,
      travel,
      speed,
      phase,
      style,
      currentPos: baseVec.clone(),
      prevPos: baseVec.clone(),
      wallGroup,
      railGroup,
      body,
      collider,
      hitCooldown: 0,
    });
  }

  /** V6 Mechanism 9: Radial Taiji Polarity Vortex Wells (`vortexWells`) */
  public addVortexWell(
    id: string,
    center: [number, number, number],
    radius: number,
    opts: {
      strength?: number;
      polarity?: VortexPolarity;
      affectsOnlyMagnetic?: boolean;
    } = {}
  ): void {
    const strength = opts.strength ?? 14.0;
    const polarity: VortexPolarity = opts.polarity ?? 'attract';
    const affectsOnlyMagnetic = Boolean(opts.affectsOnlyMagnetic);

    const colHex =
      polarity === 'attract' ? 0x52a8ff : polarity === 'repel' ? 0xff6e42 : 0xc07cff;

    const group = new THREE.Group();
    group.position.set(center[0], center[1], center[2]);

    const ringMat = new THREE.MeshPhysicalMaterial({
      color: colHex,
      emissive: new THREE.Color(colHex),
      emissiveIntensity: 1.75,
      transparent: true,
      opacity: 0.72,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });

    const outerRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.86, radius * 0.96, 36), ringMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.04;
    group.add(outerRing);

    const swirlGroup = new THREE.Group();
    for (let i = 0; i < 2; i++) {
      const arc = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.34, radius * 0.46, 20, 1, i * Math.PI, Math.PI * 0.72),
        ringMat
      );
      arc.rotation.x = -Math.PI / 2;
      arc.position.y = 0.055;
      swirlGroup.add(arc);
    }
    const coreDot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 16), ringMat);
    coreDot.position.y = 0.05;
    swirlGroup.add(coreDot);
    group.add(swirlGroup);

    this.scene.add(group);
    this.vortexWells.push({
      id,
      center: new THREE.Vector3(...center),
      radius,
      strength,
      polarity,
      affectsOnlyMagnetic,
      group,
      swirlGroup,
      ringMat,
    });
  }

  /** V6 Mechanism 10: Coupled Pulley Twin-Platform Counterweights (`counterweights`) */
  public addCounterweightPair(
    id: string,
    platformA: [number, number, number],
    platformB: [number, number, number],
    sizeA: [number, number, number],
    sizeB: [number, number, number],
    travelY: number,
    requiredDeltaMass: number,
    opts: {
      latchOnBlock?: boolean;
      hint?: string;
      woodMat?: THREE.Material;
    } = {}
  ): void {
    const bronzeMat = new THREE.MeshPhysicalMaterial({
      color: 0xb08a48,
      roughness: 0.3,
      metalness: 0.85,
      clearcoat: 0.25,
    });
    const woodMat =
      opts.woodMat ??
      new THREE.MeshPhysicalMaterial({ color: 0x4c271b, roughness: 0.34, clearcoat: 0.44 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc9a968, roughness: 0.55, metalness: 0.45 });

    const glowMatA = new THREE.MeshPhysicalMaterial({
      color: 0xf4c45c,
      emissive: new THREE.Color(0xe69f2e),
      emissiveIntensity: 1.0,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });
    const glowMatB = new THREE.MeshPhysicalMaterial({
      color: 0x72e8c0,
      emissive: new THREE.Color(0x45c8a0),
      emissiveIntensity: 1.0,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });

    const buildPlatform = (
      pos: [number, number, number],
      size: [number, number, number],
      glowMat: THREE.MeshPhysicalMaterial
    ) => {
      const g = new THREE.Group();
      g.position.set(pos[0], pos[1], pos[2]);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), woodMat);
      slab.position.y = -size[1] * 0.5;
      slab.castShadow = true;
      slab.receiveShadow = true;
      g.add(slab);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(size[0] + 0.14, 0.12, size[2] + 0.14), bronzeMat);
      trim.position.y = -0.06;
      g.add(trim);

      const ringR = Math.min(size[0], size[2]) * 0.32;
      const ring = new THREE.Mesh(new THREE.RingGeometry(ringR * 0.7, ringR, 20), glowMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      g.add(ring);
      this.scene.add(g);

      const body = this.physics.world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pos[0], pos[1] - size[1] * 0.5, pos[2])
      );
      const br = Math.min(0.024, size[0] * 0.1, size[1] * 0.1, size[2] * 0.1);
      const collider = this.physics.world.createCollider(
        RAPIER.ColliderDesc.roundCuboid(
          Math.max(0.15, size[0] * 0.5 - br),
          Math.max(0.06, size[1] * 0.5 - br),
          Math.max(0.15, size[2] * 0.5 - br),
          br
        )
          .setFriction(0.92)
          .setRestitution(0.06)
          .setCollisionGroups(INTERACTION_GROUPS.WORLD)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
        body
      );
      this.physics.registerTag(collider, { kind: 'track', surface: 'wood' });
      return { g, body, collider };
    };

    const pA = buildPlatform(platformA, sizeA, glowMatA);
    const pB = buildPlatform(platformB, sizeB, glowMatB);

    // Overhead Bronze Pulley Beam connecting Platform A <-> Platform B visually!
    const archGroup = new THREE.Group();
    const beamY = Math.max(platformA[1], platformB[1]) + Math.abs(travelY) + 3.6;
    const vecA = new THREE.Vector3(platformA[0], beamY, platformA[2]);
    const vecB = new THREE.Vector3(platformB[0], beamY, platformB[2]);
    const spanVec = vecB.clone().sub(vecA);
    const spanLen = Math.max(0.8, spanVec.length());
    const midBeam = vecA.clone().add(vecB).multiplyScalar(0.5);

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, spanLen + 0.6, 10), bronzeMat);
    beam.position.copy(midBeam);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), spanVec.clone().normalize());
    beam.castShadow = true;
    archGroup.add(beam);

    for (const pt of [vecA, vecB]) {
      const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 18), bronzeMat);
      pulley.position.copy(pt);
      archGroup.add(pulley);
    }

    const ropeGeo = new THREE.CylinderGeometry(0.036, 0.036, 1.0, 6);
    const ropeA = new THREE.Mesh(ropeGeo, ropeMat);
    const ropeB = new THREE.Mesh(ropeGeo, ropeMat);
    archGroup.add(ropeA, ropeB);
    this.scene.add(archGroup);

    const rt: CounterweightPairRuntime = {
      id,
      platformA: new THREE.Vector3(...platformA),
      platformB: new THREE.Vector3(...platformB),
      sizeA,
      sizeB,
      travelY,
      requiredDeltaMass,
      latchOnBlock: opts.latchOnBlock !== false,
      hint: opts.hint,
      progress: 0,
      latched: false,
      active: false,
      currentTopA: platformA[1],
      currentTopB: platformB[1],
      archGroup,
      groupA: pA.g,
      groupB: pB.g,
      ropeA,
      ropeB,
      glowMatA,
      glowMatB,
      bodyA: pA.body,
      colliderA: pA.collider,
      bodyB: pB.body,
      colliderB: pB.collider,
    };
    this.syncCounterweightPair(rt, beamY);
    this.counterweights.push(rt);
  }

  private syncCounterweightPair(cw: CounterweightPairRuntime, beamY?: number): void {
    const ease = cw.progress * cw.progress * (3 - 2 * cw.progress);
    const topA = cw.platformA.y - cw.travelY * ease;
    const topB = cw.platformB.y + cw.travelY * ease;
    cw.currentTopA = topA;
    cw.currentTopB = topB;

    cw.groupA.position.set(cw.platformA.x, topA, cw.platformA.z);
    cw.bodyA.setNextKinematicTranslation({
      x: cw.platformA.x,
      y: topA - cw.sizeA[1] * 0.5,
      z: cw.platformA.z,
    });
    cw.groupB.position.set(cw.platformB.x, topB, cw.platformB.z);
    cw.bodyB.setNextKinematicTranslation({
      x: cw.platformB.x,
      y: topB - cw.sizeB[1] * 0.5,
      z: cw.platformB.z,
    });

    const topAnchorY = beamY ?? Math.max(cw.platformA.y, cw.platformB.y) + Math.abs(cw.travelY) + 3.6;
    const lenA = Math.max(0.2, topAnchorY - topA);
    const lenB = Math.max(0.2, topAnchorY - topB);
    cw.ropeA.position.set(cw.platformA.x, topA + lenA * 0.5, cw.platformA.z);
    cw.ropeA.scale.set(1, lenA, 1);
    cw.ropeB.position.set(cw.platformB.x, topB + lenB * 0.5, cw.platformB.z);
    cw.ropeB.scale.set(1, lenB, 1);

    const lit = cw.active || cw.latched;
    cw.glowMatA.emissiveIntensity = lit ? 2.0 : 0.85;
    cw.glowMatB.emissiveIntensity = lit ? 2.1 : 0.85;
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
    callbacks: MechanismUpdateCallbacks,
    externalWeights: ExternalWeightBody[] = []
  ): {
    inWind: boolean;
    inMagnetic: boolean;
    nearLowGate: boolean;
    windVec: THREE.Vector3;
    activeTimedSec: number | null;
    activeTimedLabel: string;
    activeSurfaceZoneLabel: string;
  } {
    this.time += dt;
    const ballPos = ball.getPosition(new THREE.Vector3());
    const windVec = new THREE.Vector3();
    let inWind = false;
    let inMagnetic = false;
    let nearLowGate = false;
    let activeTimedSec: number | null = null;
    let activeTimedLabel = '';
    let activeSurfaceZoneLabel = '';

    const counts = ball.getPropCounts();
    const massFactor = ball.getTotalMassFactor();

    // 1. Wind & Thermal Updraft Zones
    for (const wz of this.windZones) {
      if (wz.disabled) continue;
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

    // 4. Hanging Bronze Bells (single & multi-bell resonance) & Lowering Xuan Drawbridge
    for (const bb of this.bellBridges) {
      for (const node of bb.bells) {
        const acc = -22.0 * node.swingAngle - 2.4 * node.swingVel;
        node.swingVel += acc * dt;
        node.swingAngle += node.swingVel * dt;
        node.mesh.rotation.z = node.swingAngle;

        if (node.shockAge >= 0) {
          node.shockAge += dt;
          const s = 1 + node.shockAge * 6.5;
          node.shockRing.scale.set(s, s, s);
          (node.shockRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - node.shockAge * 1.3);
          if (node.shockAge > 0.85) node.shockAge = -1;
        }
      }
      if (bb.bells.length > 0) {
        bb.bellSwingAngle = bb.bells[0].swingAngle;
        bb.bellSwingVel = bb.bells[0].swingVel;
      }

      if (bb.rung && bb.bridgeProgress < 1) {
        bb.bridgeProgress = Math.min(1, bb.bridgeProgress + dt * 0.58);
        this.syncBridgeTransform(bb);
      }
    }

    // 5. Ink Puddles (core radius heal + v7 +35 Ink Economy refill on 8s per-puddle cooldown!)
    for (const ip of this.inkPuddles) {
      if (ip.cooldown > 0) ip.cooldown -= dt;
      if (ip.inkRefillCooldown > 0) ip.inkRefillCooldown = Math.max(0, ip.inkRefillCooldown - dt);
      const pulse = 0.85 + 0.35 * ((Math.sin(this.time * 2.8) + 1) * 0.5);
      ip.rippleRing.scale.set(pulse, pulse, 1);
      (ip.rippleRing.material as THREE.MeshBasicMaterial).opacity = 0.38 - (pulse - 0.85) * 0.55;

      const distXZ = Math.hypot(ballPos.x - ip.center.x, ballPos.z - ip.center.z);
      if (distXZ <= ip.radius + 0.25 && Math.abs(ballPos.y - ip.center.y) < 0.95) {
        if (ip.cooldown <= 0 && ball.absorbInk()) {
          ip.cooldown = 3.5;
          callbacks.onPuddleHeal();
        }
        if (ip.inkRefillCooldown <= 0) {
          ip.inkRefillCooldown = 8.0;
          callbacks.onPuddleInkRefill?.(ip.id, 35);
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

      // Subtle living breeze baseline oscillation (±0.025 rad) + real gravitational lever torque from ball AND player-drawn ink_weight blocks!
      const breezeTarget = Math.sin((this.time * Math.PI * 2) / ss.period + ss.phase) * 0.028;
      let leverTorque = 0;
      const dirSign = ss.axis === 'x' ? 1 : -1;
      if (onPlank) {
        const normLever = THREE.MathUtils.clamp(leverCoord / halfSpan, -1, 1);
        // For axis='x': +Z end drops when rotation.x > 0 (since y' = -z*sin(rx)), so +leverZ -> +angAcc!
        // For axis='z': +X end drops when rotation.z < 0 (since y' = +x*sin(rz)), so +leverX -> -angAcc!
        const weightGain = THREE.MathUtils.clamp(massFactor / 4.2, 0.85, 2.2);
        leverTorque += dirSign * normLever * weightGain * 1.95;
      }
      for (const ew of externalWeights) {
        const ewRelX = ew.pos.x - ss.pivot.x;
        const ewRelZ = ew.pos.z - ss.pivot.z;
        const ewRelY = ew.pos.y - ss.pivot.y;
        const ewLever = ss.axis === 'x' ? ewRelZ : ewRelX;
        const ewCross = ss.axis === 'x' ? ewRelX : ewRelZ;
        if (
          Math.abs(ewLever) <= halfSpan + 0.35 &&
          Math.abs(ewCross) <= halfCross + 0.35 &&
          ewRelY >= -0.45 &&
          ewRelY <= ew.size + 0.95
        ) {
          const normLever = THREE.MathUtils.clamp(ewLever / halfSpan, -1, 1);
          const weightGain = THREE.MathUtils.clamp(ew.mass / 4.2, 1.0, 2.6);
          leverTorque += dirSign * normLever * weightGain * 1.95;
        }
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

      if (pt.paused) {
        // When frozen by a Dragon Valve switch, crushers smoothly retract high so the corridor stays safely passable!
        if (pt.mode === 'crusher' && pt.currentFrac < 1.0) {
          pt.currentFrac = Math.min(1.0, pt.currentFrac + dt * 2.4);
          this.syncPistonTransform(pt, pt.currentFrac);
        }
        continue;
      }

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

        pt.currentFrac = frac;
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
        pt.currentFrac = frac;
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

    // 12. V5 Puzzle Mechanism 1: Counterweight Bagua Pressure Plates & Timed Speed-Gate Pads
    for (const pp of this.pressurePlates) {
      if (pp.tooLightCooldown > 0) pp.tooLightCooldown = Math.max(0, pp.tooLightCooldown - dt);

      const distBallXZ = Math.hypot(ballPos.x - pp.position.x, ballPos.z - pp.position.z);
      const ballOnPlate =
        distBallXZ <= pp.radius + ball.coreRadius * 0.45 &&
        ballPos.y >= pp.position.y - 0.35 &&
        ballPos.y <= pp.position.y + ball.coreRadius + 0.85;

      let blockWeightOnPlate = 0;
      for (const blk of this.puzzleBlocks) {
        const btr = blk.body.translation();
        const bDistXZ = Math.hypot(btr.x - pp.position.x, btr.z - pp.position.z);
        if (bDistXZ <= pp.radius + blk.size * 0.45 && Math.abs(btr.y - (pp.position.y + blk.size * 0.5)) < 0.85) {
          blockWeightOnPlate += 12.0;
        }
      }
      for (const ew of externalWeights) {
        const eDistXZ = Math.hypot(ew.pos.x - pp.position.x, ew.pos.z - pp.position.z);
        if (eDistXZ <= pp.radius + ew.size * 0.45 && Math.abs(ew.pos.y - (pp.position.y + ew.size * 0.5)) < 1.05) {
          blockWeightOnPlate += ew.mass;
        }
      }

      const totalWeight = (ballOnPlate ? massFactor : 0) + blockWeightOnPlate;
      const weightedEnough = totalWeight >= pp.requiredMass;

      if (weightedEnough) {
        if (pp.latch) {
          pp.latched = true;
        }
        if (pp.timedSec && pp.timedSec > 0) {
          pp.timerRemaining = pp.timedSec;
          pp.countdownTickAccum = 0;
        }
        if (!pp.active) {
          pp.active = true;
          callbacks.onPlateActivated?.(pp.id, pp.targetType, pp.timedSec, pp.hint);
        }
      } else {
        if (ballOnPlate && !pp.latched && pp.timerRemaining <= 0 && pp.tooLightCooldown <= 0) {
          pp.tooLightCooldown = 2.4;
          callbacks.onPlateTooLight?.(pp.id, totalWeight, pp.requiredMass);
        }
        if (!pp.latched) {
          if (pp.timedSec && pp.timerRemaining > 0) {
            pp.timerRemaining = Math.max(0, pp.timerRemaining - dt);
            if (pp.timerRemaining > 0 && pp.timerRemaining <= 2.0) {
              const tickPeriod = pp.timerRemaining <= 1.0 ? 0.28 : 0.48;
              pp.countdownTickAccum += dt;
              if (pp.countdownTickAccum >= tickPeriod) {
                pp.countdownTickAccum = 0;
                callbacks.onPlateCountdownTick?.(pp.id, pp.timerRemaining);
              }
            }
            if (pp.timerRemaining > 0 && (activeTimedSec === null || pp.timerRemaining < activeTimedSec)) {
              activeTimedSec = pp.timerRemaining;
              activeTimedLabel = pp.targetType === 'gate' ? '限时石门' : '限时机关';
            }
            if (pp.timerRemaining <= 0 && pp.active) {
              pp.active = false;
              callbacks.onPlateDeactivated?.(pp.id);
            }
          } else if (pp.active) {
            pp.active = false;
            callbacks.onPlateDeactivated?.(pp.id);
          }
        }
      }

      // Smooth visual depression of Plate_Disc (-0.10m full, -0.028m partial feedback when too light)
      const targetDepress = pp.active || pp.latched ? 1.0 : ballOnPlate ? 0.28 : 0.0;
      pp.depressProgress += (targetDepress - pp.depressProgress) * Math.min(1, dt * 11.0);
      pp.plateGroup.position.y = -0.10 * pp.depressProgress;

      // Luminous emissive color shift (cool jade idle -> radiant gilded gold >= 1.95 for Bloom when active!)
      const isLit = pp.active || pp.latched;
      const blinkUrgent =
        !pp.latched && pp.timerRemaining > 0 && pp.timerRemaining <= 2.0 && Math.sin(this.time * 18.0) > 0;
      const targetHex = blinkUrgent ? 0xff5a36 : isLit ? 0xffd258 : pp.timedSec ? 0xe5a438 : 0x4fb89b;
      const targetIntensity = blinkUrgent ? 2.25 : isLit ? 2.05 : 0.78;
      pp.ringMat.emissive.setHex(targetHex);
      pp.ringMat.emissiveIntensity = targetIntensity;
      for (const gm of pp.extraGlowMats) {
        gm.emissive.setHex(targetHex);
        gm.emissiveIntensity = targetIntensity;
      }

      this.updateLinkedActuator(pp.actuator, dt, pp.active || pp.latched, ball, ballPos);
    }

    // 13. V5 Puzzle Mechanism 2: Pushable Counterweight Bronze-Granite Blocks & Sockets
    for (const blk of this.puzzleBlocks) {
      if (!blk.locked) {
        const tr = blk.body.translation();
        const rot = blk.body.rotation();
        blk.meshGroup.position.set(tr.x, tr.y, tr.z);
        blk.meshGroup.quaternion.set(rot.x, rot.y, rot.z, rot.w);

        // Zero-softlock auto-respawn 0.6s after dropping off the platform (y < spawn.y - 2.4)
        if (tr.y < blk.spawn.y - 2.4 || tr.y < blk.fallY) {
          blk.dropTimer += dt;
          if (blk.dropTimer >= 0.6) {
            blk.dropTimer = 0;
            blk.body.setTranslation({ x: blk.spawn.x, y: blk.spawn.y + 0.08, z: blk.spawn.z }, true);
            blk.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
            blk.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
            blk.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
            blk.meshGroup.position.set(blk.spawn.x, blk.spawn.y + 0.08, blk.spawn.z);
            blk.meshGroup.quaternion.identity();
            callbacks.onBlockRespawned?.(blk.id);
          }
        } else {
          blk.dropTimer = 0;
          // Magnetic snap into socketPos within socketRadius!
          const distXZ = Math.hypot(tr.x - blk.socketPos.x, tr.z - blk.socketPos.z);
          if (distXZ <= blk.socketRadius && Math.abs(tr.y - (blk.socketPos.y + blk.size * 0.5)) < 0.85) {
            blk.locked = true;
            blk.lockLerp = 0;
            blk.lockStartPos.set(tr.x, tr.y, tr.z);
            blk.shockAge = 0;
            blk.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
            blk.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
            blk.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
            blk.socketRingMat.color.setHex(0x66ffc8);
            blk.socketRingMat.emissive.setHex(0x52f5be);
            blk.socketRingMat.emissiveIntensity = 2.05;
            callbacks.onBlockLocked?.(blk.id, blk.targetType, blk.hint);
          }
        }
      } else {
        // Smooth magnetic settle into exact carved mortise socket
        blk.lockLerp = Math.min(1, blk.lockLerp + dt * 4.5);
        const ease = 1 - Math.pow(1 - blk.lockLerp, 3);
        const tx = THREE.MathUtils.lerp(blk.lockStartPos.x, blk.socketPos.x, ease);
        const ty = THREE.MathUtils.lerp(blk.lockStartPos.y, blk.socketPos.y + blk.size * 0.5 - 0.04, ease);
        const tz = THREE.MathUtils.lerp(blk.lockStartPos.z, blk.socketPos.z, ease);
        blk.meshGroup.position.set(tx, ty, tz);
        blk.meshGroup.quaternion.identity();
        blk.body.setNextKinematicTranslation({ x: tx, y: ty, z: tz });
        blk.body.setNextKinematicRotation({ x: 0, y: 0, z: 0, w: 1 });
      }

      if (blk.shockAge >= 0) {
        blk.shockAge += dt;
        const s = 1 + blk.shockAge * 5.8;
        blk.shockRing.scale.set(s, s, s);
        (blk.shockRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - blk.shockAge * 1.35);
        if (blk.shockAge > 0.8) blk.shockAge = -1;
      }

      if (blk.actuator) {
        this.updateLinkedActuator(blk.actuator, dt, blk.locked, ball, ballPos);
      }
    }

    // 14. V5 Puzzle Mechanism 3: Rotating Bagua Compass Turntables (0.65 Tangential Surface Coupling!)
    for (const tt of this.turntables) {
      // Viewed from +Y above: clockwise = negative Y rotation (-speed), counter-clockwise = +speed
      const omega = tt.clockwise ? -tt.speed : tt.speed;
      tt.angle += omega * dt;
      tt.discGroup.rotation.y = tt.angle;
      tt.body.setNextKinematicTranslation({
        x: tt.center.x,
        y: tt.center.y - tt.height * 0.5,
        z: tt.center.z,
      });
      tt.body.setNextKinematicRotation(eulerToQuat(0, tt.angle, 0));

      const dx = ballPos.x - tt.center.x;
      const dz = ballPos.z - tt.center.z;
      const dy = ballPos.y - tt.center.y;
      const rXZ = Math.hypot(dx, dz);
      const onDisc = rXZ <= tt.radius + 0.16 && dy >= -0.25 && dy <= ball.coreRadius + 0.48;

      if (onDisc) {
        const lv = ball.body.linvel();
        // Exact circular-arc surface transport at 0.65 coupling weight (zero outward Euler spiral, smooth WASD escape!)
        const dTheta = omega * dt * 0.65;
        const c = Math.cos(dTheta);
        const s = Math.sin(dTheta);
        // Three.js Y-rotation maps (x, z) -> (x*c + z*s, -x*s + z*c)
        const rotX = dx * c + dz * s;
        const rotZ = -dx * s + dz * c;
        const shiftX = rotX - dx;
        const shiftZ = rotZ - dz;

        if (Math.abs(lv.y) < 1.3) {
          const tr = ball.body.translation();
          ball.body.setTranslation(
            { x: tr.x + shiftX, y: Math.max(tr.y, tt.center.y + ball.coreRadius - 0.04), z: tr.z + shiftZ },
            true
          );
        }

        // Tangential momentum flow v_tan = (0, omega, 0) x (dx, 0, dz) = (omega*dz, 0, -omega*dx)
        const vTanX = omega * dz;
        const vTanZ = -omega * dx;
        ball.body.applyImpulse(
          { x: vTanX * 0.65 * dt * 3.4, y: 0, z: vTanZ * 0.65 * dt * 3.4 },
          true
        );
      }
    }

    // 15. V5 Puzzle Mechanism 4: Dragon-Head Wind/Mechanism Valve Switches
    for (const sw of this.switches) {
      if (sw.debounceCooldown > 0) sw.debounceCooldown = Math.max(0, sw.debounceCooldown - dt);

      if (sw.activated && sw.durationSec && sw.durationSec > 0) {
        sw.activeTimer = Math.max(0, sw.activeTimer - dt);
        if (sw.activeTimer > 0 && (activeTimedSec === null || sw.activeTimer < activeTimedSec)) {
          activeTimedSec = sw.activeTimer;
          activeTimedLabel = sw.action === 'pause_piston' ? '印捣冻结' : '风阀生效';
        }
        if (sw.activeTimer <= 0) {
          sw.activated = false;
          this.applySwitchEffect(sw, false);
          callbacks.onSwitchTriggered?.(sw.id, sw.action, false, 0, sw.hint);
        }
      }

      // Smooth 90° spring-damper animation on Valve_Vane (0° idle <-> 90° activated!)
      const targetAngle = sw.activated ? Math.PI * 0.5 : 0;
      const vAcc = 46.0 * (targetAngle - sw.vaneAngle) - 8.5 * sw.vaneVel;
      sw.vaneVel += vAcc * dt;
      sw.vaneAngle += sw.vaneVel * dt;
      sw.vaneTargetNode.rotation.y = sw.vaneBaseRotY + sw.vaneAngle;

      // Emissive beacon color shift (golden target waiting -> celadon-jade active glow for Bloom!)
      sw.haloMat.color.setHex(sw.activated ? 0x72f5cb : 0xffd268);
      sw.haloMat.emissive.setHex(sw.activated ? 0x45e8b6 : 0xf4aa36);
      sw.haloMat.emissiveIntensity = sw.activated ? 1.95 : 1.45;

      if (sw.shockAge >= 0) {
        sw.shockAge += dt;
        const s = 1 + sw.shockAge * 6.0;
        sw.shockRing.scale.set(s, s, s);
        (sw.shockRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - sw.shockAge * 1.4);
        if (sw.shockAge > 0.78) sw.shockAge = -1;
      }

      if (sw.actuator) {
        this.updateLinkedActuator(sw.actuator, dt, sw.activated, ball, ballPos);
      }
    }

    // 16. V6 Mechanism 1: Animated Directional Conveyor Belts
    for (const cv of this.conveyors) {
      const spd = cv.velocity.length();
      const sign = cv.reversed ? -1 : 1;
      cv.stripeTex.offset.y -= sign * Math.max(0.5, spd * 0.24) * dt;

      const ry = cv.rotation[1] || 0;
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const relX = ballPos.x - cv.position.x;
      const relZ = ballPos.z - cv.position.z;
      const localX = relX * cosY - relZ * sinY;
      const localZ = relX * sinY + relZ * cosY;
      const topY = cv.position.y + cv.size[1] * 0.5;
      const onBelt =
        Math.abs(localX) <= cv.size[0] * 0.5 + 0.14 &&
        Math.abs(localZ) <= cv.size[2] * 0.5 + 0.14 &&
        ballPos.y >= topY - 0.25 &&
        ballPos.y <= topY + ball.coreRadius + 0.45;

      if (onBelt && spd > 0.05) {
        const lv = ball.body.linvel();
        if (Math.abs(lv.y) < 1.8) {
          // Smooth belt velocity carry + tangential traction impulse
          const tr = ball.body.translation();
          ball.body.setTranslation(
            {
              x: tr.x + cv.velocity.x * dt * 0.55,
              y: tr.y,
              z: tr.z + cv.velocity.z * dt * 0.55,
            },
            true
          );
        }
        ball.body.applyImpulse(
          { x: cv.velocity.x * 2.4 * dt, y: cv.velocity.y * 2.4 * dt, z: cv.velocity.z * 2.4 * dt },
          true
        );
      }

      // Also carry pushable puzzle blocks resting on conveyors!
      for (const blk of this.puzzleBlocks) {
        if (blk.locked) continue;
        const btr = blk.body.translation();
        const bdx = btr.x - cv.position.x;
        const bdz = btr.z - cv.position.z;
        const blx = bdx * cosY - bdz * sinY;
        const blz = bdx * sinY + bdz * cosY;
        if (
          Math.abs(blx) <= cv.size[0] * 0.5 + 0.2 &&
          Math.abs(blz) <= cv.size[2] * 0.5 + 0.2 &&
          Math.abs(btr.y - (topY + blk.size * 0.5)) < 0.55
        ) {
          blk.body.applyImpulse({ x: cv.velocity.x * 1.8 * dt, y: 0, z: cv.velocity.z * 1.8 * dt }, true);
        }
      }
    }

    // 17. V6 Mechanism 2: Fragile Timed Crumble Tiles
    for (const ct of this.crumbleTiles) {
      const topY = ct.position.y + ct.size[1] * 0.5;
      if (ct.state === 'solid') {
        const onTile =
          Math.abs(ballPos.x - ct.position.x) <= ct.size[0] * 0.5 + 0.16 &&
          Math.abs(ballPos.z - ct.position.z) <= ct.size[2] * 0.5 + 0.16 &&
          ballPos.y >= topY - 0.22 &&
          ballPos.y <= topY + ball.coreRadius + 0.36;
        if (onTile) {
          ct.state = 'shaking';
          ct.stateTimer = ct.delaySec;
          callbacks.onCrumbleTile?.(ct.id, false);
        }
      } else if (ct.state === 'shaking') {
        ct.stateTimer -= dt;
        const jitter = 0.045;
        ct.group.position.set(
          ct.position.x + (Math.random() - 0.5) * jitter * 2,
          ct.position.y - (1 - Math.max(0, ct.stateTimer / ct.delaySec)) * 0.06,
          ct.position.z + (Math.random() - 0.5) * jitter * 2
        );
        ct.deckMat.emissive.setHex(0xd95634);
        ct.deckMat.emissiveIntensity = 0.45 + 0.4 * Math.sin(this.time * 36.0);
        if (ct.stateTimer <= 0) {
          ct.state = 'fallen';
          ct.stateTimer = ct.respawnSec;
          ct.group.visible = false;
          // Move kinematic collider far out of play while fallen (preserves exact collider count!)
          ct.body.setNextKinematicTranslation({ x: ct.position.x, y: ct.position.y - 30.0, z: ct.position.z });
          callbacks.onCrumbleTile?.(ct.id, true);
        }
      } else {
        ct.stateTimer -= dt;
        if (ct.stateTimer <= 0) {
          ct.state = 'solid';
          ct.group.visible = true;
          ct.group.position.copy(ct.position);
          ct.deckMat.emissive.setHex(0x000000);
          ct.deckMat.emissiveIntensity = 0;
          ct.body.setNextKinematicTranslation({ x: ct.position.x, y: ct.position.y, z: ct.position.z });
        }
      }
    }

    // 18. V6 Mechanism 3: Elastic Radial Rebound Bumpers
    for (const bp of this.bumpers) {
      if (bp.hitCooldown > 0) bp.hitCooldown = Math.max(0, bp.hitCooldown - dt);
      if (bp.pulseTimer > 0) {
        bp.pulseTimer = Math.max(0, bp.pulseTimer - dt);
        const s = 1.0 + Math.sin((bp.pulseTimer / 0.28) * Math.PI) * 0.24;
        bp.group.scale.set(s, 1.0 / Math.sqrt(s), s);
        bp.glowMat.emissiveIntensity = 1.35 + (bp.pulseTimer / 0.28) * 1.4;
      } else {
        bp.group.scale.set(1, 1, 1);
        bp.glowMat.emissiveIntensity = 1.35;
      }

      if (bp.hitCooldown <= 0) {
        const dx = ballPos.x - bp.position.x;
        const dz = ballPos.z - bp.position.z;
        const distXZ = Math.hypot(dx, dz);
        const inHeight =
          ballPos.y >= bp.position.y - 0.15 &&
          ballPos.y <= bp.position.y + bp.height + ball.coreRadius * 0.8;
        if (inHeight && distXZ <= bp.radius + ball.coreRadius + 0.12) {
          const nx = distXZ > 0.02 ? dx / distXZ : 1;
          const nz = distXZ > 0.02 ? dz / distXZ : 0;
          const resist = THREE.MathUtils.clamp(4.4 / massFactor, 0.62, 1.2);
          ball.body.applyImpulse(
            { x: nx * bp.impulse * resist, y: Math.min(3.5, bp.impulse * 0.18), z: nz * bp.impulse * resist },
            true
          );
          ball.triggerSquash(-2.8);
          bp.pulseTimer = 0.28;
          bp.hitCooldown = 0.24;
          callbacks.onBumperHit?.(bp.id);
        }
      }
    }

    // 19. V6 Mechanism 4: Paired Ink-Mirror / Taiji Spatial Portals
    for (const pr of this.portals) {
      if (pr.cooldown > 0) pr.cooldown = Math.max(0, pr.cooldown - dt);
      pr.entryRing.rotation.z = this.time * 1.8;
      pr.exitRing.rotation.z = -this.time * 1.8;

      if (pr.cooldown <= 0) {
        const dEntry = Math.hypot(ballPos.x - pr.entryPos.x, ballPos.z - pr.entryPos.z);
        const dyEntry = Math.abs(ballPos.y - pr.entryPos.y);
        const hitEntry = dEntry <= pr.radius && dyEntry <= 1.55;

        const dExit = Math.hypot(ballPos.x - pr.exitPos.x, ballPos.z - pr.exitPos.z);
        const dyExit = Math.abs(ballPos.y - pr.exitPos.y);
        const hitExit = pr.bidirectional && dExit <= pr.radius && dyExit <= 1.55;

        if (hitEntry || hitExit) {
          const dest = hitEntry ? pr.exitPos : pr.entryPos;
          const outDir = hitEntry ? pr.exitDir : pr.exitDir.clone().negate();
          const lv = ball.body.linvel();
          const curSpd = Math.hypot(lv.x, lv.z);
          const launchSpd = Math.max(curSpd, pr.exitSpeed);
          const spawnOffset = Math.max(0.45, pr.radius * 0.45);
          const spawnX = dest.x + outDir.x * spawnOffset;
          const spawnZ = dest.z + outDir.z * spawnOffset;
          // Raycast ground beneath portal exit so ball ALWAYS spawns safely above deck regardless of whether exitPos is floorY or floorY+1.0!
          const ground = this.physics.sampleGroundSupport(spawnX, dest.y + 1.4, spawnZ, 4.0, ball.body);
          const safeExitY = ground
            ? Math.max(ground.groundY + ball.coreRadius + 0.08, dest.y - 0.35)
            : dest.y + 0.12;
          ball.body.setTranslation(
            {
              x: spawnX,
              y: safeExitY,
              z: spawnZ,
            },
            true
          );
          ball.body.setLinvel(
            {
              x: outDir.x * launchSpd,
              y: Math.max(0.35, outDir.y * launchSpd),
              z: outDir.z * launchSpd,
            },
            true
          );
          ball.triggerSquash(2.4);
          pr.cooldown = 0.85;
          callbacks.onPortalWarp?.(pr.id, pr.hint);
        }
      }
    }

    // 20. V6 Mechanism 5: Ordered Multi-Node Sequence Puzzle Locks
    for (const sl of this.sequenceLocks) {
      if (sl.nodeCooldown > 0) sl.nodeCooldown = Math.max(0, sl.nodeCooldown - dt);
      if (sl.errorFlashTimer > 0) sl.errorFlashTimer = Math.max(0, sl.errorFlashTimer - dt);

      for (let idx = 0; idx < sl.nodes.length; idx++) {
        const nd = sl.nodes[idx];
        nd.beaconMesh.position.y = 1.25 + Math.sin(this.time * 2.8 + idx) * 0.10;
        nd.beaconMesh.rotation.y = this.time * 1.1;

        if (sl.errorFlashTimer > 0) {
          nd.ringMat.emissive.setHex(0xff3828);
          nd.ringMat.emissiveIntensity = 2.2;
        } else if (nd.lit || sl.solved) {
          nd.ringMat.emissive.setHex(0x62ffca);
          nd.ringMat.emissiveIntensity = 2.05;
        } else if (idx === sl.nextIndex) {
          nd.ringMat.emissive.setHex(nd.baseColor);
          nd.ringMat.emissiveIntensity = 1.35 + Math.sin(this.time * 5.0) * 0.35;
        } else {
          nd.ringMat.emissive.setHex(nd.baseColor);
          nd.ringMat.emissiveIntensity = 0.55;
        }

        if (!sl.solved) {
          const distXZ = Math.hypot(ballPos.x - nd.position.x, ballPos.z - nd.position.z);
          const nearY = Math.abs(ballPos.y - (nd.position.y + ball.coreRadius)) < 1.1;
          const onThisNode = distXZ <= sl.triggerRadius && nearY;

          // Clear wrong-node latch once player rolls off that wrong medallion so it never loops continuously!
          if (idx === sl.lastWrongNodeIdx && !onThisNode) {
            sl.lastWrongNodeIdx = -1;
          }

          if (sl.nodeCooldown <= 0 && onThisNode) {
            if (idx === sl.nextIndex) {
              nd.lit = true;
              sl.nextIndex++;
              sl.nodeCooldown = 0.32;
              sl.lastWrongNodeIdx = -1;
              const complete = sl.nextIndex >= sl.nodes.length;
              if (complete) sl.solved = true;
              callbacks.onSequenceStep?.(sl.id, sl.nextIndex, sl.nodes.length, complete, sl.hint);
            } else if (!nd.lit && sl.lastWrongNodeIdx !== idx) {
              // Wrong order! Gently flash crimson and reset sequence cleanly (once per entry)
              for (const n of sl.nodes) n.lit = false;
              sl.nextIndex = 0;
              sl.lastWrongNodeIdx = idx;
              sl.errorFlashTimer = 0.70;
              sl.nodeCooldown = 0.55;
              callbacks.onSequenceReset?.(sl.id);
            }
          }
        }
      }

      this.updateLinkedActuator(sl.actuator, dt, sl.solved, ball, ballPos);
    }

    // 21. V6 Mechanism 6: Surface Physics Modifier Zones (ice / ink_mire / accel_strip / low_gravity)
    for (const sz of this.surfaceZones) {
      if (sz.overlayTex) {
        sz.overlayTex.offset.y -= 1.65 * dt;
      }
      if (sz.particles) {
        const attr = sz.particles.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let py = attr.getY(i) + dt * 1.4;
          if (py > sz.halfSize.y) py = -sz.halfSize.y;
          attr.setY(i, py);
        }
        attr.needsUpdate = true;
      }

      const inside =
        Math.abs(ballPos.x - sz.center.x) <= sz.halfSize.x &&
        Math.abs(ballPos.y - sz.center.y) <= sz.halfSize.y &&
        Math.abs(ballPos.z - sz.center.z) <= sz.halfSize.z;

      if (inside) {
        activeSurfaceZoneLabel = sz.label;
        const lv = ball.body.linvel();
        if (sz.kind === 'ice') {
          // Near-zero drag glassy slip-drift (conserves horizontal momentum & reduces turning grip!)
          const hSpd = Math.hypot(lv.x, lv.z);
          if (hSpd > 0.3 && !ball.isCharging) {
            const glideBoost = Math.min(1.6, 0.42 * sz.strength);
            ball.body.applyImpulse(
              { x: lv.x * glideBoost * dt, y: 0, z: lv.z * glideBoost * dt },
              true
            );
          }
        } else if (sz.kind === 'ink_mire') {
          // Viscous pine-soot mire slows heavy balls strongly while celadon beads & paper cranes skim easier!
          const skimRelief = Math.max(0.32, 1.0 - counts.celadon * 0.28 - counts.paper * 0.22);
          const drag = Math.min(0.88, (2.6 + counts.coin * 0.45) * sz.strength * skimRelief * dt);
          ball.body.setLinvel({ x: lv.x * (1 - drag), y: lv.y, z: lv.z * (1 - drag) }, true);
        } else if (sz.kind === 'accel_strip') {
          // Punchy calligraphy-ink speed burst: mass-scaled impulse + rolling spin torque so high-friction decks never choke acceleration!
          const bodyMass = Math.max(3.5, ball.body.mass());
          const boostImp = bodyMass * sz.strength * 1.15 * dt;
          ball.body.applyImpulse(
            { x: sz.direction.x * boostImp, y: sz.direction.y * boostImp, z: sz.direction.z * boostImp },
            true
          );
          ball.body.applyTorqueImpulse(
            { x: sz.direction.z * boostImp * 0.65, y: 0, z: -sz.direction.x * boostImp * 0.65 },
            true
          );
        } else if (sz.kind === 'low_gravity') {
          // Cancel ~55% of -18 m/s^2 gravity for graceful moon-like floating leaps!
          const gravCancel = 18.0 * THREE.MathUtils.clamp(sz.strength, 0.25, 0.78);
          ball.body.applyImpulse({ x: 0, y: gravCancel * 4.0 * dt, z: 0 }, true);
        }
      }
    }

    // 22. V6 Mechanism 7: Motorized Periodic Cam-Tilting Wave Bridges
    for (const tb of this.tiltingBridges) {
      tb.angle = Math.sin(this.time * tb.speed + tb.phase) * tb.maxAngle;
      const rx = tb.axis === 'x' ? tb.angle : 0;
      const rz = tb.axis === 'z' ? tb.angle : 0;
      tb.deckGroup.rotation.set(rx, 0, rz);
      tb.body.setNextKinematicTranslation({ x: tb.pivot.x, y: tb.pivot.y, z: tb.pivot.z });
      tb.body.setNextKinematicRotation(eulerToQuat(rx, 0, rz));
    }

    // 23. V6 Mechanism 8: Horizontal Kinematic Sliding Rams / Book Presses
    for (const pw of this.pushWalls) {
      if (pw.hitCooldown > 0) pw.hitCooldown = Math.max(0, pw.hitCooldown - dt);
      pw.prevPos.copy(pw.currentPos);
      const offset = Math.sin(this.time * pw.speed + pw.phase) * pw.travel;
      pw.currentPos.set(
        pw.basePos.x + (pw.axis === 'x' ? offset : 0),
        pw.basePos.y,
        pw.basePos.z + (pw.axis === 'z' ? offset : 0)
      );
      pw.wallGroup.position.copy(pw.currentPos);
      pw.body.setNextKinematicTranslation({
        x: pw.currentPos.x,
        y: pw.currentPos.y,
        z: pw.currentPos.z,
      });

      // Safe edge push impulse if ball grazes moving wall face
      const dx = ballPos.x - pw.currentPos.x;
      const dy = ballPos.y - pw.currentPos.y;
      const dz = ballPos.z - pw.currentPos.z;
      const nearWall =
        Math.abs(dx) < pw.size[0] * 0.5 + ball.coreRadius + 0.12 &&
        Math.abs(dy) < pw.size[1] * 0.5 + ball.coreRadius * 0.8 &&
        Math.abs(dz) < pw.size[2] * 0.5 + ball.coreRadius + 0.12;
      if (nearWall && pw.hitCooldown <= 0) {
        const vx = dt > 1e-4 ? (pw.currentPos.x - pw.prevPos.x) / dt : 0;
        const vz = dt > 1e-4 ? (pw.currentPos.z - pw.prevPos.z) / dt : 0;
        const pushX = pw.axis === 'x' ? (vx !== 0 ? Math.sign(vx) : Math.sign(dx) || 1) : 0;
        const pushZ = pw.axis === 'z' ? (vz !== 0 ? Math.sign(vz) : Math.sign(dz) || 1) : 0;
        ball.body.applyImpulse({ x: pushX * 11.5, y: 1.5, z: pushZ * 11.5 }, true);
        pw.hitCooldown = 0.32;
      }
    }

    // 24. V6 Mechanism 9: Radial Taiji Polarity Vortex Wells
    for (const vw of this.vortexWells) {
      const spinSign = vw.polarity === 'repel' ? -1 : 1;
      vw.swirlGroup.rotation.y += spinSign * 1.9 * dt;

      const hasMetalOrMagnet = counts.magnet > 0 || counts.coin > 0;
      if (vw.polarity === 'magnet_invert') {
        vw.ringMat.emissive.setHex(hasMetalOrMagnet ? 0xff6e42 : 0x52a8ff);
      }

      if (vw.affectsOnlyMagnetic && !hasMetalOrMagnet) continue;

      const dx = vw.center.x - ballPos.x;
      const dz = vw.center.z - ballPos.z;
      const distXZ = Math.hypot(dx, dz);
      const dy = Math.abs(ballPos.y - vw.center.y);

      if (distXZ > 0.18 && distXZ <= vw.radius && dy <= 3.2) {
        const nx = dx / distXZ;
        const nz = dz / distXZ;
        const falloff = 1.0 - (distXZ / vw.radius) * 0.55;
        let dirSign = 1; // +1 = attract toward center, -1 = repel outward
        if (vw.polarity === 'repel') {
          dirSign = -1;
        } else if (vw.polarity === 'magnet_invert') {
          dirSign = hasMetalOrMagnet ? -1 : 1;
        }
        const f = vw.strength * falloff * dirSign * dt;
        ball.body.applyImpulse({ x: nx * f, y: 0, z: nz * f }, true);
      }
    }

    // 25. V6 Mechanism 10: Coupled Pulley Twin-Platform Counterweights
    for (const cw of this.counterweights) {
      const onA =
        Math.abs(ballPos.x - cw.platformA.x) <= cw.sizeA[0] * 0.5 + 0.18 &&
        Math.abs(ballPos.z - cw.platformA.z) <= cw.sizeA[2] * 0.5 + 0.18 &&
        ballPos.y >= cw.currentTopA - 0.35 &&
        ballPos.y <= cw.currentTopA + ball.coreRadius + 0.65;

      let blockOnA = false;
      let blockMass = 0;
      for (const blk of this.puzzleBlocks) {
        const btr = blk.body.translation();
        if (
          Math.abs(btr.x - cw.platformA.x) <= cw.sizeA[0] * 0.5 + blk.size * 0.3 &&
          Math.abs(btr.z - cw.platformA.z) <= cw.sizeA[2] * 0.5 + blk.size * 0.3 &&
          Math.abs(btr.y - (cw.currentTopA + blk.size * 0.5)) < 0.85
        ) {
          blockOnA = true;
          blockMass += 12.0;
        }
      }
      for (const ew of externalWeights) {
        if (
          Math.abs(ew.pos.x - cw.platformA.x) <= cw.sizeA[0] * 0.5 + ew.size * 0.35 &&
          Math.abs(ew.pos.z - cw.platformA.z) <= cw.sizeA[2] * 0.5 + ew.size * 0.35 &&
          Math.abs(ew.pos.y - (cw.currentTopA + ew.size * 0.5)) < 1.05
        ) {
          blockOnA = true;
          blockMass += ew.mass;
        }
      }

      const loadMass = (onA ? massFactor : 0) + blockMass;
      const enoughLoad = loadMass >= cw.requiredDeltaMass;
      if (enoughLoad && blockOnA && cw.latchOnBlock) {
        cw.latched = true;
      }

      const desiredActive = cw.latched || enoughLoad;
      if (desiredActive !== cw.active) {
        cw.active = desiredActive;
        callbacks.onCounterweightShift?.(cw.id, cw.active, cw.hint);
      }

      const prevTopA = cw.currentTopA;
      const prevTopB = cw.currentTopB;
      const targetP = cw.active ? 1 : 0;
      if (cw.progress < targetP) cw.progress = Math.min(targetP, cw.progress + dt * 0.85);
      else if (cw.progress > targetP) cw.progress = Math.max(targetP, cw.progress - dt * 0.65);

      this.syncCounterweightPair(cw);

      const dyA = cw.currentTopA - prevTopA;
      const dyB = cw.currentTopB - prevTopB;

      // Ride-carry ink ball smoothly on Platform A or Platform B
      if (onA && Math.abs(dyA) > 1e-4) {
        const tr = ball.body.translation();
        ball.body.setTranslation(
          { x: tr.x, y: Math.max(tr.y + dyA, cw.currentTopA + ball.coreRadius), z: tr.z },
          true
        );
      }
      const onB =
        Math.abs(ballPos.x - cw.platformB.x) <= cw.sizeB[0] * 0.5 + 0.18 &&
        Math.abs(ballPos.z - cw.platformB.z) <= cw.sizeB[2] * 0.5 + 0.18 &&
        ballPos.y >= cw.currentTopB - 0.35 &&
        ballPos.y <= cw.currentTopB + ball.coreRadius + 0.65;
      if (onB && Math.abs(dyB) > 1e-4) {
        const tr = ball.body.translation();
        ball.body.setTranslation(
          { x: tr.x, y: Math.max(tr.y + dyB, cw.currentTopB + ball.coreRadius), z: tr.z },
          true
        );
      }
      // Also carry any puzzle block or player-drawn ink_weight riding on Platform A cleanly
      if (blockOnA && Math.abs(dyA) > 1e-4) {
        for (const blk of this.puzzleBlocks) {
          const btr = blk.body.translation();
          if (
            Math.abs(btr.x - cw.platformA.x) <= cw.sizeA[0] * 0.5 + blk.size * 0.3 &&
            Math.abs(btr.z - cw.platformA.z) <= cw.sizeA[2] * 0.5 + blk.size * 0.3 &&
            Math.abs(btr.y - (prevTopA + blk.size * 0.5)) < 0.85
          ) {
            if (blk.locked) {
              blk.socketPos.y = cw.currentTopA;
              blk.socketGroup.position.y = cw.currentTopA;
            } else {
              blk.body.setTranslation(
                { x: btr.x, y: Math.max(btr.y + dyA, cw.currentTopA + blk.size * 0.5), z: btr.z },
                true
              );
            }
          }
        }
        for (const ew of externalWeights) {
          if (!ew.body) continue;
          if (
            Math.abs(ew.pos.x - cw.platformA.x) <= cw.sizeA[0] * 0.5 + ew.size * 0.35 &&
            Math.abs(ew.pos.z - cw.platformA.z) <= cw.sizeA[2] * 0.5 + ew.size * 0.35 &&
            Math.abs(ew.pos.y - (prevTopA + ew.size * 0.5)) < 1.05
          ) {
            ew.body.setTranslation(
              { x: ew.pos.x, y: Math.max(ew.pos.y + dyA, cw.currentTopA + ew.size * 0.5), z: ew.pos.z },
              true
            );
          }
        }
      }
    }

    return {
      inWind,
      inMagnetic,
      nearLowGate,
      windVec,
      activeTimedSec,
      activeTimedLabel,
      activeSurfaceZoneLabel,
    };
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
      this.physics.removeBody(p.body);
    }
    for (const bb of this.bellBridges) {
      for (const node of bb.bells) {
        this.scene.remove(node.mesh);
        if (node.gantry) this.scene.remove(node.gantry);
        this.scene.remove(node.shockRing);
        this.physics.removeBody(node.body);
      }
      this.scene.remove(bb.bridgeGroup);
      this.physics.removeBody(bb.bridgeBody);
    }
    for (const ip of this.inkPuddles) this.scene.remove(ip.group);
    for (const lg of this.lowGates) {
      this.physics.removeBody(lg.barBody);
      this.physics.removeBody(lg.leftPostBody);
      this.physics.removeBody(lg.rightPostBody);
    }
    for (const sw of this.sweepers) {
      this.scene.remove(sw.visualGroup);
      this.scene.remove(sw.pedestalGroup);
      for (const ab of sw.armBodies) {
        this.physics.removeBody(ab.body);
      }
    }
    for (const ss of this.seesaws) {
      this.scene.remove(ss.plankGroup);
      this.scene.remove(ss.fulcrumGroup);
      this.physics.removeBody(ss.body);
    }
    for (const sh of this.shuttles) {
      this.scene.remove(sh.raftGroup);
      this.scene.remove(sh.railGroup);
      this.physics.removeBody(sh.body);
    }
    for (const pt of this.pistons) {
      this.scene.remove(pt.pillarGroup);
      this.scene.remove(pt.collarGroup);
      this.physics.removeBody(pt.body);
    }
    for (const pp of this.pressurePlates) {
      this.scene.remove(pp.baseGroup);
      this.disposeLinkedActuator(pp.actuator);
    }
    for (const blk of this.puzzleBlocks) {
      this.scene.remove(blk.meshGroup);
      this.scene.remove(blk.socketGroup);
      this.scene.remove(blk.shockRing);
      this.physics.removeBody(blk.body);
      if (blk.actuator) this.disposeLinkedActuator(blk.actuator);
    }
    for (const tt of this.turntables) {
      this.scene.remove(tt.discGroup);
      this.scene.remove(tt.pedestalGroup);
      this.physics.removeBody(tt.body);
    }
    for (const sw of this.switches) {
      this.scene.remove(sw.baseGroup);
      this.scene.remove(sw.shockRing);
      this.physics.removeBody(sw.body);
      if (sw.actuator) this.disposeLinkedActuator(sw.actuator);
    }
    for (const cv of this.conveyors) {
      this.scene.remove(cv.group);
      cv.stripeTex.dispose();
      this.physics.removeBody(cv.body);
    }
    for (const ct of this.crumbleTiles) {
      this.scene.remove(ct.group);
      this.physics.removeBody(ct.body);
    }
    for (const bp of this.bumpers) {
      this.scene.remove(bp.group);
      this.physics.removeBody(bp.body);
    }
    for (const pr of this.portals) {
      this.scene.remove(pr.entryGroup);
      this.scene.remove(pr.exitGroup);
    }
    for (const sl of this.sequenceLocks) {
      for (const nd of sl.nodes) {
        this.scene.remove(nd.group);
      }
      this.disposeLinkedActuator(sl.actuator);
    }
    for (const sz of this.surfaceZones) {
      this.scene.remove(sz.group);
      sz.overlayTex?.dispose();
    }
    for (const tb of this.tiltingBridges) {
      this.scene.remove(tb.deckGroup);
      this.scene.remove(tb.supportGroup);
      this.physics.removeBody(tb.body);
    }
    for (const pw of this.pushWalls) {
      this.scene.remove(pw.wallGroup);
      this.scene.remove(pw.railGroup);
      this.physics.removeBody(pw.body);
    }
    for (const vw of this.vortexWells) {
      this.scene.remove(vw.group);
    }
    for (const cw of this.counterweights) {
      this.scene.remove(cw.archGroup);
      this.scene.remove(cw.groupA);
      this.scene.remove(cw.groupB);
      this.physics.removeBody(cw.bodyA);
      this.physics.removeBody(cw.bodyB);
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
    this.pressurePlates = [];
    this.puzzleBlocks = [];
    this.turntables = [];
    this.switches = [];
    this.conveyors = [];
    this.crumbleTiles = [];
    this.bumpers = [];
    this.portals = [];
    this.sequenceLocks = [];
    this.surfaceZones = [];
    this.tiltingBridges = [];
    this.pushWalls = [];
    this.vortexWells = [];
    this.counterweights = [];
  }
}
