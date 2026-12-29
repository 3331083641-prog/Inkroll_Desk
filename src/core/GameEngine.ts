import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { ensureRapierInit, PhysicsWorld, RAPIER, type CollisionPairEvent } from './PhysicsWorld';
import { CompoundInkBall, type AimAssistTarget, type WorldPropEntity } from './CompoundInkBall';
import {
  FLING_CONFIG,
  INTERACTION_GROUPS,
  MOUNT_CATALOG,
  PHYSICS_WORLD_CONFIG,
  type MountId,
} from './physicsConfig';
import { CameraRig } from './CameraRig';
import { PaperCatController } from '../entities/PaperCatController';
import { PROP_CATALOG, type PropType } from '../entities/PropCatalog';
import { getSoftGlowSpriteTexture, MechanismSystem } from '../entities/Mechanisms';
import { SoundEngine } from '../audio/SoundEngine';
import { AnlingCommentator } from '../ai/anlingCommentator';
import { generateArtifactPoster } from '../ai/posterGenerator';
import { useGameStore } from '../store/gameStore';
import { buildProceduralMiniature } from '../ai/proceduralPropFactory';
import {
  DEFAULT_ATMOSPHERES,
  type CustomPropSpawnSpec,
  type LevelAtmosphereSpec,
  type LevelConfig,
  type SurfaceType,
  type TrackSegmentSpec,
} from '../levels/schema';

import level01Json from '../levels/level_01.json';
import level02Json from '../levels/level_02.json';
import level03Json from '../levels/level_03.json';

export const BUILTIN_LEVELS: LevelConfig[] = [
  level01Json as unknown as LevelConfig,
  level02Json as unknown as LevelConfig,
  level03Json as unknown as LevelConfig,
];

const MODEL_PATHS = [
  './models/hero_ink_ball.glb',
  './models/hero_mount_gold_ink.glb',
  './models/hero_mount_sesame_cake.glb',
  './models/hero_mount_celadon_globe.glb',
  './models/hero_paper_cat.glb',
  './models/prop_coin.glb',
  './models/prop_cinnabar.glb',
  './models/prop_paper_crane.glb',
  './models/prop_bamboo_stick.glb',
  './models/prop_celadon_bead.glb',
  './models/prop_magnet_shard.glb',
  './models/landmark_inkstone.glb',
  './models/landmark_brush_rack.glb',
  './models/landmark_censer.glb',
  './models/landmark_jade_seal.glb',
  './models/mech_cutter_blade.glb',
  './models/mech_bronze_bell.glb',
  './models/prop_brush_rail.glb',
  './models/prop_book_platform.glb',
  './models/prop_bronze_ruler.glb',
  './models/prop_tea_tray.glb',
  './models/prop_scroll_roller.glb',
  './models/env_pendulum_gantry.glb',
  './models/env_celadon_washer.glb',
  './models/env_paper_mountains.glb',
  './models/env_mini_bonsai.glb',
  './models/env_desk_lantern.glb',
  './models/env_hanging_brush_stand.glb',
  './models/env_tea_set.glb',
  './models/env_porcelain_vase.glb',
  './models/env_scholar_scroll_prop.glb',
  './models/mech_seesaw_scale.glb',
  './models/mech_windmill_sweeper.glb',
  './models/mech_shuttle_raft.glb',
  './models/mech_seal_piston.glb',
  './models/env_grand_screen.glb',
  './models/env_arch_bridge.glb',
  './models/env_curio_shelf.glb',
  './models/env_pagoda_censer.glb',
];

interface InkSmudgeNode {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  active: boolean;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cameraRig: CameraRig;
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private sunkenFloorMat!: THREE.MeshStandardMaterial;
  private bambooRunnerMat!: THREE.MeshStandardMaterial;
  private deskWingMat!: THREE.MeshStandardMaterial;
  private paperPaneMat!: THREE.MeshBasicMaterial;
  private sunbeamMats: THREE.MeshBasicMaterial[] = [];
  private dustMat!: THREE.PointsMaterial;
  private dustParticles!: THREE.Points;
  private pmremGenerator!: THREE.PMREMGenerator;
  private studyEnvRT: THREE.WebGLRenderTarget | null = null;

  private gltfCache = new Map<string, THREE.Group>();
  private surfaceMaterials!: Record<SurfaceType, THREE.MeshStandardMaterial>;
  private rosewoodTrimMat!: THREE.MeshStandardMaterial;
  private silkBrocadeMat!: THREE.MeshStandardMaterial;
  private bronzeTrimMat!: THREE.MeshStandardMaterial;
  private dracoLoader: DRACOLoader;
  private gltfLoader: GLTFLoader;

  private physics: PhysicsWorld | null = null;
  private ball: CompoundInkBall | null = null;
  private cat: PaperCatController | null = null;
  private mechanisms: MechanismSystem | null = null;
  private levelGroup = new THREE.Group();
  private ambientStudyGroup = new THREE.Group();

  // Rapier F2 Native Collider Wireframe Renderer (pre-allocated DynamicDrawUsage GPU buffers!)
  private debugLines: THREE.LineSegments;
  private debugPosArray = new Float32Array(24000 * 3);
  private debugColArray = new Float32Array(24000 * 3);
  private debugPosAttr!: THREE.BufferAttribute;
  private debugColAttr!: THREE.BufferAttribute;
  private baselineColliderCount = 0;

  // Dynamic rolling wet-ink smudge pool (zero GC allocations during gameplay!)
  private inkTrailGroup = new THREE.Group();
  private inkSmudges: InkSmudgeNode[] = [];
  private inkSmudgeCursor = 0;
  private lastSmudgePos = new THREE.Vector3(0, -999, 0);

  private worldProps = new Map<string, WorldPropEntity>();
  private checkpointRings: { index: number; pos: THREE.Vector3; hint?: string; mesh: THREE.Mesh; reached: boolean }[] = [];
  private goalRing: THREE.Mesh | null = null;
  private activeCheckpointPos: [number, number, number] = [0, 1.35, 0];
  private activeLevel: LevelConfig = BUILTIN_LEVELS[0];

  public sound = new SoundEngine();
  public commentator = new AnlingCommentator();

  private keys = new Set<string>();
  private touchMove = { x: 0, z: 0 };
  private syntheticInput: { x: number; z: number } | null = null;
  private isRightDragging = false;
  private lastPointerX = 0;

  private rafId = 0;
  private lastFrameMs = 0;
  private runTime = 0;
  private falls = 0;
  private slowMoTimer = 0;
  private hitstopTimer = 0;
  private bladeHitRespawnTimer = 0;
  private victoryTriggered = false;
  private telemetryAccum = 0;
  private nearEdgeTimer = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private comboAttachCount = 0;
  private lastComboAttachSec = -10;
  private lastReverseBrakePopupSec = -10;
  private lastSurfaceImpactSec = -10;
  private disposed = false;

  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseUpBound: () => void;
  private onContextMenuBound: (e: MouseEvent) => void;

  constructor(container: HTMLElement) {
    this.container = container;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x3a281c);
    this.scene.fog = new THREE.FogExp2(0x3a281c, 0.0062);

    this.cameraRig = new CameraRig(w / h);
    this.scene.add(this.ambientStudyGroup);
    this.scene.add(this.levelGroup);
    this.scene.add(this.inkTrailGroup);

    // Rapier debugRender() wireframe LineSegments (zero per-frame VBO allocations!)
    const dbgGeo = new THREE.BufferGeometry();
    this.debugPosAttr = new THREE.BufferAttribute(this.debugPosArray, 3);
    this.debugPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.debugColAttr = new THREE.BufferAttribute(this.debugColArray, 3);
    this.debugColAttr.setUsage(THREE.DynamicDrawUsage);
    dbgGeo.setAttribute('position', this.debugPosAttr);
    dbgGeo.setAttribute('color', this.debugColAttr);
    dbgGeo.setDrawRange(0, 0);
    const dbgMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthTest: true,
    });
    this.debugLines = new THREE.LineSegments(dbgGeo, dbgMat);
    this.debugLines.frustumCulled = false;
    this.debugLines.visible = false;
    this.scene.add(this.debugLines);

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('./draco/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.setupStudyPMREMEnvironment();
    this.setupLightingAndStudyBackdrop();
    this.initInkSmudgePool();

    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuBound);

    (window as unknown as Record<string, unknown>).__INKROLL_ENGINE__ = this;
  }

  private setupStudyPMREMEnvironment(): void {
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x4b382a);

    const winPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff0cc, side: THREE.DoubleSide })
    );
    winPanel.position.set(14, 10, 4);
    winPanel.lookAt(0, 0, 0);
    envScene.add(winPanel);

    const skyPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 26),
      new THREE.MeshBasicMaterial({ color: 0xbdd7dd, side: THREE.DoubleSide })
    );
    skyPanel.position.set(-4, 16, 0);
    skyPanel.rotation.x = Math.PI / 2;
    envScene.add(skyPanel);

    const woodFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 32),
      new THREE.MeshBasicMaterial({ color: 0x70482e, side: THREE.DoubleSide })
    );
    woodFloor.position.set(0, -10, 0);
    woodFloor.rotation.x = -Math.PI / 2;
    envScene.add(woodFloor);

    const lanternFill = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc675, side: THREE.DoubleSide })
    );
    lanternFill.position.set(-14, 5, -8);
    lanternFill.lookAt(0, 0, 0);
    envScene.add(lanternFill);

    this.studyEnvRT = this.pmremGenerator.fromScene(envScene, 0.04);
    this.scene.environment = this.studyEnvRT.texture;
    this.scene.environmentIntensity = 0.92;
  }

  private setupLightingAndStudyBackdrop(): void {
    this.hemiLight = new THREE.HemisphereLight(0xd4e6ea, 0x7d5336, 1.25);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff1d4, 2.75);
    this.dirLight.position.set(18, 26, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 110;
    const d = 32;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0004;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffd9a2, 0.72);
    this.rimLight.position.set(-16, 11, -24);
    this.scene.add(this.rimLight);

    const texLoader = new THREE.TextureLoader();
    const loadRepTex = (url: string, rx: number, ry: number, srgb = true) => {
      const t = texLoader.load(url);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const woodMap = loadRepTex('./textures/wood_huali_albedo.jpg', 2, 2);
    const woodNorm = loadRepTex('./textures/wood_huali_normal.jpg', 2, 2, false);
    const scrollLandscapeMap = loadRepTex('./textures/scroll_landscape_albedo.jpg', 1, 2.2);
    const paperMap = loadRepTex('./textures/xuan_paper_albedo.jpg', 1.5, 4);
    const paperNorm = loadRepTex('./textures/xuan_paper_normal.jpg', 1.5, 4, false);
    const bambooMatMap = loadRepTex('./textures/bamboo_mat_albedo.jpg', 12, 22);
    const bambooMatNorm = loadRepTex('./textures/bamboo_mat_normal.jpg', 12, 22, false);

    this.rosewoodTrimMat = new THREE.MeshStandardMaterial({
      map: woodMap,
      color: 0x432319,
      roughness: 0.30,
      metalness: 0.06,
    });
    this.silkBrocadeMat = new THREE.MeshStandardMaterial({
      color: 0x82a4a8,
      roughness: 0.54,
      metalness: 0.04,
    });
    this.bronzeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xb58f50,
      roughness: 0.30,
      metalness: 0.86,
    });

    this.surfaceMaterials = {
      wood: new THREE.MeshStandardMaterial({
        map: woodMap,
        normalMap: woodNorm,
        normalScale: new THREE.Vector2(0.45, 0.45),
        color: 0xc9a88e,
        roughness: 0.42,
        metalness: 0.04,
      }),
      paper: new THREE.MeshStandardMaterial({
        map: scrollLandscapeMap,
        normalMap: paperNorm,
        normalScale: new THREE.Vector2(0.28, 0.28),
        color: 0xfbf5e8,
        roughness: 0.80,
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: 0xa68448,
        roughness: 0.32,
        metalness: 0.85,
      }),
      brush: new THREE.MeshStandardMaterial({
        color: 0x3d1f18,
        roughness: 0.28,
        metalness: 0.08,
      }),
      book: new THREE.MeshStandardMaterial({
        color: 0x2f4768,
        roughness: 0.78,
      }),
      stone: new THREE.MeshStandardMaterial({
        color: 0x34323d,
        roughness: 0.44,
      }),
      bridge: new THREE.MeshStandardMaterial({
        map: paperMap,
        normalMap: paperNorm,
        color: 0xf5e9d0,
        roughness: 0.78,
      }),
    };

    // 1. Grand Expanded 260m x 240m Huali Scholar's Tabletop & Woven Song Bamboo Mat (y = -8.6m)
    // Keeps X in [-45, +45] and Z in [+15, -170] 100% open & unobstructed for multi-tier Ballance courses!
    const deskMapWide = loadRepTex('./textures/wood_huali_albedo.jpg', 14, 18);
    const deskNormWide = loadRepTex('./textures/wood_huali_normal.jpg', 14, 18, false);
    this.deskWingMat = new THREE.MeshStandardMaterial({
      map: deskMapWide,
      normalMap: deskNormWide,
      normalScale: new THREE.Vector2(0.4, 0.4),
      color: 0x9c7356,
      roughness: 0.46,
    });

    this.sunkenFloorMat = new THREE.MeshStandardMaterial({
      map: deskMapWide,
      color: 0x563825,
      roughness: 0.56,
    });

    const sunkenFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 240),
      this.sunkenFloorMat
    );
    sunkenFloor.rotation.x = -Math.PI / 2;
    sunkenFloor.position.set(0, -8.6, -72);
    sunkenFloor.receiveShadow = true;
    this.scene.add(sunkenFloor);

    // Expansive Woven Song Bamboo Desk Runner Mat laid cleanly across the central study floor!
    this.bambooRunnerMat = new THREE.MeshStandardMaterial({
      map: bambooMatMap,
      normalMap: bambooMatNorm,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0xd8c39a,
      roughness: 0.62,
    });
    const bambooRunner = new THREE.Mesh(
      new THREE.PlaneGeometry(66.0, 198.0),
      this.bambooRunnerMat
    );
    bambooRunner.rotation.x = -Math.PI / 2;
    bambooRunner.position.set(0, -8.54, -74);
    bambooRunner.receiveShadow = true;
    this.scene.add(bambooRunner);

    // Subtle inlaid rosewood & brass floor border framing the bamboo mat at |x| = 33.2m
    for (const side of [-1, 1]) {
      const borderBar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 198.0), this.rosewoodTrimMat);
      borderBar.position.set(side * 33.3, -8.50, -74);
      borderBar.receiveShadow = true;
      this.scene.add(borderBar);

      const brassLine = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.18, 198.0), this.bronzeTrimMat);
      brassLine.position.set(side * 32.85, -8.49, -74);
      this.scene.add(brassLine);
    }

    // 2. Distant Grand Perimeter Scholar Shelves (pushed cleanly beyond |x| >= 46m so zero track clipping!)
    for (const side of [-1, 1]) {
      const wingCenterX = side * 62.0;
      const wingW = 30.0;
      const wingL = 220.0;
      const wingSlab = new THREE.Mesh(new THREE.BoxGeometry(wingW, 2.2, wingL), this.deskWingMat);
      wingSlab.position.set(wingCenterX, -7.5, -72);
      wingSlab.receiveShadow = true;
      this.scene.add(wingSlab);

      const innerEdgeX = side * 47.0;
      const moulding = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, wingL), this.rosewoodTrimMat);
      moulding.position.set(innerEdgeX, -6.28, -72);
      moulding.receiveShadow = true;
      this.scene.add(moulding);
    }

    // Rear balustrade deck behind spawn (Z >= +16m)
    const backWing = new THREE.Mesh(new THREE.BoxGeometry(110, 2.2, 18), this.deskWingMat);
    backWing.position.set(0, -7.5, 25.0);
    backWing.receiveShadow = true;
    this.scene.add(backWing);

    // 3. Expansive Sunlit Song Dynasty Lattice Window Wall & Volumetric Golden Sunbeam Shafts (X = +48m)
    const windowWallGroup = new THREE.Group();
    this.paperPaneMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
    this.sunbeamMats = [];
    for (let wz = 8; wz >= -158; wz -= 22) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(15.0, 14.0), this.paperPaneMat);
      pane.position.set(48.5, 4.5, wz);
      pane.rotation.y = -Math.PI / 2;
      windowWallGroup.add(pane);

      for (let gx = -6; gx <= 6; gx += 3.0) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 14.4, 0.22), this.rosewoodTrimMat);
        bar.position.set(48.2, 4.5, wz + gx);
        windowWallGroup.add(bar);
      }
      for (const gy of [-1.8, 2.4, 6.6, 10.8]) {
        const hbar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 15.6), this.rosewoodTrimMat);
        hbar.position.set(48.2, gy, wz);
        windowWallGroup.add(hbar);
      }

      const beamGeo = new THREE.CylinderGeometry(2.8, 6.4, 48, 14, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffe4a0,
        transparent: true,
        opacity: 0.044,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.sunbeamMats.push(beamMat);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(28.0, 3.8, wz - 2.0);
      beam.rotation.z = 0.88;
      beam.rotation.x = 0.10;
      windowWallGroup.add(beam);
    }
    this.scene.add(windowWallGroup);

    // 4. Soft Bokeh Floating Golden Dust Motes spanning the entire grand study hall
    const moteCount = 260;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 86;
      motePos[i * 3 + 1] = Math.random() * 18 - 4.0;
      motePos[i * 3 + 2] = -Math.random() * 175 + 14;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.dustMat = new THREE.PointsMaterial({
      map: getSoftGlowSpriteTexture(),
      color: 0xffe8b5,
      size: 0.42,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustParticles = new THREE.Points(moteGeo, this.dustMat);
    this.scene.add(this.dustParticles);
  }

  private applyLevelAtmosphere(atmosphere?: LevelAtmosphereSpec): void {
    const atm = atmosphere ?? DEFAULT_ATMOSPHERES.song_noon;
    this.scene.background = new THREE.Color(atm.skyColor);
    this.scene.fog = new THREE.FogExp2(atm.fogColor, atm.fogDensity);
    this.dirLight.color.set(atm.sunColor);
    this.dirLight.intensity = atm.sunIntensity;
    this.hemiLight.color.set(atm.ambientTint);
    this.rimLight.color.set(atm.ambientTint);
    this.surfaceMaterials.wood.color.set(atm.deskTint);

    // Preserve exact default warm sunlit Song noon look on built-in levels, while dramatically shifting
    // lighting, environment IBL, central bamboo mat, window panes, sunbeams & dust for custom atmospheres!
    if (atm.preset === 'song_noon' && !atmosphere) {
      this.scene.environmentIntensity = 0.92;
      this.hemiLight.groundColor.setHex(0x7d5336);
      this.hemiLight.intensity = 1.25;
      this.rimLight.intensity = 0.72;
      this.renderer.toneMappingExposure = 1.18;
      this.sunkenFloorMat.color.setHex(0x563825);
      this.bambooRunnerMat.color.setHex(0xd8c39a);
      this.deskWingMat.color.setHex(0x9c7356);
      this.surfaceMaterials.paper.color.setHex(0xfbf5e8);
      this.paperPaneMat.color.setHex(0xfff0c8);
      for (const bm of this.sunbeamMats) {
        bm.color.setHex(0xffe4a0);
        bm.opacity = 0.044;
      }
      this.dustMat.color.setHex(0xffe8b5);
    } else {
      const skyC = new THREE.Color(atm.skyColor);
      const deskC = new THREE.Color(atm.deskTint);
      const sunC = new THREE.Color(atm.sunColor);
      const ambC = new THREE.Color(atm.ambientTint);

      const envScaleByPreset: Record<string, number> = {
        moonlit_lantern: 0.36,
        misty_rain: 0.62,
        snow_plum: 0.78,
        cinnabar_dream: 0.64,
        imperial_gold: 1.05,
        song_noon: 0.92,
      };
      const hemiScaleByPreset: Record<string, number> = {
        moonlit_lantern: 0.58,
        misty_rain: 0.92,
        snow_plum: 1.15,
        cinnabar_dream: 0.95,
        imperial_gold: 1.32,
        song_noon: 1.25,
      };
      const expByPreset: Record<string, number> = {
        moonlit_lantern: 0.92,
        misty_rain: 1.04,
        snow_plum: 1.14,
        cinnabar_dream: 1.08,
        imperial_gold: 1.24,
        song_noon: 1.18,
      };

      this.scene.environmentIntensity = envScaleByPreset[atm.preset] ?? 0.75;
      this.hemiLight.intensity = hemiScaleByPreset[atm.preset] ?? 1.0;
      this.hemiLight.groundColor.copy(skyC).lerp(deskC, 0.38);
      this.rimLight.intensity = atm.preset === 'moonlit_lantern' ? 1.15 : 0.85;
      this.renderer.toneMappingExposure = expByPreset[atm.preset] ?? 1.12;

      // Deeply harmonize the 66m x 198m bamboo runner mat & tabletop with the custom mood!
      const isNight = atm.preset === 'moonlit_lantern';
      const isSnow = atm.preset === 'snow_plum';
      const isMist = atm.preset === 'misty_rain';
      const isCinnabar = atm.preset === 'cinnabar_dream';

      this.sunkenFloorMat.color.copy(deskC).lerp(skyC, isNight ? 0.65 : 0.42).multiplyScalar(isNight ? 0.42 : 0.62);
      this.bambooRunnerMat.color.copy(deskC).lerp(isSnow ? new THREE.Color(0xdce9f7) : skyC, isNight ? 0.62 : isSnow ? 0.55 : isMist ? 0.38 : 0.28);
      this.deskWingMat.color.copy(deskC).lerp(skyC, isNight ? 0.55 : 0.25).multiplyScalar(isNight ? 0.55 : 0.82);
      this.surfaceMaterials.paper.color.setHex(0xfbf5e8).lerp(ambC, isSnow ? 0.28 : isCinnabar ? 0.22 : isNight ? 0.24 : 0.14);

      this.paperPaneMat.color.copy(isNight ? new THREE.Color(0x5274a8) : sunC);
      for (const bm of this.sunbeamMats) {
        bm.color.copy(isNight ? new THREE.Color(0x7ca6e8) : isCinnabar ? new THREE.Color(0xff9f82) : sunC);
        bm.opacity = isNight ? 0.032 : isSnow ? 0.038 : 0.046;
      }
      this.dustMat.color.copy(isSnow ? new THREE.Color(0xeef6ff) : isNight ? new THREE.Color(0xffc97a) : sunC);
    }

    useGameStore.getState().setActiveAtmosphereLabel(atm.label);
  }

  private initInkSmudgePool(): void {
    const geo = new THREE.CircleGeometry(0.28, 12);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x121317,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.inkTrailGroup.add(mesh);
      this.inkSmudges.push({ mesh, age: 0, maxAge: 2.8, active: false });
    }
  }

  private resetInkSmudgePool(): void {
    for (const s of this.inkSmudges) {
      s.active = false;
      s.mesh.visible = false;
    }
    this.lastSmudgePos.set(0, -999, 0);
  }

  private updateInkSmudgeTrail(
    dt: number,
    ballPos: THREE.Vector3,
    linVel: THREE.Vector3,
    coreRadius: number,
    smudgeHex = 0x121317
  ): void {
    const hSpeed = Math.hypot(linVel.x, linVel.z);
    if (hSpeed > 1.1 && Math.abs(linVel.y) < 1.15 && ballPos.distanceTo(this.lastSmudgePos) > 0.55) {
      const node = this.inkSmudges[this.inkSmudgeCursor];
      this.inkSmudgeCursor = (this.inkSmudgeCursor + 1) % this.inkSmudges.length;
      node.active = true;
      node.age = 0;
      node.maxAge = 2.6;
      node.mesh.visible = true;
      node.mesh.position.set(ballPos.x, ballPos.y - coreRadius + 0.025, ballPos.z);
      const s = (0.72 + Math.random() * 0.45) * (coreRadius / 0.5);
      node.mesh.scale.set(s, 1, s * (1 + Math.min(0.6, hSpeed * 0.05)));
      node.mesh.rotation.y = Math.atan2(linVel.x, linVel.z);
      const mat = node.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(smudgeHex);
      mat.opacity = 0.42;
      this.lastSmudgePos.copy(ballPos);
    }

    for (const s of this.inkSmudges) {
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - s.age / s.maxAge);
      }
    }
  }

  private populateAmbientStudyDiorama(): void {
    while (this.ambientStudyGroup.children.length > 0) {
      this.ambientStudyGroup.remove(this.ambientStudyGroup.children[0]);
    }
    const yFloor = -8.6;
    const yShelf = -6.4;
    const placements: { model: string; pos: [number, number, number]; rotY?: number; scale?: number }[] = [
      // Left Grand Study Perimeter: Tall 4-panel Carved Folding Screens & Multi-Tier Song Bogu-jia Curio Shelves (X ~ -38 ~ -44m)
      { model: './models/env_grand_screen.glb', pos: [-39.5, yFloor, -12], rotY: Math.PI * 0.48, scale: 1.35 },
      { model: './models/env_curio_shelf.glb', pos: [-41.0, yFloor, -38], rotY: Math.PI * 0.5, scale: 1.3 },
      { model: './models/env_grand_screen.glb', pos: [-39.5, yFloor, -68], rotY: Math.PI * 0.52, scale: 1.35 },
      { model: './models/env_curio_shelf.glb', pos: [-41.0, yFloor, -98], rotY: Math.PI * 0.5, scale: 1.3 },
      { model: './models/env_grand_screen.glb', pos: [-39.5, yFloor, -128], rotY: Math.PI * 0.48, scale: 1.35 },
      { model: './models/env_curio_shelf.glb', pos: [-41.0, yFloor, -154], rotY: Math.PI * 0.5, scale: 1.3 },

      // Right Grand Study Perimeter (beneath sunlit lattice windows, X ~ +36 ~ +44m)
      { model: './models/env_curio_shelf.glb', pos: [41.5, yFloor, -14], rotY: -Math.PI * 0.5, scale: 1.25 },
      { model: './models/env_pagoda_censer.glb', pos: [34.5, yFloor, -44], rotY: -0.4, scale: 1.45 },
      { model: './models/env_curio_shelf.glb', pos: [41.5, yFloor, -76], rotY: -Math.PI * 0.5, scale: 1.25 },
      { model: './models/env_pagoda_censer.glb', pos: [34.5, yFloor, -112], rotY: 0.35, scale: 1.45 },
      { model: './models/env_grand_screen.glb', pos: [40.5, yFloor, -144], rotY: -Math.PI * 0.52, scale: 1.3 },

      // Distant Horizon Skyline (Z ~ -168m): Triple Grand Screens + Ceremonial Twin Incense Pagoda Towers!
      { model: './models/env_grand_screen.glb', pos: [-22, yFloor, -169], rotY: 0.14, scale: 1.45 },
      { model: './models/env_grand_screen.glb', pos: [0, yFloor, -172], rotY: 0.0, scale: 1.55 },
      { model: './models/env_grand_screen.glb', pos: [22, yFloor, -169], rotY: -0.14, scale: 1.45 },
      { model: './models/env_pagoda_censer.glb', pos: [-27, yFloor, -156], rotY: 0.5, scale: 1.65 },
      { model: './models/env_pagoda_censer.glb', pos: [27, yFloor, -156], rotY: -0.5, scale: 1.65 },

      // Lower Tabletop Scenic Vignettes (graceful arched desk bridges, bonsai, porcelain, lanterns resting on y = -8.6m below track!)
      { model: './models/env_arch_bridge.glb', pos: [-16.5, yFloor, -16], rotY: 0.32, scale: 1.35 },
      { model: './models/env_arch_bridge.glb', pos: [14.5, yFloor, -34], rotY: -0.45, scale: 1.35 },
      { model: './models/env_pagoda_censer.glb', pos: [-24.0, yFloor, -52], rotY: 0.25, scale: 1.35 },
      { model: './models/env_arch_bridge.glb', pos: [-10.0, yFloor, -94], rotY: 1.35, scale: 1.45 },
      { model: './models/env_arch_bridge.glb', pos: [12.5, yFloor, -124], rotY: -0.35, scale: 1.4 },

      // Mid-perimeter Curio Accents on side platforms & floor margins (zero clipping with tracks!)
      { model: './models/env_hanging_brush_stand.glb', pos: [-30.0, yFloor, -8], rotY: 0.42, scale: 2.2 },
      { model: './models/env_porcelain_vase.glb', pos: [28.0, yFloor, -6], rotY: -0.5, scale: 2.2 },
      { model: './models/env_mini_bonsai.glb', pos: [-28.5, yFloor, -28], rotY: 0.45, scale: 2.3 },
      { model: './models/env_tea_set.glb', pos: [29.0, yFloor, -26], rotY: -0.55, scale: 2.3 },
      { model: './models/env_paper_mountains.glb', pos: [-31.0, yFloor, -82], rotY: 0.65, scale: 2.4 },
      { model: './models/env_paper_mountains.glb', pos: [31.0, yFloor, -88], rotY: -0.65, scale: 2.4 },
      { model: './models/env_desk_lantern.glb', pos: [-26.0, yFloor, -18], rotY: 0.2, scale: 2.4 },
      { model: './models/env_desk_lantern.glb', pos: [26.0, yFloor, -62], rotY: -0.3, scale: 2.4 },
      { model: './models/env_desk_lantern.glb', pos: [-26.0, yFloor, -118], rotY: 0.4, scale: 2.4 },
      { model: './models/env_desk_lantern.glb', pos: [26.0, yFloor, -138], rotY: -0.4, scale: 2.4 },
      { model: './models/env_celadon_washer.glb', pos: [-49.0, yShelf, -24], rotY: 0.6, scale: 2.4 },
      { model: './models/env_scholar_scroll_prop.glb', pos: [49.0, yShelf, -52], rotY: -0.4, scale: 2.2 },
    ];

    for (const item of placements) {
      // Only place GLB models that loaded cleanly (skip fallback boxes for perimeter props if still loading)
      const cached = this.gltfCache.get(item.model);
      if (!cached) continue;
      const m = cached.clone(true);
      m.position.set(...item.pos);
      if (item.rotY) m.rotation.y = item.rotY;
      if (item.scale) m.scale.setScalar(item.scale);
      this.ambientStudyGroup.add(m);
    }
  }

  public async initialize(): Promise<void> {
    const store = useGameStore.getState();
    store.setPhase('loading');
    store.setLoading(5, '正在初始化 Rapier WASM 物理内核…');

    await ensureRapierInit();

    let loaded = 0;
    const total = MODEL_PATHS.length;
    await Promise.all(
      MODEL_PATHS.map(async (path) => {
        try {
          const gltf = await this.gltfLoader.loadAsync(path);
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          this.gltfCache.set(path, gltf.scene);
        } catch (err) {
          console.warn(`[Asset] Fallback placeholder for ${path}`, err);
        } finally {
          loaded++;
          const pct = Math.round(15 + (loaded / total) * 80);
          store.setLoading(pct, `正在解压 Draco 3D 精模资产 (${loaded}/${total})…`);
        }
      })
    );

    this.populateAmbientStudyDiorama();
    this.loadLevel(BUILTIN_LEVELS[0], 0, false);
    store.setLoading(100, '文房书案铺展完毕');
    store.setPhase('title');

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private cloneAsset(path: string, fallbackColor = 0x8c7042): THREE.Object3D {
    const cached = this.gltfCache.get(path);
    if (cached) {
      return cached.clone(true);
    }
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.4, 0.4),
      new THREE.MeshStandardMaterial({ color: fallbackColor, roughness: 0.5 })
    );
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  private cloneOptionalAsset(path: string): THREE.Object3D | null {
    const cached = this.gltfCache.get(path);
    return cached ? cached.clone(true) : null;
  }

  private clonePropMesh(type: PropType): THREE.Object3D {
    const def = PROP_CATALOG[type];
    return this.cloneAsset(def.modelFile, new THREE.Color(def.colorHex).getHex());
  }

  /**
   * Builds an artisan Song-Ming framed platform or silk-mounted landscape Xuan scroll segment,
   * anchored visually down to the lower bamboo desktop via carved Rosewood Curio Stand Piers!
   */
  private buildCraftedTrackVisual(seg: TrackSegmentSpec): THREE.Group {
    const group = new THREE.Group();
    const [w, h, l] = seg.size;
    const rot = seg.rotation ?? [0, 0, 0];
    group.position.set(...seg.position);
    group.rotation.set(rot[0], rot[1], rot[2]);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), this.surfaceMaterials[seg.surface]);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    if (seg.surface === 'paper' || seg.surface === 'bridge') {
      const borderW = Math.min(0.24, w * 0.08);
      for (const sx of [-1, 1]) {
        const silk = new THREE.Mesh(
          new THREE.BoxGeometry(borderW, h + 0.016, l + 0.01),
          this.silkBrocadeMat
        );
        silk.position.set(sx * (w * 0.5 - borderW * 0.5), 0.004, 0);
        silk.receiveShadow = true;
        group.add(silk);
      }
      const backing = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.94, 0.14, l * 0.96),
        this.rosewoodTrimMat
      );
      backing.position.set(0, -h * 0.5 - 0.07, 0);
      backing.castShadow = true;
      group.add(backing);
    } else if (seg.surface === 'wood' || seg.surface === 'stone') {
      const trimT = 0.11;
      for (const sx of [-1, 1]) {
        const sideTrim = new THREE.Mesh(
          new THREE.BoxGeometry(trimT, h + 0.03, l + trimT),
          this.rosewoodTrimMat
        );
        sideTrim.position.set(sx * (w * 0.5 + trimT * 0.35), -0.01, 0);
        sideTrim.castShadow = true;
        group.add(sideTrim);
      }
      for (const sz of [-1, 1]) {
        const endTrim = new THREE.Mesh(
          new THREE.BoxGeometry(w + trimT * 2, h + 0.03, trimT),
          this.rosewoodTrimMat
        );
        endTrim.position.set(0, -0.01, sz * (l * 0.5 + trimT * 0.35));
        endTrim.castShadow = true;
        group.add(endTrim);
      }
      if (w >= 2.2 && l >= 2.2 && Math.abs(rot[0]) < 0.05) {
        const pierH = Math.max(0.6, seg.position[1] + 8.55 - h * 0.5);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const clasp = new THREE.Mesh(
              new THREE.BoxGeometry(0.28, h + 0.06, 0.28),
              this.bronzeTrimMat
            );
            clasp.position.set(sx * (w * 0.5 + 0.02), -0.005, sz * (l * 0.5 + 0.02));
            group.add(clasp);

            // Grounded Rosewood Curio Stand Pier reaching down to the woven bamboo desktop!
            const pier = new THREE.Mesh(
              new THREE.BoxGeometry(0.30, pierH, 0.30),
              this.rosewoodTrimMat
            );
            pier.position.set(sx * (w * 0.5 - 0.38), -h * 0.5 - pierH * 0.5, sz * (l * 0.5 - 0.38));
            pier.castShadow = true;
            group.add(pier);
          }
        }
        // Horizontal Song curio stretcher rail tying piers together
        const stretcher = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.76, 0.16, 0.18),
          this.rosewoodTrimMat
        );
        stretcher.position.set(0, -h * 0.5 - 0.85, 0);
        group.add(stretcher);
      }
    }

    return group;
  }

  public startBuiltinLevel(index: number): void {
    const safeIdx = Math.max(0, Math.min(BUILTIN_LEVELS.length - 1, index));
    this.sound.unlock();
    this.loadLevel(BUILTIN_LEVELS[safeIdx], safeIdx, true);
  }

  public startCustomLevel(level: LevelConfig): void {
    this.sound.unlock();
    useGameStore.getState().setCustomLevel(level);
    this.loadLevel(level, -1, true);
  }

  public restartCurrentLevel(): void {
    const idx = useGameStore.getState().currentLevelIndex;
    this.loadLevel(this.activeLevel, idx, true);
  }

  public respawnAtCheckpoint(): void {
    if (!this.ball) return;
    this.ball.teleportTo(this.activeCheckpointPos);
    if (this.cat) {
      this.cat.snapTo(
        new THREE.Vector3(
          this.activeCheckpointPos[0],
          this.activeCheckpointPos[1] + this.ball.getEnvelopeRadius(),
          this.activeCheckpointPos[2]
        )
      );
    }
    this.cameraRig.snapTo(new THREE.Vector3(...this.activeCheckpointPos), this.cameraRig.yaw);
  }

  private clearCurrentLevel(): void {
    this.resetInkSmudgePool();
    this.debugLines.visible = false;
    if (this.ball) {
      this.ball.dispose();
      this.ball = null;
    }
    if (this.cat) {
      this.cat.dispose(this.scene);
      this.cat = null;
    }
    if (this.mechanisms) {
      this.mechanisms.dispose();
      this.mechanisms = null;
    }
    for (const wp of this.worldProps.values()) {
      this.scene.remove(wp.mesh);
    }
    this.worldProps.clear();
    this.checkpointRings = [];
    this.goalRing = null;

    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    if (this.physics) {
      this.physics.dispose();
      this.physics = null;
    }
  }

  public loadLevel(level: LevelConfig, levelIndex: number, enterPlaying: boolean): void {
    this.clearCurrentLevel();
    this.activeLevel = level;
    this.activeCheckpointPos = [...level.spawn];
    this.runTime = 0;
    this.falls = 0;
    this.slowMoTimer = 0;
    this.hitstopTimer = 0;
    this.bladeHitRespawnTimer = 0;
    this.victoryTriggered = false;
    this.comboAttachCount = 0;
    this.lastComboAttachSec = -10;

    const store = useGameStore.getState();
    store.resetRunStats();
    store.clearDanmaku();
    store.setLevelMeta(levelIndex, level.title, level.subtitle);
    const customNames = Array.from(new Set((level.customProps ?? []).map((cp) => cp.name)));
    store.setCustomPropNames(customNames);
    this.applyLevelAtmosphere(level.atmosphere);
    if (level.initialHint) {
      store.updateTelemetry({ hintBanner: level.initialHint });
    }

    // Calibrated PhysicsWorld: fixedDt = 1/60, gravity = [0, -18, 0], numSolverIterations = 8
    this.physics = new PhysicsWorld(PHYSICS_WORLD_CONFIG.gravity[1]);
    this.mechanisms = new MechanismSystem(this.scene, this.physics);

    // 1. Build Tracks (Smooth Capsule Brush Twin-Rails + RoundCuboid Chamfered Narrow Tracks!)
    for (const seg of level.tracks) {
      if (seg.shape === 'brush_pair') {
        const [spacing, rad, len] = seg.size;
        const halfSep = spacing * 0.5;
        const capsuleHalfSeg = Math.max(0.4, len * 0.5 - rad);
        for (const side of [-1, 1]) {
          const rx = seg.position[0] + side * halfSep;
          this.physics.createStaticCapsule(
            capsuleHalfSeg,
            rad,
            [rx, seg.position[1], seg.position[2]],
            [Math.PI / 2, 0, 0],
            {
              friction: seg.friction ?? 0.84,
              tag: { kind: 'track', surface: 'brush' },
            }
          );
          const railMesh = this.cloneAsset('./models/prop_brush_rail.glb', 0x3b1e18);
          railMesh.position.set(rx, seg.position[1], seg.position[2]);
          railMesh.scale.set(rad / 0.22, rad / 0.22, len / 8.0);
          this.levelGroup.add(railMesh);
        }
        // Grounded Rosewood & Bronze Trestles supporting the suspended brush shafts!
        for (const tz of [-len * 0.34, len * 0.34]) {
          const trestle = new THREE.Group();
          trestle.position.set(seg.position[0], seg.position[1] - rad - 0.14, seg.position[2] + tz);
          const crossbar = new THREE.Mesh(
            new THREE.BoxGeometry(spacing + 1.1, 0.20, 0.26),
            this.rosewoodTrimMat
          );
          crossbar.castShadow = true;
          trestle.add(crossbar);
          const legH = Math.max(1.2, seg.position[1] + 8.4 - rad);
          for (const sx of [-1, 1]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, legH, 0.20), this.rosewoodTrimMat);
            post.position.set(sx * (spacing * 0.5 + 0.34), -legH * 0.5, 0);
            post.castShadow = true;
            trestle.add(post);
            const foot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.56), this.bronzeTrimMat);
            foot.position.set(sx * (spacing * 0.5 + 0.34), -legH + 0.07, 0);
            trestle.add(foot);
          }
          this.levelGroup.add(trestle);
        }
      } else {
        const rot = seg.rotation ?? [0, 0, 0];
        this.physics.createStaticBox(
          seg.size[0] * 0.5,
          seg.size[1] * 0.5,
          seg.size[2] * 0.5,
          seg.position,
          rot,
          {
            friction: seg.friction ?? 0.85,
            borderRadius: seg.surface === 'bronze' ? 0.032 : 0.024,
            tag: { kind: 'track', surface: seg.surface },
          }
        );

        if (seg.hasSideRails) {
          const railW = 0.28;
          const railH = 0.44;
          for (const sx of [-1, 1]) {
            this.physics.createStaticBox(
              railW * 0.5,
              railH * 0.5,
              seg.size[2] * 0.5,
              [seg.position[0] + sx * (seg.size[0] * 0.5 - 0.14), seg.position[1] + 0.24, seg.position[2]],
              rot,
              { friction: 0.35, borderRadius: 0.02, tag: { kind: 'track', surface: 'wood' } }
            );
          }
        }

        if (seg.modelOverride) {
          const m = this.cloneAsset(seg.modelOverride);
          const off = seg.modelOffset ?? [0, 0, 0];
          m.position.set(seg.position[0] + off[0], seg.position[1] + off[1], seg.position[2] + off[2]);
          const mrot = seg.modelRotation ?? rot;
          m.rotation.set(mrot[0], mrot[1], mrot[2]);
          if (seg.modelScale) m.scale.set(...seg.modelScale);
          this.levelGroup.add(m);
        } else {
          this.levelGroup.add(this.buildCraftedTrackVisual(seg));
        }
      }
    }

    // 2. Decorative & Structural Landmarks (Blender 5.2.2 Multi-Material Draco GLBs)
    for (const lm of level.landmarks) {
      const m = this.cloneAsset(lm.model);
      m.position.set(...lm.position);
      if (lm.rotation) m.rotation.set(...lm.rotation);
      if (lm.scale) m.scale.set(...lm.scale);
      this.levelGroup.add(m);
    }

    // 2B. AI Procedural Custom Roadside Sculptures (`level.customDecor`)
    for (const cd of level.customDecor ?? []) {
      const mesh = buildProceduralMiniature(cd.archetype, cd.primaryColor, cd.accentColor, cd.scale ?? 2.4);
      mesh.position.set(...cd.position);
      if (cd.rotation) mesh.rotation.set(cd.rotation[0], cd.rotation[1], cd.rotation[2]);
      this.levelGroup.add(mesh);
    }

    // 3. Mechanisms (Classic + 4 New Ballance Dynamic Mechanisms!)
    for (const wz of level.windZones ?? []) {
      this.mechanisms.addWindZone(wz.id, wz.kind, wz.center, wz.halfSize, wz.force, wz.gustPeriod);
    }
    for (const mz of level.magneticZones ?? []) {
      this.mechanisms.addMagneticZone(mz.id, mz.center, mz.halfSize);
    }
    for (const sw of level.sweepers ?? []) {
      const swMesh = this.cloneOptionalAsset('./models/mech_windmill_sweeper.glb');
      this.mechanisms.addSweeper(sw.id, sw.pivot, {
        armLength: sw.armLength,
        armCount: sw.armCount ?? 4,
        speed: sw.speed,
        phase: sw.phase ?? 0,
        axis: sw.axis ?? 'y',
        mesh: swMesh,
      });
    }
    for (const ss of level.seesaws ?? []) {
      const ssMesh = this.cloneOptionalAsset('./models/mech_seesaw_scale.glb');
      this.mechanisms.addSeesaw(ss.id, ss.pivot, ss.size, {
        maxTiltRad: ss.maxTiltRad,
        axis: ss.axis ?? 'x',
        period: ss.period ?? 5.6,
        phase: ss.phase ?? 0,
        mesh: ssMesh,
        plankMat: this.surfaceMaterials.wood,
      });
    }
    for (const sh of level.shuttles ?? []) {
      const shMesh = this.cloneOptionalAsset('./models/mech_shuttle_raft.glb');
      this.mechanisms.addShuttle(sh.id, sh.start, sh.end, sh.size, {
        speed: sh.speed,
        pauseSec: sh.pauseSec ?? 1.5,
        phase: sh.phase ?? 0,
        mesh: shMesh,
        xuanMat: this.surfaceMaterials.bridge,
      });
    }
    for (const pt of level.pistons ?? []) {
      const ptMesh = this.cloneOptionalAsset('./models/mech_seal_piston.glb');
      this.mechanisms.addPiston(pt.id, pt.base, pt.size, pt.travelY, {
        speed: pt.speed,
        phase: pt.phase ?? 0,
        mode: pt.mode,
        mesh: ptMesh,
      });
    }
    for (const pend of level.pendulums ?? []) {
      const bladeMesh = this.cloneAsset('./models/mech_cutter_blade.glb', 0xc0c8d0);
      const gantryMesh = this.cloneAsset('./models/env_pendulum_gantry.glb', 0x3d1f18);
      this.mechanisms.addPendulum(pend.id, pend.pivot, bladeMesh, {
        armLength: pend.armLength,
        amplitude: pend.amplitude,
        speed: pend.speed,
        phase: pend.phase,
        axis: pend.axis ?? 'z',
        gantryMesh,
      });
    }
    for (const bb of level.bellBridges ?? []) {
      const bellMesh = this.cloneAsset('./models/mech_bronze_bell.glb', 0x8c7042);
      const gantryMesh = this.cloneAsset('./models/env_pendulum_gantry.glb', 0x3d1f18);
      this.mechanisms.addBellAndBridge(
        bb.id,
        bb.bellPivot,
        bellMesh,
        bb.bridgePivot,
        bb.bridgeSize,
        this.surfaceMaterials.bridge,
        this.silkBrocadeMat,
        this.rosewoodTrimMat,
        gantryMesh
      );
    }
    for (const lg of level.lowGates ?? []) {
      this.mechanisms.addLowGate(lg.center, lg.halfWidth, lg.clearanceHeight);
    }
    for (const ip of level.inkPuddles ?? []) {
      this.mechanisms.addInkPuddle(ip.id, ip.center, ip.radius);
    }
    for (const bp of level.bouncePads ?? []) {
      this.mechanisms.addBouncePad(bp.center, bp.radius, bp.boostY, bp.boostForwardZ);
      const padGroup = new THREE.Group();
      padGroup.position.set(bp.center[0], bp.center[1] - 0.13, bp.center[2]);
      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 1.05, 28),
        new THREE.MeshBasicMaterial({ color: 0xcc3d29, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
      );
      outerRing.rotation.x = -Math.PI / 2;
      padGroup.add(outerRing);
      const innerSeal = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.68),
        new THREE.MeshBasicMaterial({ color: 0xf4c45c, transparent: true, opacity: 0.70, side: THREE.DoubleSide })
      );
      innerSeal.rotation.x = -Math.PI / 2;
      innerSeal.rotation.z = Math.PI / 4;
      padGroup.add(innerSeal);
      this.levelGroup.add(padGroup);
    }

    // 4. Checkpoints & Radiant Golden Goal Ring
    for (const cp of level.checkpoints ?? []) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.02, 28),
        new THREE.MeshBasicMaterial({ color: 0x93b5b9, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cp.position[0], cp.position[1] - 0.88, cp.position[2]);
      this.levelGroup.add(ring);

      const lantern = this.cloneAsset('./models/env_desk_lantern.glb', 0xffc875);
      lantern.position.set(cp.position[0] + 2.15, cp.position[1] - 0.92, cp.position[2]);
      lantern.scale.setScalar(0.85);
      this.levelGroup.add(lantern);

      this.checkpointRings.push({
        index: cp.index,
        pos: new THREE.Vector3(...cp.position),
        hint: cp.hint,
        mesh: ring,
        reached: false,
      });
    }

    this.goalRing = new THREE.Mesh(
      new THREE.RingGeometry(1.20, 1.65, 36),
      new THREE.MeshBasicMaterial({ color: 0xf7c965, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
    );
    this.goalRing.rotation.x = -Math.PI / 2;
    this.goalRing.position.set(level.goal.position[0], level.goal.position[1] + 0.05, level.goal.position[2]);
    this.levelGroup.add(this.goalRing);

    // 5. Spawn Sticky Stationery Props (1 collider per WorldPropEntity)
    for (const sp of level.props) {
      this.spawnWorldProp(sp.id, sp.type, sp.position);
    }
    // 5B. Spawn AI-Synthesized Custom Procedural Sticky 3D Mini-Props (full sticky/weld/fling/zero-leak lifecycle!)
    for (const cp of level.customProps ?? []) {
      this.spawnCustomWorldProp(cp);
    }

    // 6. Spawn Hero Compound Ink Ball (using active selected mount!) + Articulated Origami Paper Cat
    const mountDef = MOUNT_CATALOG[store.activeMountId];
    const inkCoreMesh = this.cloneAsset(mountDef.modelFile, 0x18191d);
    this.ball = new CompoundInkBall(this.physics, this.scene, level.spawn, inkCoreMesh);
    this.ball.mountId = store.activeMountId;
    this.ball.recomputePhysicalProperties();
    this.ball.setDebugOverlayEnabled(store.physicsDebug);

    const catModel = this.cloneAsset('./models/hero_paper_cat.glb', 0xf4ecd8);
    this.cat = new PaperCatController(
      this.scene,
      catModel,
      new THREE.Vector3(level.spawn[0], level.spawn[1] + 0.5, level.spawn[2])
    );

    // Lock invariant baseline collider count for zero-leak verification!
    this.baselineColliderCount = this.physics.getActiveColliderCount();

    this.cameraRig.snapTo(new THREE.Vector3(...level.spawn), 0);

    if (enterPlaying) {
      store.setPhase('playing');
      this.commentator.trigger('start', `开局：${level.title}`, store.aiConfig, store.pushDanmaku, true);
    }
  }

  private createRestingPropBodyAndCollider(
    id: string,
    type: PropType,
    pos: THREE.Vector3
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const def = PROP_CATALOG[type];
    const body = this.physics!.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(pos.x, pos.y, pos.z)
    );
    const collider = this.physics!.world.createCollider(
      RAPIER.ColliderDesc.ball(Math.max(0.26, def.embedRadius * 1.28))
        .setSensor(true)
        .setCollisionGroups(INTERACTION_GROUPS.WORLD_PROP)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics!.registerTag(collider, { kind: 'world_prop', propId: id });
    return { body, collider };
  }

  private spawnWorldProp(id: string, type: PropType, position: [number, number, number]): void {
    if (!this.physics) return;
    const spawnPos = new THREE.Vector3(...position);
    const { body, collider } = this.createRestingPropBodyAndCollider(id, type, spawnPos);

    const mesh = this.clonePropMesh(type);
    mesh.position.copy(spawnPos);
    this.scene.add(mesh);

    this.worldProps.set(id, {
      id,
      type,
      body,
      collider,
      mesh,
      spawnPos,
      attached: false,
      isProjectile: false,
      projectileAge: 0,
      immunityTimer: 0,
      reattachCooldown: 0,
    });
  }

  private spawnCustomWorldProp(spec: CustomPropSpawnSpec): void {
    if (!this.physics) return;
    const spawnPos = new THREE.Vector3(...spec.position);
    const { body, collider } = this.createRestingPropBodyAndCollider(spec.id, spec.basePhysicsType, spawnPos);

    const baseScale = spec.scale ?? 1.0;
    const mesh = buildProceduralMiniature(spec.archetype, spec.primaryColor, spec.accentColor, baseScale);
    mesh.position.copy(spawnPos);
    this.scene.add(mesh);

    this.worldProps.set(spec.id, {
      id: spec.id,
      type: spec.basePhysicsType,
      customName: spec.name,
      customColorHex: spec.primaryColor,
      customScale: 1.0, // buildProceduralMiniature already baked spec.scale into child geometry!
      body,
      collider,
      mesh,
      spawnPos,
      attached: false,
      isProjectile: false,
      projectileAge: 0,
      immunityTimer: 0,
      reattachCooldown: 0,
    });
  }

  /**
   * Restores a flung or shattered WorldPropEntity cleanly back to its resting spawn position,
   * preserving strict 1-to-1 collider ownership (activeColliders === baselineColliderCount)!
   */
  private resetWorldPropToSpawn(wp: WorldPropEntity, cooldownSec: number = FLING_CONFIG.reattachCooldownSec): void {
    if (!this.physics) return;
    if (!wp.attached) {
      this.physics.removeBody(wp.body);
    }
    const { body, collider } = this.createRestingPropBodyAndCollider(wp.id, wp.type, wp.spawnPos);
    wp.body = body;
    wp.collider = collider;
    wp.attached = false;
    wp.isProjectile = false;
    wp.projectileAge = 0;
    wp.immunityTimer = 0;
    wp.reattachCooldown = cooldownSec;
    wp.mesh.position.copy(wp.spawnPos);
    wp.mesh.rotation.set(0, 0, 0);
    wp.mesh.scale.setScalar(wp.customScale ?? 1.0);
    if (wp.mesh.parent !== this.scene) {
      this.scene.add(wp.mesh);
    }
  }

  /**
   * Re-spawns a detached prop as a dynamic CCD projectile with:
   * - Safe spawn offset outside dynamic envelopeRadius
   * - 150ms self-collision immunity against inkBody (PROJECTILE_IMMUNE bitmask)
   * - 600ms secondary re-attach cooldown
   */
  private launchWorldPropAsProjectile(
    wp: WorldPropEntity,
    spawnPos: THREE.Vector3,
    launchVel: THREE.Vector3,
    isCannon: boolean
  ): void {
    if (!this.physics) return;
    const def = PROP_CATALOG[wp.type];
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawnPos.x, spawnPos.y, spawnPos.z)
        .setLinvel(launchVel.x, launchVel.y, launchVel.z)
        .setAngvel({ x: 6.5, y: 12.0, z: -8.0 })
        .setLinearDamping(0.12)
        .setAngularDamping(0.25)
        .setCcdEnabled(true)
    );
    const desc = CompoundInkBall.buildPropColliderDesc(def)
      .setMass(Math.max(0.18, def.virtualMass * 0.45))
      .setFriction(def.friction)
      .setRestitution(def.restitution)
      .setCollisionGroups(INTERACTION_GROUPS.PROJECTILE_IMMUNE)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

    const collider = this.physics.world.createCollider(desc, body);
    this.physics.registerTag(collider, { kind: 'projectile', propId: wp.id, isHeavy: isCannon });

    wp.body = body;
    wp.collider = collider;
    wp.attached = false;
    wp.isProjectile = true;
    wp.projectileAge = 0;
    wp.immunityTimer = FLING_CONFIG.selfCollisionImmunitySec;
    wp.reattachCooldown = FLING_CONFIG.reattachCooldownSec;

    wp.mesh.position.copy(spawnPos);
    wp.mesh.scale.setScalar(wp.customScale ?? 1.0);
    if (wp.mesh.parent !== this.scene) {
      this.scene.add(wp.mesh);
    }
  }

  private updateProjectilesAndCooldowns(dt: number): void {
    if (!this.physics) return;
    for (const wp of this.worldProps.values()) {
      if (wp.attached) continue;

      if (wp.reattachCooldown > 0) {
        wp.reattachCooldown = Math.max(0, wp.reattachCooldown - dt);
      }

      if (!wp.isProjectile) continue;

      wp.projectileAge += dt;
      if (wp.immunityTimer > 0) {
        wp.immunityTimer -= dt;
        if (wp.immunityTimer <= 0 && this.physics.world.getCollider(wp.collider.handle)) {
          wp.collider.setCollisionGroups(INTERACTION_GROUPS.PROJECTILE_ACTIVE);
        }
      }

      const tr = wp.body.translation();
      const rot = wp.body.rotation();
      wp.mesh.position.set(tr.x, tr.y, tr.z);
      wp.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);

      // Recycle off-cliff or expired projectiles cleanly back to their desk spawn point (zero leaks & zero coin soft-locks!)
      if (tr.y < this.activeLevel.fallY - 1.5 || wp.projectileAge > 4.2) {
        this.resetWorldPropToSpawn(wp, 0.35);
      }
    }
  }

  private shatterBallAndRestoreProps(): void {
    if (!this.ball) return;
    const detachedIds = this.ball.shatterAndWear();
    for (const id of detachedIds) {
      const wp = this.worldProps.get(id);
      if (wp) this.resetWorldPropToSpawn(wp, FLING_CONFIG.reattachCooldownSec);
    }
    // Also return any mid-air projectiles back to resting pedestals on fall reset
    for (const wp of this.worldProps.values()) {
      if (wp.isProjectile) {
        this.resetWorldPropToSpawn(wp, 0.35);
      }
    }
  }

  private getBellAimTargets(): AimAssistTarget[] {
    if (!this.mechanisms) return [];
    return this.mechanisms.bellBridges.map((bb) => ({
      id: bb.id,
      position: new THREE.Vector3(bb.bellPivot.x, bb.bellPivot.y - 0.55, bb.bellPivot.z),
    }));
  }

  public setTouchMove(x: number, z: number): void {
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMove.z = THREE.MathUtils.clamp(z, -1, 1);
  }

  public startCharge(): void {
    this.sound.unlock();
    if (useGameStore.getState().phase !== 'playing') return;
    this.ball?.startCharge();
  }

  public releaseFling(): void {
    if (!this.ball || useGameStore.getState().phase !== 'playing') return;
    const res = this.ball.releaseFling(this.getBellAimTargets());
    if (res) {
      const wp = this.worldProps.get(res.propId);
      if (wp) {
        this.launchWorldPropAsProjectile(wp, res.spawnPos, res.launchVel, res.mode === 'cannon');
      }
      this.sound.playFling(res.mode);
      const st = useGameStore.getState();
      if (res.mode === 'cannon') {
        // 40ms micro-hitstop + crisp subtle camera shake (zero destabilizing backward recoil!)
        this.hitstopTimer = FLING_CONFIG.hitstopDurationSec;
        this.cameraRig.triggerShake(0.16, 0.14);
      } else {
        st.pushSkillPopup('瘦身', '金蝉脱壳 · 轻甩瘦身', `剥离外层${PROP_CATALOG[res.propType].shortName}`);
        this.commentator.trigger('slim_down', `短按甩出${PROP_CATALOG[res.propType].name}瘦身`, st.aiConfig, st.pushDanmaku);
      }
    }
  }

  public triggerHop(): void {
    this.sound.unlock();
    if (!this.ball || useGameStore.getState().phase !== 'playing') return;
    if (this.ball.triggerCinnabarHop()) {
      this.sound.playBounce();
    }
  }

  public selectMount(mountId: MountId): void {
    const store = useGameStore.getState();
    store.setActiveMountId(mountId);
    if (!this.ball) return;
    const def = MOUNT_CATALOG[mountId];
    const mesh = this.cloneAsset(def.modelFile, 0x18191d);
    this.ball.setCoreMount(mountId, mesh);
    this.sound.playCheckpoint();
    store.pushSkillPopup('换乘', `换乘座驾 · ${def.name}`, def.desc);
  }

  public rotateCameraBy(deltaRad: number): void {
    this.cameraRig.rotateBy(deltaRad);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.cameraRig.updateResponsiveFraming(w / h);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'F2' || e.code === 'Tab') {
      e.preventDefault();
      useGameStore.getState().togglePhysicsDebug();
      return;
    }

    this.sound.unlock();
    const code = e.code;
    this.keys.add(code);

    if (useGameStore.getState().phase !== 'playing') return;

    if (code === 'Digit1') {
      this.selectMount('ink');
    } else if (code === 'Digit2') {
      this.selectMount('gold_ink');
    } else if (code === 'Digit3') {
      this.selectMount('sesame_cake');
    } else if (code === 'Digit4') {
      this.selectMount('celadon_globe');
    } else if (code === 'Space') {
      e.preventDefault();
      this.ball?.startCharge();
    } else if (code === 'KeyR') {
      this.respawnAtCheckpoint();
    } else if (code === 'KeyF' || code === 'ShiftLeft') {
      if (this.ball?.triggerCinnabarHop()) this.sound.playBounce();
    } else if (code === 'KeyQ' && e.shiftKey) {
      this.cameraRig.snapRotate90(1);
    } else if (code === 'KeyE' && e.shiftKey) {
      this.cameraRig.snapRotate90(-1);
    } else if (code === 'Escape') {
      useGameStore.getState().setPhase('paused');
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const code = e.code;
    this.keys.delete(code);
    if (code === 'Space' && useGameStore.getState().phase === 'playing') {
      this.releaseFling();
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    this.sound.unlock();
    if (e.button === 2) {
      this.isRightDragging = true;
      this.lastPointerX = e.clientX;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isRightDragging) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.cameraRig.rotateBy(-dx * 0.0085);
  }

  private handleMouseUp(): void {
    this.isRightDragging = false;
  }

  private handleCollision(ev: CollisionPairEvent): void {
    if (!ev.started || !this.ball || !this.mechanisms) return;
    const store = useGameStore.getState();

    const pair = [ev.tagA, ev.tagB] as const;
    const isPlayer = (k: string) => k === 'player_core' || k === 'player_attached';

    const pickupTag = pair.find((t) => t.kind === 'world_prop' || t.kind === 'projectile');
    if (
      pickupTag &&
      (pickupTag.kind === 'world_prop' || pickupTag.kind === 'projectile') &&
      pair.some((t) => isPlayer(t.kind))
    ) {
      const wp = this.worldProps.get(pickupTag.propId);
      if (wp && this.ball.attachWorldProp(wp, this.runTime)) {
        this.sound.playAttach(wp.type);
        if (this.runTime - this.lastComboAttachSec < 1.15) {
          this.comboAttachCount++;
        } else {
          this.comboAttachCount = 1;
        }
        this.lastComboAttachSec = this.runTime;
        const displayName = wp.customName ?? PROP_CATALOG[wp.type].name;
        if (this.comboAttachCount >= 3) {
          store.pushSkillPopup(
            '连粘',
            `席卷书案 ×${this.comboAttachCount}`,
            `贴地顺滑粘入${displayName}`
          );
        } else if (wp.customName) {
          store.pushSkillPopup(
            '奇珍',
            `粘得定制小物 · ${wp.customName}`,
            PROP_CATALOG[wp.type].traitBadge
          );
        }

        const counts = this.ball.getPropCounts();
        if (wp.customName) {
          store.pushDanmaku(`妙哉！墨团把定制的「${wp.customName}」也卷上身啦！`, 'hype');
        } else if (wp.type === 'bamboo') {
          this.commentator.trigger('bamboo_clown', '沾上竹算筹，开始拄拐颠簸', store.aiConfig, store.pushDanmaku);
        } else if (wp.type === 'celadon') {
          this.commentator.trigger('celadon_smooth', '沾上天青瓷珠，修圆提速', store.aiConfig, store.pushDanmaku);
        } else if (counts.coin >= 3 && wp.type === 'coin') {
          this.commentator.trigger('coin_hoarder', `已沾${counts.coin}枚开元通宝，稳如泰山`, store.aiConfig, store.pushDanmaku);
        } else if (this.ball.eccentricity > 0.62) {
          this.commentator.trigger('high_eccentricity', `偏心率达${Math.round(this.ball.eccentricity * 100)}%`, store.aiConfig, store.pushDanmaku);
        }
      }
      return;
    }

    if (pair.some((t) => t.kind === 'gate_bar') && pair.some((t) => isPlayer(t.kind))) {
      this.sound.playGateBonk();
      this.cameraRig.triggerShake(0.18, 0.16);
      this.commentator.trigger('gate_stuck', '卡在1.35m紫檀笔架矮门前', store.aiConfig, store.pushDanmaku, true);
      return;
    }

    if (pair.some((t) => t.kind === 'cutter_blade') && pair.some((t) => isPlayer(t.kind))) {
      if (this.bladeHitRespawnTimer <= 0) {
        this.sound.playShatter();
        this.cameraRig.triggerShake(0.45, 0.35);
        this.shatterBallAndRestoreProps();
        this.slowMoTimer = 0.28;
        this.bladeHitRespawnTimer = 0.65;
        this.falls++;
        this.commentator.trigger('shatter_fall', '被裁纸刀摆锤击中，附着物爆散且墨团缩小12%', store.aiConfig, store.pushDanmaku, true);
      }
      return;
    }

    const bellTag = pair.find((t) => t.kind === 'bronze_bell');
    const projTag = pair.find((t) => t.kind === 'projectile');
    const hitByProjOrPlayer = Boolean(projTag) || pair.some((t) => isPlayer(t.kind));
    if (bellTag && bellTag.kind === 'bronze_bell' && hitByProjOrPlayer) {
      // Heavy bronze bell absorbs the flung coin's momentum so it drops into the chasm after ringing
      if (projTag && projTag.kind === 'projectile') {
        const pwp = this.worldProps.get(projTag.propId);
        if (pwp && pwp.isProjectile && this.physics?.world.getRigidBody(pwp.body.handle)) {
          const lv = pwp.body.linvel();
          pwp.body.setLinvel({ x: lv.x * 0.2, y: -2.2, z: lv.z * 0.15 }, true);
        }
      }
      const firstRing = this.mechanisms.ringBell(bellTag.mechId);
      this.sound.playBronzeBell();
      this.cameraRig.triggerShake(0.30, 0.24);
      store.pushSkillPopup('破铃', '百步穿铃 · 吊桥落锁', '开元通宝重炮精准击响青铜大铃');
      if (firstRing) {
        store.updateTelemetry({
          bellRung: true,
          bridgeLowered: true,
          hintBanner: '铛——！！青铜大铃余韵绕梁，熟宣纸吊桥已放下，冲向白玉玉玺终台！',
        });
        this.commentator.trigger('bell_hit', '离心甩出铜钱命中悬空青铜大铃，吊桥降落', store.aiConfig, store.pushDanmaku, true);
      }
      return;
    }

    // Distinct tactile landing feedback across Song desk surfaces (bronze clink, brush wood tap, book/stone thud, paper rustle)
    const trackTag = pair.find((t) => t.kind === 'track');
    if (trackTag && trackTag.kind === 'track' && pair.some((t) => isPlayer(t.kind))) {
      const lv = this.ball.getLinearVelocity(new THREE.Vector3());
      const impactVy = Math.abs(lv.y);
      if (impactVy > 2.2 && this.runTime - this.lastSurfaceImpactSec > 0.22) {
        this.lastSurfaceImpactSec = this.runTime;
        switch (trackTag.surface) {
          case 'bronze':
            this.sound.playAttach('coin');
            this.cameraRig.triggerShake(Math.min(0.16, impactVy * 0.022), 0.12);
            break;
          case 'brush':
          case 'wood':
            this.sound.playAttach('bamboo');
            break;
          case 'paper':
          case 'bridge':
            this.sound.playAttach('paper');
            break;
          case 'book':
          case 'stone':
            this.sound.playGateBonk();
            this.cameraRig.triggerShake(Math.min(0.14, impactVy * 0.018), 0.11);
            break;
        }
      }
    }
  }

  private updateRapierDebugWireframe(enabled: boolean): void {
    if (!enabled || !this.physics) {
      this.debugLines.visible = false;
      return;
    }
    const { vertices, colors } = this.physics.world.debugRender();
    const vertCount = vertices.length / 3;
    if (vertCount === 0) {
      this.debugLines.visible = false;
      return;
    }
    const geo = this.debugLines.geometry;
    if (vertCount * 3 > this.debugPosArray.length) {
      const newCap = Math.ceil(vertCount * 1.5) * 3;
      this.debugPosArray = new Float32Array(newCap);
      this.debugColArray = new Float32Array(newCap);
      this.debugPosAttr = new THREE.BufferAttribute(this.debugPosArray, 3);
      this.debugPosAttr.setUsage(THREE.DynamicDrawUsage);
      this.debugColAttr = new THREE.BufferAttribute(this.debugColArray, 3);
      this.debugColAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', this.debugPosAttr);
      geo.setAttribute('color', this.debugColAttr);
    }
    this.debugPosArray.set(vertices, 0);
    for (let i = 0; i < vertCount; i++) {
      this.debugColArray[i * 3] = Math.min(1, colors[i * 4] * 1.15 + 0.18);
      this.debugColArray[i * 3 + 1] = Math.min(1, colors[i * 4 + 1] * 1.15 + 0.18);
      this.debugColArray[i * 3 + 2] = Math.min(1, colors[i * 4 + 2] * 1.15 + 0.18);
    }
    this.debugPosAttr.needsUpdate = true;
    this.debugColAttr.needsUpdate = true;
    geo.setDrawRange(0, vertCount);
    this.debugLines.visible = true;
  }

  public captureCompositePortrait(): string {
    if (!this.ball) return '';

    const pScene = new THREE.Scene();
    if (this.studyEnvRT) {
      pScene.environment = this.studyEnvRT.texture;
      pScene.environmentIntensity = 1.1;
    }
    const pCam = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    pCam.position.set(1.50, 1.28, 2.30);
    pCam.lookAt(0, 0.20, 0);

    pScene.add(new THREE.HemisphereLight(0xfff6e6, 0x855c3e, 1.55));
    const key = new THREE.DirectionalLight(0xfff0d0, 2.8);
    key.position.set(3.2, 5.0, 4.2);
    pScene.add(key);
    const rim = new THREE.DirectionalLight(0x9ec8cf, 1.25);
    rim.position.set(-4, 2.2, -3);
    pScene.add(rim);

    const heroGroup = new THREE.Group();
    const clonedBall = this.ball.visualGroup.clone(true);
    clonedBall.position.set(0, 0, 0);
    clonedBall.rotation.set(0.35, 0.65, 0.18);
    heroGroup.add(clonedBall);

    const clonedCat = this.cloneAsset('./models/hero_paper_cat.glb', 0xf4ecd8);
    clonedCat.position.set(0, this.ball.getEnvelopeRadius() - 0.05, 0);
    clonedCat.rotation.set(0, Math.PI + 0.35, 0.08);
    heroGroup.add(clonedCat);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.86, 0.14, 28),
      this.rosewoodTrimMat
    );
    ped.position.set(0, -this.ball.getEnvelopeRadius() - 0.08, 0);
    heroGroup.add(ped);
    pScene.add(heroGroup);

    const size = 512;
    const rt = new THREE.WebGLRenderTarget(size, size, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    });
    const prevTarget = this.renderer.getRenderTarget();
    const prevClearAlpha = this.renderer.getClearAlpha();
    const prevClearColor = new THREE.Color();
    this.renderer.getClearColor(prevClearColor);

    this.renderer.setRenderTarget(rt);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
    this.renderer.render(pScene, pCam);

    const pixels = new Uint8Array(size * size * 4);
    this.renderer.readRenderTargetPixels(rt, 0, 0, size, size, pixels);

    this.renderer.setRenderTarget(prevTarget);
    this.renderer.setClearColor(prevClearColor, prevClearAlpha);
    rt.dispose();

    const outCanvas = document.createElement('canvas');
    outCanvas.width = size;
    outCanvas.height = size;
    const ctx = outCanvas.getContext('2d')!;
    const imgData = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const srcOff = (size - 1 - y) * size * 4;
      const dstOff = y * size * 4;
      imgData.data.set(pixels.subarray(srcOff, srcOff + size * 4), dstOff);
    }
    ctx.putImageData(imgData, 0, 0);
    return outCanvas.toDataURL('image/png');
  }

  private async triggerVictory(): Promise<void> {
    if (this.victoryTriggered || !this.ball) return;
    this.victoryTriggered = true;
    this.sound.playVictory();
    this.sound.updateContinuous(0, false, 0);

    const store = useGameStore.getState();
    const portraitDataUrl = this.captureCompositePortrait();
    const poster = await generateArtifactPoster({
      portraitDataUrl,
      levelTitle: this.activeLevel.title,
      elapsedTime: this.runTime,
      falls: this.falls,
      propCounts: this.ball.getPropCounts(),
      eccentricityPeak: this.ball.eccentricityPeak,
      aiConfig: store.aiConfig,
    });

    store.setPoster(poster);
    store.setPhase('victory');
  }

  // ---- Clean Inspection & Live Test Helpers (for Automated Browser Regression Verification) ----
  public setSyntheticInput(x: number, z: number): void {
    this.syntheticInput = { x, z };
  }

  public clearSyntheticInput(): void {
    this.syntheticInput = null;
  }

  public attachPropByIdOnSide(propId: string, localDir: [number, number, number]): boolean {
    if (!this.ball) return false;
    const wp = this.worldProps.get(propId);
    if (!wp) return false;
    wp.reattachCooldown = 0;
    return this.ball.attachWorldProp(wp, this.runTime, new THREE.Vector3(...localDir));
  }

  public setCameraYaw(yawRad: number): void {
    if (!this.ball) return;
    this.cameraRig.snapTo(this.ball.getPosition(new THREE.Vector3()), yawRad);
  }

  public getDebugSnapshot(): Record<string, unknown> {
    const pos = this.ball ? this.ball.getPosition(new THREE.Vector3()) : new THREE.Vector3();
    const vel = this.ball ? this.ball.getLinearVelocity(new THREE.Vector3()) : new THREE.Vector3();
    let activeProjectiles = 0;
    for (const wp of this.worldProps.values()) {
      if (wp.isProjectile) activeProjectiles++;
    }
    return {
      fps: this.currentFps,
      phase: useGameStore.getState().phase,
      levelId: this.activeLevel.id,
      activeColliders: this.physics?.getActiveColliderCount() ?? 0,
      baselineColliders: this.baselineColliderCount,
      activeBodies: this.physics?.getActiveBodyCount() ?? 0,
      pos: { x: pos.x, y: pos.y, z: pos.z },
      vel: { x: vel.x, y: vel.y, z: vel.z },
      horizSpeed: Math.hypot(vel.x, vel.z),
      coreRadius: this.ball?.coreRadius ?? 0.5,
      envelopeRadius: this.ball?.getEnvelopeRadius() ?? 0.5,
      eccentricity: this.ball?.eccentricity ?? 0,
      virtualComMm: Math.round((this.ball?.virtualComWorldOffset.length() ?? 0) * 1000),
      attachedCount: this.ball?.attached.length ?? 0,
      attachedTypes: this.ball?.attached.map((a) => a.type) ?? [],
      isCharging: this.ball?.isCharging ?? false,
      chargeTime: this.ball?.chargeTime ?? 0,
      linearDamping: this.ball?.body.linearDamping() ?? 0,
      isUnsticking: this.ball?.isUnsticking ?? false,
      unstickMultiplier: this.ball?.unstickMultiplier ?? 1,
      activeProjectiles,
      bellRung: this.mechanisms?.bellBridges.some((b) => b.rung) ?? false,
      falls: this.falls,
    };
  }

  // ---- Built-in Real-Time 60Hz Rapier Regression Test Runner (F2/Tab Panel & Browser QA) ----
  private waitAnimFrames(count: number): Promise<void> {
    return new Promise((resolve) => {
      let left = Math.max(1, count);
      const tick = () => {
        if (this.disposed) {
          resolve();
          return;
        }
        left--;
        if (left <= 0) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /** Wait by elapsed simulated seconds (refresh-rate agnostic across 60Hz-240Hz monitors!) */
  private async waitSimSeconds(durationSec: number, onTick?: () => boolean | void): Promise<void> {
    const t0 = this.runTime;
    const maxFrames = Math.max(20, Math.ceil(durationSec * 320));
    for (let f = 0; f < maxFrames; f++) {
      await this.waitAnimFrames(1);
      if (this.disposed) return;
      if (onTick && onTick() === true) return;
      if (this.runTime - t0 >= durationSec) return;
    }
  }

  public async runPhysicsRegressionSuite(
    mode: 'all' | 't1' | 't2' | 't3' | 't4' = 'all'
  ): Promise<string> {
    const store = useGameStore.getState();
    if (store.regressionRunning) return store.regressionReport;

    store.resetLiveTuning();
    this.selectMount('ink');
    store.setRegressionState(true, '正在执行 60Hz Rapier 实机物理回归自检…');
    const lines: string[] = [];

    try {
      // ---------------- TEST 1: 贴地猛粘测试 (Full-speed charge into 4-coin dense cluster) ----------------
      if (mode === 'all' || mode === 't1') {
        this.startBuiltinLevel(0);
        this.setCameraYaw(0);
        await this.waitSimSeconds(0.10);
        // Place cleanly on the flat Xuan scroll runway right ahead of the 4-coin dense cluster
        this.ball?.teleportTo([0, 0.69, -3.2]);
        await this.waitSimSeconds(0.14);

        let maxY = -999;
        let minY = 999;
        let maxUpVelY = -999;
        this.setSyntheticInput(0, -1);

        await this.waitSimSeconds(2.1, () => {
          if (!this.ball) return true;
          const p = this.ball.getPosition(new THREE.Vector3());
          const v = this.ball.getLinearVelocity(new THREE.Vector3());
          if (p.z <= -4.5 && p.z >= -7.7) {
            maxY = Math.max(maxY, p.y);
            minY = Math.min(minY, p.y);
            maxUpVelY = Math.max(maxUpVelY, v.y);
          }
          // Stop cleanly right after clearing the 4-coin dense cluster (z = -5.8 .. -6.85)
          if (p.z <= -7.55) return true;
        });
        this.clearSyntheticInput();
        await this.waitSimSeconds(0.08);

        const snap1 = this.getDebugSnapshot();
        const coinCnt = (snap1.attachedTypes as string[]).filter((t) => t === 'coin').length;
        const pass1 = coinCnt >= 4 && maxUpVelY < 2.1 && maxY < 0.88 && minY > 0.62;
        lines.push(
          `[Test 1 贴地猛粘4钱] ${pass1 ? 'PASS' : 'FAIL'} | 粘附铜钱=${coinCnt}/4 | Y范围=[${minY.toFixed(3)}m, ${maxY.toFixed(3)}m] | 最大上弹Vy=${maxUpVelY.toFixed(3)}m/s | Colliders=${snap1.activeColliders}/${snap1.baselineColliders}`
        );
      }

      // ---------------- TEST 2: 极端偏心爬坡测试 (Unilateral 3 coins + 1 bamboo up 15° slope < 3s) ----------------
      if (mode === 'all' || mode === 't2') {
        this.startBuiltinLevel(0);
        this.setCameraYaw(0);
        await this.waitSimSeconds(0.14);
        this.ball?.teleportTo([0, 0.70, -62.5]);
        await this.waitSimSeconds(0.08);

        this.attachPropByIdOnSide('l1_c1', [1.0, 0.12, 0.10]);
        this.attachPropByIdOnSide('l1_c2', [0.96, -0.14, 0.18]);
        this.attachPropByIdOnSide('l1_c3', [0.94, 0.08, -0.18]);
        this.attachPropByIdOnSide('l1_b1', [1.0, 0.0, 0.0]);
        await this.waitSimSeconds(0.14);

        const preSnap = this.getDebugSnapshot();
        const eccPct = Math.round((preSnap.eccentricity as number) * 100);
        const comMm = preSnap.virtualComMm as number;

        const tStart = this.runTime;
        let minX = 999;
        let maxX = -999;
        let peakSpeed = 0;
        let maxUnstick = 1.0;
        let reachedTop = false;
        let climbSec = 3.5;

        this.setSyntheticInput(0, -1);
        await this.waitSimSeconds(3.45, () => {
          if (!this.ball) return true;
          const p = this.ball.getPosition(new THREE.Vector3());
          const v = this.ball.getLinearVelocity(new THREE.Vector3());
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          peakSpeed = Math.max(peakSpeed, Math.hypot(v.x, v.z));
          maxUnstick = Math.max(maxUnstick, this.ball.unstickMultiplier);

          if (p.z <= -69.2 && p.y >= 2.15) {
            reachedTop = true;
            climbSec = Math.max(0.1, this.runTime - tStart);
            return true;
          }
        });
        this.clearSyntheticInput();

        const wobbleSpanCm = Math.round((maxX - minX) * 100);
        const pass2 = reachedTop && climbSec < 3.0 && comMm >= 110 && comMm <= 155;
        lines.push(
          `[Test 2 偏心冲15°坡] ${pass2 ? 'PASS' : 'FAIL'} | 登顶耗时=${climbSec.toFixed(2)}s (<3.0s) | 偏心=${eccPct}% (质心偏移=${comMm}mm) | 横向摇摆幅度=${wobbleSpanCm}cm | 峰值速度=${peakSpeed.toFixed(2)}m/s`
        );
      }

      // ---------------- TEST 3: 窄轨刹车甩物 & 第三关崖边蓄力击铃测试 ----------------
      if (mode === 'all' || mode === 't3') {
        // Part 3A: Level 2 narrow brush twin-rails 0.7s charge brake
        this.startBuiltinLevel(1);
        this.setCameraYaw(0);
        await this.waitSimSeconds(0.14);
        this.attachPropByIdOnSide('l2_c1', [1, 0, 0]);
        this.attachPropByIdOnSide('l2_c2', [-1, 0, 0]);
        this.ball?.teleportTo([0, 0.84, -10.2]);
        await this.waitSimSeconds(0.10);

        this.setSyntheticInput(0, -1);
        await this.waitSimSeconds(0.10);
        this.clearSyntheticInput();
        await this.waitSimSeconds(0.04);

        this.startCharge();
        await this.waitSimSeconds(0.04);
        const pRailStart = this.ball!.getPosition(new THREE.Vector3()).clone();
        let chargeDamping = 0;
        await this.waitSimSeconds(0.72, () => {
          chargeDamping = this.ball?.body.linearDamping() ?? 0;
        });
        const pRailCharged = this.ball!.getPosition(new THREE.Vector3()).clone();
        const railDriftM = Math.hypot(pRailCharged.x - pRailStart.x, pRailCharged.z - pRailStart.z);
        this.releaseFling();
        await this.waitSimSeconds(0.24);
        const pRailAfter = this.ball!.getPosition(new THREE.Vector3()).clone();
        const railRecoilM = Math.hypot(pRailAfter.x - pRailCharged.x, pRailAfter.z - pRailCharged.z);
        const railSafe = pRailAfter.y > 0.58 && this.falls === 0;

        // Part 3B: Level 3 cliff-edge 0.7s charge brake + 10°-15° aim-assisted Bronze Bell hit
        this.startBuiltinLevel(2);
        await this.waitSimSeconds(0.14);
        this.attachPropByIdOnSide('l3_c6', [1, 0, 0]);
        this.attachPropByIdOnSide('l3_c7', [-1, 0, 0]);
        this.ball?.teleportTo([0.20, 4.69, -137.4]);
        // Intentional 6.5° yaw offset to validate 10°-15° invisible bell magnetism!
        this.setCameraYaw(0.113);
        await this.waitSimSeconds(0.14);

        const pCliffStart = this.ball!.getPosition(new THREE.Vector3()).clone();
        this.startCharge();
        await this.waitSimSeconds(0.74);
        const pCliffCharged = this.ball!.getPosition(new THREE.Vector3()).clone();
        const cliffDriftM = Math.hypot(pCliffCharged.x - pCliffStart.x, pCliffCharged.z - pCliffStart.z);
        this.releaseFling();

        // Measure immediate launch recoil right after firing (160ms window)
        let bellHit = false;
        await this.waitSimSeconds(0.16, () => {
          if (this.mechanisms?.bellBridges.some((b) => b.id === 'bell_finale' && b.rung)) bellHit = true;
        });
        const pCliffPostLaunch = this.ball!.getPosition(new THREE.Vector3()).clone();
        const cliffRecoilM = Math.hypot(
          pCliffPostLaunch.x - pCliffCharged.x,
          pCliffPostLaunch.z - pCliffCharged.z
        );

        // Wait for projectile to finish crossing the chasm and ring the Hanging Bronze Bell
        if (!bellHit) {
          await this.waitSimSeconds(1.0, () => {
            if (this.mechanisms?.bellBridges.some((b) => b.id === 'bell_finale' && b.rung)) {
              bellHit = true;
              return true;
            }
          });
        }
        await this.waitSimSeconds(0.10);
        const pass3 = railSafe && chargeDamping >= 3.9 && cliffDriftM < 0.08 && cliffRecoilM < 0.09 && bellHit && this.falls === 0;
        lines.push(
          `[Test 3 窄轨定身&击铃] ${pass3 ? 'PASS' : 'FAIL'} | 蓄力阻尼=${chargeDamping.toFixed(1)} | 毛笔轨漂移=${railDriftM.toFixed(3)}m/反冲=${railRecoilM.toFixed(3)}m | 崖边漂移=${cliffDriftM.toFixed(3)}m/反冲=${cliffRecoilM.toFixed(3)}m | 命中铜铃=${bellHit ? 'YES' : 'NO'}`
        );
      }

      // ---------------- TEST 4: 20 轮循环零泄漏测试 (20 cycles of attach -> fling -> fall reset) ----------------
      if (mode === 'all' || mode === 't4') {
        this.startBuiltinLevel(0);
        await this.waitSimSeconds(0.12);
        const baseCols = this.baselineColliderCount;
        const fpsSamples: number[] = [];

        for (let cycle = 1; cycle <= 20; cycle++) {
          this.attachPropByIdOnSide('l1_c1', [1, 0, 0]);
          this.attachPropByIdOnSide('l1_b1', [0, 0, 1]);
          this.attachPropByIdOnSide('l1_cin1', [-1, 0, 0]);
          await this.waitAnimFrames(2);

          this.startCharge();
          await this.waitAnimFrames(2);
          this.releaseFling();
          await this.waitAnimFrames(2);

          // Trigger fall shatter & checkpoint respawn through main physics loop
          this.ball?.teleportTo([0, this.activeLevel.fallY - 1.2, -5.0]);
          await this.waitAnimFrames(3);
          fpsSamples.push(this.currentFps);
        }
        await this.waitSimSeconds(0.12);

        const finalCols = this.physics?.getActiveColliderCount() ?? -1;
        const leakDiff = finalCols - baseCols;
        const avgFps = Math.round(fpsSamples.reduce((a, b) => a + b, 0) / Math.max(1, fpsSamples.length));
        const pass4 = leakDiff === 0 && finalCols === baseCols;
        lines.push(
          `[Test 4 20轮零泄漏] ${pass4 ? 'PASS' : 'FAIL'} | 最终Colliders=${finalCols} / 初始基准=${baseCols} (泄漏差值=${leakDiff}) | 平均帧率=${avgFps} FPS`
        );
        // Restore full 0.50m ink ball radius for normal gameplay after 20-fall diagnostic stress test
        this.ball?.setCoreRadius(0.5);
        this.falls = 0;
      }
    } finally {
      this.clearSyntheticInput();
    }

    const report = lines.join('\n');
    useGameStore.getState().setRegressionState(false, report);
    return report;
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    this.fpsFrames++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.35) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    const store = useGameStore.getState();

    if (store.phase === 'title' || store.phase === 'workshop') {
      if (this.ball) {
        this.cameraRig.rotateBy(rawDt * 0.14);
        const bp = this.ball.getPosition(new THREE.Vector3());
        this.cameraRig.update(rawDt, bp, false, 0, 0);
        if (this.cat) {
          this.cat.update(
            rawDt,
            bp,
            this.ball.getEnvelopeRadius(),
            new THREE.Vector3(),
            new THREE.Vector3(),
            0.05,
            false,
            0,
            false,
            new THREE.Vector3(1.2, 0, 0),
            this.cameraRig.getForwardXZ()
          );
        }
      }
      this.animateAmbiance(rawDt, nowMs * 0.001);
      this.renderer.render(this.scene, this.cameraRig.camera);
      return;
    }

    if (store.phase !== 'playing' || !this.physics || !this.ball || !this.mechanisms) {
      this.renderer.render(this.scene, this.cameraRig.camera);
      return;
    }

    this.ball.setDebugOverlayEnabled(store.physicsDebug);

    // 40ms Micro-Hitstop freeze on cannon release
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      const bp = this.ball.getPosition(new THREE.Vector3());
      this.cameraRig.update(rawDt, bp, false, 0, Math.hypot(this.ball.body.linvel().x, this.ball.body.linvel().z));
      this.updateRapierDebugWireframe(store.physicsDebug);
      this.renderer.render(this.scene, this.cameraRig.camera);
      return;
    }

    let timeScale = 1.0;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      timeScale = 0.28;
    }
    const dt = rawDt * timeScale;
    this.runTime += rawDt;

    if (this.bladeHitRespawnTimer > 0) {
      this.bladeHitRespawnTimer -= rawDt;
      if (this.bladeHitRespawnTimer <= 0) {
        this.respawnAtCheckpoint();
      }
    }

    if (this.keys.has('KeyQ') && !this.keys.has('ShiftLeft')) this.cameraRig.rotateBy(1.85 * rawDt);
    if (this.keys.has('KeyE') && !this.keys.has('ShiftLeft')) this.cameraRig.rotateBy(-1.85 * rawDt);

    let inputX = this.syntheticInput ? this.syntheticInput.x : this.touchMove.x;
    let inputZ = this.syntheticInput ? this.syntheticInput.z : this.touchMove.z;
    if (!this.syntheticInput) {
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;
    }

    const camFwd = this.cameraRig.getForwardXZ();
    const camRight = this.cameraRig.getRightXZ();

    const mechState = this.mechanisms.update(dt, this.ball, {
      onPuddleHeal: () => {
        this.sound.playPuddleHeal();
        this.commentator.trigger('ink_heal', '滚过墨洼吸墨恢复核心半径', store.aiConfig, store.pushDanmaku);
      },
      onBouncePad: () => {
        this.sound.playBounce();
      },
      onSweeperHit: (impactSpeed: number) => {
        this.sound.playGateBonk();
        const shake = Math.min(0.28, 0.12 + impactSpeed * 0.028);
        this.cameraRig.triggerShake(shake, 0.18);
        store.pushSkillPopup('风扫', '竹宣风车 · 扫臂震荡', '贴臂切向撞击，借稳控躲开旋风！');
      },
      onSeesawCreak: () => {
        this.sound.playAttach('bamboo');
      },
      onCrusherSlam: (distToBall: number) => {
        const k = Math.max(0.04, (1 - distToBall / 14.0) * 0.16);
        this.cameraRig.triggerShake(k, 0.12);
        if (distToBall < 8.5) this.sound.playGateBonk();
      },
      onCrusherHit: () => {
        this.sound.playGateBonk();
        this.cameraRig.triggerShake(0.26, 0.20);
      },
    });

    const counts = this.ball.getPropCounts();
    if (mechState.inWind && counts.paper >= 2 && this.ball.getLinearVelocity().y > 1.8) {
      this.commentator.trigger('paper_flight', '粘附宣纸鹤乘博山香炉热风起飞', store.aiConfig, store.pushDanmaku);
    }
    if (mechState.inMagnetic) {
      this.commentator.trigger('magnet_lock', '磁石碎块吸附青铜镇尺窄轨', store.aiConfig, store.pushDanmaku);
    }

    const aimTargets = this.getBellAimTargets();
    this.physics.world.gravity.y = store.liveTuning.gravityY;
    this.ball.applyControlStep(inputX, inputZ, camFwd, camRight, dt, aimTargets, store.liveTuning);
    this.physics.step(dt, (ev) => this.handleCollision(ev));
    this.updateProjectilesAndCooldowns(dt);
    this.ball.syncVisuals(rawDt);
    this.updateRapierDebugWireframe(store.physicsDebug);

    const ballPos = this.ball.getPosition(new THREE.Vector3());
    const ballLinVel = this.ball.getLinearVelocity(new THREE.Vector3());
    const ballAngVel = this.ball.getAngularVelocity(new THREE.Vector3());
    const speed = Math.hypot(ballLinVel.x, ballLinVel.z);

    this.updateInkSmudgeTrail(
      rawDt,
      ballPos,
      ballLinVel,
      this.ball.coreRadius,
      MOUNT_CATALOG[this.ball.mountId].smudgeHex
    );

    if (ballPos.y < -0.6 && ballPos.y > this.activeLevel.fallY + 2.0) {
      this.nearEdgeTimer += rawDt;
    } else if (this.nearEdgeTimer > 0.25 && ballPos.y > 0.2) {
      this.nearEdgeTimer = 0;
      store.pushSkillPopup('救球', '悬崖勒马 · 极限救场', '纸艺小狸奴反倾压回赛道');
      this.commentator.trigger('close_save', '案边极限救球拉回赛道', store.aiConfig, store.pushDanmaku);
    }

    if (ballPos.y < this.activeLevel.fallY) {
      this.falls++;
      this.sound.playShatter();
      this.shatterBallAndRestoreProps();
      this.respawnAtCheckpoint();
      this.commentator.trigger('shatter_fall', `第${this.falls}次跌落书案，墨团缩水12%`, store.aiConfig, store.pushDanmaku, true);
    }

    for (const cp of this.checkpointRings) {
      if (!cp.reached && ballPos.distanceTo(cp.pos) < 2.2) {
        cp.reached = true;
        this.activeCheckpointPos = [cp.pos.x, cp.pos.y, cp.pos.z];
        (cp.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xf7c965);
        this.sound.playCheckpoint();
        store.updateTelemetry({
          checkpointIndex: cp.index,
          hintBanner: cp.hint ?? store.hintBanner,
        });
      }
    }

    const gPos = this.activeLevel.goal.position;
    const distGoal = Math.hypot(ballPos.x - gPos[0], ballPos.z - gPos[2]);
    if (
      !this.victoryTriggered &&
      distGoal < this.activeLevel.goal.radius + 0.45 &&
      Math.abs(ballPos.y - gPos[1]) < 1.85
    ) {
      void this.triggerVictory();
    }

    const worldMoveDirXZ = new THREE.Vector3()
      .addScaledVector(camFwd, -inputZ)
      .addScaledVector(camRight, inputX);
    this.cat?.update(
      rawDt,
      ballPos,
      this.ball.getEnvelopeRadius(),
      ballLinVel,
      ballAngVel,
      this.ball.eccentricity,
      this.ball.isCharging,
      this.ball.chargeTime / this.ball.maxChargeTime,
      mechState.nearLowGate,
      mechState.windVec,
      camFwd,
      worldMoveDirXZ
    );
    if (this.cat?.isReverseBraking && speed > 3.6 && this.runTime - this.lastReverseBrakePopupSec > 3.2) {
      this.lastReverseBrakePopupSec = this.runTime;
      store.pushSkillPopup('急刹', '狸奴翻身 · 倒踩急刹', '转身逆蹬卸去滚球冲势');
    }

    this.cameraRig.update(
      rawDt,
      ballPos,
      this.ball.isCharging,
      this.ball.chargeTime / this.ball.maxChargeTime,
      speed
    );
    this.dirLight.position.set(ballPos.x + 16, ballPos.y + 24, ballPos.z + 11);
    this.dirLight.target.position.copy(ballPos);

    this.sound.updateContinuous(speed, this.ball.isCharging, this.ball.chargeTime / this.ball.maxChargeTime);
    this.animateAmbiance(rawDt, nowMs * 0.001);

    this.telemetryAccum += rawDt;
    if (this.telemetryAccum >= 0.08) {
      this.telemetryAccum = 0;
      let activeProjectiles = 0;
      for (const wp of this.worldProps.values()) {
        if (wp.isProjectile) activeProjectiles++;
      }

      // Auto-clear expired skill stamp popup after 2.2s
      if (store.skillPopup && performance.now() - store.skillPopup.createdAt > 2200) {
        useGameStore.setState({ skillPopup: null });
      }

      store.updateTelemetry({
        elapsedTime: this.runTime,
        falls: this.falls,
        inkRadiusRatio: this.ball.getRadiusRatio(),
        eccentricity: this.ball.eccentricity,
        eccentricityPeak: this.ball.eccentricityPeak,
        speed,
        chargeRatio: this.ball.chargeTime / this.ball.maxChargeTime,
        isCharging: this.ball.isCharging,
        nearLowGate: mechState.nearLowGate,
        inWindZone: mechState.inWind,
        inMagneticField: mechState.inMagnetic,
        attachedProps: this.ball.attached.map((a) => ({
          id: a.id,
          type: a.type,
          label: a.customName ?? PROP_CATALOG[a.type].shortName,
        })),
        propCounts: counts,
        activeEffects: {
          heavy: counts.coin >= 2,
          bouncy: counts.cinnabar >= 1,
          buoyant: counts.paper >= 2 && counts.coin === 0,
          wobbly: counts.bamboo >= 1 || this.ball.eccentricity > 0.55,
          smooth: counts.celadon >= 1,
          magnetic: counts.magnet >= 1,
        },
        debugStats: {
          fps: this.currentFps,
          activeColliders: this.physics.getActiveColliderCount(),
          baselineColliders: this.baselineColliderCount,
          activeBodies: this.physics.getActiveBodyCount(),
          horizSpeed: speed,
          unstickMultiplier: this.ball.unstickMultiplier,
          isUnsticking: this.ball.isUnsticking,
          virtualComMm: Math.round(this.ball.virtualComWorldOffset.length() * 1000),
          coreRadius: this.ball.coreRadius,
          envelopeRadius: this.ball.getEnvelopeRadius(),
          activeProjectiles,
        },
      });
    }

    this.renderer.render(this.scene, this.cameraRig.camera);
  };

  private animateAmbiance(dt: number, tSec: number): void {
    for (const wp of this.worldProps.values()) {
      if (!wp.attached && !wp.isProjectile) {
        wp.mesh.rotation.y += dt * 1.15;
        wp.mesh.position.y = wp.spawnPos.y + Math.sin(tSec * 2.6 + wp.spawnPos.z) * 0.055;
      }
    }
    if (this.goalRing) {
      const s = 1 + Math.sin(tSec * 3.4) * 0.07;
      this.goalRing.scale.set(s, s, s);
      this.goalRing.rotation.z = tSec * 0.6;
    }
    if (this.dustParticles) {
      this.dustParticles.rotation.y = Math.sin(tSec * 0.12) * 0.06;
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    this.clearCurrentLevel();
    this.debugLines.geometry.dispose();
    (this.debugLines.material as THREE.Material).dispose();
    this.sound.dispose();
    this.studyEnvRT?.dispose();
    this.pmremGenerator?.dispose();
    this.dracoLoader.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
