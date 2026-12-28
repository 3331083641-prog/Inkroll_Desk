import RAPIER from '@dimforge/rapier3d-compat';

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
  public readonly fixedDt = 1 / 60;

  constructor(gravityY = -18.5) {
    this.world = new RAPIER.World({ x: 0, y: gravityY, z: 0 });
    this.world.timestep = this.fixedDt;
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
    const num = body.numColliders();
    for (let i = 0; i < num; i++) {
      const col = body.collider(i);
      if (col) this.tags.delete(col.handle);
    }
    if (this.world.getRigidBody(body.handle)) {
      this.world.removeRigidBody(body);
    }
  }

  public getTag(handle: number): ColliderTag | undefined {
    return this.tags.get(handle);
  }

  public createStaticBox(
    hx: number,
    hy: number,
    hz: number,
    pos: [number, number, number],
    rotEuler: [number, number, number] = [0, 0, 0],
    opts: { friction?: number; restitution?: number; sensor?: boolean; tag?: ColliderTag } = {}
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const quat = eulerToQuat(rotEuler[0], rotEuler[1], rotEuler[2]);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(pos[0], pos[1], pos[2]).setRotation(quat)
    );
    const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setFriction(opts.friction ?? 0.65)
      .setRestitution(opts.restitution ?? 0.15)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    if (opts.sensor) desc.setSensor(true);
    const collider = this.world.createCollider(desc, body);
    if (opts.tag) this.registerTag(collider, opts.tag);
    return { body, collider };
  }

  public createStaticCylinder(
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
    const desc = RAPIER.ColliderDesc.cylinder(halfHeight, radius)
      .setFriction(opts.friction ?? 0.72)
      .setRestitution(opts.restitution ?? 0.12)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const collider = this.world.createCollider(desc, body);
    if (opts.tag) this.registerTag(collider, opts.tag);
    return { body, collider };
  }

  public step(dt: number, onCollision: (ev: CollisionPairEvent) => void): number {
    const clampedDt = Math.min(dt, 0.05);
    this.accumulator += clampedDt;
    let steps = 0;
    const maxSteps = 4;
    while (this.accumulator >= this.fixedDt && steps < maxSteps) {
      this.world.step(this.eventQueue);
      this.eventQueue.drainCollisionEvents((h1, h2, started) => {
        const tagA = this.tags.get(h1);
        const tagB = this.tags.get(h2);
        if (tagA && tagB) {
          onCollision({ tagA, tagB, handleA: h1, handleB: h2, started });
        }
      });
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
  // XYZ order matching Three.js default Euler('XYZ')
  return {
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 + s1 * s2 * c3,
    w: c1 * c2 * c3 - s1 * s2 * s3,
  };
}

export { RAPIER };
