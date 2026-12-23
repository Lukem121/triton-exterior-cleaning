import * as THREE from "three";
import { Bins } from "@/components/house/scene/geometry";
import { towns } from "@/lib/shropshire";
import { base, border, grid, peaks, river, roads } from "../model-data";

// Units: 10km on the ground is 1 on the model. y is up, hills are drawn taller than life.
export type P2 = [number, number];
const pairs = (f: number[], from = 0): P2[] => {
  const out: P2[] = [];
  for (let i = from; i < f.length; i += 2) out.push([f[i] / 1000, f[i + 1] / 1000]);
  return out;
};
export const len = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const roadList = roads.map((r) => ({ a: r[0], b: r[1], main: r[2] === 1, line: pairs(r, 3) }));

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Ground ----------
const raw = Uint8Array.from(atob(grid.data), (c) => c.charCodeAt(0));
const metres = (i: number, j: number) => raw[Math.max(0, Math.min(grid.h - 1, j)) * grid.w + Math.max(0, Math.min(grid.w - 1, i))] * 2.2;
const RISE = 0.00115;
const b3 = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
/** Smooth ground height at any point. */
function ground(x: number, z: number) {
  const u = (x - grid.x) / grid.step, v = (z - grid.z) / grid.step, i = Math.floor(u), j = Math.floor(v), a = b3(u - i), b = b3(v - j);
  let h = 0;
  for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) h += a[m] * b[n] * metres(i + m - 1, j + n - 1);
  return Math.max(0, h - 35) * RISE;
}
const CELL = 0.05;
const NX = Math.ceil((grid.w * grid.step) / CELL), NZ = Math.ceil((grid.h * grid.step) / CELL);
const lattice = new Float32Array((NX + 1) * (NZ + 1));
for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) lattice[j * (NX + 1) + i] = ground(grid.x + i * CELL, grid.z + j * CELL);
/** Height of the mesh itself, so roads, houses and the van sit exactly on it. */
export function height(x: number, z: number) {
  const u = Math.max(0, Math.min(NX - 1e-4, (x - grid.x) / CELL)), v = Math.max(0, Math.min(NZ - 1e-4, (z - grid.z) / CELL)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j;
  const at = (a: number, b: number) => lattice[(j + b) * (NX + 1) + i + a];
  // Cells are split from bottom left to top right
  return s + t < 1 ? at(0, 0) + (at(1, 0) - at(0, 0)) * s + (at(0, 1) - at(0, 0)) * t : at(1, 1) + (at(0, 1) - at(1, 1)) * (1 - s) + (at(1, 0) - at(1, 1)) * (1 - t);
}

const edge = pairs(border);
export const inCounty = (x: number, z: number) => {
  let hit = false;
  for (let i = 0, j = edge.length - 1; i < edge.length; j = i++)
    if (edge[i][1] > z !== edge[j][1] > z && x < ((edge[j][0] - edge[i][0]) * (z - edge[i][1])) / (edge[j][1] - edge[i][1]) + edge[i][0]) hit = !hit;
  return hit;
};

/** The county's top surface, cut cleanly along the border, and the cut earth below it. */
/** Built a few milliseconds at a time, so the page keeps scrolling smoothly meanwhile. */
export async function landGeometry(depth: number) {
  let since = performance.now();
  // Border points, plus one wherever the border crosses a grid line, so top and sides share every corner
  const rim: P2[] = [];
  edge.forEach((a, k) => {
    const b = edge[(k + 1) % edge.length], ts = [0];
    for (const [axis, from] of [[0, grid.x], [1, grid.z]] as const) {
      const p = (a[axis] - from) / CELL, q = (b[axis] - from) / CELL;
      for (let n = Math.ceil(Math.min(p, q)); n <= Math.max(p, q); n++) if (p !== q) ts.push((n - p) / (q - p));
    }
    ts.sort((x, y) => x - y).forEach((t, i) => { if (t < 0.9999 && (!i || t - ts[i - 1] > 1e-4)) rim.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); });
  });

  const pos: number[] = [], nor: number[] = [], idx: number[] = [], seen = new Map<number, number>();
  const v3 = new THREE.Vector3();
  const add = (x: number, z: number) => {
    const e = 0.03;
    v3.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
    pos.push(x, height(x, z), z);
    nor.push(v3.x, v3.y, v3.z);
    return pos.length / 3 - 1;
  };
  const corner = (i: number, j: number) => {
    const k = j * (NX + 1) + i;
    return seen.get(k) ?? seen.set(k, add(grid.x + i * CELL, grid.z + j * CELL)).get(k)!;
  };
  const cut = new Set<number>();
  rim.forEach((p, k) => {
    const q = rim[(k + 1) % rim.length];
    cut.add(Math.floor(((p[1] + q[1]) / 2 - grid.z) / CELL) * NX + Math.floor(((p[0] + q[0]) / 2 - grid.x) / CELL));
  });
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    if (performance.now() - since > 8) {
      await new Promise((f) => setTimeout(f));
      since = performance.now();
    }
    const x0 = grid.x + i * CELL, z0 = grid.z + j * CELL;
    if (!cut.has(j * NX + i)) {
      if (!inCounty(x0 + CELL / 2, z0 + CELL / 2)) continue;
      const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), d = corner(i + 1, j + 1);
      idx.push(a, c, b, b, c, d);
      continue;
    }
    // Clip the county to each half of the cell, so the cut edge follows the same facets
    for (const tri of [[[x0, z0], [x0, z0 + CELL], [x0 + CELL, z0]], [[x0 + CELL, z0], [x0, z0 + CELL], [x0 + CELL, z0 + CELL]]] as P2[][]) {
      let poly = rim;
      for (let s = 0; s < 3 && poly.length; s++) {
        const [p, q] = [tri[s], tri[(s + 1) % 3]], side = ([x, z]: P2) => (q[1] - p[1]) * (x - p[0]) - (q[0] - p[0]) * (z - p[1]), out: P2[] = [];
        poly.forEach((a, k) => {
          const b = poly[(k + 1) % poly.length], u = side(a), w = side(b);
          if (u >= 0) out.push(a);
          if (u >= 0 !== w >= 0) out.push([a[0] + ((b[0] - a[0]) * u) / (u - w), a[1] + ((b[1] - a[1]) * u) / (u - w)]);
        });
        poly = out;
      }
      poly = poly.filter((a, k) => len(a, poly[(k + 1) % poly.length]) > 1e-6);
      if (poly.length < 3) continue;
      const ids = poly.map((p) => add(...p));
      for (const f of THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(...p)), [])) {
        const [a, b, c] = f.map((k) => poly[k]), up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
        idx.push(ids[f[0]], ids[f[up ? 1 : 2]], ids[f[up ? 2 : 1]]);
      }
    }
  }
  const top = new THREE.BufferGeometry();
  top.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  top.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  top.setIndex(idx);

  // Sides: a lip of turf, then layered soil down to the base
  const rows: [number, string][] = [[0, "#6fa23a"], [0.028, "#5d8c30"], [0.03, "#4a3322"], [0.1, "#6d4a2f"], [0.105, "#7d5838"], [0.19, "#5f4029"], [0.196, "#8a6443"], [1, "#54391f"]];
  const sp: number[] = [], sc: number[] = [], si: number[] = [], c = new THREE.Color(), rnd = random(4);
  let area = 0;
  rim.forEach((p, k) => { const q = rim[(k + 1) % rim.length]; area += p[0] * q[1] - q[0] * p[1]; });
  for (let k = 0; k <= rim.length; k++) {
    const p = rim[k % rim.length], y = height(...p), tint = 0.92 + rnd() * 0.16;
    rows.forEach(([d, colour], r) => {
      const wave = r > 2 && r < 7 ? Math.sin(p[0] * 9 + p[1] * 7 + r) * 0.012 : 0;
      sp.push(p[0], r === rows.length - 1 ? -depth : Math.max(-depth, y - d + wave), p[1]);
      c.set(colour).multiplyScalar(r > 1 ? tint : 1);
      sc.push(c.r, c.g, c.b);
      if (k && r) {
        const n = rows.length, a = (k - 1) * n + r - 1, b = k * n + r - 1;
        if (area > 0) si.push(a, b, a + 1, b, b + 1, a + 1);
        else si.push(a, a + 1, b, b, a + 1, b + 1);
      }
    });
  }
  const sides = new THREE.BufferGeometry();
  sides.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  sides.setAttribute("color", new THREE.Float32BufferAttribute(sc, 3));
  sides.setIndex(si);
  sides.computeVertexNormals();
  return { top, sides };
}

export function baseGeometry(y: number, thick: number) {
  // Rounded off a little more than the data, like a moulded stand
  let ring = pairs(base);
  ring = ring.filter((p, i) => !i || len(p, ring[i - 1]) > 0.03);
  for (let n = 0; n < 2; n++) ring = ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length]; return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]] as P2[]; });
  const shape = new THREE.Shape(ring.map((p) => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }).rotateX(Math.PI / 2).translate(0, y, 0);
}

// ---------- Roads and river ----------
export function smooth(line: P2[], times: number): P2[] {
  let l = line;
  for (let n = 0; n < times; n++) {
    const out: P2[] = [l[0]];
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      if (i > 1) out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      if (i < l.length - 1) out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(l[l.length - 1]);
    l = out;
  }
  return l;
}
/** Evenly spaced points along a line. */
export function resample(line: P2[], step: number): P2[] {
  const out: P2[] = [line[0]];
  let need = step;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], d = len(a, b);
    let at = need;
    for (; at < d; at += step) out.push([a[0] + ((b[0] - a[0]) * at) / d, a[1] + ((b[1] - a[1]) * at) / d]);
    need = at - d;
  }
  out.push(line[line.length - 1]);
  return out;
}

function ribbons(lines: P2[][], width: (i: number, n: number) => number, lift: number, soften = 0) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const raw of lines) {
    let l = resample(smooth(raw, 2), 0.022);
    for (let n = 0; n < soften; n++) l = l.map((p, i) => (i && i < l.length - 1 ? [(l[i - 1][0] + p[0] * 2 + l[i + 1][0]) / 4, (l[i - 1][1] + p[1] * 2 + l[i + 1][1]) / 4] : p));
    let run = 0;
    l.forEach((p, i) => {
      const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = len(a, b) || 1, w = width(i, l.length) / 2, nx = (-(b[1] - a[1]) / d) * w, nz = ((b[0] - a[0]) / d) * w;
      run += i ? len(l[i - 1], p) : 0;
      const y = Math.max(height(...p), height(p[0] + nx, p[1] + nz), height(p[0] - nx, p[1] - nz)) + lift;
      for (const s of [-1, 0, 1]) { pos.push(p[0] + nx * s, y - (s ? 0.002 : 0), p[1] + nz * s); nor.push(0, 1, 0); uv.push(s, run); }
      const k = pos.length / 3 - 6;
      if (i) for (const o of [0, 1]) idx.push(k + o, k + o + 1, k + o + 3, k + o + 1, k + o + 4, k + o + 3);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
export const riverLine = pairs(river);
export const roadGeometry = (main: boolean) => ribbons(roadList.filter((r) => r.main === main).map((r) => r.line), () => (main ? 0.042 : 0.026), main ? 0.014 : 0.011);
export const riverGeometry = () => ribbons([riverLine], (i, n) => 0.036 + (i / n) * 0.03, 0.008, 7);

// ---------- Trees and towns ----------
const nearRoad = (() => {
  // Points along roads and river in coarse buckets, for keeping trees and houses clear
  const cells = new Map<string, P2[]>(), S = 0.2, key = (x: number, z: number) => `${Math.floor(x / S)},${Math.floor(z / S)}`;
  for (const l of [...roadList.map((r) => r.line), riverLine]) for (const p of resample(smooth(l, 1), 0.03)) {
    const k = key(...p);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k)!.push(p);
  }
  return (x: number, z: number) => {
    let d = 1;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of cells.get(key(x + i * S, z + j * S)) ?? []) d = Math.min(d, len(p, [x, z]));
    return d;
  };
})();

export function trees(count: number) {
  const round = new THREE.IcosahedronGeometry(0.036, 1).scale(1, 1.05, 1).translate(0, 0.045, 0), pine = new THREE.ConeGeometry(0.028, 0.095, 7).translate(0, 0.055, 0);
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const rnd = random(11), put: { x: number; z: number; s: number; pine: boolean }[] = [];
  const spots = towns.map((t) => [t.at[0] / 1000, t.at[1] / 1000, t.rank === 1 ? 0.3 : 0.2]);
  for (let tries = 0; put.length < count && tries < count * 40; tries++) {
    // Woods: a centre, then a handful around it
    const cx = grid.x + rnd() * grid.w * grid.step, cz = grid.z + rnd() * grid.h * grid.step;
    if (!inCounty(cx, cz)) continue;
    const high = height(cx, cz) / RISE + 35;
    if (high > 390 || (high < 130 && rnd() < 0.55)) continue;
    const wood = 2 + Math.floor(rnd() * (high > 170 ? 11 : 4)), conifers = high > 200 && rnd() < 0.6;
    for (let n = 0; n < wood; n++) {
      const a = rnd() * 6.3, r = Math.sqrt(rnd()) * 0.045 * Math.sqrt(wood), x = cx + Math.cos(a) * r * 1.5, z = cz + Math.sin(a) * r;
      if (nearRoad(x, z) < 0.06 || !inCounty(x, z) || !inCounty(x + 0.04, z) || !inCounty(x - 0.04, z) || !inCounty(x, z + 0.04) || spots.some((t) => len([t[0], t[1]], [x, z]) < t[2])) continue;
      put.push({ x, z, s: 0.65 + rnd() * 0.6, pine: conifers && rnd() < 0.85 });
    }
  }
  const m = new THREE.Matrix4(), c = new THREE.Color();
  return [false, true].map((p) => {
    const list = put.filter((t) => t.pine === p), mesh = new THREE.InstancedMesh(p ? pine : round, material, list.length);
    list.forEach((t, i) => {
      mesh.setMatrixAt(i, m.makeScale(t.s, t.s * (0.9 + rnd() * 0.3), t.s).setPosition(t.x, height(t.x, t.z) - 0.004, t.z));
      mesh.setColorAt(i, p ? c.setHSL(0.36 + rnd() * 0.04, 0.4, 0.17 + rnd() * 0.06) : c.setHSL(0.25 + rnd() * 0.07, 0.5, 0.24 + rnd() * 0.1));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
}

/** Little houses for each town, with a landmark or two. Each town is its own mesh, so it can hop. */
export function townMeshes(material: THREE.Material) {
  const rnd = random(23), walls = ["#a8553d", "#b86a4c", "#e8dcc4", "#f3ead8", "#93462f", "#d8c3a0"], roofs = ["#5a5f68", "#4b5058", "#8c4632", "#6b5146"];
  return towns.map((t) => {
    const b = new Bins(), cx = t.at[0] / 1000, cz = t.at[1] / 1000, big = t.name === "Shrewsbury", y0 = height(cx, cz), placed: P2[] = [];
    const reach = big ? 0.24 : t.name === "Telford" ? 0.27 : t.rank === 1 ? 0.17 : 0.13, count = big ? 34 : t.name === "Telford" ? 30 : t.rank === 1 ? 15 : t.rank === 2 ? 11 : 7;
    const free = (x: number, z: number, gap: number) => nearRoad(x, z) > 0.042 && inCounty(x, z) && placed.every((p) => len(p, [x, z]) > gap);
    const house = (x: number, z: number, w: number, d: number, h: number, turn: number) => {
      const y = height(x, z) - y0 - 0.01, m = new THREE.Matrix4().makeRotationY(turn).setPosition(x - cx, y, z - cz);
      b.add("t", new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), { color: walls[Math.floor(rnd() * walls.length)], matrix: m });
      const s = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.004, 0), new THREE.Vector2(d / 2 + 0.004, 0), new THREE.Vector2(0, d * 0.55)]);
      b.add("t", new THREE.ExtrudeGeometry(s, { depth: w + 0.008, bevelEnabled: false }).translate(0, 0, -w / 2 - 0.004).rotateY(Math.PI / 2).translate(0, h, 0), { color: roofs[Math.floor(rnd() * roofs.length)], matrix: m });
    };
    const block = (x: number, z: number, w: number, d: number, h: number, color: string) => b.add("t", new THREE.BoxGeometry(w, h, d).translate(x - cx, height(x, z) - y0 - 0.01 + h / 2, z - cz), { color });
    const spire = (x: number, z: number, h: number, stone = "#c9b08c") => {
      placed.push([x, z]);
      block(x, z, 0.034, 0.034, h, stone);
      b.add("t", new THREE.ConeGeometry(0.022, h * 1.1, 4).rotateY(Math.PI / 4).translate(x - cx, height(x, z) - y0 - 0.01 + h * 1.55, z - cz), { color: "#6f7680" });
      block(x + 0.045, z, 0.07, 0.036, h * 0.45, stone);
    };
    const find = (r: number): P2 => {
      for (let n = 0; n < 60; n++) { const a = rnd() * 6.3, d = Math.sqrt(rnd()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (free(x, z, 0.06)) return [x, z]; }
      return [cx, cz];
    };
    if (big) { spire(cx - 0.02, cz - 0.045, 0.1); spire(...find(0.12), 0.085, "#b98f72"); }
    else if (t.name === "Ludlow") {
      const [x, z] = find(0.08);
      placed.push([x, z]);
      block(x, z, 0.055, 0.055, 0.12, "#b9a78a");
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) block(x + i * 0.021, z + j * 0.021, 0.014, 0.014, 0.14, "#a89678");
      block(x + 0.06, z, 0.07, 0.014, 0.06, "#b9a78a");
    } else if (t.name !== "Telford") spire(...find(0.06), 0.07);
    for (let n = 0, tries = 0; n < count && tries < 600; tries++) {
      const a = rnd() * 6.3, d = Math.sqrt(rnd()) * reach, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!free(x, z, 0.048)) continue;
      placed.push([x, z]);
      n++;
      if (t.name === "Telford" && rnd() < 0.35) block(x, z, 0.04 + rnd() * 0.03, 0.04, 0.05 + rnd() * 0.07, ["#cfd9df", "#b9c8d2", "#e4e7e6"][n % 3]);
      else house(x, z, 0.04 + rnd() * 0.022, 0.032, 0.026 + rnd() * 0.012, Math.round(rnd() * 3) * 0.78);
    }
    if (t.name === "Ironbridge") {
      // The Iron Bridge, over the Severn
      const k = riverLine.reduce((m, p, i) => (len(p, [cx, cz]) < len(riverLine[m], [cx, cz]) ? i : m), 1), p = riverLine[k], q = riverLine[k - 1], turn = -Math.atan2(p[1] - q[1], p[0] - q[0]) + Math.PI / 2;
      const m = new THREE.Matrix4().makeRotationY(turn).setPosition(p[0] - cx, height(...p) - y0, p[1] - cz), iron = "#8a4b42";
      for (const s of [-0.016, 0.016]) b.add("t", new THREE.TorusGeometry(0.058, 0.0055, 6, 18, Math.PI).translate(0, 0, s), { color: iron, matrix: m });
      b.add("t", new THREE.BoxGeometry(0.19, 0.008, 0.036).translate(0, 0.066, 0), { color: iron, matrix: m });
      for (const s of [-0.085, 0.085]) b.add("t", new THREE.BoxGeometry(0.028, 0.07, 0.036).translate(s, 0.03, 0), { color: "#c3ab86", matrix: m });
    }
    const mesh = new THREE.Mesh(b.merge().get("t")!, material);
    mesh.position.set(cx, y0, cz);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
}

/** The transmitter on top of the Wrekin. */
export function mast() {
  // Find the true top of the drawn hill
  let [x, z] = [peaks.wrekin[0] / 1000, peaks.wrekin[1] / 1000];
  for (let n = 0; n < 40; n++) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (height(x + i * 0.01, z + j * 0.01) > height(x, z)) { x += i * 0.01; z += j * 0.01; }
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.009, 0.2, 6).translate(0, 0.1, 0), new THREE.MeshStandardMaterial({ color: "#d9483b", roughness: 0.6 }));
  m.position.set(x, height(x, z), z);
  m.castShadow = true;
  return m;
}
