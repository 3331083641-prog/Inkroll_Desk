import RAPIER from '@dimforge/rapier3d-compat';
import { INTERACTION_GROUPS, PHYSICS_WORLD_CONFIG } from './physicsConfig';

export type ColliderTag =
  | { kind: 'player_core' }
  | { kind: 'player_attached'; propId: string }
  | { kind: 'world_prop'; propId: string }
  | { kind: 'projectile'; propId: string; isHeavy: boolean }
  | { kind: 'track'; surface: 'wood' | 'paper' | 'bronze' | 'brush' | 'book' | 'stone' | 'bridge' }
  | { kind: 'gate_bar' }
  | { kind: 'cutter_blade'; mechId: string }
  | { kind: 'bronze_bell'; mechId: string }
  | { kind: 'ink_puddle'; mechId: string }
  | { kind: 'checkpoint'; index: number }
  | { kind: 'goal' };

export interface CollisionPairEvent {
  tagA: ColliderTag;
  tagB: ColliderTag;
  handleA: number;
  handleB: number;
  started: boolean;
}

let rapierInitialized = false;

export async function ensureRapierInit(): Promise<void> {
  if (!rapierInitialized) {
    await RAPIER.init();
    rapierInitialized = true;
  }
}

export class PhysicsWorld {
  public world: RAPIER.World;
  public eventQueue: RAPIER.EventQueue;
  private tags = new Map<number, ColliderTag>();
  private accumulator = 0;
  public readonly fixedDt = PHYSICS_WORLD_CONFIG.timeStep;

  constructor(gravityY: number = PHYSICS_WORLD_CONFIG.gravity[1]) {
    const [gx, , gz] = PHYSICS_WORLD_CONFIG.gravity;
    this.world = new RAPIER.World({ x: gx, y: gravityY, z: gz });
    this.world.timestep = this.fixedDt;
    // Elevate solver iterations to 8 for rock-steady compound balance on narrow brush rails
    this.world.numSolverIterations = PHYSICS_WORLD_CONFIG.numSolverIterations;
    this.eventQueue = new RAPIER.EventQueue(true);
  }

  public registerTag(collider: RAPIER.Collider, tag: ColliderTag): void {
    this.tags.set(collider.handle, tag);
  }

  public unregisterCollider(collider: RAPIER.Collider): void {
    this.tags.delete(collider.handle);
    if (this.world.getCollider(collider.handle)) {
      this.world.removeCollider(collider, true);
    }
  }

  public removeBody(body: RAPIER.RigidBody): void {
    if (!this.world.getRigidBody(body.handle)) return;
    body.setEnabled(false);
    const handles: number[] = [];
    const num = body.numColliders();
    for (let i = 0; i < num; i++) {
      const col = body.collider(i);
      if (col) handles.push(col.handle);
    }
    for (const h of handles) {
      this.tags.delete(h);
    }
    this.world.removeRigidBody(body);
  }

  public getTag(handle: number): ColliderTag | undefined {
    return this.tags.get(handle);
  }

  /** Total live colliders currently registered inside Rapier WASM world (for leak auditing) */
  public getActiveColliderCount(): number {
    return this.world.colliders.len();
  }

  public getActiveBodyCount(): number {
    return this.world.bodies.len();
  }

  /** Cast a downward ray against solid WORLD tracks to measure exact floor support height & normal */
  public sampleGroundSupport(
    originX: number,
    originY: number,
    originZ: number,
    maxDist: number,
    excludeBody?: RAPIER.RigidBody
  ): { groundY: number; normal: { x: number; y: number; z: number } } | null {
    const ray = new RAPIER.Ray({ x: originX, y: originY, z: originZ }, { x: 0, y: -1, z: 0 });
    const hit = this.world.castRayAndGetNormal(
      ray,
      maxDist,
      true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      INTERACTION_GROUPS.RAY_GROUND_ONLY,
      undefined,
      excludeBody
    );
    if (!hit) return null;
    return {
      groundY: originY - hit.timeOfImpact,
      normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
    };
  }

  public createStaticBox(
    hx: number,
    hy: number,
    hz: number,
    pos: [number, number, number],
    rotEuler: [number, number, number] = [0, 0, 0],
    opts: { friction?: number; restitution?: number; sensor?: boolean; borderRadius?: number; tag?: ColliderTag } = {}
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const quat = eulerToQuat(rotEuler[0], rotEuler[1], rotEuler[2]);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(pos[0], pos[1], pos[2]).setRotation(quat)
    );
    const br = opts.borderRadius ?? 0;
    const desc =
      br > 0 && hx > br && hy > br && hz > br
        ? RAPIER.ColliderDesc.roundCuboid(hx - br, hy - br, hz - br, br)
        : RAPIER.ColliderDesc.cuboid(hx, hy, hz);
    desc
      .setFriction(opts.friction ?? 0.80)
      .setRestitution(opts.restitution ?? 0.12)
      .setCollisionGroups(opts.sensor ? INTERACTION_GROUPS.MECHANISM : INTERACTION_GROUPS.WORLD)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    if (opts.sensor) desc.setSensor(true);
    const collider = this.world.createCollider(desc, body);
    if (opts.tag) this.registerTag(collider, opts.tag);
    return { body, collider };
  }

  /** Smooth hemispherical-ended capsule rail (eliminates flat cylinder seam snagging on Level 2 brush rails!) */
  public createStaticCapsule(
    halfHeight: number,
    radius: number,
    pos: [number, number, number],
    rotEuler: [number, number, number] = [0, 0, 0],
    opts: { friction?: number; restitution?: number; tag?: ColliderTag } = {}
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const quat = eulerToQuat(rotEuler[0], rotEuler[1], rotEuler[2]);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(pos[0], pos[1], pos[2]).setRotation(quat)
    );
    const desc = RAPIER.ColliderDesc.capsule(halfHeight, radius)
      .setFriction(opts.friction ?? 0.82)
      .setRestitution(opts.restitution ?? 0.10)
      .setCollisionGroups(INTERACTION_GROUPS.WORLD)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const collider = this.world.createCollider(desc, body);
    if (opts.tag) this.registerTag(collider, opts.tag);
    return { body, collider };
  }

  public step(dt: number, onCollision: (ev: CollisionPairEvent) => void): number {
    const clampedDt = Math.min(dt, 0.05);
    this.accumulator += clampedDt;
    let steps = 0;
    const maxSteps = PHYSICS_WORLD_CONFIG.maxSubSteps;
    while (this.accumulator >= this.fixedDt && steps < maxSteps) {
      this.world.step(this.eventQueue);
      const pendingEvents: CollisionPairEvent[] = [];
      this.eventQueue.drainCollisionEvents((h1, h2, started) => {
        const tagA = this.tags.get(h1);
        const tagB = this.tags.get(h2);
        if (tagA && tagB) {
          pendingEvents.push({ tagA, tagB, handleA: h1, handleB: h2, started });
        }
      });
      // Process after draining queue so same-frame body deactivation & collider welding is 100% re-entrancy safe
      for (const ev of pendingEvents) {
        if (this.tags.has(ev.handleA) && this.tags.has(ev.handleB)) {
          onCollision(ev);
        }
      }
      this.accumulator -= this.fixedDt;
      steps++;
    }
    return steps;
  }

  public dispose(): void {
    this.tags.clear();
    this.eventQueue.free();
    this.world.free();
  }
}

export function eulerToQuat(rx: number, ry: number, rz: number): { x: number; y: number; z: number; w: number } {
  const c1 = Math.cos(rx / 2);
  const s1 = Math.sin(rx / 2);
  const c2 = Math.cos(ry / 2);
  const s2 = Math.sin(ry / 2);
  const c3 = Math.cos(rz / 2);
  const s3 = Math.sin(rz / 2);
  return {
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 + s1 * s2 * c3,
    w: c1 * c2 * c3 - s1 * s2 * s3,
  };
}

export { RAPIER };
