import * as THREE from 'three';

/**
 * PaperCatController — Pure visual spring-damper controller for the origami Song desk cat.
 * Rides atop the composite ink ball's dynamic envelope highest point with zero physics collision
 * (never snags on gates), expressing rapid paw-waddle, dramatic balance-save lean, low-gate
 * crouch, and fluttering vermilion scarf & tail animation.
 */
export class PaperCatController {
  public root: THREE.Group;
  private modelGroup: THREE.Object3D;
  private headNode: THREE.Object3D | null = null;
  private tailNode: THREE.Object3D | null = null;
  private scarfNode: THREE.Object3D | null = null;
  private bodyNode: THREE.Object3D | null = null;

  // 2nd-order Spring-Damper state
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private yaw = Math.PI;
  private tiltPitch = 0;
  private tiltRoll = 0;
  private stridePhase = 0;
  private animTime = 0;
  private crouchAmount = 0;

  private prevAngVel = new THREE.Vector3();

  constructor(scene: THREE.Scene, catModel: THREE.Object3D, initialPos: THREE.Vector3) {
    this.root = new THREE.Group();
    this.root.name = 'PaperCatRoot';

    // Blender hero_paper_cat faces +Y in Blender (+Z up) -> in glTF Y-up it faces -Z!
    // Orient modelGroup cleanly so forward = +Z in local CatRoot space
    this.modelGroup = catModel;
    this.modelGroup.rotation.y = Math.PI;
    this.root.add(this.modelGroup);

    // Find split procedural child parts exported from Blender 5.2.2
    this.modelGroup.traverse((child) => {
      if (child.name.includes('Cat_Head')) this.headNode = child;
      else if (child.name.includes('Cat_Tail')) this.tailNode = child;
      else if (child.name.includes('Cat_Scarf')) this.scarfNode = child;
      else if (child.name.includes('Cat_Body')) this.bodyNode = child;
    });

    this.pos.copy(initialPos);
    this.root.position.copy(initialPos);
    scene.add(this.root);
  }

  public snapTo(pos: THREE.Vector3): void {
    this.pos.copy(pos);
    this.vel.set(0, 0, 0);
    this.root.position.copy(pos);
  }

  public update(
    dt: number,
    inkPos: THREE.Vector3,
    envelopeRadius: number,
    inkLinVel: THREE.Vector3,
    inkAngVel: THREE.Vector3,
    eccentricity: number,
    isCharging: boolean,
    chargeRatio: number,
    nearLowGate: boolean,
    windVec: THREE.Vector3,
    camForwardXZ: THREE.Vector3
  ): void {
    const safeDt = Math.min(dt, 0.04);
    this.animTime += safeDt;

    // 1. Dynamic envelope top target point (with slight crouch near low brush-rack gate)
    const targetCrouch = nearLowGate ? 1.0 : 0.0;
    this.crouchAmount += (targetCrouch - this.crouchAmount) * Math.min(1, safeDt * 10);

    const targetY = inkPos.y + envelopeRadius - 0.04 - this.crouchAmount * 0.16;
    const targetX = inkPos.x;
    const targetZ = inkPos.z;

    // 2. 2nd-Order Spring-Damper position tracking (crisp bounce & comedic lag on sudden jolts!)
    const kXZ = 115;
    const cXZ = 15;
    const kY = 165;
    const cY = 19;

    const ax = (targetX - this.pos.x) * kXZ - this.vel.x * cXZ;
    const ay = (targetY - this.pos.y) * kY - this.vel.y * cY;
    const az = (targetZ - this.pos.z) * kXZ - this.vel.z * cXZ;

    this.vel.x += ax * safeDt;
    this.vel.y += ay * safeDt;
    this.vel.z += az * safeDt;
    this.pos.addScaledVector(this.vel, safeDt);

    // Clamp max separation so cat never detaches far during huge jumps or falls
    const dx = this.pos.x - targetX;
    const dy = this.pos.y - targetY;
    const dz = this.pos.z - targetZ;
    if (Math.hypot(dx, dz) > 0.35) {
      this.pos.x = targetX + dx * 0.6;
      this.pos.z = targetZ + dz * 0.6;
    }
    if (dy < -0.18) this.pos.y = targetY - 0.18;
    if (dy > 0.45) this.pos.y = targetY + 0.45;

    // 3. Facing yaw smoothly tracks movement direction (or camera aim when charging/idle)
    const horizSpeed = Math.hypot(inkLinVel.x, inkLinVel.z);
    let desiredYaw = this.yaw;
    if (isCharging) {
      desiredYaw = Math.atan2(camForwardXZ.x, camForwardXZ.z);
    } else if (horizSpeed > 0.45) {
      desiredYaw = Math.atan2(inkLinVel.x, inkLinVel.z);
    } else {
      desiredYaw = Math.atan2(camForwardXZ.x, camForwardXZ.z);
    }
    const diff = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
    this.yaw += diff * Math.min(1, safeDt * 10.5);

    // 4. Rapid comedic paw-patter waddle + angular-acceleration balance-save lean!
    this.stridePhase += (2.5 + horizSpeed * 3.2 + (isCharging ? 14 * chargeRatio : 0)) * safeDt;
    const angAccel = inkAngVel.clone().sub(this.prevAngVel).divideScalar(Math.max(0.008, safeDt));
    this.prevAngVel.copy(inkAngVel);

    const wobbleAmp = 0.08 + eccentricity * 0.38;
    const targetRoll = THREE.MathUtils.clamp(
      Math.sin(this.stridePhase) * wobbleAmp + Math.sin(this.animTime * 9.5) * eccentricity * 0.22 - angAccel.z * 0.004,
      -0.55,
      0.55
    );
    const targetPitch = THREE.MathUtils.clamp(
      -horizSpeed * 0.025 + this.crouchAmount * 0.28 + (isCharging ? -0.18 * chargeRatio : 0) + Math.cos(this.stridePhase * 2) * 0.05,
      -0.4,
      0.45
    );
    this.tiltRoll += (targetRoll - this.tiltRoll) * Math.min(1, safeDt * 14);
    this.tiltPitch += (targetPitch - this.tiltPitch) * Math.min(1, safeDt * 14);

    // Subtle vertical trotting hop while running on the ball
    const trotBob = Math.abs(Math.sin(this.stridePhase)) * Math.min(0.065, horizSpeed * 0.012);

    this.root.position.set(this.pos.x, this.pos.y + trotBob, this.pos.z);
    this.root.rotation.set(this.tiltPitch, this.yaw, this.tiltRoll, 'YXZ');

    // Squash & stretch + panic bristle scale when eccentricity is extreme
    const panicScale = eccentricity > 0.65 ? 1.0 + Math.sin(this.animTime * 22) * 0.045 : 1.0;
    const sy = (1.0 - this.crouchAmount * 0.24) * panicScale;
    const sxz = (1.0 + this.crouchAmount * 0.14) * panicScale;
    this.root.scale.set(sxz, sy, sxz);

    // 5. Procedural sub-mesh animation (Head counter-stabilization, Tail balance whip, Scarf flutter!)
    const windSpeed = windVec.length();
    if (this.headNode) {
      // Cat keeps its eyes locked ahead while body tilts wildly underneath!
      this.headNode.rotation.z = -this.tiltRoll * 0.72;
      this.headNode.rotation.x = -this.tiltPitch * 0.45 + Math.sin(this.animTime * 4.2) * 0.04;
      this.headNode.rotation.y = Math.sin(this.animTime * 3.1) * (0.06 + eccentricity * 0.14);
    }

    if (this.tailNode) {
      // Tail swings violently to counterbalance wobble (classic Rolly/cat physics charm)
      const tailFreq = 5.0 + eccentricity * 12.0 + horizSpeed * 1.1;
      this.tailNode.rotation.y = Math.sin(this.animTime * tailFreq) * (0.22 + eccentricity * 0.52);
      this.tailNode.rotation.x = Math.cos(this.animTime * tailFreq * 0.7) * 0.15 + (isCharging ? 0.35 : 0);
    }

    if (this.scarfNode) {
      // Vermilion red scarf billows back with speed, charging spin, and wind!
      const flutterEnergy = Math.min(1.6, 0.25 + horizSpeed * 0.14 + windSpeed * 0.12 + (isCharging ? 1.2 : 0));
      this.scarfNode.rotation.x = Math.sin(this.animTime * (10 + flutterEnergy * 8)) * 0.18 * flutterEnergy + flutterEnergy * 0.14;
      this.scarfNode.rotation.y = Math.cos(this.animTime * (8 + flutterEnergy * 7)) * 0.22 * flutterEnergy;
      this.scarfNode.rotation.z = -this.tiltRoll * 0.4;
    }

    if (this.bodyNode && isCharging) {
      this.bodyNode.rotation.y = Math.sin(this.animTime * 28) * 0.08 * chargeRatio;
    } else if (this.bodyNode) {
      this.bodyNode.rotation.y = 0;
    }
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
  }
}
