import * as THREE from "three";
import { Stage, ease, frame, light, type StageOptions } from "./stage";
import { softDot } from "./textures";
import { buildVan } from "./van";

const HOME = 27;

/** The van alone, turning under the finger. */
export class VanScene extends Stage {
  private t = 0;
  private readonly at = new THREE.Vector3(0, 0.98, 0);

  constructor(host: HTMLElement, options: StageOptions) {
    super(host, options);
    this.build().catch(() => { if (!this.isDisposed) options.onFail(); });
  }

  private async build() {
    light(this, 3.6, 1024, undefined, new THREE.Vector3(0.1, 1.25, 0.8));
    this.scene.environmentIntensity = 0.95;
    const van = await buildVan();
    if (this.isDisposed) return;
    const dot = softDot("rgba(4,16,32,.62)", "rgba(4,16,32,0)");
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false }));
    contact.position.y = 0.002;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(6, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16, color: "#04101f" }));
    ground.receiveShadow = true;
    this.scene.add(contact, ground, van.group);
    if (this.options.reduced) this.t = 1;
    await this.start();
  }

  protected update(dt: number) {
    if (this.t < 1) this.t = Math.min(1, this.t + dt / 1.8);
    // First view starts side-on and eases round to three quarters
    const az = THREE.MathUtils.lerp(-8, HOME, ease(this.t)) + this.yaw;
    frame(this.camera, this.at, az, 11, 5.5, 3.05);
    return this.t < 1;
  }
}
