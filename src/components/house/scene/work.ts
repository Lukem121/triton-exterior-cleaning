import * as THREE from "three";
import type { ServiceId } from "@/lib/site";
import type { Sample } from "./house";
import type { House } from "./looks";
import type { Part } from "./parts";
import type { Spray } from "./spray";

/** Where the wash line has got to, `t` of the way through a wash. */
export const washLine = (t: number) => t * 1.3 - 0.15;

/** Where on the wash line he's working just now: side to side across it as it advances. */
export function pickSpot(part: Part, samples: Sample[], me: THREE.Vector3, line: number, t: number, last: Sample | null) {
  const { across, stand } = part, r = new THREE.Vector3();
  const swing = across ? (across[1] + across[2]) / 2 + (Math.sin(t * Math.PI * 9 - Math.PI / 2) * (across[2] - across[1])) / 2 : 0;
  let best = last, score = Infinity;
  for (const s of samples) {
    const off = Math.abs(s.s - THREE.MathUtils.clamp(line, 0.02, 0.98));
    if (off > 0.2) continue;
    // Only what he can see from where he's standing, and reach
    r.set(me.x, 1.6, me.z).sub(s.p);
    if (!stand.over && r.dot(s.n) < 0.15) continue;
    const cost = off * 14 + (across ? Math.abs(s.p.getComponent(across[0]) - swing) : 0) + Math.max(0, r.length() - 5.2) * 3;
    if (cost < score) { score = cost; best = s; }
  }
  return best;
}

/** Where the end of the tool is held to clean a spot. */
export const holdAt = (part: Part, spot: Sample, out: THREE.Vector3) => {
  out.copy(spot.p).addScaledVector(spot.n, part.lift[0]);
  out.y += part.lift[1];
  return out;
};

const velocity = new THREE.Vector3(), target = new THREE.Vector3(), m = new THREE.Vector3();

/** Water from the nozzle to the wash line, splashing back off the surface. `at` is null when nobody is holding the hose there. */
export function pour(spray: Spray, house: House, id: ServiceId, line: number, jet: boolean, at: { p: THREE.Vector3; n: THREE.Vector3; tip: THREE.Vector3; dir: THREE.Vector3 } | null) {
  const r = spray.rnd, all = id === "soft-washing" && house.wallSamples, near = (s: Sample) => Math.abs(s.s - line) < 0.05;
  const list = house.samples[id].filter(near);
  if (all) list.push(...all.filter(near));
  // Runs along the whole line
  for (let i = 0; list.length && i < (at ? 3 : 5) + (all ? 2 : 0); i++) {
    const s = list[Math.floor(r() * list.length)];
    velocity.copy(s.n).multiplyScalar(0.7 + r());
    velocity.y += 0.6;
    spray.emit(s.p, velocity, 1.4, false, 0.35);
    if (i === 0) spray.emit(s.p, velocity.multiplyScalar(0.4), 0.5, true, 0.8);
  }
  if (!at || line < -0.04) return;
  // The jet lands where the lance really points
  if (jet) {
    const d = at.tip.distanceTo(at.p), fly = d / 21;
    target.copy(at.tip).addScaledVector(at.dir, d);
    for (let i = 0; i < 14; i++) {
      velocity.copy(at.dir).multiplyScalar(21);
      velocity.y += 2.5 * fly;
      m.copy(at.tip).addScaledVector(at.dir, r() * 0.25);
      spray.emit(m, velocity, 1.5, false, fly);
    }
  } else target.copy(at.tip);
  for (let i = 0; i < 9; i++) {
    velocity.copy(at.n).multiplyScalar(0.7 + r() * 1.3);
    velocity.y += 0.6;
    spray.emit(target, velocity, jet ? 2.4 : 1.9, false, 0.42);
    if (i % 4 === 0) spray.emit(target, velocity.multiplyScalar(0.4), 0.8, true, 0.8);
  }
}
