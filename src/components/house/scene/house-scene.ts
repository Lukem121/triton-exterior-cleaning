import * as THREE from "three";
import type { ServiceId } from "@/lib/site";
import type { Look } from "../look";
import { Daylight, SKIES, mixSky, sky } from "./daylight";
import type { Festive } from "./festive";
import type { Sample } from "./house";
import { House } from "./looks";
import { HOME, createParts, isTall, type View } from "./parts";
import { Spray } from "./spray";
import { Stage, ease, frame, type StageOptions } from "./stage";
import { softDot } from "./textures";
import { buildVan, type Van } from "./van";
import { holdAt, pickSpot, pour, washLine } from "./work";
import { PITCH, Worker } from "./worker";

type Options = StageOptions & { onSelect: (id: ServiceId) => void; markers: Map<ServiceId, HTMLElement>; selected: ServiceId | null; washed: ReadonlySet<ServiceId>; look: Look; snow: boolean };
type Pose = { at: THREE.Vector3; az: number; el: number; w: number; h: number };

const VAN_X = -4.1, VAN_Z = 6.62, VAN_START = VAN_X - 5.5, DRIVE_IN = 1.5, WASH = 3.1, WET = 5;

/** Longest a wash waits for him to get there, in seconds. */
const PATIENCE = 1.05;

export class HouseScene extends Stage {
  private readonly parts = createParts();
  private readonly spray = new Spray();
  private readonly ray = new THREE.Raycaster();
  private built?: House;
  private daylight?: Daylight;
  private festive?: Festive;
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
  private worker?: Worker;
  /** Washes he hasn't started, and the one he's on. The rest of `washing` finishes by itself. */
  private queue: ServiceId[] = [];
  private job: ServiceId | null = null;
  private waited = 0;
  private stood: ServiceId | null = null;
  private linger = 0;
  private frames = 0;

  constructor(host: HTMLElement, private readonly o: Options) {
    super(host, o);
    this.selected = o.selected;
    this.look = o.look;
    this.snow = o.snow;
    this.yawLimit = 48;
    for (const id of o.washed) {
      this.washed.add(id);
      this.parts[id].uniforms.uWash.value = 1;
    }
    this.onTap = (ndc) => this.tap(ndc);
    this.build().catch(() => { if (!this.isDisposed) o.onFail(); });
  }

  private async build() {
    const { look } = this;
    const [house, van, worker] = await Promise.all([House.build(this.parts, look), buildVan(), Worker.create()]);
    if (this.isDisposed) return worker.dispose();
    this.built = house;
    this.daylight = new Daylight(this, house, 10.5, 2048, new THREE.Vector3(-0.2, 1.5, 1.2));
    this.daylight.set(SKIES[look.time]);
    this.van = van;
    this.worker = worker;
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
    this.scene.add(shadow, house.group, van.group, worker.group, this.spray.points);
    if (this.options.reduced) {
      this.intro = DRIVE_IN + 1;
      this.stand();
    }
    if (this.snow) await this.dress().catch(() => {});
    if (this.isDisposed) return;
    await this.start();
    // Anything chosen while it was all being put together
    if (this.look !== look) { const next = this.look; this.look = look; this.setLook(next, this.snow); }
  }

  // ---------- The visitor's own house ----------
  private look: Look;
  private snow: boolean;
  private readonly dusk = { from: sky({ ...SKIES.day }), t: 1 };

  setLook(look: Look, snow: boolean) {
    const old = this.look, { reduced } = this.options;
    this.look = look;
    if (snow !== this.snow) {
      this.snow = snow;
      if (this.isStarted) this.dress().then(() => { this.festive?.show(this.snow, reduced); this.invalidate(); }).catch(() => {});
    }
    if (look === old || !this.isStarted) return;
    this.built!.setLook(look, reduced, (o) => this.renderer.compileAsync(o, this.camera, this.scene)).then(() => {
      if (this.isDisposed) return;
      this.renderer.shadowMap.needsUpdate = true;
      this.invalidate();
    });
    if (look.time !== old.time) {
      const light = this.daylight!, go = () => {
        if (this.isDisposed || this.look.time !== look.time) return;
        mixSky(light.now, light.now, 0, this.dusk.from);
        this.dusk.t = reduced ? 1 : 0;
        if (reduced) light.set(SKIES[look.time]);
        this.invalidate();
      };
      if (SKIES[look.time].lamps && !light.now.lamps) light.prepare().then(go);
      else go();
    }
  }

  /** Christmas things live in their own file, fetched only in season. */
  private async dress() {
    if (!this.snow || this.festive) return;
    const { Festive } = await import("./festive");
    if (this.isDisposed || this.festive) return;
    this.festive = new Festive({ stage: this, house: this.built!, van: this.van!, worker: this.worker! });
    this.festive.show(this.snow, this.isStarted === false || this.options.reduced);
    if (this.isStarted) await this.hold(this.renderer.compileAsync(this.scene, this.camera));
  }

  setSelected(id: ServiceId | null) {
    if (id === this.selected) return;
    this.selected = id;
    this.from = this.pose && { ...this.pose, at: this.pose.at.clone() };
    this.move = this.options.reduced ? 1 : 0;
    this.yaw = 0;
    if (this.from) this.from.az = this.lastAz;
    if (this.options.reduced) this.stand();
    else if (id) this.send(id);
    this.linger = 0;
    this.invalidate();
  }

  setWashed(ids: ReadonlySet<ServiceId>) {
    for (const id of ids) if (!this.washed.has(id)) {
      this.washed.add(id);
      if (this.options.reduced) this.parts[id].uniforms.uWash.value = 1;
      else {
        this.queue.push(id);
        // Whatever is on screen comes first
        if (id === this.selected) this.begin(id);
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
    for (const id of this.washed) if (!ids.has(id)) {
      this.washed.delete(id);
      this.washing.delete(id);
      this.drying.delete(id);
      this.queue = this.queue.filter((q) => q !== id);
      if (this.job === id) this.job = null;
      this.parts[id].uniforms.uWash.value = this.parts[id].uniforms.uWet.value = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.invalidate();
  }

  private tap(ndc: THREE.Vector2) {
    if (!this.built) return;
    this.ray.setFromCamera(ndc, this.camera);
    if (this.worker?.out && !this.options.reduced && this.ray.ray.intersectsBox(this.person.setFromCenterAndSize(this.m.copy(this.worker.position).setY(0.95), this.size))) {
      this.worker.act("wave");
      this.invalidate();
      return;
    }
    const hits = this.ray.intersectObjects(this.built.tappable.filter((o) => o.visible && o.parent?.visible !== false), false);
    // Forgiving: tapping a planter on the patio still means the patio
    const hit = hits.find((h) => h.object.userData.part && h.distance < hits[0].distance + 2);
    if (hit) this.o.onSelect(hit.object.userData.part);
  }

  private readonly person = new THREE.Box3();
  private readonly size = new THREE.Vector3(0.55, 1.9, 0.55);

  // ---------- Who does what ----------
  private send(id: ServiceId | null) {
    if (this.stood === id || !this.worker?.out) return;
    this.stood = id;
    const s = id ? this.parts[id].stand : { at: [PITCH.x, PITCH.z] as const, face: PITCH.face, tool: "lance" as const };
    this.worker.go(s.at[0], s.at[1], s.face, s.tool, id ? 1.25 : 2.4);
    this.sweep = null;
  }

  /** Reduced motion: he's simply there. */
  private stand() {
    const s = this.selected && this.parts[this.selected].stand;
    if (s) this.worker?.place(s.at[0], s.at[1], s.face, s.tool);
    else this.worker?.place(PITCH.x, PITCH.z, PITCH.face, "lance");
    this.worker?.update(0, this.camera.position, true);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private begin(id: ServiceId) {
    this.queue = this.queue.filter((q) => q !== id);
    // Leaving a job early: it finishes off by itself, out of shot
    if (this.job && this.job !== id && !this.washing.has(this.job)) this.washing.set(this.job, 0);
    this.job = id;
    this.waited = 0;
    this.linger = 0;
    this.send(id);
  }

  private crew(dt: number, shadows: { needsUpdate: boolean }) {
    const w = this.worker!;
    if (this.intro > DRIVE_IN * 0.88) w.emerge();
    if (w.out && this.selected && this.stood !== this.selected && !this.job) this.send(this.selected);
    if (!this.job && this.queue.length && w.out) this.begin(this.queue[0]);
    if (this.job && !this.washing.has(this.job)) {
      if (this.stood !== this.job) this.send(this.job);
      this.waited += dt;
      if ((w.arrived && this.stood === this.job) || this.waited > PATIENCE) this.washing.set(this.job, 0);
    }
    if (!this.job && !this.queue.length && !this.selected && this.stood) {
      this.linger += dt;
      if (this.linger > 1.5) this.send(null);
    }
    const state = w.update(dt, this.camera.position);
    if (state === "moving" ? this.frames % 2 === 0 : this.frames % 5 === 0) shadows.needsUpdate = true;
    return state === "moving" || !w.out;
  }

  private readonly spot = new THREE.Vector3();
  private sweep: Sample | null = null;

  /** The tool follows the wash line; the water follows the tool. */
  private water(id: ServiceId, t: number) {
    const line = washLine(t), w = this.worker!, part = this.parts[id], mine = this.job === id;
    if (mine) {
      this.sweep = pickSpot(part, this.built!.samples[id], w.position, line, t, this.sweep);
      if (this.sweep) w.aim(holdAt(part, this.sweep, this.spot), this.sweep.n);
    }
    pour(this.spray, this.built!, id, line, part.stand.tool === "lance", mine && w.arrived && this.sweep ? { ...this.sweep, tip: w.tip, dir: w.tipDirection } : null);
  }

  // ---------- Frame ----------
  private lastAz = 0;
  /** Counts down to the thumbs up. */
  private cheer = 0;

  protected update(dt: number) {
    if (!this.built || !this.van || !this.worker) return false;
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

    if (this.built.step(dt)) shadows.needsUpdate = busy = true;
    if (this.dusk.t < 1) {
      this.dusk.t = Math.min(1, this.dusk.t + dt / 1.3);
      const t = this.dusk.t, light = this.daylight!;
      light.set(mixSky(this.dusk.from, SKIES[this.look.time], t * t * (3 - 2 * t), light.now));
      busy = true;
    }

    for (const [id, t0] of this.washing) {
      const mine = this.job === id, t = Math.min(1, t0 + (dt / WASH) * (mine ? 1 : 2.2)), u = this.parts[id].uniforms;
      u.uWash.value = t;
      u.uWet.value = 1;
      this.washing.set(id, t);
      this.water(id, t);
      if (t >= 1) {
        this.washing.delete(id);
        this.drying.set(id, 1);
        if (mine) {
          this.job = null;
          this.sweep = null;
          this.worker!.aim(null);
          this.cheer = this.queue.length ? 0 : 0.55;
          if (this.cheer) this.worker!.turnTo(this.camera.position);
        }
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
    if (!reduced) {
      busy = this.crew(dt, shadows) || busy;
      if (this.cheer && (this.cheer -= dt) <= 0) {
        this.cheer = 0;
        this.worker.act("thumb");
      }
      if (this.cheer) busy = true;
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
    const scale = (this.height * this.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    this.spray.points.material.uniforms.scale.value = scale;
    this.spray.points.material.uniforms.tone.value = 1 - 0.3 * this.daylight!.now.rooms;
    this.daylight!.scale(scale);
    if (this.festive?.step(dt, scale, this.daylight!.now, reduced)) busy = true;
    this.placeMarkers();
    // He never stands quite still, so there is always a slow frame to draw
    this.idle = !reduced && !busy;
    return busy || !reduced;
  }

  dispose() {
    this.worker?.dispose();
    super.dispose();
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
