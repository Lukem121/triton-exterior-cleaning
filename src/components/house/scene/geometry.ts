import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type V3 = [number, number, number];
type Opts = { color?: string | THREE.Color; matrix?: THREE.Matrix4; keepUv?: boolean };
const white = new THREE.Color(1, 1, 1);

/** Collects geometry per material, then merges each into one draw call. */
export class Bins {
  private bins = new Map<string, THREE.BufferGeometry[]>();

  add(key: string, geometry: THREE.BufferGeometry, { color = white, matrix, keepUv }: Opts = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    if (matrix) g.applyMatrix4(matrix);
    for (const n of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(n)) g.deleteAttribute(n);
    const p = g.attributes.position, n = g.attributes.normal, count = p.count;
    if (!keepUv) {
      // Planar mapping in metres, from whichever way each face points
      const uv = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) {
        const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
        if (ny > nx && ny > nz) uv.set([p.getX(i), p.getZ(i)], i * 2);
        else if (nx > nz) uv.set([p.getZ(i), p.getY(i)], i * 2);
        else uv.set([p.getX(i), p.getY(i)], i * 2);
      }
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    }
    const c = new THREE.Color(color), colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const list = this.bins.get(key);
    if (list) list.push(g);
    else this.bins.set(key, [g]);
  }

  /** Axis-aligned box from two corners. */
  box(key: string, [x0, y0, z0]: V3, [x1, y1, z1]: V3, o: Opts = {}) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.add(key, g, o);
  }

  /** Square bar between two points. */
  beam(key: string, a: V3, b: V3, w: number, h: number, o: Opts = {}) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
    const g = new THREE.BoxGeometry(w, h, d.length());
    g.applyMatrix4(new THREE.Matrix4().lookAt(q, p, new THREE.Vector3(0, 1, 0)));
    g.translate(...p.add(q).multiplyScalar(0.5).toArray());
    this.add(key, g, o);
  }

  pipe(key: string, points: V3[], r: number, o: Opts = {}) {
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < points.length; i++) curve.add(new THREE.LineCurve3(new THREE.Vector3(...points[i - 1]), new THREE.Vector3(...points[i])));
    this.add(key, new THREE.TubeGeometry(curve as unknown as THREE.Curve<THREE.Vector3>, points.length * 10, r, 10), o);
  }

  /** Paving unit with chamfered top edges: 5 visible faces plus chamfers. */
  paver(key: string, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, c: number, color: THREE.Color) {
    const v: number[] = [], n: number[] = [];
    const quad = (a: V3, b: V3, d: V3, e: V3) => {
      const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(e[0] - a[0], e[1] - a[1], e[2] - a[2])).normalize();
      v.push(...a, ...b, ...d, ...a, ...d, ...e);
      for (let i = 0; i < 6; i++) n.push(u.x, u.y, u.z);
    };
    const o: V3[] = [[x0, y1 - c, z1], [x1, y1 - c, z1], [x1, y1 - c, z0], [x0, y1 - c, z0]];
    const t: V3[] = [[x0 + c, y1, z1 - c], [x1 - c, y1, z1 - c], [x1 - c, y1, z0 + c], [x0 + c, y1, z0 + c]];
    quad(t[0], t[1], t[2], t[3]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(o[i], o[j], t[j], t[i]);
      quad([o[i][0], y0, o[i][2]], [o[j][0], y0, o[j][2]], o[j], o[i]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    this.add(key, g, { color });
  }

  merge() {
    const out = new Map<string, THREE.BufferGeometry>();
    for (const [key, list] of this.bins) {
      out.set(key, mergeGeometries(list)!);
      list.forEach((g) => g.dispose());
    }
    return out;
  }
}

/** Local frame for wall fittings: x right, y up, z out of the wall. */
export const wallFrame = (x: number, y: number, z: number, turn: number) =>
  new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);

/** Wall with real openings, `depth` thick, outer face at local z = 0. */
export function wallGeometry(outline: [number, number][], holes: [number, number, number, number][], depth: number) {
  const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x0, y0, x1, y1] of holes) s.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth);
}

/** Open half-round gutter of length `l` along +x, centred on z. Rim at y = 0. */
export function gutterGeometry(l: number, r = 0.125, t = 0.022) {
  const s = new THREE.Shape(), N = 10;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI + (i / N) * Math.PI;
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  for (let i = N; i >= 0; i--) {
    const a = Math.PI + (i / N) * Math.PI;
    s.lineTo(Math.cos(a) * (r - t), Math.sin(a) * (r - t));
  }
  return new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false }).rotateY(Math.PI / 2);
}
