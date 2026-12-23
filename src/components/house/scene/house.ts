import * as THREE from "three";
import type { ServiceId } from "@/lib/site";
import { Bins, gutterGeometry, wallFrame, wallGeometry } from "./geometry";
import { debris, grimy } from "./materials";
import type { Part } from "./parts";
import * as T from "./textures";

type V3 = [number, number, number];
type Rect = [number, number, number, number]; // x0, z0, x1, z1

/** The plot and everything built on it. Metres; the front door faces +z. */
export async function buildHouse(parts: Record<ServiceId, Part>) {
  const group = new THREE.Group(), b = new Bins(), rnd = T.random(11);
  const photo = await T.loadImage("/img/patio-repointing-480.webp");
  const pick = <X,>(a: X[]) => a[Math.floor(rnd() * a.length)];
  const col = (hex: string, vary: number) => new THREE.Color(hex).offsetHSL((rnd() - 0.5) * vary * 0.12, (rnd() - 0.5) * vary * 0.4, (rnd() - 0.5) * vary);

  // ---------- Walls ----------
  const EAVES = 4.7;
  const front = wallFrame(0, 0, 0.6, 0), wing = wallFrame(0, 0, 1.9, 0), right = wallFrame(2, 0, 0, Math.PI / 2), left = wallFrame(-4.2, 0, 0, -Math.PI / 2);
  const holesFront: [number, number, number, number][] = [[-0.85, 0.12, 0.05, 2.25], [0.55, 0.95, 1.65, 2.15], [-0.8, 3.0, 0, 4.1], [0.65, 3.0, 1.55, 4.1]];
  const holesWing: [number, number, number, number][] = [[-3.55, 0.85, -1.75, 2.15], [-3.3, 3.0, -2.0, 4.2]];
  const holesRight: [number, number, number, number][] = [[1.05, 3.45, 2.15, 4.5]]; // local x = -z
  b.add("brick", wallGeometry([[-1.1, 0], [2, 0], [2, EAVES], [-1.1, EAVES]], holesFront, 0.24), { matrix: front });
  b.add("brick", wallGeometry([[-0.6, 0], [4, 0], [4, EAVES], [1.7, EAVES + 1.95], [-0.6, EAVES]], holesRight, 0.24), { matrix: right });
  b.add("brick", wallGeometry([[-4, 0], [0.6, 0], [0.6, EAVES], [-1.7, EAVES + 1.95], [-4, EAVES]], [], 0.24), { matrix: left });
  b.box("brick", [-4.2, 0, -4], [2, EAVES, -3.76]);
  b.add("render", wallGeometry([[-4.2, 0.36], [-1.1, 0.36], [-1.1, EAVES], [-2.65, EAVES + 1.5], [-4.2, EAVES]], holesWing, 0.24), { matrix: wing });
  b.add("render", wallGeometry([[-1.9, 0.36], [-0.6, 0.36], [-0.6, EAVES], [-1.9, EAVES]], [], 0.24), { matrix: wallFrame(-1.1, 0, 0, Math.PI / 2) });
  b.add("render", wallGeometry([[0.6, 0.36], [1.9, 0.36], [1.9, EAVES], [0.6, EAVES]], [], 0.24), { matrix: left });
  // Brick plinth, stone string course
  b.box("brick", [-4.23, 0, 0.6], [-1.07, 0.36, 1.93]);
  b.box("stone", [-1.1, 2.62, 0.6], [2.03, 2.74, 0.63], { color: "#d9ccb2" });
  b.box("stone", [2, 2.62, -4], [2.03, 2.74, 0.63], { color: "#d9ccb2" });
  // Dark inside, so nothing shows through
  b.box("dark", [-4.1, 0.1, -3.7], [1.72, 4.6, 0.3], { color: "#1a2026" });
  b.box("dark", [-3.9, 0.1, 0.3], [-1.4, 4.6, 1.6], { color: "#1a2026" });

  // ---------- Windows ----------
  const window_ = (m: THREE.Matrix4, [x0, y0, x1, y1]: [number, number, number, number], lights: number, stone = true) => {
    const f = 0.075, zb = -0.17, zf = -0.08;
    const bar = (a: V3, c: V3) => b.box("frame", a, c, { matrix: m });
    bar([x0, y0, zb], [x1, y0 + f, zf]); bar([x0, y1 - f, zb], [x1, y1, zf]);
    bar([x0, y0, zb], [x0 + f, y1, zf]); bar([x1 - f, y0, zb], [x1, y1, zf]);
    const split = y1 - (y1 - y0) * 0.3;
    for (let i = 0; i < lights; i++) {
      const a = x0 + f + ((x1 - x0 - 2 * f) * i) / lights, c = x0 + f + ((x1 - x0 - 2 * f) * (i + 1)) / lights;
      if (i) bar([a - 0.035, y0, zb], [a + 0.035, y1, zf]);
      if (i !== 1 || lights === 2) bar([a, split - 0.03, zb], [c, split + 0.03, zf]);
      // Opening casements stand slightly proud
      if (i !== 1) for (const [p, q] of [[a + 0.02, a + 0.06], [c - 0.06, c - 0.02]]) bar([p, y0 + f, zf], [q, y1 - f, zf + 0.018]);
    }
    const g = new THREE.PlaneGeometry(x1 - x0 - f, y1 - y0 - f).translate((x0 + x1) / 2, (y0 + y1) / 2, -0.125);
    b.add("glass", g, { matrix: m, keepUv: true });
    if (stone) {
      b.box("stone", [x0 - 0.12, y0 - 0.12, -0.1], [x1 + 0.12, y0, 0.075], { matrix: m, color: "#d8cab0" });
      b.box("stone", [x0 - 0.1, y1, -0.1], [x1 + 0.1, y1 + 0.2, 0.03], { matrix: m, color: "#dccfb7" });
    } else b.box("frame", [x0 - 0.06, y0 - 0.07, -0.1], [x1 + 0.06, y0, 0.07], { matrix: m });
  };
  holesFront.slice(1).forEach((h, i) => window_(front, h, 2, i === 0 || i > 0));
  window_(wing, holesWing[0], 3, false);
  window_(wing, holesWing[1], 2, false);
  window_(right, holesRight[0], 2);

  // Front door, step and canopy
  const door = "#143f6b";
  b.box("frame", [-0.85, 0.12, 0.42], [-0.78, 2.25, 0.54]); b.box("frame", [-0.02, 0.12, 0.42], [0.05, 2.25, 0.54]); b.box("frame", [-0.85, 2.17, 0.42], [0.05, 2.25, 0.54]);
  b.box("gloss", [-0.78, 0.12, 0.43], [-0.02, 2.17, 0.5], { color: door });
  for (const [x0, x1] of [[-0.69, -0.44], [-0.36, -0.11]]) {
    b.box("gloss", [x0, 0.3, 0.5], [x1, 0.95, 0.515], { color: "#1a4c80" });
    b.box("gloss", [x0, 1.2, 0.5], [x1, 1.95, 0.512], { color: "#a9c4d4" });
  }
  b.box("metal", [-0.52, 1.05, 0.5], [-0.28, 1.11, 0.525], { color: "#d6dade" });
  b.box("stone", [-1.02, 0, 0.6], [0.22, 0.12, 1.05], { color: "#cfc4ae" });
  b.box("frame", [-1.05, 2.42, 0.6], [0.25, 2.5, 1.22]);
  b.add("roof", new THREE.BoxGeometry(1.34, 0.06, 0.72).rotateX(0.4).translate(-0.4, 2.63, 0.9));
  for (const x of [-0.98, 0.18]) b.beam("frame", [x, 2.05, 0.62], [x, 2.44, 1.12], 0.06, 0.06);

  // ---------- Roofs: real overlapping courses ----------
  /** One slope. eaves = middle of the bottom edge; run = along the eaves; up = up the slope. */
  const slope = (eaves: V3, run: V3, up: V3, length: number, height: number) => {
    const u = new THREE.Vector3(...run).normalize(), v = new THREE.Vector3(...up).normalize(), n = u.clone().cross(v).normalize();
    if (n.y < 0) n.negate();
    const E = new THREE.Vector3(...eaves), rows = Math.round(height / 0.25), h = height / rows;
    const tilt = 0.035, basis = new THREE.Matrix4().makeBasis(u, v, u.clone().cross(v));
    for (let i = 0; i < rows; i++) {
      const g = new THREE.BoxGeometry(length, h * 1.12, 0.035), uv = g.attributes.uv, p = g.attributes.position;
      const row = Math.floor(rnd() * 8), off = (i % 2) * 0.5 + Math.floor(rnd() * 8);
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.getX(k) / 0.25 + off) / 8, (row + 0.5 + p.getY(k) / h / 1.15) / 8);
      const s = Math.sign(u.clone().cross(v).dot(n));
      g.rotateX(s * -tilt * 1.6);
      g.applyMatrix4(basis);
      g.translate(...E.clone().addScaledVector(v, (i + 0.5) * h).addScaledVector(n, 0.04).toArray());
      b.add("roof", g, { keepUv: true, color: new THREE.Color().setScalar(0.88 + rnd() * 0.24) });
    }
    const under = new THREE.BoxGeometry(length - 0.04, height, 0.05).applyMatrix4(basis).translate(...E.clone().addScaledVector(v, height / 2).toArray());
    b.add("dark", under, { color: "#2a2d31" });
  };
  const tm = 1.95 / 2.3, tw = 1.5 / 1.55, over = 0.35, ow = 0.3, y0 = EAVES + 0.05;
  const mainY = y0 - over * tm, mainL = Math.hypot(2.3 + over, (2.3 + over) * tm), wingY = y0 - ow * tw, wingL = Math.hypot(1.55 + ow, (1.55 + ow) * tw);
  slope([-1.1, mainY, 0.6 + over], [1, 0, 0], [0, tm, -1], 6.8, mainL);
  slope([-1.1, mainY, -4 - over], [1, 0, 0], [0, tm, 1], 6.8, mainL);
  slope([-1.1 + ow, wingY, 0.75], [0, 0, 1], [-1, tw, 0], 2.9, wingL);
  slope([-4.2 - ow, wingY, 0.75], [0, 0, 1], [1, tw, 0], 2.9, wingL);
  // Ridge tiles
  const ridge = (from: V3, dir: "x" | "z", len: number) => {
    const n = Math.round(len / 0.32);
    for (let i = 0; i < n; i++) {
      const g = new THREE.CylinderGeometry(0.115, 0.125, len / n - 0.008, 12, 1, false, 0, Math.PI).rotateY(-Math.PI / 2).rotateX(-Math.PI / 2).rotateY(dir === "x" ? Math.PI / 2 : 0); // half round, facing up
      const d = (i + 0.5) * (len / n);
      g.translate(from[0] + (dir === "x" ? d : 0), from[1], from[2] + (dir === "z" ? d : 0));
      b.add("roof", g, { color: new THREE.Color().setScalar(0.8 + rnd() * 0.25) });
    }
  };
  const mainTop = y0 + 1.95, wingTop = y0 + 1.5;
  ridge([-4.5, mainTop + 0.01, -1.7], "x", 6.8);
  ridge([-2.65, wingTop + 0.01, -0.9], "z", 3.1);
  // Chimney
  b.box("brick", [0.55, 5.7, -2.35], [1.25, 7.75, -1.7]);
  b.box("stone", [0.48, 7.55, -2.42], [1.32, 7.67, -1.63], { color: "#c9bda6" });
  for (const x of [0.74, 1.06]) b.add("clay", new THREE.CylinderGeometry(0.09, 0.115, 0.42, 16).translate(x, 7.95, -2.03), { color: "#b4603d" });
  b.box("metal", [0.5, 6.02, -1.72], [1.3, 6.16, -1.62], { color: "#7b858c" });

  // ---------- Fascias, soffits, gutters ----------
  const fasciaZ = 0.6 + over, wx = -1.1 + ow;
  b.box("fascia", [wx - 0.05, mainY - 0.27, fasciaZ - 0.03], [2.3, mainY + 0.02, fasciaZ + 0.01]);
  b.box("fascia", [wx - 0.05, mainY - 0.27, 0.6], [2.3, mainY - 0.24, fasciaZ]);
  b.box("fascia", [-4.5, mainY - 0.27, -4 - over], [2.3, mainY + 0.02, -4 - over + 0.04]);
  for (const s of [1, -1]) {
    const x = -2.65 + s * (1.55 + ow);
    b.box("fascia", [Math.min(x, x + s * 0.03), wingY - 0.27, 0.95], [Math.max(x, x + s * 0.03), wingY + 0.02, 2.2]);
    b.box("fascia", [Math.min(x, -2.65 + s * 1.55), wingY - 0.27, 0.95], [Math.max(x, -2.65 + s * 1.55), wingY - 0.24, 2.2]);
  }
  // Barge boards up the gables, with soffit behind
  const barge = (p: V3, q: V3, back: V3) => {
    b.beam("fascia", p, q, 0.05, 0.27);
    const g = new THREE.BufferGeometry(), v = (a: V3, o: V3): V3 => [a[0] + o[0], a[1] + o[1] - 0.13, a[2] + o[2]];
    const o: V3 = [0, 0, 0], quad = [v(p, o), v(q, o), v(q, back), v(p, o), v(q, back), v(p, back)];
    g.setAttribute("position", new THREE.Float32BufferAttribute(quad.flat(), 3));
    g.computeVertexNormals();
    b.add("fascia", g);
  };
  for (const s of [1, -1]) {
    barge([-2.65 + s * (1.55 + ow), wingY - 0.1, 2.2], [-2.65, wingTop - 0.1, 2.2], [0, 0, -0.32]);
    barge([2.3, mainY - 0.1, -1.7 + s * 2.65], [2.3, mainTop - 0.1, -1.7], [-0.32, 0, 0]);
    barge([-4.5, mainY - 0.1, -1.7 + s * 2.65], [-4.5, mainTop - 0.1, -1.7], [0.32, 0, 0]);
  }
  const gy = mainY - 0.02, gz = fasciaZ + 0.14, gwx = wx + 0.14, gwy = wingY - 0.02;
  b.add("fascia", gutterGeometry(2.32 - wx + 0.02).translate(wx, gy, gz));
  b.add("fascia", gutterGeometry(1.35).rotateY(Math.PI / 2).translate(gwx, gwy, 2.24));
  b.add("fascia", gutterGeometry(1.35).rotateY(Math.PI / 2).translate(-4.2 - ow - 0.14, gwy, 2.24));
  for (let x = wx + 0.3; x < 2.3; x += 0.62) b.box("fascia", [x - 0.025, gy - 0.15, fasciaZ], [x + 0.025, gy + 0.012, gz + 0.135]);
  // Stop ends and outlet
  for (const x of [2.33]) b.add("fascia", new THREE.CylinderGeometry(0.13, 0.13, 0.02, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI).translate(x, gy, gz));
  b.pipe("fascia", [[1.86, gy - 0.1, gz], [1.86, gy - 0.26, gz], [1.86, gy - 0.6, 0.7], [1.86, 0.12, 0.7]], 0.05);
  for (const y of [0.4, 1.7, 3.0]) b.box("fascia", [1.79, y, 0.6], [1.93, y + 0.06, 0.77]);

  // ---------- Conservatory ----------
  const CX = 4.9, ZA = -3.5, ZB = -0.1, SILL = 0.6, CE = 2.3, RY = 3.25, RZ = (ZA + ZB) / 2, RX = 3.55;
  b.box("brick", [2, 0, ZB - 0.14], [CX, SILL, ZB]); b.box("brick", [2, 0, ZA], [CX, SILL, ZA + 0.14]); b.box("brick", [CX - 0.14, 0, ZA], [CX, SILL, ZB]);
  b.box("frame", [2, SILL, ZB - 0.18], [CX + 0.05, SILL + 0.06, ZB + 0.05]); b.box("frame", [CX - 0.18, SILL, ZA - 0.05], [CX + 0.05, SILL + 0.06, ZB + 0.05]); b.box("frame", [2, SILL, ZA - 0.05], [CX, SILL + 0.06, ZA + 0.15]);
  const posts = (n: number, at: (t: number) => [number, number]) => {
    for (let i = 0; i <= n; i++) {
      const [x, z] = at(i / n), w = i === 0 || i === n ? 0.06 : 0.035;
      b.box("frame", [x - w, SILL, z - w], [x + w, CE, z + w]);
    }
  };
  posts(4, (t) => [2.06 + t * (CX - 2.13), ZB - 0.07]); posts(4, (t) => [2.06 + t * (CX - 2.13), ZA + 0.07]); posts(5, (t) => [CX - 0.07, ZA + 0.07 + t * (ZB - ZA - 0.14)]);
  for (const y of [1.78, CE - 0.06]) {
    b.box("frame", [2, y, ZB - 0.1], [CX - 0.05, y + 0.055, ZB - 0.04]); b.box("frame", [CX - 0.1, y, ZA + 0.05], [CX - 0.04, y + 0.055, ZB - 0.05]); b.box("frame", [2, y, ZA + 0.04], [CX - 0.05, y + 0.055, ZA + 0.1]);
  }
  const pane = (w: number, h: number, m: THREE.Matrix4) => b.add("clear", new THREE.PlaneGeometry(w, h), { matrix: m });
  const gh = CE - SILL, gy0 = SILL + gh / 2;
  pane(CX - 2, gh, wallFrame((2 + CX) / 2, gy0, ZB - 0.07, 0)); pane(CX - 2, gh, wallFrame((2 + CX) / 2, gy0, ZA + 0.07, Math.PI)); pane(ZB - ZA, gh, wallFrame(CX - 0.07, gy0, RZ, Math.PI / 2));
  // Hipped polycarbonate roof
  const o = 0.12, W: V3[] = [[2, CE, ZB + o], [CX + o, CE, ZB + o], [CX + o, CE, ZA - o], [2, CE, ZA - o]], R0: V3 = [2, RY, RZ], R1: V3 = [RX, RY, RZ];
  const sheet = (pts: V3[], along: (p: V3) => number) => {
    const g = new THREE.BufferGeometry(), idx = pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
    g.setAttribute("position", new THREE.Float32BufferAttribute(idx.flatMap((i) => pts[i]), 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(idx.flatMap((i) => [along(pts[i]) / 0.075, pts[i][1]]), 2));
    g.computeVertexNormals();
    b.add("poly", g, { keepUv: true });
  };
  sheet([W[0], W[1], R1, R0], (p) => p[0]); sheet([W[2], W[3], R0, R1], (p) => p[0]); sheet([W[1], W[2], R1], (p) => p[2]);
  const mix = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + 0.02, p[2] + (q[2] - p[2]) * t];
  const roofBar = (p: V3, q: V3, w = 0.05) => b.beam("frame", mix(p, q, 0), mix(p, q, 1), w, 0.05);
  for (const zs of [0, 1]) {
    const e0 = W[zs ? 3 : 0], e1 = W[zs ? 2 : 1];
    roofBar(e1, R1, 0.08); roofBar(e0, R0);
    for (const t of [0.27, 0.53]) roofBar(mix(e0, e1, t), [2 + (e1[0] - 2) * t, RY, RZ]);
    const h = 0.77, x = 2 + (e1[0] - 2) * h, k = (x - RX) / (e1[0] - RX);
    roofBar(mix(e0, e1, h), mix(R1, e1, k));
  }
  for (const t of [0.33, 0.67]) {
    const e = mix(W[1], W[2], t);
    roofBar(e, R1);
  }
  b.beam("frame", [2, RY + 0.05, RZ], [RX + 0.05, RY + 0.05, RZ], 0.13, 0.08);
  for (let x = 2.12; x < RX; x += 0.17) { // cresting, as on the real one
    b.box("frame", [x - 0.012, RY + 0.08, RZ - 0.012], [x + 0.012, RY + 0.24, RZ + 0.012]);
    b.add("frame", new THREE.TorusGeometry(0.05, 0.012, 6, 14).translate(x, RY + 0.17, RZ));
  }
  b.add("frame", new THREE.ConeGeometry(0.045, 0.34, 10).translate(RX + 0.02, RY + 0.28, RZ)); b.add("frame", new THREE.SphereGeometry(0.055, 12, 10).translate(RX + 0.02, RY + 0.13, RZ));
  b.beam("frame", [2, CE, ZB + o + 0.02], [CX + o + 0.03, CE, ZB + o + 0.02], 0.09, 0.1); b.beam("frame", [CX + o + 0.02, CE, ZA - o], [CX + o + 0.02, CE, ZB + o + 0.05], 0.09, 0.1); b.beam("frame", [2, CE, ZA - o], [CX + o, CE, ZA - o], 0.09, 0.1);
  // Inside: floor, sofa, plant
  b.box("dark", [2, 0, ZA + 0.1], [CX - 0.1, 0.12, ZB - 0.1], { color: "#b99a78" });
  const sofa = "#3f7fa6";
  b.box("dark", [2.25, 0.12, -3.25], [3.95, 0.55, -2.5], { color: sofa }); b.box("dark", [2.25, 0.5, -3.3], [3.95, 1.0, -3.05], { color: sofa }); b.box("dark", [2.2, 0.12, -3.25], [2.4, 0.75, -2.45], { color: "#37708f" }); b.box("dark", [3.8, 0.12, -3.25], [4, 0.75, -2.45], { color: "#37708f" });
  b.box("dark", [2.75, 0.4, -1.6], [3.5, 0.46, -1], { color: "#8a5f3d" }); b.box("dark", [2.85, 0.12, -1.5], [3.4, 0.4, -1.1], { color: "#6f4b30" });
  b.add("clay", new THREE.CylinderGeometry(0.17, 0.12, 0.32, 16).translate(4.45, 0.28, -0.55), { color: "#c06a43" });

  // ---------- Ground ----------
  const PX0 = -7.2, PX1 = 6.8, PZ0 = -4.9, PZ1 = 7.6, RAD = 0.7;
  const plate = (inset: number, y: number, depth: number, bevel = 0) => {
    const s = new THREE.Shape(), x0 = PX0 + inset, x1 = PX1 - inset, z0 = PZ0 + inset, z1 = PZ1 - inset, r = RAD;
    s.moveTo(x0 + r, z0); s.lineTo(x1 - r, z0); s.absarc(x1 - r, z0 + r, r, -Math.PI / 2, 0, false); s.lineTo(x1, z1 - r); s.absarc(x1 - r, z1 - r, r, 0, Math.PI / 2, false);
    s.lineTo(x0 + r, z1); s.absarc(x0 + r, z1 - r, r, Math.PI / 2, Math.PI, false); s.lineTo(x0, z0 + r); s.absarc(x0 + r, z0 + r, r, Math.PI, Math.PI * 1.5, false);
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }).rotateX(Math.PI / 2).translate(0, y, 0);
  };
  b.add("lawn", plate(0.02, 0, 0.1));
  const earth = plate(0.05, -0.1, 0.62), ep = earth.index ? earth.toNonIndexed() : earth, pos = ep.attributes.position, uv = ep.attributes.uv, nor = ep.attributes.normal;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.abs(nor.getX(i)) > 0.7 ? pos.getZ(i) : pos.getX(i)) / 3.2, 1 + (pos.getY(i) + 0.1) / 0.64);
  b.add("earth", ep, { keepUv: true });
  b.add("base", plate(-0.02, -0.76, 0.16, 0.05), { color: "#ffffff" });

  // Herringbone drive, block by block, clipped to its edges
  const drive: Rect[] = [[-4.4, 1.95, 0.5, 5], [-1.05, 1.06, 0.5, 1.95]], reds = ["#9c4a37", "#a8543d", "#8a3f33", "#7a3a34", "#b0634a", "#94483a", "#6d3733"];
  for (const r of drive) b.box("bed", [r[0], 0.005, r[1]], [r[2], 0.035, r[3]], { color: "#b7a283" });
  const K = 0.2, gap = 0.011;
  const inner: Rect[] = [[-4.2, 1.95, 0.3, 4.8], [-0.85, 1.06, 0.3, 1.95]];
  const lay = (x0: number, z0: number, x1: number, z1: number) => {
    for (const r of inner) {
      const a = Math.max(x0, r[0]), c = Math.max(z0, r[1]), d = Math.min(x1, r[2]), e = Math.min(z1, r[3]);
      if (d - a > 0.05 && e - c > 0.05) b.paver("block", a + gap, c + gap, d - gap, e - gap, 0.02, 0.075 + rnd() * 0.006, 0.013, col(pick(reds), 0.05));
    }
  };
  for (let i = -40; i < 40; i++) for (let j = -40; j < 40; j++) {
    // 90 degree herringbone: along each diagonal, two cells lie flat and two stand up
    const x = -2 + i * K, z = 3 + j * K, s = (((i - j) % 4) + 4) % 4;
    if (s === 0) lay(x, z, x + 2 * K, z + K);
    if (s === 2) lay(x, z - K, x + K, z + K);
  }
  const border = (x0: number, z0: number, x1: number, z1: number) => { // soldier course
    const alongX = x1 - x0 > z1 - z0, len = alongX ? x1 - x0 : z1 - z0, n = Math.round(len / 0.1 / 2) || 1;
    for (let i = 0; i < n; i++) {
      const p = (len * i) / n, q = (len * (i + 1)) / n;
      b.paver("block", (alongX ? x0 + p : x0) + 0.008, (alongX ? z0 : z0 + p) + 0.008, (alongX ? x0 + q : x1) - 0.008, (alongX ? z1 : z0 + q) - 0.008, 0.02, 0.08, 0.013, col("#7d3a34", 0.04));
    }
  };
  border(-4.4, 1.95, -4.2, 5); border(0.3, 1.06, 0.5, 5); border(-4.2, 4.8, 0.3, 5); border(-1.05, 1.06, -0.85, 1.95); 

  // Patio: mixed stone sizes, laid to fill every cell
  const cell = 0.5, patio: Rect[] = [[2.2, 0.25, 6.45, 4.75], [5.2, -3.75, 6.45, 0.25]], stones = ["#8f979c", "#7f878d", "#9b9c98", "#a59c8c", "#868079", "#77828b", "#a89a80", "#959da3"];
  for (const r of patio) b.box("sand", [r[0], 0.005, r[1]], [r[2], 0.062, r[3]]);
  for (const r of patio) {
    const nx = Math.round((r[2] - r[0]) / cell), nz = Math.round((r[3] - r[1]) / cell), cw = (r[2] - r[0]) / nx, ch = (r[3] - r[1]) / nz, used = new Set<number>();
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      if (used.has(z * nx + x)) continue;
      const options = [[2, 2], [2, 1], [1, 2], [1, 1], [2, 1], [3, 2]].filter(([w, d]) => {
        if (x + w > nx || z + d > nz) return false;
        for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) if (used.has((z + c) * nx + x + a)) return false;
        return true;
      });
      const [w, d] = pick(options);
      for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) used.add((z + c) * nx + x + a);
      const j = 0.022;
      b.paver("slab", r[0] + x * cw + j, r[1] + z * ch + j, r[0] + (x + w) * cw - j, r[1] + (z + d) * ch - j, 0.02, 0.078 + rnd() * 0.012, 0.014, col(pick(stones), 0.06));
    }
  }

  // Pavement, kerb and road
  for (let x = PX0 + 0.05, i = 0; i < 23; i++) { const w = (PX1 - PX0 - 0.1) / 23; b.paver("paving", x + 0.006, 5.03, x + w - 0.006, 5.5, 0.01, 0.07, 0.008, col("#b9b8b2", 0.035)); x += w; }
  for (let x = PX0 + 0.04, i = 0; i < 15; i++) { const w = (PX1 - PX0 - 0.08) / 15, low = x + w > -4.6 && x < 0.6; b.paver("paving", x + 0.005, 5.5, x + w - 0.005, 5.62, -0.04, low ? 0.045 : 0.08, 0.02, col("#a3a49f", 0.03)); x += w; }
  const road = new THREE.Shape();
  road.moveTo(PX0 + 0.03, 5.62); road.lineTo(PX1 - 0.03, 5.62); road.lineTo(PX1 - 0.03, PZ1 - RAD); road.absarc(PX1 - RAD - 0.03, PZ1 - RAD, RAD, 0, Math.PI / 2, false); road.lineTo(PX0 + RAD + 0.03, PZ1); road.absarc(PX0 + RAD + 0.03, PZ1 - RAD, RAD, Math.PI / 2, Math.PI, false);
  b.add("road", new THREE.ExtrudeGeometry(road, { depth: 0.05, bevelEnabled: false, curveSegments: 14 }).rotateX(Math.PI / 2).translate(0, 0.025, -0.02), { color: "#565c62" });
  for (let x = PX0 + 1.1; x < PX1 - 1; x += 1.7) b.box("road", [x, 0.02, 7.3], [x + 0.95, 0.029, 7.38], { color: "#f3f3ee" });

  // Slatted fence, dark like the one beside the real patio
  const fence = (p: V3, q: V3) => {
    const dx = q[0] - p[0], dz = q[2] - p[2], len = Math.hypot(dx, dz), n = Math.round(len / 1.45);
    for (let i = 0; i <= n; i++) { const x = p[0] + (dx * i) / n, z = p[2] + (dz * i) / n; b.box("fence", [x - 0.05, 0, z - 0.05], [x + 0.05, 1.78, z + 0.05], { color: "#33383d" }); }
    for (let y = 0.12; y < 1.7; y += 0.165) b.beam("fence", [p[0], y + 0.07, p[2]], [q[0], y + 0.07, q[2]], 0.035, 0.14, { color: col("#444a50", 0.03) });
  };
  fence([2.1, 0, -4.62], [6.45, 0, -4.62]); fence([-6.85, 0, -4.62], [-4.3, 0, -4.62]);
  // Bins, planter by the door
  b.add("clay", new THREE.CylinderGeometry(0.2, 0.15, 0.4, 18).translate(0.42, 0.27, 0.92), { color: "#4a5258" });
  b.box("wood", [5.55, 0.08, 4.0], [6.35, 0.5, 4.6], { color: "#8a6748" }); b.box("wood", [2.3, 0.08, 4.25], [3.5, 0.45, 4.65], { color: "#8a6748" });
  // Garden table and chairs, so the patio reads as a place to sit
  b.add("wood", new THREE.CylinderGeometry(0.48, 0.48, 0.04, 28).translate(5.2, 0.78, 1.5), { color: "#b98a5c" }); b.add("metal", new THREE.CylinderGeometry(0.03, 0.03, 0.7, 10).translate(5.2, 0.43, 1.5), { color: "#30363b" }); b.add("metal", new THREE.CylinderGeometry(0.24, 0.26, 0.03, 20).translate(5.2, 0.1, 1.5), { color: "#30363b" });
  for (const a of [0.5, 2.7]) {
    const m = new THREE.Matrix4().makeRotationY(a).setPosition(5.2 + Math.sin(a) * 0.78, 0, 1.5 + Math.cos(a) * 0.78);
    b.box("wood", [-0.2, 0.48, -0.2], [0.2, 0.52, 0.2], { matrix: m, color: "#b98a5c" });
    for (const y of [0.68, 0.82, 0.96]) b.box("wood", [-0.2, y, 0.18], [0.2, y + 0.07, 0.21], { matrix: m, color: "#b98a5c" });
    for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) b.box("metal", [x - 0.015, 0.08, z - 0.015], [x + 0.015, z > 0 ? 1.05 : 0.5, z + 0.015], { matrix: m, color: "#30363b" });
  }

  // ---------- Materials ----------
  const noise = T.noiseTexture(), grain = T.grainTexture(0.1, 3), brick = T.brickTextures();
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...p });
  const tiled = (t: THREE.Texture, metres: number) => { t.repeat.set(1 / metres, 1 / metres); return t; };
  const lawn = tiled(T.lawnTexture(), 2.6);
  brick.map.repeat.set(1 / 2.4, 1 / 2.4); brick.bump.repeat.copy(brick.map.repeat);
  const P = parts;
  const ground = (id: ServiceId, amount: number, m: THREE.MeshStandardMaterial, moss?: string, dirt?: string) => grimy(m, { part: P[id], noise, kind: "ground", amount, moss, dirt });
  const wall = (id: ServiceId, amount: number, m: THREE.MeshStandardMaterial, moss?: string, dirt?: string) => grimy(m, { part: P[id], noise, kind: "wall", amount, moss, dirt });
  const stone = tiled(T.stoneTexture(photo), 1.3);
  const materials: Record<string, THREE.Material> = {
    brick: std({ map: brick.map, bumpMap: brick.bump, bumpScale: 1.6 }),
    roof: std({ map: T.roofTexture(), roughness: 0.75 }),
    render: wall("soft-washing", 0.8, std({ map: tiled(grain.clone(), 1.1), color: "#fbf8f1", roughness: 0.92 }), "#5f7038", "#55503f"),
    fascia: wall("fascia-soffit-gutter", 0.8, std({ color: "#ffffff", roughness: 0.35, side: THREE.DoubleSide }), "#5b6637", "#4d463a"),
    frame: wall("windows-conservatories", 0.62, std({ color: "#ffffff", roughness: 0.35 }), "#66703f", "#59513f"),
    glass: wall("windows-conservatories", 0.72, std({ map: T.paneTexture(), roughness: 0.05, metalness: 0.15, envMapIntensity: 1.5 }), "#7a7a5c", "#75695a"),
    clear: wall("windows-conservatories", 0.6, std({ color: "#cfe6f0", roughness: 0.04, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8 }), "#78805a", "#7b705f"),
    poly: wall("windows-conservatories", 0.85, std({ map: T.ribTexture(), color: "#e9f3f8", roughness: 0.22, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2 }), "#56662f", "#4f4938"),
    block: ground("pressure-washing", 0.92, std({ map: tiled(grain.clone(), 0.7), roughness: 0.85 }), "#46591f", "#342d23"),
    bed: ground("pressure-washing", 1.4, std({ roughness: 1 }), "#3d551a", "#2b2419"),
    slab: ground("patio-repointing", 0.72, std({ map: stone, bumpMap: stone, bumpScale: 1.2, roughness: 0.75 }), "#4c5a2c", "#3a342a"),
    sand: ground("patio-repointing", 1.5, std({ color: "#dccba2", map: tiled(grain.clone(), 0.5), roughness: 1 }), "#3b4c1c", "#241d15"),
    stone: std({ map: tiled(grain.clone(), 0.8) }),
    lawn: std({ map: lawn, roughness: 1 }),
    earth: std({ map: T.earthTexture(), roughness: 1 }),
    base: std({ roughness: 0.5 }),
    dark: std({ roughness: 0.9 }),
    gloss: std({ roughness: 0.2 }),
    metal: std({ roughness: 0.35, metalness: 0.5 }),
    clay: std({ roughness: 0.8 }),
    wood: std({ map: tiled(grain.clone(), 0.5) }),
    fence: std({ roughness: 0.8 }),
    paving: std({ map: tiled(grain.clone(), 0.9) }),
    road: std({ map: tiled(T.grainTexture(0.35, 9), 0.9), roughness: 0.95 }),
  };
  grain.dispose();
  const partOf: Record<string, ServiceId> = { render: "soft-washing", fascia: "fascia-soffit-gutter", frame: "windows-conservatories", glass: "windows-conservatories", clear: "windows-conservatories", poly: "windows-conservatories", block: "pressure-washing", bed: "pressure-washing", slab: "patio-repointing", sand: "patio-repointing" };
  const samples = {} as Record<ServiceId, { p: THREE.Vector3; n: THREE.Vector3; s: number }[]>;
  const tappable: THREE.Object3D[] = [];
  for (const [key, g] of b.merge()) {
    const m = new THREE.Mesh(g, materials[key]);
    m.castShadow = !["clear", "poly", "lawn", "road", "bed", "sand"].includes(key);
    m.receiveShadow = true;
    if (key === "clear") m.renderOrder = 1;
    if (key === "poly") m.renderOrder = 2;
    const id = partOf[key];
    if (id) m.userData.part = id;
    tappable.push(m);
    group.add(m);
    // Points on the surface, for the spray to land on
    if (id && !["bed", "sand", "frame"].includes(key)) {
      const pa = g.attributes.position, na = g.attributes.normal, list = (samples[id] ??= []), u = P[id].uniforms;
      for (let i = 0; i < 700; i++) {
        const t = Math.floor(rnd() * (pa.count / 3)) * 3, r1 = Math.sqrt(rnd()), r2 = rnd(), p = new THREE.Vector3(), v = new THREE.Vector3();
        [1 - r1, r1 * (1 - r2), r1 * r2].forEach((w, k) => p.addScaledVector(v.fromBufferAttribute(pa, t + k), w));
        const n = new THREE.Vector3().fromBufferAttribute(na, t);
        if (n.z < -0.3 || n.x < -0.5 || n.y < -0.5) continue;
        list.push({ p, n, s: p.clone().sub(u.uFrom.value).dot(u.uDir.value) });
      }
    }
  }

  // ---------- Planting: thousands of little leaves, like model scenery ----------
  const dummy = new THREE.Object3D();
  const scatter = (geometry: THREE.BufferGeometry, material: THREE.Material, n: number, place: (i: number, o: THREE.Object3D) => string | THREE.Color, shadow = false) => {
    const m = new THREE.InstancedMesh(geometry, material, n), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
      c.set(place(i, dummy));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, c);
    }
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
    return m;
  };
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0.5, 0.42, 0.12, 0, 1, 0, 0, 0, 0, 0, 1, 0, -0.5, 0.42, 0.12], 3));
  leaf.computeVertexNormals();
  const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
  const greens = ["#3f6b2a", "#4c7a30", "#5a8838", "#6b9843", "#355c26"];
  // Solid cores first, so leaves have something to sit on
  const bushes: { c: V3; r: V3; n: number; col?: string[]; box?: boolean }[] = [
    { c: [-6.6, 0.62, -0.3], r: [0.34, 0.62, 4.0], n: 2100, box: true },
    { c: [5.95, 0.85, 4.3], r: [0.36, 0.42, 0.3], n: 200, col: ["#5a8838", "#7da650", "#8c6bb0", "#a487c7"] },
    { c: [2.9, 0.62, 4.45], r: [0.55, 0.24, 0.22], n: 200, col: ["#5a8838", "#d86f7f", "#e9a0ab", "#6b9843"] },
    { c: [0.42, 0.72, 0.92], r: [0.26, 0.32, 0.26], n: 130 },
    { c: [4.45, 0.75, -0.55], r: [0.24, 0.36, 0.24], n: 90 },
    { c: [1.35, 0.32, 0.95], r: [0.62, 0.3, 0.24], n: 230, col: ["#4c7a30", "#6b9843", "#f2d35b", "#5a8838"] },
    { c: [-5.7, 2.9, -3.3], r: [1.05, 1.15, 1.0], n: 1250 },
    { c: [-5.2, 3.75, -3.5], r: [0.7, 0.7, 0.7], n: 520 },
    { c: [-6.1, 2.3, -2.9], r: [0.6, 0.55, 0.6], n: 380 },
  ];
  const core = new Bins();
  for (const k of bushes) {
    const g = k.box ? new THREE.BoxGeometry(k.r[0] * 1.8, k.r[1] * 1.85, k.r[2] * 1.95) : new THREE.IcosahedronGeometry(0.88, 3).scale(...k.r);
    core.add("c", g.translate(...k.c), { color: "#2f5220" });
  }
  core.add("c", new THREE.CylinderGeometry(0.09, 0.15, 2.4, 10).translate(-5.7, 1.2, -3.3), { color: "#5b4433" });
  for (const g of core.merge().values()) { const m = new THREE.Mesh(g, materials.dark); m.castShadow = m.receiveShadow = true; group.add(m); }
  const queue = bushes.flatMap((k) => Array.from({ length: k.n }, () => k));
  const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  scatter(leaf, leafMat, queue.length, (i, d) => {
    const k = queue[i];
    v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
    if (k.box) { const a = pick([0, 0, 1, 1, 2]); v.setComponent(a, Math.sign(v.getComponent(a)) || 1); if (v.y < -0.9) v.y = 1; } else { v.normalize(); if (v.y < -0.55) v.y *= -1; }
    d.position.set(k.c[0] + v.x * k.r[0] * 0.92, k.c[1] + v.y * k.r[1] * 0.94, k.c[2] + v.z * k.r[2] * 0.97);
    d.quaternion.setFromUnitVectors(up, v.normalize().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5)).normalize());
    d.rotateY(rnd() * 6);
    d.scale.setScalar(0.11 + rnd() * 0.08);
    return pick(k.col ?? greens);
  }, true);
  // Lawn blades
  const lawns: Rect[] = [[-6.2, -4.3, -4.55, 4.9], [0.62, 1.3, 2.1, 4.9], [-4.4, 1.0, -4.45, 1.9]];
  const blade = new THREE.BufferGeometry();
  blade.setAttribute("position", new THREE.Float32BufferAttribute([-0.1, 0, 0, 0.1, 0, 0, 0.05, 1, 0.15], 3));
  blade.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  scatter(blade, leafMat, 4200, (i, d) => {
    const r = lawns[i % 10 < 7 ? 0 : 1];
    d.position.set(r[0] + rnd() * (r[2] - r[0]), 0, r[1] + rnd() * (r[3] - r[1]));
    d.rotation.set((rnd() - 0.5) * 0.7, rnd() * 6, (rnd() - 0.5) * 0.7);
    d.scale.setScalar(0.06 + rnd() * 0.07);
    return col(pick(["#6a9c40", "#5b8c36", "#7bab4b", "#4f7f30"]), 0.04);
  });

  // ---------- What needs cleaning off ----------
  const lump = new THREE.IcosahedronGeometry(1, 1), lp = lump.attributes.position;
  for (let i = 0; i < lp.count; i++) { const k = 0.8 + 0.35 * Math.abs(Math.sin(lp.getX(i) * 5 + lp.getY(i) * 7 + lp.getZ(i) * 3)); lp.setXYZ(i, lp.getX(i) * k, lp.getY(i) * k * 0.7, lp.getZ(i) * k); }
  lump.computeVertexNormals();
  const seat = new THREE.Object3D();
  const mossy = (id: ServiceId) => debris(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), P[id], noise);
  const mosses = ["#6f8a2c", "#5b7526", "#82993a", "#4a5f22", "#5d4a30"];
  const G: ServiceId = "gutter-clearance", gm = mossy(G);
  // Two gutters: along the main eaves and down the side of the gable
  const inGutter = (d: THREE.Object3D, spread: number, lift: number) => {
    if (rnd() < 0.78) d.position.set(wx + 0.1 + rnd() * (2.2 - wx), gy - 0.05 + lift, gz + (rnd() - 0.5) * spread);
    else d.position.set(gwx + (rnd() - 0.5) * spread, gwy - 0.05 + lift, 1.05 + rnd() * 1.1);
  };
  samples[G] = Array.from({ length: 700 }, () => {
    inGutter(seat, 0.18, 0.08);
    const p = seat.position.clone(), u = P[G].uniforms;
    return { p, n: new THREE.Vector3(0, 0.8, 0.6), s: p.clone().sub(u.uFrom.value).dot(u.uDir.value) };
  });
  const clogged = [scatter(lump, gm, 210, (i, d) => {
    inGutter(d, 0.12, rnd() * 0.04);
    d.rotation.y = rnd() * 6;
    d.scale.setScalar(0.035 + rnd() * 0.05);
    return pick(mosses);
  }, true), scatter(leaf, gm, 150, (i, d) => {
    inGutter(d, 0.2, 0.05 + rnd() * 0.05);
    d.rotation.set(-1.2 + rnd() * 1.6, rnd() * 6, rnd());
    d.scale.setScalar(0.09 + rnd() * 0.08);
    return pick(["#8a5a2b", "#a8702f", "#6e4826", "#b98a3c", "#7c3f22"]);
  }, true)];
  clogged.forEach((m) => { m.userData.part = G; });
  // Generous invisible target: a gutter is thin under a thumb
  const target = new THREE.Mesh(new THREE.BoxGeometry(2.33 - wx, 0.34, 0.4).translate((2.33 + wx) / 2, gy + 0.02, gz + 0.02), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  target.userData.part = G;
  group.add(target);
  tappable.push(target);
  // Weeds and moss in the patio joints and the drive
  const joint = (r: Rect, step: number, d: THREE.Object3D) => {
    const x = r[0] + rnd() * (r[2] - r[0]), z = r[1] + rnd() * (r[3] - r[1]);
    if (rnd() < 0.5) d.position.set(r[0] + Math.round((x - r[0]) / step) * step, 0.07, z);
    else d.position.set(x, 0.07, r[1] + Math.round((z - r[1]) / step) * step);
  };
  const weeds = (id: ServiceId, n: number, r: Rect[], step: number, big: number) => {
    const m = mossy(id);
    scatter(leaf, m, n, (i, d) => {
      if (i % 5 === 0) joint(rnd() < 0.8 ? r[0] : r[1], step, seat);
      d.position.copy(seat.position).add(v.set((rnd() - 0.5) * 0.07, 0, (rnd() - 0.5) * 0.07));
      d.rotation.set((rnd() - 0.5) * 1.5, rnd() * 6, (rnd() - 0.5) * 1.5);
      d.scale.set(0.05 * big, (0.09 + rnd() * 0.13) * big, 0.06 * big);
      return pick(["#5f8f35", "#7cae48", "#4f7a2c", "#93b85a"]);
    }, true);
    scatter(lump, m, Math.round(n * 0.7), (i, d) => {
      joint(rnd() < 0.8 ? r[0] : r[1], step, d);
      d.rotation.y = rnd() * 6;
      d.scale.setScalar((0.02 + rnd() * 0.035) * big);
      return pick(mosses);
    }).castShadow = false;
  };
  weeds("patio-repointing", 420, patio, cell, 1);
  weeds("pressure-washing", 170, [[-4.2, 1.95, 0.3, 4.8], [-0.85, 1.06, 0.3, 1.95]], K, 0.75);

  /** Simple shapes that hide markers behind the house. */
  const solid = [new THREE.Box3(new THREE.Vector3(-4.1, 0, -3.9), new THREE.Vector3(1.9, 6, 0.5)), new THREE.Box3(new THREE.Vector3(-4.1, 0, 0.5), new THREE.Vector3(-1.2, 5.5, 1.8))];
  return { group, tappable, samples, solid };
}
