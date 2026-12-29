import * as THREE from 'three';

/**
 * PaperCatController — Expressive procedural spring-damper rider controller inspired by Rolly:
 * - Articulated alternating hind-paw pedaling (`Cat_FootL`, `Cat_FootR`)
 * - Articulated tightrope arm-flailing balance saves (`Cat_ArmL`, `Cat_ArmR`)
 * - 180-degree turn-around reverse pedaling when braking (`[S] 转身倒踩急刹`)
 * - Head horizon stabilization, counter-whipping tail, and billowing vermilion scarf.
 */
export class PaperCatController {
  public root: THREE.Group;
  private modelGroup: THREE.Object3D;
  private headNode: THREE.Object3D | null = null;
  private tailNode: THREE.Object3D | null = null;
  private scarfNode: THREE.Object3D | null = null;
  private bodyNode: THREE.Object3D | null = null;
  private armLNode: THREE.Object3D | null = null;
  private armRNode: THREE.Object3D | null = null;
  private footLNode: THREE.Object3D | null = null;
  private footRNode: THREE.Object3D | null = null;

  // 2nd-order Spring-Damper state
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private yaw = Math.PI;
  private tiltPitch = 0;
  private tiltRoll = 0;
  private stridePhase = 0;
  private animTime = 0;
  private crouchAmount = 0;
  public isReverseBraking = false;

  private prevAngVel = new THREE.Vector3();

  constructor(scene: THREE.Scene, catModel: THREE.Object3D, initialPos: THREE.Vector3) {
    this.root = new THREE.Group();
    this.root.name = 'PaperCatRoot';

    // Blender hero_paper_cat faces +Y in Blender (+Z up) -> in glTF Y-up it faces -Z.
    // Rotate modelGroup by PI so local +Z of CatRoot is forward!
    this.modelGroup = catModel;
    this.modelGroup.rotation.y = Math.PI;
    this.root.add(this.modelGroup);

    this.modelGroup.traverse((child) => {
      if (child.name.includes('Cat_Head')) this.headNode = child;
      else if (child.name.includes('Cat_Tail')) this.tailNode = child;
      else if (child.name.includes('Cat_Scarf')) this.scarfNode = child;
      else if (child.name.includes('Cat_Body')) this.bodyNode = child;
      else if (child.name.includes('Cat_ArmL')) this.armLNode = child;
      else if (child.name.includes('Cat_ArmR')) this.armRNode = child;
      else if (child.name.includes('Cat_FootL')) this.footLNode = child;
      else if (child.name.includes('Cat_FootR')) this.footRNode = child;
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
    camForwardXZ: THREE.Vector3,
    worldMoveDirXZ?: THREE.Vector3
  ): void {
    const safeDt = Math.min(dt, 0.04);
    this.animTime += safeDt;

    // 1. Dynamic envelope top target point (with crouch near 1.35m low brush-rack gate)
    const targetCrouch = nearLowGate ? 1.0 : isCharging ? 0.32 * chargeRatio : 0.0;
    this.crouchAmount += (targetCrouch - this.crouchAmount) * Math.min(1, safeDt * 11);

    const targetY = inkPos.y + envelopeRadius - 0.038 - this.crouchAmount * 0.15;
    const targetX = inkPos.x;
    const targetZ = inkPos.z;

    // 2. 2nd-Order Spring-Damper position tracking
    const kXZ = 120;
    const cXZ = 15.5;
    const kY = 175;
    const cY = 20;

    const ax = (targetX - this.pos.x) * kXZ - this.vel.x * cXZ;
    const ay = (targetY - this.pos.y) * kY - this.vel.y * cY;
    const az = (targetZ - this.pos.z) * kXZ - this.vel.z * cXZ;

    this.vel.x += ax * safeDt;
    this.vel.y += ay * safeDt;
    this.vel.z += az * safeDt;
    this.pos.addScaledVector(this.vel, safeDt);

    const dx = this.pos.x - targetX;
    const dy = this.pos.y - targetY;
    const dz = this.pos.z - targetZ;
    if (Math.hypot(dx, dz) > 0.34) {
      this.pos.x = targetX + dx * 0.6;
      this.pos.z = targetZ + dz * 0.6;
    }
    if (dy < -0.11) {
      this.pos.y = targetY - 0.11;
      this.vel.y = Math.max(this.vel.y, inkLinVel.y);
    }
    if (dy > 0.13) {
      this.pos.y = targetY + 0.13;
      this.vel.y = Math.min(this.vel.y, inkLinVel.y);
    }

    // 3. Rolly-style 180° Turn-Around Reverse Braking Detection!
    // When rolling at speed and pressing opposite to velocity (e.g. [S] to brake),
    // the cat physically turns 180° around on top of the ball and back-pedals furiously!
    const horizSpeed = Math.hypot(inkLinVel.x, inkLinVel.z);
    let reverseBrake = false;
    if (worldMoveDirXZ && worldMoveDirXZ.lengthSq() > 0.04 && horizSpeed > 1.1) {
      const velDotInput = (inkLinVel.x * worldMoveDirXZ.x + inkLinVel.z * worldMoveDirXZ.z) / horizSpeed;
      if (velDotInput < -0.38) {
        reverseBrake = true;
      }
    }
    this.isReverseBraking = reverseBrake;

    let desiredYaw = this.yaw;
    if (isCharging) {
      desiredYaw = Math.atan2(camForwardXZ.x, camForwardXZ.z);
    } else if (reverseBrake) {
      // Face 180° opposite to current travel vector to pedal against the spin!
      desiredYaw = Math.atan2(-inkLinVel.x, -inkLinVel.z);
    } else if (horizSpeed > 0.45) {
      desiredYaw = Math.atan2(inkLinVel.x, inkLinVel.z);
    } else {
      desiredYaw = Math.atan2(camForwardXZ.x, camForwardXZ.z);
    }
    const diff = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
    // Faster 180° snap turn when reverse-braking
    this.yaw += diff * Math.min(1, safeDt * (reverseBrake ? 16.5 : 11.0));

    // 4. Rapid Paw-Pedaling Cadence + Angular-Acceleration Balance-Save Lean
    const pedalRate =
      2.4 +
      horizSpeed * (reverseBrake ? 5.2 : 3.6) +
      (isCharging ? 18.0 * (0.4 + chargeRatio) : 0);
    this.stridePhase += pedalRate * safeDt;

    const angAccel = inkAngVel.clone().sub(this.prevAngVel).divideScalar(Math.max(0.008, safeDt));
    this.prevAngVel.copy(inkAngVel);

    const wobbleAmp = 0.08 + eccentricity * 0.40;
    const turnLean = THREE.MathUtils.clamp(diff * 0.55, -0.38, 0.38);
    const targetRoll = THREE.MathUtils.clamp(
      Math.sin(this.stridePhase) * wobbleAmp +
        Math.sin(this.animTime * 9.5) * eccentricity * 0.24 -
        angAccel.z * 0.004 +
        turnLean,
      -0.58,
      0.58
    );
    const targetPitch = THREE.MathUtils.clamp(
      (reverseBrake ? 0.26 : -horizSpeed * 0.026) +
        this.crouchAmount * 0.28 +
        (isCharging ? 0.20 * chargeRatio : 0) +
        Math.cos(this.stridePhase * 2) * 0.05,
      -0.42,
      0.46
    );
    this.tiltRoll += (targetRoll - this.tiltRoll) * Math.min(1, safeDt * 14);
    this.tiltPitch += (targetPitch - this.tiltPitch) * Math.min(1, safeDt * 14);

    const trotBob =
      Math.abs(Math.sin(this.stridePhase)) *
      Math.min(0.072, horizSpeed * 0.013 + (isCharging ? 0.045 : 0));

    this.root.position.set(this.pos.x, this.pos.y + trotBob, this.pos.z);
    this.root.rotation.set(this.tiltPitch, this.yaw, this.tiltRoll, 'YXZ');

    const panicScale = eccentricity > 0.65 ? 1.0 + Math.sin(this.animTime * 22) * 0.045 : 1.0;
    const sy = (1.0 - this.crouchAmount * 0.24) * panicScale;
    const sxz = (1.0 + this.crouchAmount * 0.14) * panicScale;
    this.root.scale.set(sxz, sy, sxz);

    // 5. Articulated Alternating Hind-Paw Pedaling (`Cat_FootL` / `Cat_FootR`)
    const strideAmp = Math.min(0.78, 0.08 + horizSpeed * 0.11 + (reverseBrake ? 0.28 : 0) + (isCharging ? 0.55 : 0));
    if (this.footLNode) {
      this.footLNode.rotation.x = Math.sin(this.stridePhase) * strideAmp;
    }
    if (this.footRNode) {
      this.footRNode.rotation.x = -Math.sin(this.stridePhase) * strideAmp;
    }

    // 6. Articulated Tightrope Balance-Save Arms (`Cat_ArmL` / `Cat_ArmR`, inspired by Rolly 01:03!)
    // Spreads arms out horizontally when eccentricity, turn lean, or reverse braking rises!
    const balanceUrgency = THREE.MathUtils.clamp(
      eccentricity * 1.15 + Math.abs(this.tiltRoll) * 1.25 + (reverseBrake ? 0.55 : 0) + (isCharging ? 0.45 : 0),
      0,
      1.25
    );
    if (this.armLNode) {
      // Note: inside rotated modelGroup (y=PI), -X is right & +X is left; rotate outward & windmill!
      this.armLNode.rotation.z = -(0.12 + balanceUrgency * 0.72 + Math.max(0, this.tiltRoll) * 0.45);
      this.armLNode.rotation.x =
        -Math.sin(this.stridePhase) * (0.18 + balanceUrgency * 0.35) - (reverseBrake ? 0.35 : 0);
    }
    if (this.armRNode) {
      this.armRNode.rotation.z = 0.12 + balanceUrgency * 0.72 + Math.max(0, -this.tiltRoll) * 0.45;
      this.armRNode.rotation.x =
        Math.sin(this.stridePhase) * (0.18 + balanceUrgency * 0.35) - (reverseBrake ? 0.35 : 0);
    }

    // 7. Head horizon lock, Counter-balance Tail Whip, and Vermilion Scarf Flutter
    const windSpeed = windVec.length();
    if (this.headNode) {
      this.headNode.rotation.z = -this.tiltRoll * 0.75;
      this.headNode.rotation.x = -this.tiltPitch * 0.48 + Math.sin(this.animTime * 4.2) * 0.04;
      this.headNode.rotation.y = Math.sin(this.animTime * 3.1) * (0.06 + eccentricity * 0.15);
    }

    if (this.tailNode) {
      const tailFreq = 5.2 + eccentricity * 12.5 + horizSpeed * 1.15;
      this.tailNode.rotation.y =
        -this.tiltRoll * 0.95 + Math.sin(this.animTime * tailFreq) * (0.24 + eccentricity * 0.54);
      this.tailNode.rotation.x = Math.cos(this.animTime * tailFreq * 0.7) * 0.15 + (isCharging ? 0.36 : 0);
    }

    if (this.scarfNode) {
      const flutterEnergy = Math.min(
        1.65,
        0.25 + horizSpeed * 0.14 + windSpeed * 0.12 + (isCharging ? 1.25 : 0) + (reverseBrake ? 0.45 : 0)
      );
      this.scarfNode.rotation.x =
        Math.sin(this.animTime * (10 + flutterEnergy * 8)) * 0.18 * flutterEnergy + flutterEnergy * 0.15;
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
