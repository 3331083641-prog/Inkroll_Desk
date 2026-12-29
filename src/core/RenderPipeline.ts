import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export interface RenderPipelineDiagnostics {
  postProcessingActive: boolean;
  n8aoActive: boolean;
  bloomActive: boolean;
  smaaActive: boolean;
  toneMapping: 'AGX' | 'ACESFilmic';
  fallbackReason: string | null;
}

/**
 * RenderPipeline — Open-Source GitHub WebGL2 Miniature-Diorama Rendering Stack
 * Combines pmndrs/postprocessing + N8python/n8ao + Three.js r175 RoomEnvironment & MeshPhysicalMaterial:
 *   Pass 1: RenderPass (HDR HalfFloatType)
 *   Pass 2: N8AOPostPass (halfRes depth-aware SSAO, warm walnut-sepia 0x2d1a0e contact shadows)
 *   Pass 3: Single merged EffectPass (Mipmap Bloom + Vignette + AGX ToneMapping + SMAA Medium)
 * Includes full try/catch graceful fallback to native WebGL rendering with zero console errors.
 */
export class RenderPipeline {
  public readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private n8aoPass: N8AOPostPass | null = null;
  private bloomEffect: BloomEffect | null = null;
  private vignetteEffect: VignetteEffect | null = null;
  private toneMappingEffect: ToneMappingEffect | null = null;
  private smaaEffect: SMAAEffect | null = null;

  private postProcessingActive = false;
  private n8aoActive = false;
  private fallbackReason: string | null = null;
  private currentExposure = 1.14;

  constructor(container: HTMLElement, scene: THREE.Scene, camera: THREE.Camera) {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // Handled cleanly by SMAAEffect when postprocessing is active
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarsePointer ? 1.75 : 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMappingExposure = this.currentExposure;
    container.appendChild(this.renderer.domElement);

    this.initComposer(scene, camera, w, h);
  }

  private initComposer(scene: THREE.Scene, camera: THREE.Camera, width: number, height: number): void {
    try {
      const gl = this.renderer.getContext();
      const isWebGL2 = this.renderer.capabilities.isWebGL2;
      const supportsHalfFloatColor =
        isWebGL2 &&
        Boolean(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));

      if (!isWebGL2) {
        this.enableFallback('WebGL2 unavailable');
        return;
      }

      // Disable native tone mapping when EffectComposer handles AGX tone mapping at the end of Pass 3
      this.renderer.toneMapping = THREE.NoToneMapping;

      const composer = new EffectComposer(this.renderer, {
        frameBufferType: supportsHalfFloatColor ? THREE.HalfFloatType : THREE.UnsignedByteType,
        depthBuffer: true,
        stencilBuffer: false,
      });

      // Pass 1: HDR Scene RenderPass (provides color + depth buffer for N8AO)
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      // Pass 2: N8AOPostPass (warm sepia/walnut miniature crease shadows at halfRes for 60 FPS)
      try {
        const n8aoPass = new N8AOPostPass(scene, camera, width, height);
        n8aoPass.configuration.halfRes = true;
        n8aoPass.configuration.screenSpaceRadius = false;
        n8aoPass.configuration.aoRadius = 1.15;
        n8aoPass.configuration.distanceFalloff = 0.92;
        n8aoPass.configuration.intensity = 2.35;
        n8aoPass.configuration.aoSamples = 12;
        n8aoPass.configuration.denoiseSamples = 6;
        n8aoPass.configuration.color = new THREE.Color(0x2d1a0e);
        n8aoPass.configuration.gammaCorrection = false;
        n8aoPass.configuration.transparencyAware = false;
        composer.addPass(n8aoPass);
        this.n8aoPass = n8aoPass;
        this.n8aoActive = true;
      } catch (aoErr) {
        this.n8aoPass = null;
        this.n8aoActive = false;
        this.fallbackReason = `N8AO skipped: ${aoErr instanceof Error ? aoErr.message : String(aoErr)}`;
      }

      // Pass 3: Single merged EffectPass (Selective Mipmap Bloom + Vignette + AGX ToneMapping + SMAA)
      const bloomEffect = new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: 0.92,
        luminanceSmoothing: 0.22,
        intensity: 0.28,
        radius: 0.62,
      });
      const vignetteEffect = new VignetteEffect({
        offset: 0.34,
        darkness: 0.32,
      });
      const toneMappingEffect = new ToneMappingEffect({
        mode: ToneMappingMode.AGX,
      });
      const smaaEffect = new SMAAEffect({
        preset: SMAAPreset.MEDIUM,
      });

      const effectPass = new EffectPass(
        camera,
        bloomEffect,
        vignetteEffect,
        toneMappingEffect,
        smaaEffect
      );
      composer.addPass(effectPass);
      composer.setSize(width, height);

      this.composer = composer;
      this.bloomEffect = bloomEffect;
      this.vignetteEffect = vignetteEffect;
      this.toneMappingEffect = toneMappingEffect;
      this.smaaEffect = smaaEffect;
      this.postProcessingActive = true;
    } catch (err) {
      this.enableFallback(err instanceof Error ? err.message : String(err));
    }
  }

  private enableFallback(reason: string): void {
    this.fallbackReason = reason;
    this.postProcessingActive = false;
    this.n8aoActive = false;
    try {
      this.composer?.dispose();
    } catch {
      // Ignore cleanup errors on partial init
    }
    this.composer = null;
    this.n8aoPass = null;
    this.bloomEffect = null;
    this.vignetteEffect = null;
    this.toneMappingEffect = null;
    this.smaaEffect = null;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.currentExposure;
  }

  public setExposure(exposure: number): void {
    this.currentExposure = exposure;
    this.renderer.toneMappingExposure = exposure;
  }

  public setSize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h);
    if (this.composer && this.postProcessingActive) {
      try {
        this.composer.setSize(w, h);
        this.n8aoPass?.setSize(w, h);
      } catch (err) {
        this.enableFallback(`Resize error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  public render(scene: THREE.Scene, camera: THREE.Camera, deltaSec?: number): void {
    if (this.composer && this.postProcessingActive) {
      try {
        this.composer.render(deltaSec);
        return;
      } catch (err) {
        this.enableFallback(`Runtime render fallback: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    this.renderer.render(scene, camera);
  }

  /**
   * Renders an isolated offscreen scene (e.g. 《文房奇物志》 artifact poster mugshot) cleanly
   * without touching or resetting the main EffectComposer state.
   */
  public renderOffscreenDirect(
    offscreenScene: THREE.Scene,
    offscreenCamera: THREE.Camera,
    target: THREE.WebGLRenderTarget
  ): void {
    const prevTarget = this.renderer.getRenderTarget();
    const prevClearAlpha = this.renderer.getClearAlpha();
    const prevToneMapping = this.renderer.toneMapping;
    const prevClearColor = new THREE.Color();
    this.renderer.getClearColor(prevClearColor);

    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setRenderTarget(target);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
    this.renderer.render(offscreenScene, offscreenCamera);

    this.renderer.setRenderTarget(prevTarget);
    this.renderer.setClearColor(prevClearColor, prevClearAlpha);
    this.renderer.toneMapping = prevToneMapping;
  }

  public getDiagnostics(): RenderPipelineDiagnostics {
    return {
      postProcessingActive: this.postProcessingActive,
      n8aoActive: this.n8aoActive,
      bloomActive: this.postProcessingActive && Boolean(this.bloomEffect),
      smaaActive: this.postProcessingActive && Boolean(this.smaaEffect),
      toneMapping: this.postProcessingActive ? 'AGX' : 'ACESFilmic',
      fallbackReason: this.fallbackReason,
    };
  }

  public dispose(): void {
    try {
      this.composer?.dispose();
    } catch {
      // ignore
    }
    this.composer = null;
    this.n8aoPass = null;
    this.bloomEffect = null;
    this.vignetteEffect = null;
    this.toneMappingEffect = null;
    this.smaaEffect = null;
    this.renderer.dispose();
  }
}

/**
 * Generates a warm Song-Ming study PMREM reflection map built on Three.js native RoomEnvironment
 * accented with sunlit lattice-window gold & deep rosewood desk bounce panels.
 */
export function createStudyEnvironment(renderer: THREE.WebGLRenderer): {
  pmremGenerator: THREE.PMREMGenerator;
  envRT: THREE.WebGLRenderTarget;
} {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const roomEnv = new RoomEnvironment();
  // Warm up RoomEnvironment panels toward sunlit Song study amber & warm walnut floor bounce
  roomEnv.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mat = mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    if ('color' in mat && mat.color) {
      mat.color.lerp(new THREE.Color(0xfff0d2), 0.35);
    }
    if ('emissive' in mat && mat.emissive && mat.emissive.getHex() > 0) {
      mat.emissive.lerp(new THREE.Color(0xffdfa6), 0.42);
    }
  });

  // Add warm sunlit Song lattice window + mahogany desk bounce accents
  const warmWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 11),
    new THREE.MeshBasicMaterial({ color: 0xffecc0, side: THREE.DoubleSide })
  );
  warmWindow.position.set(12, 8, 5);
  warmWindow.lookAt(0, 0, 0);
  roomEnv.add(warmWindow);

  const lanternAccent = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffbc68, side: THREE.DoubleSide })
  );
  lanternAccent.position.set(-12, 4, -6);
  lanternAccent.lookAt(0, 0, 0);
  roomEnv.add(lanternAccent);

  const woodBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshBasicMaterial({ color: 0x6c4328, side: THREE.DoubleSide })
  );
  woodBounce.position.set(0, -8, 0);
  woodBounce.rotation.x = -Math.PI / 2;
  roomEnv.add(woodBounce);

  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  return { pmremGenerator, envRT };
}

function applyTextureAnisotropy(mat: THREE.Material, maxAniso: number): void {
  const m = mat as THREE.MeshStandardMaterial & THREE.MeshPhysicalMaterial;
  const slots = [
    m.map,
    m.normalMap,
    m.roughnessMap,
    m.metalnessMap,
    m.emissiveMap,
    m.aoMap,
    m.clearcoatNormalMap,
  ];
  for (const tex of slots) {
    if (tex && tex.anisotropy < maxAniso) {
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
    }
  }
}

function upgradeSingleMaterialToPhysical(
  src: THREE.Material,
  maxAniso: number
): THREE.Material {
  applyTextureAnisotropy(src, maxAniso);

  if (src.userData?.__pbrEnhanced) {
    return src;
  }

  // Upgrade MeshStandardMaterial to MeshPhysicalMaterial preserving all PBR channels & texture maps
  let phys: THREE.MeshPhysicalMaterial;
  if (src instanceof THREE.MeshPhysicalMaterial) {
    phys = src;
  } else if (src instanceof THREE.MeshStandardMaterial) {
    phys = new THREE.MeshPhysicalMaterial({
      name: src.name,
      color: src.color.clone(),
      roughness: src.roughness,
      metalness: src.metalness,
      map: src.map,
      normalMap: src.normalMap,
      normalScale: src.normalScale.clone(),
      roughnessMap: src.roughnessMap,
      metalnessMap: src.metalnessMap,
      aoMap: src.aoMap,
      aoMapIntensity: src.aoMapIntensity,
      emissive: src.emissive.clone(),
      emissiveMap: src.emissiveMap,
      emissiveIntensity: src.emissiveIntensity,
      envMapIntensity: src.envMapIntensity,
      transparent: src.transparent,
      opacity: src.opacity,
      alphaTest: src.alphaTest,
      side: src.side,
      vertexColors: src.vertexColors,
      flatShading: src.flatShading,
      depthWrite: src.depthWrite,
      depthTest: src.depthTest,
    });
    src.dispose();
  } else {
    src.userData.__pbrEnhanced = true;
    return src;
  }

  const name = (phys.name || '').toLowerCase();

  if (name.includes('mat_inkwet') || name.includes('ink_wet') || name === 'ink') {
    phys.clearcoat = 1.0;
    phys.clearcoatRoughness = 0.08;
    phys.roughness = 0.14;
    phys.envMapIntensity = 1.55;
  } else if (
    name.includes('mat_hualiwood') ||
    name.includes('mat_rosewood') ||
    name.includes('huali') ||
    name.includes('rosewood')
  ) {
    phys.clearcoat = 0.48;
    phys.clearcoatRoughness = 0.24;
    phys.roughness = Math.min(phys.roughness, 0.34);
    phys.envMapIntensity = 1.05;
  } else if (
    name.includes('mat_celadon') ||
    name.includes('mat_whitejade') ||
    name.includes('celadon') ||
    name.includes('whitejade') ||
    name.includes('jade')
  ) {
    phys.clearcoat = 0.85;
    phys.clearcoatRoughness = 0.12;
    phys.sheen = 0.22;
    phys.sheenRoughness = 0.45;
    phys.sheenColor = new THREE.Color(0xedf7f4);
    phys.envMapIntensity = 1.30;
  } else if (
    name.includes('mat_xuanpaper') ||
    name.includes('mat_paperorigami') ||
    name.includes('xuanpaper') ||
    name.includes('paperorigami') ||
    name.includes('origami')
  ) {
    phys.sheen = 0.42;
    phys.sheenRoughness = 0.78;
    phys.sheenColor = new THREE.Color(0xfff4df);
    phys.roughness = Math.max(phys.roughness, 0.84);
  } else if (name.includes('mat_bronze') || name.includes('bronze') || name.includes('gold')) {
    phys.clearcoat = 0.26;
    phys.clearcoatRoughness = 0.28;
    phys.envMapIntensity = 1.25;
  }

  // Selective Bloom emissive boost ONLY for explicit glow material names or genuinely non-black emissive materials!
  // (Never match bare default Three.js emissiveIntensity === 1.0 when emissive is 0x000000!)
  const isNamedGlow =
    name.includes('mat_lanternglow') ||
    name.includes('mat_embercore') ||
    name.includes('mat_jadeglow') ||
    name.includes('lanternglow') ||
    name.includes('embercore') ||
    name.includes('jadeglow') ||
    name.includes('ringglow');
  const hasRealEmissive =
    (phys.emissive.r > 0.015 || phys.emissive.g > 0.015 || phys.emissive.b > 0.015) &&
    phys.emissiveIntensity >= 0.75;

  if (isNamedGlow) {
    if (phys.emissive.getHex() === 0x000000) {
      phys.emissive.copy(phys.color);
    }
    phys.emissiveIntensity = Math.max(1.85, phys.emissiveIntensity);
  } else if (hasRealEmissive) {
    phys.emissiveIntensity = Math.max(1.65, phys.emissiveIntensity);
  }

  phys.userData.__pbrEnhanced = true;
  phys.needsUpdate = true;
  return phys;
}

/**
 * Upgrades all loaded GLB or procedural materials under `root` to MeshPhysicalMaterial
 * with Song-Ming clearcoat/sheen/anisotropy and selective bloom-ready emissive intensities.
 */
export function enhancePBRMaterials(root: THREE.Object3D, renderer: THREE.WebGLRenderer): void {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const upgradedCache = new Map<THREE.Material, THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => {
        let next = upgradedCache.get(m);
        if (!next) {
          next = upgradeSingleMaterialToPhysical(m, maxAniso);
          upgradedCache.set(m, next);
        }
        return next;
      });
    } else {
      let next = upgradedCache.get(mesh.material);
      if (!next) {
        next = upgradeSingleMaterialToPhysical(mesh.material, maxAniso);
        upgradedCache.set(mesh.material, next);
      }
      mesh.material = next;
    }
  });
}
