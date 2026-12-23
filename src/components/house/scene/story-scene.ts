import * as THREE from "three";
import type { ServiceId } from "@/lib/site";
import type { Look } from "../look";
import { Daylight, mixSky, sky, type Sky } from "./daylight";
import { Film } from "./film";
import { House } from "./looks";
import { createParts, type View } from "./parts";
import { Spray } from "./spray";
import { Stage, frame, type StageOptions } from "./stage";
import { softDot } from "./textures";
import { buildVan, type Van } from "./van";
import { pour, washLine } from "./work";
import { Worker } from "./worker";

/** Free space for the picture beside or above the words, in pixels. */
export type Room = { x: number; y: number; w: number; h: number };
export type Rooms = Record<"open" | "card" | "close", Room>;
type Options = StageOptions & { look: Look; rooms: () => Rooms };

const VAN = { x: -4.1, z: 6.62, from: -10, enter: -0.5, stop: 0.12 };

/** When each wash starts and ends, in screens scrolled since the scene was pinned. */
const WHEN: Record<ServiceId, [number, number]> = {
  "pressure-washing": [0.56, 1.0],
  "patio-repointing": [1.18, 1.58],
  "gutter-clearance": [1.82, 2.08],
  "fascia-soffit-gutter": [2.14, 2.36],
  "soft-washing": [2.4, 2.68],
  "windows-conservatories": [2.86, 3.2],
};
/** Out of the van, and thumb up. */
const START = 0.05, THUMB = 3.6;

const v = (at: View["at"], az: number, el: number, w: number, h: number): View => ({ at, az, el, w, h });
const SHOTS: [number, View, keyof Rooms][] = [
  [-1, v([-0.9, 1.7, 1.63], 4, 11, 17, 11.5), "open"],
  [-0.1, v([-0.9, 1.5, 1.63], 18, 16, 17.4, 12), "open"],
  [0.22, v([-1.0, 1.2, 2.6], 24, 19, 14, 10), "open"],
  [0.54, v([-1.35, 0.55, 3.1], 20, 33, 8, 5.4), "card"],
  [1.02, v([-1.2, 0.5, 3.1], 32, 40, 7.4, 5.2), "card"],
  [1.2, v([3.6, 0.45, 2.7], 24, 36, 7.2, 5.2), "card"],
  [1.6, v([3.8, 0.4, 2.5], 42, 42, 7.2, 5.2), "card"],
  [1.84, v([0.95, 2.7, 1.9], 40, 20, 5.2, 6.4), "card"],
  [2.08, v([0.9, 2.8, 1.9], 30, 14, 5.2, 6.4), "card"],
  [2.18, v([-1.0, 3.1, 2.1], 26, 9, 7, 6.8), "card"],
  [2.68, v([-1.6, 3.0, 2.1], 14, 8, 6.6, 6.8), "card"],
  [2.88, v([1.9, 2.1, 0.6], 44, 15, 8.6, 6), "card"],
  [3.22, v([2.2, 2.1, 0.4], 34, 12, 8.4, 5.8), "card"],
  [3.56, v([0.1, 1.75, 3], 24, 6, 8.4, 7.2), "close"],
  [3.62, v([0.1, 1.78, 3], 23.5, 6, 8.6, 7.4), "close"],
  [4.4, v([-0.5, 2.5, 2], 16, 8, 14.4, 9.6), "close"],
];

const LIGHT: [number, Sky][] = [
  [-1, sky({ az: -84, el: 7, sun: "#ff9d6b", power: 2.0, env: 0.3, over: "#b9c4ea", under: "#a98a86", fill: 0.62, exposure: 1.04, rooms: 0.55, lamps: 0.6 })],
  [-0.1, sky({ az: -74, el: 13, sun: "#ffb377", power: 3.0, env: 0.36, over: "#cfd6ee", under: "#c0a08c", fill: 0.5, exposure: 1.03, rooms: 0.3, lamps: 0.3 })],
  [0.35, sky({ az: -58, el: 24, sun: "#ffd7a8", power: 3.4, env: 0.48, over: "#ffffff", under: "#e2d6c6", fill: 0.2, exposure: 1, rooms: 0, lamps: 0 })],
  [1.0, sky({ az: -34, el: 42, sun: "#fff0d9", power: 3.2, env: 0.62, over: "#ffffff", under: "#ffffff", fill: 0, exposure: 1, rooms: 0, lamps: 0 })],
  [1.6, sky({ az: -4, el: 56, sun: "#fff4e2", power: 3.2, env: 0.64, over: "#ffffff", under: "#ffffff", fill: 0, exposure: 1, rooms: 0, lamps: 0 })],
  [2.3, sky({ az: 28, el: 42, sun: "#ffe9c4", power: 3.3, env: 0.56, over: "#ffffff", under: "#f0dcc0", fill: 0.05, exposure: 1, rooms: 0, lamps: 0 })],
  [2.85, sky({ az: 52, el: 24, sun: "#ffb765", power: 4, env: 0.4, over: "#e2c0b4", under: "#a8744c", fill: 0.4, exposure: 1.02, rooms: 0.25, lamps: 0 })],
  [3.2, sky({ az: 72, el: 11, sun: "#ff8a48", power: 3, env: 0.28, over: "#a99bd0", under: "#7a4e44", fill: 0.6, exposure: 1.04, rooms: 0.7, lamps: 0.5 })],
  [3.42, sky({ az: 82, el: 6, sun: "#d8648a", power: 0.04, env: 0.2, over: "#7f84c8", under: "#4a3a58", fill: 0.72, exposure: 1.08, rooms: 1, lamps: 0.9 })],
  [3.421, sky({ az: 30, el: 46, sun: "#9dbdf5", power: 0.04, env: 0.2, over: "#7f84c8", under: "#4a3a58", fill: 0.72, exposure: 1.08, rooms: 1, lamps: 0.9 })],
  [3.7, sky({ az: 30, el: 46, sun: "#9dbdf5", power: 0.8, env: 0.17, over: "#6478c0", under: "#33304e", fill: 0.7, exposure: 1.1, rooms: 1, lamps: 1 })],
];

/** Finds the two entries either side of `s`, and how far between them it is. */
function between<X extends [number, ...unknown[]]>(list: X[], s: number): [X, X, number] {
  const i = Math.max(1, list.findIndex((e) => e[0] >= s)), hit = list[list.length - 1][0] < s ? list.length - 1 : i, a = list[hit - 1], b = list[hit];
  return [a, b, THREE.MathUtils.clamp((s - a[0]) / (b[0] - a[0]), 0, 1)];
}

/** "A day with Triton": everything on screen follows from one number, how far the page has been scrolled. */
export class StoryScene extends Stage {
  private readonly parts = createParts();
  private readonly spray = new Spray();
  private house?: House;
  private daylight?: Daylight;
  private van?: Van;
  private worker?: Worker;
  private film?: Film;
  /** Scroll position against film time. */
  private times: [number, number][] = [];
  private s = -1;
  private drawn = NaN;
  private look: Look;
  private readonly spot = { p: new THREE.Vector3(), n: new THREE.Vector3() };
  private readonly at = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private life = 0;

  constructor(host: HTMLElement, private readonly o: Options) {
    super(host, o);
    this.look = o.look;
    // Scrolling belongs to the page
    this.renderer.domElement.style.pointerEvents = "none";
    this.build().catch(() => { if (!this.isDisposed) o.onFail(); });
  }

  private async build() {
    const [house, van, worker] = await Promise.all([House.build(this.parts, this.look), buildVan(), Worker.create()]);
    if (this.isDisposed) return worker.dispose();
    this.house = house;
    this.van = van;
    this.worker = worker;
    this.renderer.localClippingEnabled = true;
    const edge = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 7.17)];
    van.group.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      for (const mat of [m.material].flat() as THREE.Material[]) { mat.clippingPlanes = edge; mat.clipShadows = true; }
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(24, 21).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot("rgba(3,20,42,.5)", "rgba(3,20,42,0)"), transparent: true, depthWrite: false }));
    shadow.position.set(-0.2, -1.75, 1.3);
    this.scene.add(shadow, house.group, van.group, worker.group, this.spray.points);
    this.daylight = new Daylight(this, house, 10.5, 2048, new THREE.Vector3(-0.2, 1.5, 1.2));
    for (let tries = 0; !this.film; tries++) {
      // Another copy of the scene may have been closed while it was being filmed
      await Film.get(worker, house, this.parts, () => this.isDisposed).then((f) => { this.film = f; }, (e) => { if (tries || this.isDisposed) throw e; });
    }
    if (this.isDisposed) return;
    this.times = [[START, 0], ...this.film.takes.flatMap((t): [number, number][] => [[WHEN[t.id][0], t.start], [WHEN[t.id][1], t.end]]), [THUMB, this.film.length]];
    // Out in the light and in the lamplight, so nothing stalls half way down the page
    worker.group.visible = true;
    await this.daylight.prepare();
    if (this.isDisposed) return;
    await this.start();
  }

  setLook(look: Look) {
    if (look === this.look) return;
    this.look = look;
    this.house?.setLook(look, true, (o) => this.renderer.compileAsync(o, this.camera, this.scene)).then(() => { this.drawn = NaN; this.invalidate(); });
  }

  /** Screens scrolled since the scene was pinned; negative while it is still arriving. */
  setProgress(s: number) {
    if (s === this.s) return;
    this.s = s;
    this.invalidate();
  }

  /** The words have moved, so the picture must too. */
  relayout() {
    this.drawn = NaN;
    this.invalidate();
  }

  protected update(dt: number) {
    if (!this.film || !this.van || !this.worker || !this.house || !this.daylight) return false;
    const { s, parts, film } = this, changed = s !== this.drawn, ease = (t: number) => t * t * (3 - 2 * t);
    this.drawn = s;
    this.life += dt;

    const [ta, tb, tk] = between(this.times, s), time = s < START ? -1 : THREE.MathUtils.lerp(ta[1], tb[1], tk);
    if (changed) {
      const [la, lb, lk] = between(LIGHT, s);
      this.daylight.set(mixSky(la[1], lb[1], lk, this.daylight.now));
      const u = THREE.MathUtils.clamp((s - VAN.enter) / (VAN.stop - VAN.enter), 0, 1), k = 1 - (1 - u) ** 2.4, x = VAN.from + (VAN.x - VAN.from) * k;
      this.van.group.position.set(x, 0.025, VAN.z);
      this.van.roll(x);
      // Nose dips as it pulls up
      this.van.body.rotation.z = -0.02 * Math.sin(THREE.MathUtils.clamp((u - 0.72) / 0.28, 0, 1) * Math.PI);
      film.show(this.worker, time, this.spot);
      for (const t of film.takes) {
        const u = parts[t.id].uniforms, w = THREE.MathUtils.clamp((time - t.start) / (t.end - t.start), 0, 1);
        u.uWash.value = w;
        u.uWet.value = w <= 0 ? 0 : 1 - ease(THREE.MathUtils.clamp((time - t.end) / 4, 0, 1));
      }
    }
    // Water keeps running while he's at it, even when nobody is scrolling
    const now = film.takes.find((t) => time > t.start && time < t.end);
    if (now) pour(this.spray, this.house, now.id, washLine((time - now.start) / (now.end - now.start)), parts[now.id].stand.tool === "lance", { ...this.spot, tip: this.worker.tip, dir: this.worker.tipDirection });
    const wet = (now || this.spray.points.visible) && this.spray.step(dt);

    const [a, b, k0] = between(SHOTS, s), k = ease(k0), mix = THREE.MathUtils.lerp, A = a[1], B = b[1], rooms = this.o.rooms(), ra = rooms[a[2]], rb = rooms[b[2]];
    const r = { x: mix(ra.x, rb.x, k), y: mix(ra.y, rb.y, k), w: mix(ra.w, rb.w, k), h: mix(ra.h, rb.h, k) };
    this.camera.aspect = r.w / r.h;
    // Fit the shot to the free space, then draw past it to the edges of the screen
    this.camera.setViewOffset(r.w, r.h, -r.x, -r.y, this.width, this.height);
    this.at.set(...A.at).lerp(this.to.set(...B.at), k);
    frame(this.camera, this.at, mix(A.az, B.az, k) + Math.sin(this.life * 0.35) * 0.7, mix(A.el, B.el, k), mix(A.w, B.w, k), mix(A.h, B.h, k));
    this.camera.updateMatrixWorld();
    const scale = (r.h * this.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    this.spray.points.material.uniforms.scale.value = scale;
    this.spray.points.material.uniforms.tone.value = 1 - 0.3 * this.daylight.now.rooms;
    this.daylight.scale(scale);
    // Only a breath of camera movement left: half the frames will do
    this.idle = !changed && !wet;
    return true;
  }

  dispose() {
    this.worker?.dispose();
    super.dispose();
  }
}
