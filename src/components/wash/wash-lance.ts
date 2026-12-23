type V3 = [number, number, number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const BLACK: Paint = [0.055, 0.06, 0.07, 0.85];
const RUBBER: Paint = [0.085, 0.09, 0.1, 0.15];
const BRASS: Paint = [0.72, 0.52, 0.2, 1];
const YELLOW: Paint = [0.98, 0.76, 0.05, 0.55];
type Paint = [number, number, number, number];
/** Distance from the tip, radius, paint. */
type Ring = [number, number, Paint];

const ROUND = 14;
/** A little thicker than life, so it reads at phone size. */
const STOUT = 1.25;
/** Position 3, normal 3, paint 4. */
export const LANCE_STRIDE = 10;

const ridges: Ring[] = Array.from({ length: 8 }, (_, i): Ring[] => {
  const at = 216 + i * 11;
  return [[at, 10.5, RUBBER], [at + 7, 10.5, RUBBER], [at + 8, 8.8, RUBBER], [at + 10, 8.8, RUBBER]];
}).flat();
const lanceRings: Ring[] = [
  [0, 0, BRASS], [0, 2.6, BRASS], [7, 3.4, BRASS], [7, 6, YELLOW], [19, 6.6, YELLOW], [19, 8.4, BLACK], [23, 8.8, BLACK], [35, 8.8, BLACK], [38, 6.6, BLACK],
  [46, 4.6, BLACK], [206, 5, BLACK], [210, 9, BLACK], ...ridges,
  [308, 9, BLACK], [313, 13, BLACK], [368, 14, BLACK], [392, 11, BLACK], [398, 0, BLACK],
];
const gripRings: Ring[] = [[0, 9, BLACK], [14, 10.5, RUBBER], [80, 9.5, RUBBER], [86, 11, BLACK], [96, 11, BLACK], [97, 7, BRASS], [108, 7, BRASS], [109, 0, BRASS]];
const triggerRings: Ring[] = [[0, 3.4, YELLOW], [40, 3, YELLOW], [43, 0, YELLOW]];

export class LanceMesh {
  data = new Float32Array(70000);
  count = 0;

  private vertex(p: V3, n: V3, c: Paint) {
    const o = this.count++ * LANCE_STRIDE;
    this.data.set(p, o); this.data.set(n, o + 3); this.data.set(c, o + 6);
  }

  private tube(points: { p: V3; r: number; c: Paint; dir: V3 }[]) {
    let last: { p: V3; n: V3 }[] | null = null;
    let paint: Paint = points[0].c;
    for (const { p, r, c, dir } of points) {
      const u = unit(cross(dir, Math.abs(dir[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), w = cross(dir, u);
      const ring = Array.from({ length: ROUND + 1 }, (_, i) => {
        const a = (i / ROUND) * Math.PI * 2, n = add([u[0] * Math.cos(a), u[1] * Math.cos(a), u[2] * Math.cos(a)], w, Math.sin(a));
        return { p: add(p, n, r), n };
      });
      if (last && (this.count + ROUND * 6) * LANCE_STRIDE <= this.data.length) {
        for (let i = 0; i < ROUND; i++) {
          const [a, b, d, e] = [last[i], last[i + 1], ring[i], ring[i + 1]];
          this.vertex(a.p, a.n, paint); this.vertex(b.p, b.n, paint); this.vertex(d.p, d.n, c);
          this.vertex(b.p, b.n, paint); this.vertex(e.p, e.n, c); this.vertex(d.p, d.n, c);
        }
      }
      last = ring; paint = c;
    }
  }

  /** Rebuilds the lance from its tip, pointing back along `dir` towards the hands. */
  build(tip: V3, dir: V3, k: number, sway: number) {
    this.count = 0;
    this.tube(lanceRings.map(([s, r, c]) => ({ p: add(tip, dir, s * k), r: r * k * STOUT, c, dir })));
    // The grip hangs off the back of the gun, away from the wall
    const down = unit([dir[0] * 0.45 - 0.12, dir[1] * 0.45 + 0.75, dir[2] * 0.45 + 0.1]);
    const gun = add(tip, dir, 376 * k);
    this.tube(gripRings.map(([s, r, c]) => ({ p: add(gun, down, s * k), r: r * k * STOUT, c, dir: down })));
    this.tube(triggerRings.map(([s, r, c]) => ({ p: add(add(gun, dir, -26 * k), down, (s + 8) * k), r: r * k, c, dir: down })));
    const a = add(gun, down, 106 * k), b = add(a, down, 120 * k), c: V3 = [a[0] - (150 + sway * 40) * k, a[1] + 190 * k, a[2] - 60 * k], d: V3 = [a[0] - 360 * k, a[1] + 330 * k, a[2] - 120 * k];
    const at = (t: number): V3 => {
      const m = 1 - t, f = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
      return [0, 1, 2].map((i) => a[i] * f[0] + b[i] * f[1] + c[i] * f[2] + d[i] * f[3]) as V3;
    };
    this.tube(Array.from({ length: 15 }, (_, i) => {
      const t = i / 14, p = at(t), q = at(t + 0.01);
      return { p, r: 8 * k, c: YELLOW, dir: unit(add(q, p, -1)) };
    }));
  }
}
