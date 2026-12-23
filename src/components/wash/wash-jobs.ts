import type { ComparisonId, ServiceId } from "@/lib/site";

export type WashJob = {
  services: ServiceId[];
  /** Pixel size of the largest true photo. */
  size: [number, number];
  /** Which part of the photo to keep when it is cropped, like object-position (0 to 1). */
  focus: [number, number];
  /** Outline of the dirty surface in the photo (0 to 1). The "% clean" counts this, not the sky. */
  dirt: [number, number][];
  /** Colour of the dirty run-off. */
  mud: [number, number, number];
  /** Height of the first demonstration stroke, 0 to 1 of the stage. */
  demo: number;
};

export const washJobs: Record<ComparisonId, WashJob> = {
  patio: {
    services: ["pressure-washing"], size: [1026, 928], focus: [0.42, 0.7], mud: [0.27, 0.23, 0.17], demo: 0.66,
    dirt: [[0, 0.32], [0.35, 0.28], [0.55, 0.36], [1, 0.62], [1, 1], [0.27, 1], [0.1, 0.62], [0, 0.42]],
  },
  gutter: {
    services: ["gutter-clearance"], size: [810, 1080], focus: [0.5, 0.8], mud: [0.25, 0.18, 0.1], demo: 0.62,
    dirt: [[0.2, 0.3], [0.45, 0.12], [0.62, 0.38], [0.8, 0.65], [1, 0.8], [1, 1], [0, 1], [0.05, 0.8]],
  },
  pvc: {
    services: ["fascia-soffit-gutter"], size: [1065, 1106], focus: [0.6, 0.55], mud: [0.3, 0.31, 0.22], demo: 0.52,
    dirt: [[0, 0.47], [1, 0.27], [1, 0.95], [0, 0.6]],
  },
  cladding: {
    services: ["soft-washing"], size: [1459, 1413], focus: [0.3, 0.4], mud: [0.33, 0.34, 0.26], demo: 0.5,
    dirt: [[0.06, 0.1], [0.95, 0.45], [0.9, 0.62], [0.05, 0.62]],
  },
};
