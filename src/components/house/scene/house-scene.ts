import * as THREE from "three";
import type { ServiceId } from "@/lib/site";
import { buildHouse } from "./house";
import { HOME, createParts, isTall, type View } from "./parts";
import { Spray } from "./spray";
import { Stage, ease, frame, light, type StageOptions } from "./stage";
import { softDot } from "./textures";
import { buildVan, type Van } from "./van";

type Options = StageOptions & { onSelect: (id: ServiceId) => void; markers: Map<ServiceId, HTMLElement>; selected: ServiceId | null; washed: ReadonlySet<ServiceId> };
type Pose = { at: THREE.Vector3; az: number; el: number; w: number; h: number };

const VAN_X = -4.1, VAN_Z = 6.62, VAN_START = VAN_X - 5.5, DRIVE_IN = 1.5, WASH = 2.7, WET = 5;

/** Where the operator would stand (hose end) and hold the lance (tip). High work uses the red reach pole from the photos. */
const LANCE: Record<ServiceId, { base: [number, number, number]; tip: [number, number, number]; pole: boolean }> = {
  "pressure-washing": { base: [-0.9, 0.5, 5.45], tip: [-1.15, 0.95, 5.1], pole: false },
  "gutter-clearance": { base: [1.4, 0.1, 3.6], tip: [1.25, 5.5, 2.1], pole: true },
  "soft-washing": { base: [-1.7, 0.1, 4.7], tip: [-2.0, 2.7, 4.0], pole: true },
  "fascia-soffit-gutter": { base: [-0.9, 0.1, 4.4], tip: [-1.1, 4.1, 3.4], pole: true },
  "patio-repointing": { base: [1.35, 0.5, 4.85], tip: [1.75, 0.95, 4.6], pole: false },
  "windows-conservatories": { base: [1.6, 0.1, 4.2], tip: [1.75, 2.1, 3.3], pole: true },
};

export class HouseScene extends Stage {
  private readonly parts = createParts();
  private readonly spray = new Spray();
  private readonly ray = new THREE.Raycaster();
  private built?: Awaited<ReturnType<typeof buildHouse>>;
  private van?: Van;
  private intro = 0;
  private sway = 0;
  private selected: ServiceId | null;
  private from?: Pose;
  private pose?: Pose;
  private move = 1;
  private readonly washing = new Map<ServiceId, number>();
  private readonly drying = new Map<ServiceId, number>();
  private readonly washed = new Set<ServiceId>();
  private hose?: { mesh: THREE.Mesh<THREE.TubeGeometry>; pole: THREE.Mesh; tip: THREE.Vector3; id: ServiceId; out: number };
  private frames = 0;

  constructor(host: HTMLElement, private readonly o: Options) {
    super(host, o);
    this.selected = o.selected;
    this.yawLimit = 48;
    for (const id of o.washed) {
      this.washed.add(id);
      this.parts[id].uniforms.uWash.value = 1;
    }
    this.onTap = (ndc) => this.tap(ndc);
    this.build().catch(() => { if (!this.isDisposed) o.onFail(); });
  }

  private async build() {
    const sun = light(this, 10.5, 2048, new THREE.Vector3(-0.2, 1.5, 1.2));
    sun.shadow.normalBias = 0.06;
    const [house, van] = await Promise.all([buildHouse(this.parts), buildVan()]);
    if (this.isDisposed) return;
    this.built = house;
    this.van = van;
    // The van rolls on from the edge of the plot: nothing of it exists beyond that line
    this.renderer.localClippingEnabled = true;
    const edge = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 7.17)];
    van.group.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      for (const mat of [m.material].flat() as THREE.Material[]) {
        mat.clippingPlanes = edge;
        mat.clipShadows = true;
      }
    });
    van.group.position.set(VAN_START, 0.025, VAN_Z);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 21).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: softDot("rgba(3,20,42,.6)", "rgba(3,20,42,0)"), transparent: true, depthWrite: false }),
    );
    shadow.position.set(-0.2, -1.75, 1.3);
    this.scene.add(shadow, house.group, van.group, this.spray.points);
    if (this.options.reduced) this.intro = DRIVE_IN + 1;
    await this.start();
  }

  setSelected(id: ServiceId | null) {
    if (id === this.selected) return;
    this.selected = id;
    this.from = this.pose && { ...this.pose, at: this.pose.at.clone() };
    this.move = this.options.reduced ? 1 : 0;
    this.yaw = 0;
    if (this.from) this.from.az = this.lastAz;
    this.invalidate();
  }

  setWashed(ids: ReadonlySet<ServiceId>) {
    for (const id of ids) if (!this.washed.has(id)) {
      this.washed.add(id);
      if (this.options.reduced) this.parts[id].uniforms.uWash.value = 1;
      else {
        this.washing.set(id, 0);
        this.layHose(id);
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
    for (const id of this.washed) if (!ids.has(id)) {
      this.washed.delete(id);
      this.washing.delete(id);
      this.drying.delete(id);
      this.parts[id].uniforms.uWash.value = this.parts[id].uniforms.uWet.value = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.invalidate();
  }

  private tap(ndc: THREE.Vector2) {
    if (!this.built) return;
    this.ray.setFromCamera(ndc, this.camera);
    const hits = this.ray.intersectObjects(this.built.tappable, false);
    // Forgiving: tapping a planter on the patio still means the patio
    const hit = hits.find((h) => h.object.userData.part && h.distance < hits[0].distance + 2);
    if (hit) this.o.onSelect(hit.object.userData.part);
  }

  // ---------- Hose, from the side of the van to the lance ----------
  private layHose(id: ServiceId) {
    this.dropHose();
    const { base, tip, pole } = LANCE[id], v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const start = v(-3.2, 0.62, VAN_Z - 0.86), end = v(...base), g = 0.115;
    const mid = start.clone().lerp(end, 0.5);
    const curve = new THREE.CatmullRomCurve3([
      start, v(-3.15, g + 0.12, start.z - 0.22), v(-2.95, g, start.z - 0.42),
      v(start.x + (end.x - start.x) * 0.3, g, start.z - 0.75), v(mid.x + 0.25, g, mid.z + 0.32), v(start.x + (end.x - start.x) * 0.78, g, end.z + 0.22),
      ...(pole ? [end] : [v(end.x + 0.1, g, end.z + 0.1), end]),
    ]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 110, 0.034, 8), new THREE.MeshStandardMaterial({ color: "#f4d34a", roughness: 0.5 }));
    const a = v(...base), b = v(...tip), d = b.clone().sub(a);
    const rod = new THREE.CylinderGeometry(pole ? 0.026 : 0.022, pole ? 0.04 : 0.03, d.length(), 10);
    const p = new THREE.Mesh(rod, new THREE.MeshStandardMaterial({ color: pole ? "#c9242b" : "#20262b", roughness: 0.4 }));
    p.position.copy(a).add(b).multiplyScalar(0.5);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    mesh.castShadow = p.castShadow = true;
    this.scene.add(mesh, p);
    this.hose = { mesh, pole: p, tip: b, id, out: 0 };
  }

  private dropHose() {
    for (const m of this.hose ? [this.hose.mesh, this.hose.pole] : []) {
      this.scene.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.hose = undefined;
  }

  private readonly target = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();

  /** Jet from the lance to the wash line, splashing back off the surface. */
  private water(id: ServiceId, t: number) {
    const line = t * 1.3 - 0.15, all = this.built!.samples[id], r = this.spray.rnd;
    const near = all.filter((s) => Math.abs(s.s - line) < 0.055);
    if (!near.length) return;
    const tip = this.hose?.id === id ? this.hose.tip : undefined;
    for (let i = 0; i < 9; i++) {
      const s = near[Math.floor(r() * near.length)];
      if (tip && i < 6) {
        const fly = 0.24;
        this.target.copy(s.p);
        this.velocity.copy(this.target).sub(tip).divideScalar(fly);
        this.velocity.y += 2.5 * fly;
        this.spray.emit(tip, this.velocity, 0.7, false, fly);
      }
      this.velocity.copy(s.n).multiplyScalar(0.9 + r() * 1.4);
      this.velocity.y += 0.7;
      this.spray.emit(s.p, this.velocity, 1.7, false, 0.4);
      if (i % 3 === 0) this.spray.emit(s.p, this.velocity.multiplyScalar(0.45), 0.6, true, 0.85);
    }
  }

  // ---------- Frame ----------
  private lastAz = 0;

  protected update(dt: number) {
    if (!this.built || !this.van) return false;
    this.frames++;
    const { reduced } = this.options, shadows = this.renderer.shadowMap;
    let busy = false;

    if (this.intro < DRIVE_IN + 1) {
      this.intro += dt;
      const t = Math.min(1, this.intro / DRIVE_IN), k = 1 - (1 - t) ** 3, x = VAN_START + (VAN_X - VAN_START) * k;
      this.van.group.position.x = x;
      this.van.roll(x - VAN_X);
      // Nose dips under braking, then the springs settle
      const s = Math.max(0, this.intro - DRIVE_IN * 0.72);
      this.van.body.rotation.z = -0.022 * Math.sin(s * 9) * Math.exp(-s * 4.2);
      this.van.body.position.y = -0.018 * Math.sin(s * 9) * Math.exp(-s * 4.2);
      if (this.intro >= DRIVE_IN + 1) this.van.body.rotation.z = this.van.body.position.y = 0;
      shadows.needsUpdate = busy = true;
    } else if (this.van.group.position.x !== VAN_X) {
      this.van.group.position.x = VAN_X;
      this.van.roll(0);
      shadows.needsUpdate = true;
    }

    for (const [id, t0] of this.washing) {
      const t = Math.min(1, t0 + dt / WASH), u = this.parts[id].uniforms;
      u.uWash.value = t;
      u.uWet.value = 1;
      this.washing.set(id, t);
      this.water(id, t);
      if (t >= 1) {
        this.washing.delete(id);
        this.drying.set(id, 1);
      }
      if (this.frames % 5 === 0 || t >= 1) shadows.needsUpdate = true;
      busy = true;
    }
    for (const [id, w0] of this.drying) {
      const w = Math.max(0, w0 - dt / WET);
      this.parts[id].uniforms.uWet.value = w * w * (3 - 2 * w);
      if (w) this.drying.set(id, w);
      else this.drying.delete(id);
      busy = true;
    }
    if (this.hose) {
      const h = this.hose, on = this.washing.has(h.id);
      h.out = THREE.MathUtils.clamp(h.out + (on ? dt / 0.35 : -dt / 0.6), 0, 1);
      h.mesh.geometry.setDrawRange(0, Math.floor(110 * h.out) * 48);
      h.pole.visible = h.out > 0.8;
      if (!on && !h.out) {
        this.dropHose();
        shadows.needsUpdate = true;
      }
      busy = true;
    }
    if (this.spray.points.visible || this.washing.size) busy = this.spray.step(dt) || busy;

    // Camera
    const v: View = this.selected ? this.parts[this.selected].view : HOME[isTall(this.camera.aspect) ? "tall" : "wide"];
    if (this.move < 1) {
      this.move = Math.min(1, this.move + dt / 1.25);
      busy = true;
    }
    const k = this.from ? ease(this.move) : 1, f = this.from, mix = THREE.MathUtils.lerp;
    this.pose ??= { at: new THREE.Vector3(), az: 0, el: 0, w: 0, h: 0 };
    this.pose.at.set(...v.at);
    if (f) this.pose.at.lerpVectors(f.at, this.pose.at, k);
    for (const key of ["az", "el", "w", "h"] as const) this.pose[key] = f ? mix(f[key], v[key], k) : v[key];
    const swaying = !reduced && !this.selected && !this.dragging && this.intro >= DRIVE_IN + 1;
    if (swaying) this.sway += dt;
    const az = (this.lastAz = this.pose.az + this.yaw + (this.selected ? 0 : Math.sin(this.sway * 0.28) * 3.5));
    // Step back a little as it turns, so the corners of the plot stay in shot
    const back = 1 + (this.selected ? 0 : (Math.abs(this.yaw) / this.yawLimit) * 0.1);
    frame(this.camera, this.pose.at, az, this.pose.el, this.pose.w * back, this.pose.h * back);
    this.camera.updateMatrixWorld();
    this.spray.points.material.uniforms.scale.value = (this.height * this.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    this.placeMarkers();
    this.idle = swaying && !busy;
    return busy || swaying;
  }

  private readonly m = new THREE.Vector3();
  private readonly hitPoint = new THREE.Vector3();

  private placeMarkers() {
    const show = !this.selected && this.move >= 1;
    for (const [id, el] of this.o.markers) {
      let on = show;
      if (on) {
        this.m.set(...this.parts[id].marker);
        const far = this.m.distanceTo(this.camera.position);
        this.ray.ray.origin.copy(this.camera.position);
        this.ray.ray.direction.copy(this.m).sub(this.camera.position).normalize();
        on = !this.built!.solid.some((b) => { const h = this.ray.ray.intersectBox(b, this.hitPoint); return h && h.distanceTo(this.camera.position) < far - 0.05; });
        this.m.project(this.camera);
        el.style.transform = `translate(-50%,-50%) translate(${(((this.m.x + 1) / 2) * this.width).toFixed(1)}px,${(((1 - this.m.y) / 2) * this.height).toFixed(1)}px)`;
      }
      const vis = on ? "visible" : "hidden";
      if (el.style.visibility !== vis) el.style.visibility = vis;
    }
  }
}
