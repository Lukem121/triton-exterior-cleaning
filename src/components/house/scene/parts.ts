import * as THREE from "three";
import type { ServiceId } from "@/lib/site";

export type View = { at: [number, number, number]; az: number; el: number; w: number; h: number };

export type Part = {
  /** Washing sweeps from `from`, along `to - from`. */
  from: [number, number, number];
  to: [number, number, number];
  marker: [number, number, number];
  view: View;
  uniforms: { uWash: { value: number }; uWet: { value: number }; uFrom: { value: THREE.Vector3 }; uDir: { value: THREE.Vector3 } };
};

const part = (from: Part["from"], to: Part["to"], marker: Part["marker"], view: View): Part => {
  const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a);
  return { from, to, marker, view, uniforms: { uWash: { value: 0 }, uWet: { value: 0 }, uFrom: { value: a }, uDir: { value: d.divideScalar(d.lengthSq()) } } };
};

/** Angles in degrees. az 0 looks at the front of the house, positive turns towards the conservatory. */
export const createParts = (): Record<ServiceId, Part> => ({
  "pressure-washing": part([0, 0, 0.6], [0, 0, 5.1], [-1.5, 0.3, 3.9], { at: [-1.9, 0.2, 3.3], az: 24, el: 44, w: 6.4, h: 4.6 }),
  "gutter-clearance": part([-1, 0, 0], [2.4, 0, 0], [1.3, 4.75, 1.15], { at: [0.75, 4.45, 1], az: 24, el: 40, w: 3.7, h: 2.7 }),
  "soft-washing": part([0, 6.3, 0], [0, 0.1, 0], [-1.8, 2.65, 2.1], { at: [-2.5, 3.1, 1.9], az: 26, el: 9, w: 4.8, h: 6.2 }),
  "fascia-soffit-gutter": part([-4.7, 0, 0], [2.6, 0, 0], [-2.65, 6.15, 2.4], { at: [-1.5, 4.9, 1.6], az: 30, el: 1, w: 5.6, h: 3.6 }),
  "patio-repointing": part([2, 0, 0.2], [6.5, 0, 5], [4.6, 0.3, 2.6], { at: [4.2, 0.1, 2.5], az: 34, el: 46, w: 5.6, h: 4.8 }),
  "windows-conservatories": part([-4.2, 0, 0], [5.1, 0, 0], [4.4, 2.75, -0.8], { at: [2.4, 2.2, -0.6], az: 46, el: 17, w: 7.4, h: 5 }),
});

/** Whole-house views. Posters are captured from these exact framings. */
export const HOME: Record<"wide" | "tall", View> = {
  wide: { at: [-0.7, 1.46, 1.63], az: 27, el: 24, w: 18.5, h: 15.05 },
  tall: { at: [-0.26, 1.2, 1.77], az: 32, el: 33, w: 18.8, h: 15.7 },
};
export const isTall = (aspect: number) => aspect < 1.1;
