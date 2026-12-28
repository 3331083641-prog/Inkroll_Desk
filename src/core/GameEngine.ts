import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { ensureRapierInit, PhysicsWorld, RAPIER, type CollisionPairEvent } from './PhysicsWorld';
import { CompoundInkBall, type WorldPropEntity } from './CompoundInkBall';
import { CameraRig } from './CameraRig';
import { PaperCatController } from '../entities/PaperCatController';
import { PROP_CATALOG, type PropType } from '../entities/PropCatalog';
import { MechanismSystem } from '../entities/Mechanisms';
import { SoundEngine } from '../audio/SoundEngine';
import { AnlingCommentator } from '../ai/anlingCommentator';
import { generateArtifactPoster } from '../ai/posterGenerator';
import { useGameStore } from '../store/gameStore';
import type { LevelConfig, SurfaceType } from '../levels/schema';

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
];

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cameraRig: CameraRig;
  private dirLight!: THREE.DirectionalLight;
  private dustParticles!: THREE.Points;

  private gltfCache = new Map<string, THREE.Group>();
  private surfaceMaterials!: Record<SurfaceType, THREE.MeshStandardMaterial>;
  private dracoLoader: DRACOLoader;
  private gltfLoader: GLTFLoader;

  private physics: PhysicsWorld | null = null;
  private ball: CompoundInkBall | null = null;
  private cat: PaperCatController | null = null;
  private mechanisms: MechanismSystem | null = null;
  private levelGroup = new THREE.Group();

  private worldProps = new Map<string, WorldPropEntity>();
  private checkpointRings: { index: number; pos: THREE.Vector3; hint?: string; mesh: THREE.Mesh; reached: boolean }[] = [];
  private goalRing: THREE.Mesh | null = null;
  private activeCheckpointPos: [number, number, number] = [0, 1.35, 0];
  private activeLevel: LevelConfig = BUILTIN_LEVELS[0];

  public sound = new SoundEngine();
  public commentator = new AnlingCommentator();

  // Input state (PC keyboard + mouse + Mobile touch)
  private keys = new Set<string>();
  private touchMove = { x: 0, z: 0 };
  private isRightDragging = false;
  private lastPointerX = 0;

  // Timing & game-feel state
  private rafId = 0;
  private lastFrameMs = 0;
  private runTime = 0;
  private falls = 0;
  private slowMoTimer = 0;
  private bladeHitRespawnTimer = 0;
  private victoryTriggered = false;
  private telemetryAccum = 0;
  private nearEdgeTimer = 0;
  private disposed = false;

  // Bound event listeners for clean teardown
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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a1e16);
    this.scene.fog = new THREE.FogExp2(0x2a1e16, 0.0115);

    this.cameraRig = new CameraRig(w / h);
    this.scene.add(this.levelGroup);

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('./draco/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.setupLightingAndStudyBackdrop();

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

    // Expose read-only diagnostics handle for Stage 6 QA verification
    (window as unknown as Record<string, unknown>).__INKROLL_ENGINE__ = this;
  }

  private setupLightingAndStudyBackdrop(): void {
    // Cool Ru-ware sky + warm Huali desk ground bounce
    const hemi = new THREE.HemisphereLight(0xc8dde2, 0x6f4b32, 1.18);
    this.scene.add(hemi);

    // Slanted warm golden afternoon Song window sunlight
    this.dirLight = new THREE.DirectionalLight(0xfff0d4, 2.6);
    this.dirLight.position.set(16, 26, 14);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 85;
    const d = 24;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Gentle warm amber rim fill
    const rim = new THREE.DirectionalLight(0xffd7a0, 0.65);
    rim.position.set(-14, 10, -24);
    this.scene.add(rim);

    // Shared 512px seamless textures for track slabs & giant Huali desk floor below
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
    const paperMap = loadRepTex('./textures/xuan_paper_albedo.jpg', 1.5, 4);
    const paperNorm = loadRepTex('./textures/xuan_paper_normal.jpg', 1.5, 4, false);

    this.surfaceMaterials = {
      wood: new THREE.MeshStandardMaterial({
        map: woodMap,
        normalMap: woodNorm,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.46,
        metalness: 0.04,
      }),
      paper: new THREE.MeshStandardMaterial({
        map: paperMap,
        normalMap: paperNorm,
        normalScale: new THREE.Vector2(0.32, 0.32),
        color: 0xf7efe0,
        roughness: 0.85,
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: 0x8c7042,
        roughness: 0.36,
        metalness: 0.82,
      }),
      brush: new THREE.MeshStandardMaterial({
        color: 0x3b1e18,
        roughness: 0.32,
        metalness: 0.08,
      }),
      book: new THREE.MeshStandardMaterial({
        color: 0x314866,
        roughness: 0.78,
      }),
      stone: new THREE.MeshStandardMaterial({
        color: 0x2e2c34,
        roughness: 0.50,
      }),
      bridge: new THREE.MeshStandardMaterial({
        map: paperMap,
        normalMap: paperNorm,
        color: 0xf4e8cf,
        roughness: 0.80,
      }),
    };

    // Giant 50x oversized Huali wood study desk plane far underneath for scale & depth!
    const deskMap = loadRepTex('./textures/wood_huali_albedo.jpg', 10, 14);
    const deskNorm = loadRepTex('./textures/wood_huali_normal.jpg', 10, 14, false);
    const giantDesk = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 220),
      new THREE.MeshStandardMaterial({
        map: deskMap,
        normalMap: deskNorm,
        color: 0x5c3e2c,
        roughness: 0.58,
      })
    );
    giantDesk.rotation.x = -Math.PI / 2;
    giantDesk.position.set(0, -8.5, -26);
    giantDesk.receiveShadow = true;
    this.scene.add(giantDesk);

    // Floating warm golden afternoon dust motes across the scholar's desk
    const moteCount = 160;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 38;
      motePos[i * 3 + 1] = Math.random() * 12 - 1;
      motePos[i * 3 + 2] = -Math.random() * 68 + 8;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.dustParticles = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xffe8b8,
        size: 0.12,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    this.scene.add(this.dustParticles);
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
          store.setLoading(pct, `正在解压 Draco 3D 资产 (${loaded}/${total})…`);
        }
      })
    );

    // Pre-mount Level 1 visually in the background behind the Title Scroll!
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

  private clonePropMesh(type: PropType): THREE.Object3D {
    const def = PROP_CATALOG[type];
    return this.cloneAsset(def.modelFile, new THREE.Color(def.colorHex).getHex());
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
    this.bladeHitRespawnTimer = 0;
    this.victoryTriggered = false;

    const store = useGameStore.getState();
    store.resetRunStats();
    store.clearDanmaku();
    store.setLevelMeta(levelIndex, level.title, level.subtitle);
    if (level.initialHint) {
      store.updateTelemetry({ hintBanner: level.initialHint });
    }

    this.physics = new PhysicsWorld(-18.5);
    this.mechanisms = new MechanismSystem(this.scene, this.physics);

    // 1. Build Tracks
    for (const seg of level.tracks) {
      if (seg.shape === 'brush_pair') {
        const [spacing, rad, len] = seg.size;
        const halfSep = spacing * 0.5;
        for (const side of [-1, 1]) {
          const rx = seg.position[0] + side * halfSep;
          // Horizontal cylinder collider aligned along Z (rotate X by PI/2)
          this.physics.createStaticCylinder(len * 0.5, rad, [rx, seg.position[1], seg.position[2]], [Math.PI / 2, 0, 0], {
            friction: seg.friction ?? 0.72,
            tag: { kind: 'track', surface: 'brush' },
          });
          // Real Blender prop_brush_rail.glb (long axis along Z in glTF Y-up!)
          const railMesh = this.cloneAsset('./models/prop_brush_rail.glb', 0x3b1e18);
          railMesh.position.set(rx, seg.position[1], seg.position[2]);
          railMesh.scale.set(rad / 0.22, rad / 0.22, len / 8.0);
          this.levelGroup.add(railMesh);
        }
        // Decorative wooden brush stand trestles underneath for miniature craft fidelity
        for (const tz of [-len * 0.35, len * 0.35]) {
          const stand = new THREE.Mesh(
            new THREE.BoxGeometry(spacing + 0.9, 0.22, 0.24),
            this.surfaceMaterials.wood
          );
          stand.position.set(seg.position[0], seg.position[1] - rad - 0.14, seg.position[2] + tz);
          stand.castShadow = true;
          this.levelGroup.add(stand);
        }
      } else {
        const rot = seg.rotation ?? [0, 0, 0];
        this.physics.createStaticBox(
          seg.size[0] * 0.5,
          seg.size[1] * 0.5,
          seg.size[2] * 0.5,
          seg.position,
          rot,
          { friction: seg.friction ?? 0.68, tag: { kind: 'track', surface: seg.surface } }
        );

        // Optional physical side rails (for tilted Tea Tray slide!)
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
              { friction: 0.35, tag: { kind: 'track', surface: 'wood' } }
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
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(seg.size[0], seg.size[1], seg.size[2]),
            this.surfaceMaterials[seg.surface]
          );
          mesh.position.set(...seg.position);
          mesh.rotation.set(rot[0], rot[1], rot[2]);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.levelGroup.add(mesh);
        }
      }
    }

    // 2. Decorative & Structural Landmarks (Blender 5.2.2 GLBs)
    for (const lm of level.landmarks) {
      const m = this.cloneAsset(lm.model);
      m.position.set(...lm.position);
      if (lm.rotation) m.rotation.set(...lm.rotation);
      if (lm.scale) m.scale.set(...lm.scale);
      this.levelGroup.add(m);
    }

    // 3. Mechanisms (Wind, Thermal, Magnetic, Pendulums, Bell+Drawbridge, Low Gates, Ink Puddles, Bounce Pads)
    for (const wz of level.windZones ?? []) {
      this.mechanisms.addWindZone(wz.id, wz.kind, wz.center, wz.halfSize, wz.force, wz.gustPeriod);
    }
    for (const mz of level.magneticZones ?? []) {
      this.mechanisms.addMagneticZone(mz.id, mz.center, mz.halfSize);
    }
    for (const pend of level.pendulums ?? []) {
      const bladeMesh = this.cloneAsset('./models/mech_cutter_blade.glb', 0xc0c8d0);
      this.mechanisms.addPendulum(pend.id, pend.pivot, bladeMesh, {
        armLength: pend.armLength,
        amplitude: pend.amplitude,
        speed: pend.speed,
        phase: pend.phase,
        axis: pend.axis ?? 'z',
      });
    }
    for (const bb of level.bellBridges ?? []) {
      const bellMesh = this.cloneAsset('./models/mech_bronze_bell.glb', 0x8c7042);
      this.mechanisms.addBellAndBridge(
        bb.id,
        bb.bellPivot,
        bellMesh,
        bb.bridgePivot,
        bb.bridgeSize,
        this.surfaceMaterials.bridge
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
      // Visual vermilion seal-ink jump marker ring
      const padVis = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.95, 24),
        new THREE.MeshBasicMaterial({ color: 0xc83e2b, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
      );
      padVis.rotation.x = -Math.PI / 2;
      padVis.position.set(bp.center[0], bp.center[1] - 0.14, bp.center[2]);
      this.levelGroup.add(padVis);
    }

    // 4. Checkpoints & Radiant Golden Goal Ring
    for (const cp of level.checkpoints ?? []) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.0, 24),
        new THREE.MeshBasicMaterial({ color: 0x8faeb2, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cp.position[0], cp.position[1] - 0.88, cp.position[2]);
      this.levelGroup.add(ring);
      this.checkpointRings.push({
        index: cp.index,
        pos: new THREE.Vector3(...cp.position),
        hint: cp.hint,
        mesh: ring,
        reached: false,
      });
    }

    this.goalRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 32),
      new THREE.MeshBasicMaterial({ color: 0xf4c45c, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.goalRing.rotation.x = -Math.PI / 2;
    this.goalRing.position.set(level.goal.position[0], level.goal.position[1] + 0.05, level.goal.position[2]);
    this.levelGroup.add(this.goalRing);

    // 5. Spawn Sticky Stationery Props
    for (const sp of level.props) {
      this.spawnWorldProp(sp.id, sp.type, sp.position);
    }

    // 6. Spawn Hero Compound Ink Ball + Origami Paper Cat
    const inkCoreMesh = this.cloneAsset('./models/hero_ink_ball.glb', 0x1a1b1e);
    this.ball = new CompoundInkBall(
      this.physics,
      this.scene,
      level.spawn,
      inkCoreMesh,
      (t) => this.clonePropMesh(t)
    );

    const catModel = this.cloneAsset('./models/hero_paper_cat.glb', 0xf2ead8);
    this.cat = new PaperCatController(
      this.scene,
      catModel,
      new THREE.Vector3(level.spawn[0], level.spawn[1] + 0.5, level.spawn[2])
    );

    this.cameraRig.snapTo(new THREE.Vector3(...level.spawn), 0);

    if (enterPlaying) {
      store.setPhase('playing');
      this.commentator.trigger('start', `开局：${level.title}`, store.aiConfig, store.pushDanmaku, true);
    }
  }

  private spawnWorldProp(id: string, type: PropType, position: [number, number, number]): void {
    if (!this.physics) return;
    const def = PROP_CATALOG[type];
    // Fixed sensor-like pickup resting stably on the desk until ink ball touches it!
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(position[0], position[1], position[2])
    );
    const collider = this.physics.world.createCollider(
      RAPIER.ColliderDesc.ball(Math.max(0.24, def.embedRadius * 1.25))
        .setSensor(true)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.physics.registerTag(collider, { kind: 'world_prop', propId: id });

    const mesh = this.clonePropMesh(type);
    mesh.position.set(...position);
    this.scene.add(mesh);

    this.worldProps.set(id, {
      id,
      type,
      body,
      collider,
      mesh,
      spawnPos: new THREE.Vector3(...position),
      attached: false,
      reattachCooldown: 0,
    });
  }

  // ---- Input API (PC + Mobile Touch) ----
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
    const res = this.ball.releaseFling();
    if (res) {
      this.sound.playFling(res.mode);
      const st = useGameStore.getState();
      if (res.mode === 'slim') {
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
    // Do not hijack keys while user is typing inside AI Workshop prompt or API settings
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    this.sound.unlock();
    const code = e.code;
    this.keys.add(code);

    if (useGameStore.getState().phase !== 'playing') return;

    if (code === 'Space') {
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

  // ---- Collision Router ----
  private handleCollision(ev: CollisionPairEvent): void {
    if (!ev.started || !this.ball || !this.mechanisms) return;
    const store = useGameStore.getState();

    const pair = [ev.tagA, ev.tagB] as const;
    const isPlayer = (k: string) => k === 'player_core' || k === 'player_attached';

    // 1. Player attaches sticky stationery prop
    const propTag = pair.find((t) => t.kind === 'world_prop');
    if (propTag && propTag.kind === 'world_prop' && pair.some((t) => isPlayer(t.kind))) {
      const wp = this.worldProps.get(propTag.propId);
      if (wp && this.ball.attachWorldProp(wp, this.runTime)) {
        this.sound.playAttach(wp.type);
        const counts = this.ball.getPropCounts();
        if (wp.type === 'bamboo') {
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

    // 2. Player bonks on Rosewood Brush Rack Low Gate bar
    if (pair.some((t) => t.kind === 'gate_bar') && pair.some((t) => isPlayer(t.kind))) {
      this.sound.playGateBonk();
      this.cameraRig.triggerShake(0.18, 0.16);
      this.commentator.trigger('gate_stuck', '卡在1.35m紫檀笔架矮门前', store.aiConfig, store.pushDanmaku, true);
      return;
    }

    // 3. Player hit by Paper-Cutter Pendulum Blade -> 0.28s slow-mo shatter + 12% shrink!
    if (pair.some((t) => t.kind === 'cutter_blade') && pair.some((t) => isPlayer(t.kind))) {
      if (this.bladeHitRespawnTimer <= 0) {
        this.sound.playShatter();
        this.cameraRig.triggerShake(0.45, 0.35);
        this.ball.shatterAndWear();
        this.slowMoTimer = 0.28;
        this.bladeHitRespawnTimer = 0.65;
        this.falls++;
        this.commentator.trigger('shatter_fall', '被裁纸刀摆锤击中，附着物爆散且墨团缩小12%', store.aiConfig, store.pushDanmaku, true);
      }
      return;
    }

    // 4. Projectile (or player) strikes the Hanging Bronze Bell!
    const bellTag = pair.find((t) => t.kind === 'bronze_bell');
    const hitByProjOrPlayer = pair.some((t) => t.kind === 'projectile' || isPlayer(t.kind));
    if (bellTag && bellTag.kind === 'bronze_bell' && hitByProjOrPlayer) {
      const firstRing = this.mechanisms.ringBell(bellTag.mechId);
      this.sound.playBronzeBell();
      this.cameraRig.triggerShake(0.32, 0.28);
      if (firstRing) {
        store.updateTelemetry({
          bellRung: true,
          bridgeLowered: true,
          hintBanner: '铛——！！青铜大铃余韵绕梁，熟宣纸吊桥已放下，冲向白玉玉玺终台！',
        });
        this.commentator.trigger('bell_hit', '离心甩出铜钱命中悬空青铜大铃，吊桥降落', store.aiConfig, store.pushDanmaku, true);
      }
    }
  }

  // ---- Offscreen 3D Composite Ball Studio Portrait Renderer for 《文房奇物志》 Poster ----
  public captureCompositePortrait(): string {
    if (!this.ball) return '';

    const pScene = new THREE.Scene();
    const pCam = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    pCam.position.set(1.55, 1.35, 2.35);
    pCam.lookAt(0, 0.18, 0);

    pScene.add(new THREE.HemisphereLight(0xfff5e4, 0x7b563c, 1.45));
    const key = new THREE.DirectionalLight(0xfff0d0, 2.6);
    key.position.set(3, 5, 4);
    pScene.add(key);
    const rim = new THREE.DirectionalLight(0x9ec5cc, 1.1);
    rim.position.set(-4, 2, -3);
    pScene.add(rim);

    // Clone the exact uniquely-deformed composite ball group + paper cat perched heroically on top!
    const heroGroup = new THREE.Group();
    const clonedBall = this.ball.visualGroup.clone(true);
    clonedBall.position.set(0, 0, 0);
    clonedBall.rotation.set(0.35, 0.65, 0.18);
    heroGroup.add(clonedBall);

    const clonedCat = this.cloneAsset('./models/hero_paper_cat.glb', 0xf2ead8);
    clonedCat.position.set(0, this.ball.getEnvelopeRadius() - 0.05, 0);
    clonedCat.rotation.set(0, Math.PI + 0.35, 0.08);
    heroGroup.add(clonedCat);

    // Subtle wooden antique museum pedestal disc beneath
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.85, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x3d1f18, roughness: 0.32 })
    );
    ped.position.set(0, -this.ball.getEnvelopeRadius() - 0.08, 0);
    heroGroup.add(ped);
    pScene.add(heroGroup);

    // Render onto clean 512x512 WebGLRenderTarget with alpha transparency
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

    // Flip Y from WebGL bottom-up to 2D Canvas top-down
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

  // ---- Main 60FPS Loop ----
  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    const store = useGameStore.getState();

    // Gentle scenic turntable orbit on Title / Workshop screens
    if (store.phase === 'title' || store.phase === 'workshop') {
      if (this.ball) {
        this.cameraRig.rotateBy(rawDt * 0.14);
        const bp = this.ball.getPosition(new THREE.Vector3());
        this.cameraRig.update(rawDt, bp, false, 0);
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

    // Slow-motion hitstop multiplier on comic blade shatter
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

    // Camera keyboard rotation Q/E (smooth when Shift not held)
    if (this.keys.has('KeyQ') && !this.keys.has('ShiftLeft')) this.cameraRig.rotateBy(1.85 * rawDt);
    if (this.keys.has('KeyE') && !this.keys.has('ShiftLeft')) this.cameraRig.rotateBy(-1.85 * rawDt);

    // Combine PC WASD/Arrows + Mobile Virtual Joystick
    let inputX = this.touchMove.x;
    let inputZ = this.touchMove.z;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;

    const camFwd = this.cameraRig.getForwardXZ();
    const camRight = this.cameraRig.getRightXZ();

    // Update dynamic mechanisms (wind, thermal, magnets, pendulums, bell/bridge, puddles, bounce pads)
    const mechState = this.mechanisms.update(dt, this.ball, {
      onPuddleHeal: () => {
        this.sound.playPuddleHeal();
        this.commentator.trigger('ink_heal', '滚过墨洼吸墨恢复核心半径', store.aiConfig, store.pushDanmaku);
      },
      onBouncePad: () => {
        this.sound.playBounce();
      },
    });

    // Commentary hints when soaring on thermal or locking onto magnetic ruler
    const counts = this.ball.getPropCounts();
    if (mechState.inWind && counts.paper >= 2 && this.ball.getLinearVelocity().y > 1.8) {
      this.commentator.trigger('paper_flight', '粘附宣纸鹤乘博山香炉热风起飞', store.aiConfig, store.pushDanmaku);
    }
    if (mechState.inMagnetic) {
      this.commentator.trigger('magnet_lock', '磁石碎块吸附青铜镇尺窄轨', store.aiConfig, store.pushDanmaku);
    }

    // Apply player rolling controls + controlled eccentricity clamping
    this.ball.applyControlStep(inputX, inputZ, camFwd, camRight, dt);

    // Step fixed 60Hz Rapier WASM physics world
    this.physics.step(dt, (ev) => this.handleCollision(ev));

    // Sync ball & projectiles & comic debris visuals
    this.ball.syncVisuals(rawDt);

    const ballPos = this.ball.getPosition(new THREE.Vector3());
    const ballLinVel = this.ball.getLinearVelocity(new THREE.Vector3());
    const ballAngVel = this.ball.getAngularVelocity(new THREE.Vector3());
    const speed = Math.hypot(ballLinVel.x, ballLinVel.z);

    // Check close-save thrill (dropped slightly below track edge then climbed back!)
    if (ballPos.y < -0.6 && ballPos.y > this.activeLevel.fallY + 2.0) {
      this.nearEdgeTimer += rawDt;
    } else if (this.nearEdgeTimer > 0.25 && ballPos.y > 0.2) {
      this.nearEdgeTimer = 0;
      this.commentator.trigger('close_save', '案边极限救球拉回赛道', store.aiConfig, store.pushDanmaku);
    }

    // Fall-off check -> comic shatter, 12% wear shrink, instant respawn at active checkpoint!
    if (ballPos.y < this.activeLevel.fallY) {
      this.falls++;
      this.sound.playShatter();
      this.ball.shatterAndWear();
      this.respawnAtCheckpoint();
      this.commentator.trigger('shatter_fall', `第${this.falls}次跌落书案，墨团缩水12%`, store.aiConfig, store.pushDanmaku, true);
    }

    // Checkpoints activation
    for (const cp of this.checkpointRings) {
      if (!cp.reached && ballPos.distanceTo(cp.pos) < 2.2) {
        cp.reached = true;
        this.activeCheckpointPos = [cp.pos.x, cp.pos.y, cp.pos.z];
        (cp.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xf4c45c);
        this.sound.playCheckpoint();
        store.updateTelemetry({
          checkpointIndex: cp.index,
          hintBanner: cp.hint ?? store.hintBanner,
        });
      }
    }

    // Goal check (White Jade Imperial Seal Dais!)
    const gPos = this.activeLevel.goal.position;
    const distGoal = Math.hypot(ballPos.x - gPos[0], ballPos.z - gPos[2]);
    if (
      !this.victoryTriggered &&
      distGoal < this.activeLevel.goal.radius + 0.45 &&
      Math.abs(ballPos.y - gPos[1]) < 1.85
    ) {
      void this.triggerVictory();
    }

    // Update Paper Cat spring-damper controller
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
      camFwd
    );

    // Update chase camera & follow directional shadow frustum
    this.cameraRig.update(rawDt, ballPos, this.ball.isCharging, this.ball.chargeTime / this.ball.maxChargeTime);
    this.dirLight.position.set(ballPos.x + 14, ballPos.y + 24, ballPos.z + 12);
    this.dirLight.target.position.copy(ballPos);

    // Update procedural continuous audio (rolling wet ink + centrifugal spin whoosh)
    this.sound.updateContinuous(speed, this.ball.isCharging, this.ball.chargeTime / this.ball.maxChargeTime);

    // Animate collectibles & ambiance
    this.animateAmbiance(rawDt, nowMs * 0.001);

    // Throttled 12Hz HUD telemetry sync into Zustand (zero React re-render overhead!)
    this.telemetryAccum += rawDt;
    if (this.telemetryAccum >= 0.08) {
      this.telemetryAccum = 0;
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
          label: PROP_CATALOG[a.type].shortName,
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
      });
    }

    this.renderer.render(this.scene, this.cameraRig.camera);
  };

  private animateAmbiance(dt: number, tSec: number): void {
    // Gentle collectible hover spin so stationery items glisten in the golden afternoon light
    for (const wp of this.worldProps.values()) {
      if (!wp.attached) {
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
    this.sound.dispose();
    this.dracoLoader.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
