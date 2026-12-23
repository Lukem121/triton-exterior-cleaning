import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Bins } from "./geometry";
import { canvas, loadImage, texture } from "./textures";

type V3 = [number, number, number];
/** left/right are the worker's own. He faces +z, so his right is -x. */
export const BONES = ["pelvis", "chest", "head", "thighL", "shinL", "footL", "thighR", "shinR", "footR", "armL", "foreL", "handL", "curlL", "tipsL", "thumbL", "armR", "foreR", "handR", "curlR", "tipsR", "thumbR"] as const;
export type BoneName = (typeof BONES)[number];
export type Bones = Record<BoneName, THREE.Bone>;

/** Joint positions, standing with arms held a little away from the body. */
export const J = { pelvis: 0.9, chest: 1.02, head: 1.43, hipX: 0.092, knee: 0.49, ankle: 0.09, shoulderX: 0.18, shoulderY: 1.325, upper: 0.262, fore: 0.25, spread: 0.26 };
export const THIGH = J.pelvis - J.knee, SHIN = J.knee - J.ankle;

const SKIN = "#e0a683", TEE = "#1b1f24", TROUSER = "#2b3138", GLOVE = "#15181b", BOOT = "#1a1c1e", SOLE = "#4b4f52", CAP = "#1470bd", HAIR = "#4a3122";

type Ring = { p: V3; a: number; b: number; k?: number };

/** Smooth skin over elliptical rings. `axis` is the direction the rings are stacked along. */
function loft(rings: Ring[], axis: "y" | "z", seg = 18) {
  const pos: number[] = [], idx: number[] = [];
  // Close both ends
  const first = rings[0], last = rings[rings.length - 1];
  rings = [{ ...first, a: 1e-4, b: 1e-4 }, ...rings, { ...last, a: 1e-4, b: 1e-4 }];
  rings.forEach((r, i) => {
    for (let j = 0; j < seg; j++) {
      const t = (j / seg) * Math.PI * 2, e = r.k ?? 1; // k < 1 squares the section off
      const c = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** e * r.a, s = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** e * r.b;
      if (axis === "y") pos.push(r.p[0] + c, r.p[1], r.p[2] + s);
      else pos.push(r.p[0] + c, r.p[1] + s, r.p[2]);
      if (i) {
        const a = (i - 1) * seg + j, b = (i - 1) * seg + ((j + 1) % seg), d = a + seg, f = b + seg;
        idx.push(a, d, b, b, d, f);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // Wind outwards whichever way the rings were listed
  const up = axis === "y" ? last.p[1] > first.p[1] : last.p[2] < first.p[2];
  if (!up) for (let i = 0; i < idx.length; i += 3) g.index!.setXYZ(i, idx[i], idx[i + 2], idx[i + 1]);
  g.computeVertexNormals();
  return g;
}

const ball = (c: V3, r: V3, w = 16, h = 12) => new THREE.SphereGeometry(1, w, h).scale(...r).translate(...c);

const TORSO: Ring[] = [
  { p: [0, 0.862, 0.006], a: 0.15, b: 0.105 }, { p: [0, 0.858, 0.006], a: 0.176, b: 0.13 }, { p: [0, 0.875, 0.008], a: 0.181, b: 0.136 }, { p: [0, 0.96, 0.014], a: 0.175, b: 0.135 },
  { p: [0, 1.06, 0.014], a: 0.172, b: 0.131 }, { p: [0, 1.16, 0.01], a: 0.18, b: 0.129 }, { p: [0, 1.25, 0.004], a: 0.192, b: 0.125 }, { p: [0, 1.31, -0.002], a: 0.198, b: 0.115 },
  { p: [0, 1.35, -0.006], a: 0.182, b: 0.1 }, { p: [0, 1.378, -0.008], a: 0.145, b: 0.088 }, { p: [0, 1.398, -0.006], a: 0.102, b: 0.078 }, { p: [0, 1.411, -0.004], a: 0.077, b: 0.07 }, { p: [0, 1.419, -0.002], a: 0.069, b: 0.066 }, { p: [0, 1.412, -0.002], a: 0.058, b: 0.056 },
];
const torsoZ = (x: number, y: number, side: 1 | -1) => {
  const i = Math.max(1, TORSO.findIndex((r, k) => k > 2 && r.p[1] >= y)), a = TORSO[i - 1], b = TORSO[i], t = (y - a.p[1]) / (b.p[1] - a.p[1]), m = THREE.MathUtils.lerp;
  return m(a.p[2], b.p[2], t) + side * m(a.b, b.b, t) * Math.sqrt(Math.max(0, 1 - (x / m(a.a, b.a, t)) ** 2));
};

/**
 * Where a sleeve meets the trunk, give both the same normal and fill the crease a little,
 * so the tee reads as one piece of cloth.
 */
function sew(g: THREE.BufferGeometry, sleeve: boolean) {
  const p = g.attributes.position, n = g.attributes.normal, m = THREE.MathUtils, v = new THREE.Vector3(), own = new THREE.Vector3(), other = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (v.y < 1.08) continue;
    own.fromBufferAttribute(n, i);
    let gap: number;
    if (sleeve) {
      const k = m.clamp(TORSO.findIndex((r, j) => j > 2 && r.p[1] >= v.y), 3, 12), a = TORSO[k - 1], b = TORSO[k], t = m.clamp((v.y - a.p[1]) / (b.p[1] - a.p[1]), 0, 1);
      const rx = m.lerp(a.a, b.a, t), rz = m.lerp(a.b, b.b, t), z = v.z - m.lerp(a.p[2], b.p[2], t), f = Math.hypot(v.x / rx, z / rz);
      gap = (f - 1) * 0.12;
      other.set(v.x / rx ** 2, (-f * (b.a - a.a)) / (b.p[1] - a.p[1]) / rx, z / rz ** 2);
    } else {
      const s = Math.sign(v.x) || 1, down = m.clamp((J.shoulderY - v.y) / Math.cos(J.spread), 0, 0.17);
      c.set(s * (J.shoulderX + Math.sin(J.spread) * down), J.shoulderY - Math.cos(J.spread) * down, 0);
      other.copy(v).sub(c);
      gap = other.length() - 0.066;
    }
    const w = Math.exp(-Math.abs(gap) / 0.022);
    own.addScaledVector(other.normalize(), w).normalize();
    n.setXYZ(i, own.x, own.y, own.z);
    p.setXYZ(i, v.x + own.x * w * 0.007, v.y + own.y * w * 0.007, v.z + own.z * w * 0.007);
  }
  return g;
}

const HEAD: V3 = [0, 1.6, 0.012];
/** Point on the face, pushed out by `lift`. Slim jaw, full cheeks. */
const shape = (d: THREE.Vector3, lift = 0) => {
  const low = Math.max(0, -d.y);
  return new THREE.Vector3(
    HEAD[0] + d.x * (0.147 + lift) * (1 - 0.13 * low ** 1.7),
    HEAD[1] + d.y * (0.17 + lift),
    HEAD[2] + d.z * (0.15 + lift) * (1 - (d.z > 0 ? 0.03 : 0.12) * low),
  );
};
const face = (x: number, y: number, lift = 0) => {
  const d = new THREE.Vector3(x / 0.147, (y - HEAD[1]) / 0.17, 0);
  d.z = Math.sqrt(Math.max(0.01, 1 - d.x * d.x - d.y * d.y));
  return shape(d.normalize(), lift);
};

function headParts() {
  const out: [THREE.BufferGeometry, string][] = [];
  const v = new THREE.Vector3();
  const skull = new THREE.SphereGeometry(1, 26, 18), p = skull.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = shape(v.fromBufferAttribute(p, i).normalize()); p.setXYZ(i, q.x, q.y, q.z); }
  skull.computeVertexNormals();
  out.push([skull, SKIN]);
  // Short hair: a shell round the sides and back, stopping at the temples
  const hair = new THREE.SphereGeometry(1, 26, 10, Math.PI * 0.95, Math.PI * 1.1, Math.PI * 0.3, Math.PI * 0.36), hp = hair.attributes.position;
  for (let i = 0; i < hp.count; i++) { const q = shape(v.fromBufferAttribute(hp, i).normalize(), 0.008); hp.setXYZ(i, q.x, q.y, q.z); }
  hair.computeVertexNormals();
  out.push([hair, HAIR]);
  for (const s of [1, -1]) {
    out.push([ball([s * 0.147, 1.588, 0.006], [0.017, 0.034, 0.024], 12, 10), SKIN], [ball([s * 0.157, 1.588, 0.012], [0.009, 0.02, 0.013], 8, 8), "#c98a69"]);
    const e = face(s * 0.05, 1.606, -0.003);
    out.push([ball([e.x, e.y, e.z], [0.0165, 0.0215, 0.009], 14, 10), "#1d1a1a"]);
    out.push([ball([e.x + 0.005, e.y + 0.008, e.z + 0.0078], [0.0048, 0.0055, 0.003], 8, 6), "#ffffff"]);
    // Relaxed brows, cheeks
    const brow = new THREE.CatmullRomCurve3([face(s * 0.03, 1.644, 0.002), face(s * 0.052, 1.65, 0.003), face(s * 0.076, 1.641, 0.002)]);
    out.push([new THREE.TubeGeometry(brow, 8, 0.0068, 6), HAIR]);
    const c = face(s * 0.08, 1.56, -0.0055);
    out.push([ball([c.x, c.y, c.z], [0.024, 0.016, 0.0068], 14, 10), "#e59a7c"]);
  }
  const n = face(0, 1.578);
  out.push([ball([0, n.y, n.z + 0.006], [0.021, 0.02, 0.023], 14, 10), "#dc9b78"]);
  const smile = new THREE.CatmullRomCurve3([-1, -0.6, 0, 0.6, 1].map((u) => face(u * 0.047, 1.523 + 0.02 * u * u, 0.0005)));
  out.push([new THREE.TubeGeometry(smile, 16, 0.0056, 6), "#8c3f36"]);
  for (const s of [1, -1]) { const q = face(s * 0.047, 1.543, 0.0005); out.push([ball([q.x, q.y, q.z], [0.0065, 0.0065, 0.0055], 8, 6), "#8c3f36"]); }
  // Cap: crown, band, button and a curved peak
  out.push([new THREE.SphereGeometry(1, 26, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.16, 0.14, 0.168).rotateX(-0.16).translate(0, 1.664, 0.002), CAP]);
  out.push([new THREE.CylinderGeometry(0.1585, 0.1575, 0.022, 28, 1, true).scale(1.022, 1, 1.075).rotateX(-0.16).translate(0, 1.658, 0.002), "#0f5a9b"]);
  out.push([ball([0, 1.803, -0.021], [0.013, 0.008, 0.013], 10, 6), "#0f5a9b"]);
  const peak = new THREE.BufferGeometry(), pos: number[] = [], idx: number[] = [], U = 16, V = 5;
  for (const [top, dy] of [[1, 0.005], [0, -0.005]]) for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
    const u = Math.sin((i / U - 0.5) * Math.PI), w = j / V, ang = u * 1.12, r = 1 + w * 0.62 * Math.max(0, 1 - u * u) ** 0.62;
    pos.push(Math.sin(ang) * 0.154 * (1 + (r - 1) * 0.35), 1.689 + dy * (1 - w * 0.4) - 0.004 * w - 0.036 * u * u - 0.012 * w * w, 0.006 + Math.cos(ang) * 0.16 * r);
    if (i < U && j < V) {
      const a = (top ? 0 : (U + 1) * (V + 1)) + i * (V + 1) + j, b = a + V + 1;
      if (top) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  peak.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  peak.setIndex(idx);
  peak.computeVertexNormals();
  out.push([peak, "#1064ab"]);
  return out;
}

/** The logo for dark cloth: navy becomes white, the blue stays. */
function badge(logo: HTMLImageElement | null) {
  const [c, g] = canvas(256, 200);
  if (logo) {
    g.drawImage(logo, 4, 4, 248, 192);
    const d = g.getImageData(0, 0, 256, 200), p = d.data;
    for (let i = 0; i < p.length; i += 4) if (p[i] + p[i + 1] + p[i + 2] < 330) p[i] = p[i + 1] = p[i + 2] = 255;
    g.putImageData(d, 0, 0);
  }
  return texture(c);
}

type Weights = (p: THREE.Vector3) => [BoneName, number][];
const smooth = THREE.MathUtils.smoothstep;

export async function buildWorker() {
  // ---------- Skeleton ----------
  const bones = Object.fromEntries(BONES.map((n) => [n, new THREE.Bone()])) as Bones;
  const put = (n: BoneName, parent: BoneName | null, x: number, y: number, z = 0) => { bones[n].position.set(x, y, z); if (parent) bones[parent].add(bones[n]); };
  put("pelvis", null, 0, J.pelvis);
  put("chest", "pelvis", 0, J.chest - J.pelvis);
  put("head", "chest", 0, J.head - J.chest);
  for (const [k, s] of [["L", 1], ["R", -1]] as const) {
    put(`thigh${k}`, "pelvis", s * J.hipX, 0);
    put(`shin${k}`, `thigh${k}`, 0, -THIGH);
    put(`foot${k}`, `shin${k}`, 0, -SHIN);
    put(`arm${k}`, "chest", s * J.shoulderX, J.shoulderY - J.chest);
    bones[`arm${k}`].rotation.z = s * J.spread;
    put(`fore${k}`, `arm${k}`, 0, -J.upper);
    put(`hand${k}`, `fore${k}`, 0, -J.fore);
    put(`curl${k}`, `hand${k}`, 0, -0.08);
    put(`tips${k}`, `curl${k}`, 0, -0.04);
    put(`thumb${k}`, `hand${k}`, s * 0.036, -0.028, 0.006);
  }
  const root = new THREE.Group();
  root.add(bones.pelvis);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(BONES.map((n) => bones[n]));

  // ---------- Body ----------
  const list: THREE.BufferGeometry[] = [], v = new THREE.Vector3();
  const add = (g: THREE.BufferGeometry, color: string, weights: BoneName | Weights, to = list) => {
    const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), col = new Float32Array(n * 3), c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const w = typeof weights === "string" ? [[weights, 1] as [BoneName, number]] : weights(v.fromBufferAttribute(g.attributes.position, i));
      w.forEach(([b, x], k) => { si[i * 4 + k] = BONES.indexOf(b); sw[i * 4 + k] = x; });
      c.toArray(col, i * 3);
    }
    if (to === list) g.deleteAttribute("uv");
    g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    to.push(g);
  };
  const trunk: Weights = (p) => { const t = smooth(p.y, 0.92, 1.12); return [["pelvis", 1 - t], ["chest", t]]; };
  add(sew(loft(TORSO, "y", 30), false), TEE, trunk);
  add(new THREE.TorusGeometry(0.066, 0.009, 7, 24).rotateX(Math.PI / 2).scale(1.03, 1, 1).translate(0, 1.417, -0.002), "#2a3037", "chest");
  add(loft([{ p: [0, 1.36, -0.004], a: 0.056, b: 0.056 }, { p: [0, 1.41, 0], a: 0.053, b: 0.053 }, { p: [0, 1.5, 0.008], a: 0.055, b: 0.056 }], "y", 16), SKIN, (p) => { const t = smooth(p.y, 1.39, 1.47); return [["chest", 1 - t], ["head", t]]; });
  for (const [g, c] of headParts()) add(g, c, "head");
  add(loft([{ p: [0, 0.79, 0], a: 0.05, b: 0.06 }, { p: [0, 0.81, 0], a: 0.115, b: 0.095 }, { p: [0, 0.86, 0.002], a: 0.155, b: 0.112 }, { p: [0, 0.93, 0.004], a: 0.153, b: 0.112 }], "y", 22), TROUSER, "pelvis");

  for (const [k, s] of [["L", 1], ["R", -1]] as const) {
    const x = s * J.hipX, leg: Weights = (p) => {
      const hip = smooth(p.y, 0.8, 0.94), knee = smooth(p.y, J.knee - 0.07, J.knee + 0.07);
      return [["pelvis", hip * 0.6], [`thigh${k}`, (1 - hip * 0.6) * knee], [`shin${k}`, (1 - hip * 0.6) * (1 - knee)]];
    };
    add(loft([[0.925, 0.06, 0.085], [0.88, 0.08, 0.105], [0.8, 0.086, 0.1], [0.7, 0.084, 0.09], [0.6, 0.077, 0.082], [0.53, 0.073, 0.078], [0.48, 0.071, 0.077], [0.43, 0.069, 0.076], [0.35, 0.068, 0.076], [0.25, 0.068, 0.076], [0.17, 0.07, 0.079], [0.115, 0.074, 0.084], [0.098, 0.073, 0.083], [0.1, 0.06, 0.07]]
      .map(([y, a, b]) => ({ p: [x, y, y < 0.5 ? -0.004 : 0], a, b })), "y", 16), TROUSER, leg);
    // Thigh pocket
    add(loft([[0.71, 0.004, 0.03], [0.705, 0.014, 0.042], [0.62, 0.014, 0.042], [0.6, 0.012, 0.04], [0.595, 0.003, 0.03]].map(([y, a, b]) => ({ p: [x + s * 0.079, y, 0.004], a, b, k: 0.6 })), "y", 12), "#242a30", `thigh${k}`);
    // Boot
    const foot: BoneName = `foot${k}`;
    add(loft([[-0.088, 0.062, 0.018, 0.03], [-0.076, 0.062, 0.042, 0.045], [-0.03, 0.066, 0.052, 0.054], [0.03, 0.062, 0.054, 0.052], [0.08, 0.052, 0.057, 0.043], [0.125, 0.046, 0.055, 0.037], [0.155, 0.042, 0.043, 0.03], [0.17, 0.039, 0.018, 0.016]]
      .map(([z, y, a, b]) => ({ p: [x + s * 0.004, y, z], a, b })), "z", 16), BOOT, foot);
    add(loft([[-0.094, 0.02, 0.012], [-0.082, 0.046, 0.0145], [-0.03, 0.055, 0.0145], [0.03, 0.057, 0.0145], [0.08, 0.061, 0.0145], [0.13, 0.057, 0.0145], [0.163, 0.042, 0.0145], [0.178, 0.014, 0.012]]
      .map(([z, a, b]) => ({ p: [x + s * 0.004, 0.0145, z], a, b, k: 0.7 })), "z", 16), SOLE, foot);

    // Arm, built hanging then swung out to the rest pose
    const shoulder = new THREE.Matrix4().makeRotationZ(s * J.spread).setPosition(s * J.shoulderX, J.shoulderY, 0), inv = shoulder.clone().invert(), q = new THREE.Vector3();
    const E = -J.upper, H = E - J.fore;
    const arm: Weights = (p) => {
      const y = q.copy(p).applyMatrix4(inv).y, c = smooth(y, -0.05, 0.05) * 0.75, e = smooth(y, E - 0.05, E + 0.05), h = smooth(y, H - 0.012, H + 0.03);
      return [["chest", c], [`arm${k}`, (1 - c) * e], [`fore${k}`, (1 - c) * (1 - e) * h], [`hand${k}`, (1 - c) * (1 - e) * (1 - h)]];
    };
    const limb = (rows: number[][], color: string, seg = 14) => {
      const g = loft(rows.map(([y, a, b]) => ({ p: [0, y, 0], a, b: b ?? a })), "y", seg).applyMatrix4(shoulder);
      add(color === TEE ? sew(g, true) : g, color, arm);
    };
    limb([[0.04, 0.012, 0.02], [0.034, 0.03, 0.05], [0.014, 0.05, 0.067], [-0.02, 0.061, 0.073], [-0.08, 0.066, 0.071], [-0.15, 0.067, 0.066], [-0.172, 0.068, 0.067], [-0.175, 0.062, 0.061], [-0.165, 0.05, 0.05]], TEE, 18);
    limb([[-0.13, 0.05], [-0.2, 0.047], [E + 0.03, 0.044], [E, 0.043], [E - 0.04, 0.045], [E - 0.1, 0.044], [E - 0.17, 0.037], [H + 0.02, 0.032], [H - 0.01, 0.031]], SKIN);
    limb([[H + 0.045, 0.034], [H + 0.043, 0.041], [H + 0.028, 0.042], [H + 0.01, 0.038], [H - 0.005, 0.039, 0.031], [H - 0.03, 0.047, 0.029], [H - 0.06, 0.051, 0.027], [H - 0.085, 0.048, 0.023], [H - 0.096, 0.034, 0.012]], GLOVE);
    const wrist = shoulder.clone().multiply(new THREE.Matrix4().makeTranslation(0, H, 0));
    const pill = (r: number, l: number, y: number, x0: number, m = new THREE.Matrix4()) => new THREE.CapsuleGeometry(r, l, 2, 7).translate(0, -l / 2, 0).applyMatrix4(m).translate(x0, y, 0).applyMatrix4(wrist);
    [-0.036, -0.0125, 0.0115, 0.035].forEach((fx, i) => {
      const l = 0.038 - Math.abs(i - 1.5) * 0.003;
      add(pill(0.0145, l, -0.08, fx), GLOVE, `curl${k}`);
      add(pill(0.0138, l * 0.8, -0.12, fx), GLOVE, `tips${k}`);
    });
    add(pill(0.0165, 0.052, -0.028, s * 0.036, new THREE.Matrix4().makeRotationZ(s * 0.75)).translate(0, 0, 0.004), GLOVE, `thumb${k}`);
  }
  const body = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  list.forEach((g) => g.dispose());

  // ---------- Logo on chest, back and cap ----------
  const badges: THREE.BufferGeometry[] = [];
  const patch = (cx: number, cy: number, w: number, side: 1 | -1, bone: BoneName | Weights, at: (x: number, y: number) => THREE.Vector3) => {
    const g = new THREE.PlaneGeometry(w, w * 0.78, 10, 8), p = g.attributes.position;
    if (side < 0) g.rotateY(Math.PI);
    for (let i = 0; i < p.count; i++) { const q = at(cx + p.getX(i), cy + p.getY(i)); p.setXYZ(i, q.x, q.y, q.z); }
    g.computeVertexNormals();
    add(g, "#ffffff", bone, badges);
  };
  patch(0.068, 1.25, 0.07, 1, trunk, (x, y) => new THREE.Vector3(x, y, torsoZ(x, y, 1) + 0.004));
  patch(0, 1.2, 0.2, -1, trunk, (x, y) => new THREE.Vector3(x, y, torsoZ(x, y, -1) - 0.004));
  patch(0, 1.742, 0.08, 1, "head", (x, y) => {
    // Onto the crown, which is tipped back a touch: solve for z on the turned ellipsoid
    const c = Math.cos(0.16), n = Math.sin(0.16), dy = y - 1.664, A = (n / 0.14) ** 2 + (c / 0.168) ** 2;
    const B = 2 * dy * n * c * (1 / 0.168 ** 2 - 1 / 0.14 ** 2), C = (x / 0.16) ** 2 + ((dy * c) / 0.14) ** 2 + ((dy * n) / 0.168) ** 2 - 1;
    return new THREE.Vector3(x, y, 0.002 + (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A) + 0.003);
  });
  const badgeGeometry = mergeGeometries(badges)!;
  badges.forEach((g) => g.dispose());

  const skin = new THREE.SkinnedMesh(body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 }));
  const print = new THREE.SkinnedMesh(badgeGeometry, new THREE.MeshStandardMaterial({ map: badge(await loadImage("/logo.webp")), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
  for (const m of [skin, print]) {
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    m.receiveShadow = true;
    root.add(m);
  }
  skin.castShadow = true;
  return { root, bones, skeleton };
}

// ---------- Kit ----------
const vertexMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
const solid = (b: Bins) => {
  const m = new THREE.Mesh([...b.merge().values()][0], vertexMaterial());
  m.castShadow = m.receiveShadow = true;
  return m;
};
export const LANCE = { left: 0.4, tip: 1.12, tail: 0.1 }, POLE = { left: 0.42, tail: 0.72, short: 0.75 };

/** Trigger gun and lance. The right hand is at the origin; the nozzle is along +z. */
export function buildLance() {
  const b = new Bins(), k = "k", black = "#22272c";
  const rod = (z0: number, z1: number, r: number, color: string) => b.add(k, new THREE.CylinderGeometry(r, r, z1 - z0, 12).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2), { color });
  rod(-LANCE.tail, 0.14, 0.021, black);
  b.add(k, new THREE.CapsuleGeometry(0.03, 0.12, 4, 12).rotateX(Math.PI / 2).scale(0.9, 1.25, 1).translate(0, 0.004, 0.17), { color: "#1470bd" });
  rod(0.2, 0.3, 0.017, "#c4ccd2");
  rod(0.3, 0.52, 0.023, black);
  rod(0.52, 1.05, 0.0125, "#d5dbdf");
  rod(1.03, LANCE.tip, 0.021, "#f1c92f");
  b.add(k, new THREE.TorusGeometry(0.036, 0.006, 6, 14, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI).translate(0, -0.012, 0.09), { color: black });
  return solid(b);
}

/** Red telescopic reach pole from the photos: outer tube, sliding inner tube, brush head. */
export function buildPole() {
  const group = new THREE.Group(), b = new Bins(), k = "k";
  const rod = (z0: number, z1: number, r: number, color: string) => b.add(k, new THREE.CylinderGeometry(r, r, z1 - z0, 12).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2), { color });
  rod(-POLE.tail, 0.62, 0.023, "#cf2027");
  rod(-0.1, 0.1, 0.0255, "#22272c"); rod(0.32, 0.52, 0.0255, "#22272c"); rod(0.58, 0.68, 0.031, "#22272c"); rod(-POLE.tail - 0.02, -POLE.tail + 0.03, 0.027, "#22272c");
  const outer = solid(b);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0185, 1, 12).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshStandardMaterial({ color: "#e0343a", roughness: 0.4 }));
  inner.position.z = 0.6;
  inner.castShadow = true;
  const h = new Bins();
  // Head faces +z with bristles forward, as in the fascia photo
  h.box(k, [-0.19, -0.035, -0.03], [0.19, 0.035, 0.012], { color: "#20252a" });
  for (let i = 0; i < 12; i++) for (const y of [-0.021, 0.021]) h.box(k, [-0.185 + i * 0.031, y - 0.012, 0.01], [-0.185 + i * 0.031 + 0.026, y + 0.012, 0.075], { color: i % 2 ? "#e2412f" : "#c93226" });
  h.add(k, new THREE.TorusGeometry(0.075, 0.007, 6, 16, Math.PI).translate(0, 0.02, -0.02), { color: "#c9d0d5" });
  h.add(k, new THREE.CylinderGeometry(0.026, 0.026, 0.08, 12).rotateX(Math.PI / 2).translate(0, 0, -0.05), { color: "#efb92c" });
  const head = solid(h);
  group.add(outer, inner, head);
  return { group, inner, head };
}

/** Trolley washer with hose reel; broom, bucket and pointing trowel on board. Pushed from behind, front is +z. */
export function buildWasher() {
  const b = new Bins(), k = "k", black = "#22272c", blue = "#1470bd", steel = "#c3cbd1", hose = "#f4d34a";
  const tube = (pts: V3[], r: number, color: string) => b.add(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.2), pts.length * 4, r, 6), { color });
  // Frame and push handle
  for (const s of [1, -1]) tube([[s * 0.2, 0.12, 0.27], [s * 0.2, 0.13, -0.12], [s * 0.2, 0.45, -0.2], [s * 0.2, 0.92, -0.33], [s * 0.17, 0.97, -0.35], [0, 0.97, -0.35]], 0.016, black);
  b.add(k, new THREE.CylinderGeometry(0.022, 0.022, 0.26, 10).rotateZ(Math.PI / 2).translate(0, 0.97, -0.35), { color: "#3a4147" });
  // Wheels
  for (const s of [1, -1]) {
    b.add(k, new THREE.TorusGeometry(0.115, 0.04, 8, 20).rotateY(Math.PI / 2).translate(s * 0.27, 0.155, -0.1), { color: "#1b1e20" });
    b.add(k, new THREE.CylinderGeometry(0.085, 0.085, 0.035, 18).rotateZ(Math.PI / 2).translate(s * 0.27, 0.155, -0.1), { color: steel });
    b.add(k, new THREE.CylinderGeometry(0.028, 0.028, 0.06, 12).rotateZ(Math.PI / 2).translate(s * 0.27, 0.155, -0.1), { color: blue });
  }
  b.add(k, new THREE.CylinderGeometry(0.03, 0.036, 0.12, 10).translate(0, 0.06, 0.24), { color: "#1b1e20" });
  // Motor, pump and tank
  b.box(k, [-0.19, 0.12, -0.14], [0.19, 0.145, 0.28], { color: black });
  b.add(k, new THREE.CapsuleGeometry(0.115, 0.13, 5, 16).rotateX(Math.PI / 2).scale(1.35, 1, 1).translate(0, 0.27, 0.08), { color: blue });
  b.add(k, new THREE.CylinderGeometry(0.085, 0.085, 0.05, 18).rotateX(Math.PI / 2).translate(0, 0.27, 0.27), { color: black });
  for (let i = 0; i < 4; i++) b.box(k, [-0.1 + i * 0.055, 0.386, 0.0], [-0.075 + i * 0.055, 0.396, 0.16], { color: "#0f5a9b" });
  b.add(k, new THREE.CylinderGeometry(0.036, 0.036, 0.02, 16).rotateX(Math.PI / 2 - 0.5).translate(0.13, 0.41, 0.17), { color: "#f5f7f8" });
  // Reel, side on, wound with the yellow hose
  for (const s of [1, -1]) b.add(k, new THREE.TorusGeometry(0.165, 0.011, 5, 22).rotateY(Math.PI / 2).translate(s * 0.115, 0.63, -0.09), { color: black });
  b.add(k, new THREE.CylinderGeometry(0.07, 0.07, 0.24, 14).rotateZ(Math.PI / 2).translate(0, 0.63, -0.09), { color: black });
  for (let i = 0; i < 6; i++) b.add(k, new THREE.TorusGeometry(i % 2 ? 0.127 : 0.12, 0.02, 5, 18).rotateY(Math.PI / 2).translate(-0.09 + i * 0.036, 0.63, -0.09), { color: i % 2 ? hose : "#e8c53d" });
  for (const s of [1, -1]) b.beam(k, [s * 0.14, 0.63, -0.09], [s * 0.2, 0.52, -0.215], 0.018, 0.018, { color: black });
  b.beam(k, [0.13, 0.63, -0.09], [0.2, 0.7, -0.02], 0.014, 0.014, { color: steel });
  // Broom from the sanding photo, standing in the frame
  b.beam(k, [-0.235, 0.12, 0.05], [-0.26, 1.42, -0.22], 0.024, 0.024, { color: "#f2cf2e" });
  b.box(k, [-0.285, 1.4, -0.38], [-0.24, 1.45, -0.06], { color: black });
  for (let i = 0; i < 9; i++) b.box(k, [-0.285, 1.45, -0.375 + i * 0.035], [-0.24, 1.53, -0.347 + i * 0.035], { color: "#f2cf2e" });
  // Bucket of jointing sand with the trowel in it
  b.add(k, new THREE.CylinderGeometry(0.11, 0.085, 0.2, 18, 1, true).translate(0.02, 0.1, 0.46), { color: "#2a3036" });
  b.add(k, new THREE.TorusGeometry(0.11, 0.008, 6, 20).rotateX(Math.PI / 2).translate(0.02, 0.2, 0.46), { color: "#3a4147" });
  b.add(k, new THREE.CylinderGeometry(0.1, 0.1, 0.01, 18).translate(0.02, 0.18, 0.46), { color: "#dccba2" });
  b.beam(k, [0.05, 0.17, 0.46], [0.09, 0.3, 0.42], 0.03, 0.006, { color: steel });
  b.beam(k, [0.09, 0.3, 0.42], [0.115, 0.39, 0.395], 0.026, 0.026, { color: "#a5713f" });
  return solid(b);
}
