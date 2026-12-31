import * as THREE from 'three';

/**
 * CameraRig — Ballance-inspired smooth follow camera with 90-degree / free orbit yaw,
 * camera-relative XZ movement basis, and responsive mobile portrait/landscape FOV.
 */
export class CameraRig {
  public camera: THREE.PerspectiveCamera;
  public yaw = 0; // 0 means camera sits at +Z looking toward -Z
  public targetYaw = 0;
  public pitch = 0.58; // ~33~38 deg Song miniature diorama angle
  public distance = 8.4;

  private currentFocus = new THREE.Vector3();
  private desiredPos = new THREE.Vector3();
  private forwardXZ = new THREE.Vector3(0, 0, -1);
  private rightXZ = new THREE.Vector3(1, 0, 0);
  private baseFov = 45;
  private currentFovBoost = 0;
  private inkDrawBlend = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(46, aspect, 0.1, 380);
    this.updateResponsiveFraming(aspect);
  }

  public updateResponsiveFraming(aspect: number): void {
    this.camera.aspect = aspect;
    // Automatically widen FOV & pull back slightly on tall portrait phones so tracks stay legible
    if (aspect < 0.85) {
      this.baseFov = 56;
      this.distance = 10.6;
      this.pitch = 0.64;
    } else if (aspect < 1.2) {
      this.baseFov = 50;
      this.distance = 9.4;
      this.pitch = 0.60;
    } else {
      this.baseFov = 45;
      this.distance = 8.4;
      this.pitch = 0.56;
    }
    this.camera.fov = this.baseFov + this.currentFovBoost;
    this.camera.updateProjectionMatrix();
  }

  public rotateBy(deltaRad: number): void {
    this.targetYaw += deltaRad;
  }

  public snapRotate90(dir: 1 | -1): void {
    this.targetYaw = Math.round(this.targetYaw / (Math.PI / 2)) * (Math.PI / 2) + dir * (Math.PI / 2);
  }

  public triggerShake(intensity = 0.28, duration = 0.25): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  public snapTo(target: THREE.Vector3, initialYaw = 0): void {
    this.yaw = initialYaw;
    this.targetYaw = initialYaw;
    this.currentFocus.copy(target);
    this.update(1.0, target, false, 0);
  }

  public getForwardXZ(out = new THREE.Vector3()): THREE.Vector3 {
    this.forwardXZ.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    return out.copy(this.forwardXZ);
  }

  public getRightXZ(out = new THREE.Vector3()): THREE.Vector3 {
    this.rightXZ.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
    return out.copy(this.rightXZ);
  }

  public update(
    dt: number,
    targetPos: THREE.Vector3,
    isCharging: boolean,
    chargeRatio: number,
    speed = 0,
    inkDrawMode = false
  ): void {
    const smooth = 1 - Math.exp(-8.5 * Math.min(dt, 0.05));
    const yawSmooth = 1 - Math.exp(-10.0 * Math.min(dt, 0.05));
    const inkSmooth = 1 - Math.exp(-7.5 * Math.min(dt, 0.05));
    this.inkDrawBlend += ((inkDrawMode ? 1 : 0) - this.inkDrawBlend) * inkSmooth;

    // Subtle exhilarating dynamic FOV widening at high speed & wider tactical FOV in「落墨」draw mode
    const desiredBoost = inkDrawMode
      ? 5.5
      : isCharging
        ? -1.8 * chargeRatio
        : THREE.MathUtils.clamp((speed - 4.5) * 0.55, 0, 4.2);
    if (Math.abs(desiredBoost - this.currentFovBoost) > 0.02) {
      this.currentFovBoost += (desiredBoost - this.currentFovBoost) * Math.min(1, dt * 5.5);
      this.camera.fov = this.baseFov + this.currentFovBoost;
      this.camera.updateProjectionMatrix();
    }

    this.yaw += (this.targetYaw - this.yaw) * yawSmooth;
    this.currentFocus.lerp(targetPos, smooth);

    // Pull in slightly during centrifugal charge; gently elevate & widen tactical view in「落墨」mode!
    const zoomDist =
      this.distance - (isCharging ? chargeRatio * 1.15 : 0) + this.inkDrawBlend * 2.1;
    const effPitch = this.pitch + this.inkDrawBlend * 0.22;
    const horiz = Math.cos(effPitch) * zoomDist;
    const vert = Math.sin(effPitch) * zoomDist + this.inkDrawBlend * 2.15;

    this.desiredPos.set(
      this.currentFocus.x + Math.sin(this.yaw) * horiz,
      this.currentFocus.y + vert + 0.65,
      this.currentFocus.z + Math.cos(this.yaw) * horiz
    );

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      const k = Math.max(0, this.shakeTimer) * this.shakeIntensity;
      this.desiredPos.x += (Math.random() - 0.5) * k * 2;
      this.desiredPos.y += (Math.random() - 0.5) * k * 1.5;
    }

    this.camera.position.copy(this.desiredPos);
    const lookAhead = 1.2 + this.inkDrawBlend * 2.4;
    this.camera.lookAt(
      this.currentFocus.x - Math.sin(this.yaw) * lookAhead,
      this.currentFocus.y + 0.35 - this.inkDrawBlend * 0.25,
      this.currentFocus.z - Math.cos(this.yaw) * lookAhead
    );
  }
}
