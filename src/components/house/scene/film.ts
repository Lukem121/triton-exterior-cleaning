import * as THREE from "three";
import type { ServiceId } from "@/lib/site";
import type { House } from "./looks";
import type { Part } from "./parts";
import { frame } from "./stage";
import type { Sample } from "./house";
import { holdAt, pickSpot, washLine } from "./work";
import type { Worker } from "./worker";

/** The day's work, in order, with the seconds each wash takes him. */
const JOBS: [ServiceId, number][] = [["pressure-washing", 5], ["patio-repointing", 5], ["gutter-clearance", 4], ["fascia-soffit-gutter", 4], ["soft-washing", 5], ["windows-conservatories", 4.5]];
/** Where he ends up, facing the camera. */
const END = { x: 0.6, z: 5.9, face: 0.42 };
const STEP = 1 / 60, EVERY = 2;

export type Take = { id: ServiceId; start: number; end: number };

/**
 * A whole day acted out once by the same worker as in the hero, and kept as poses.
 * Playing it back from any moment, in either direction, always gives the same picture.
 */
export class Film {
  readonly takes: Take[] = [];
  /** When he sets off for the last spot, and when his thumb is up. */
  leaves = 0;
  length = 0;
  private data = new Float32Array(0);
  private stride = 0;
  private count = 0;

  private static shot?: Promise<Film>;
  static get(worker: Worker, house: House, parts: Record<ServiceId, Part>, stopped: () => boolean) {
    return (Film.shot ??= new Film().shoot(worker, house, parts, stopped).catch((e) => { Film.shot = undefined; throw e; }));
  }

  private async shoot(w: Worker, house: House, parts: Record<ServiceId, Part>, stopped: () => boolean) {
    const camera = new THREE.PerspectiveCamera(24, 1.2), look = new THREE.Vector3(), hold = new THREE.Vector3();
    this.stride = w.poseSize + 6;
    let room = 1500, data = new Float32Array(room * this.stride), t = 0, n = 0, job = 0, sweep: Sample | null = null, washing = -1, sent = false, ending = -1, since = performance.now();
    w.emerge();
    for (;;) {
      const next = JOBS[job], part = next && parts[next[0]];
      if (w.out && !sent) {
        sent = true;
        const v = part ? part.view : { at: [-0.4, 2.2, 2] as const, az: 20, el: 12, w: 13, h: 9 };
        frame(camera, look.set(v.at[0], v.at[1], v.at[2]), v.az, v.el, v.w, v.h);
        if (part) w.go(part.stand.at[0], part.stand.at[1], part.stand.face, part.stand.tool, 1.7);
        else { w.go(END.x, END.z, END.face, "lance", 1.9); this.leaves = t; }
      } else if (part && washing < 0 && w.arrived && !w.travelling) {
        washing = 0;
        this.takes.push({ id: next[0], start: t, end: t + next[1] });
      } else if (!part && sent) {
        if (ending < 0 && !w.travelling && w.act("thumb")) ending = 0;
        else if (ending >= 0 && (ending += STEP) > 0.95) break;
      }
      if (washing >= 0) {
        const k = washing / next[1];
        sweep = pickSpot(part, house.samples[next[0]], w.position, washLine(k), k, sweep);
        if (sweep) w.aim(holdAt(part, sweep, hold), sweep.n);
        washing += STEP;
        if (washing >= next[1]) { w.aim(null); washing = -1; sweep = null; sent = false; job++; }
      }
      w.update(STEP, camera.position);
      if (n % EVERY === 0) {
        if (this.count === room) { const more = new Float32Array((room += 400) * this.stride); more.set(data); data = more; }
        const i = this.count++ * this.stride;
        w.store(data, i);
        if (sweep) { sweep.p.toArray(data, i + w.poseSize); sweep.n.toArray(data, i + w.poseSize + 3); }
      }
      n++;
      t += STEP;
      if (t > 120) throw new Error("The film never finished");
      // A few milliseconds at a time, so scrolling stays smooth
      if (performance.now() - since > 6) {
        await new Promise((r) => setTimeout(r));
        if (stopped()) throw new Error("Stopped");
        since = performance.now();
      }
    }
    this.data = data.slice(0, this.count * this.stride);
    this.length = (this.count - 1) * STEP * EVERY;
    return this;
  }

  /** Puts him where he was at `t` seconds. Fills in the spot he's cleaning. */
  show(w: Worker, t: number, spot: { p: THREE.Vector3; n: THREE.Vector3 }) {
    const f = THREE.MathUtils.clamp(t / (STEP * EVERY), 0, this.count - 1), i = Math.min(this.count - 2, Math.floor(f)), a = i * this.stride, b = a + this.stride;
    w.restore(this.data, a, b, f - i);
    const s = (f - i < 0.5 ? a : b) + w.poseSize;
    spot.p.fromArray(this.data, s);
    spot.n.fromArray(this.data, s + 3);
    if (t < 0) w.group.visible = false;
  }
}
