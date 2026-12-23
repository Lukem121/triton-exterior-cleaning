import * as THREE from "three";
import type { ServiceId } from "@/lib/site";

export type View = { at: [number, number, number]; az: number; el: number; w: number; h: number };

export type Part = {
  /** Washing sweeps from `from`, along `to - from`. */
  from: [number, number, number];
  to: [number, number, number];
  marker: [number, number, number];
  view: View;
  /** Where he works from, and with what. `over`: working from above, so no line-of-sight check. */
  stand: { at: [number, number]; face: number; tool: "lance" | "pole"; over?: boolean };
  /** He sweeps along this axis (0 x, 1 y, 2 z) between these limits; null follows the line. */
  across: [number, number, number] | null;
  /** How far off the surface the tool is held: along its normal, and up. */
  lift: [number, number];
  uniforms: { uWash: { value: number }; uWet: { value: number }; uFrom: { value: THREE.Vector3 }; uDir: { value: THREE.Vector3 } };
};

const part = (from: Part["from"], to: Part["to"], marker: Part["marker"], view: View, stand: Part["stand"], across: Part["across"], lift: Part["lift"]): Part => {
  const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a);
  return { from, to, marker, view, stand, across, lift, uniforms: { uWash: { value: 0 }, uWet: { value: 0 }, uFrom: { value: a }, uDir: { value: d.divideScalar(d.lengthSq()) } } };
};

/** Angles in degrees. az 0 looks at the front of the house, positive turns towards the conservatory. */
export const createParts = (): Record<ServiceId, Part> => ({
  "pressure-washing": part([0, 0, 0.6], [0, 0, 5.1], [-2.3, 0.3, 3.0], { at: [-1.35, 0.45, 3.1], az: 24, el: 40, w: 7, h: 5 },
    { at: [1.05, 3.75], face: -1.75, tool: "lance", over: true }, [0, -4.1, 0], [0, 0]),
  "gutter-clearance": part([-1, 0, 0], [2.4, 0, 0], [1.3, 4.75, 1.15], { at: [0.95, 2.7, 1.9], az: 36, el: 27, w: 4.6, h: 6.4 },
    { at: [1.1, 3.3], face: 3.1, tool: "pole", over: true }, null, [0, 0.3]),
  "soft-washing": part([0, 6.3, 0], [0, 0.1, 0], [-1.8, 2.65, 2.1], { at: [-1.9, 2.95, 2.3], az: 24, el: 10, w: 5.6, h: 7 },
    { at: [-0.15, 4.0], face: -2.2, tool: "pole" }, [0, -4, -1.3], [0.07, 0]),
  "fascia-soffit-gutter": part([-4.7, 0, 0], [2.6, 0, 0], [-2.65, 6.15, 2.4], { at: [-1.2, 3.1, 2.1], az: 26, el: 9, w: 7, h: 7 },
    { at: [-0.3, 4.1], face: -2.6, tool: "pole", over: true }, null, [0.07, -0.02]),
  "patio-repointing": part([2, 0, 0.2], [6.5, 0, 5], [4.6, 0.3, 2.6], { at: [3.75, 0.35, 2.6], az: 32, el: 42, w: 6.6, h: 5.2 },
    { at: [1.45, 3.1], face: 1.65, tool: "lance", over: true }, [2, 0.5, 4.5], [0, 0]),
  "windows-conservatories": part([-4.2, 0, 0], [5.1, 0, 0], [4.4, 2.75, -0.8], { at: [1.9, 2.2, 0.6], az: 42, el: 17, w: 8.4, h: 6 },
    { at: [1.85, 3.3], face: 3.1, tool: "pole" }, [1, 1, 3.6], [0.07, 0]),
});

/** Whole-house views. Posters are captured from these exact framings. */
export const HOME: Record<"wide" | "tall", View> = {
  wide: { at: [-0.7, 1.46, 1.63], az: 27, el: 24, w: 18.5, h: 15.05 },
  tall: { at: [-0.26, 1.2, 1.77], az: 32, el: 33, w: 18.8, h: 15.7 },
};
export const isTall = (aspect: number) => aspect < 1.1;
