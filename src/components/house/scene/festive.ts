import * as THREE from "three";
import type { Sky } from "./daylight";
import { Bins } from "./geometry";
import { EAVES, houseModel } from "./house";
import type { House } from "./looks";
import type { Stage } from "./stage";
import { random, softDot } from "./textures";
import type { Van } from "./van";
import type { Worker } from "./worker";

type V3 = [number, number, number];
type Crew = { stage: Stage; house: House; van: Van; worker: Worker };

const SNOW = "#f6faff";
/** Smooth bumps between 0 and 1. */
const bumps = (x: number, y: number) => {
  const n = Math.sin(x * 1.7 + Math.sin(y * 1.3) * 1.4) + Math.sin(y * 2.3 + Math.sin(x * 1.1) * 1.7) + 0.6 * Math.sin(x * 4.1 + y * 3.7) + 0.4 * Math.sin(x * 7.3 - y * 6.1);
  return THREE.MathUtils.clamp(n / 5 + 0.5, 0, 1);
};

/**
 * Lying snow. A lumpy sheet that dips below the surface wherever there is none,
 * so its ragged edges come from the surface itself.
 */
function drift(origin: V3, across: V3, up: V3, cols: number, rows: number, cover: number, depth: number, seed: number, hang = 0) {
  const a = new THREE.Vector3(...across), u = new THREE.Vector3(...up), n = a.clone().cross(u).normalize();
  if (n.y < 0) n.negate();
  const o = new THREE.Vector3(...origin), pos: number[] = [], lift: number[] = [], idx: number[] = [], p = new THREE.Vector3(), la = a.length(), lu = u.length();
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
    const s = i / cols, t = j / rows, edge = Math.min(s * la, (1 - s) * la, (1 - t) * lu, t * lu + hang);
    const h = (bumps(s * la * 1.1 + seed, t * lu * 1.4 + seed * 2.3) - (1 - cover)) * 2.2 - Math.max(0, 0.12 - edge) * 6;
    const y = THREE.MathUtils.clamp(h, -0.6, 1);
    p.copy(o).addScaledVector(a, s).addScaledVector(u, t).addScaledVector(n, (y > 0 ? y ** 0.7 : y) * depth);
    pos.push(p.x, p.y, p.z);
    lift.push(n.x, n.y, n.z);
    if (i < cols && j < rows) { const q = i * (rows + 1) + j, r = q + rows + 1; idx.push(q, r, q + 1, r, r + 1, q + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Face outwards whichever way the sheet was described
  const normal = g.attributes.normal;
  if (new THREE.Vector3().fromBufferAttribute(normal, Math.floor(normal.count / 2)).dot(n) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

export class Festive {
  private readonly group = new THREE.Group();
  private readonly hat = new THREE.Group();
  private readonly onVan = new THREE.Group();
  private readonly u = { uSnow: { value: 0 }, uTime: { value: 0 }, uPower: { value: 1 }, uScale: { value: 1 }, uMap: { value: softDot() }, uNoise: { value: null as THREE.Texture | null } };
  private readonly bulbs: THREE.MeshBasicMaterial;
  private readonly flakes: THREE.Points;
  private want = 0;

  constructor({ stage, house, van, worker }: Crew) {
    const m = house.materials;
    houseModel().then((h) => { this.u.uNoise.value = h.textures.noise; });
    // A dusting on whatever faces up. Never on the surfaces Triton cleans.
    for (const k of ["roof", "stone", "lawn", "leaf", "dark", "fence", "wood", "clay", "brick", "metal", "paving", "road"]) this.dust(m[k], k === "roof" ? 0.42 : k === "road" ? 0.16 : k === "paving" ? 0.3 : 0.55);
    const seen = new Set<THREE.Material>();
    van.group.traverse((o) => { if (o instanceof THREE.Mesh && !seen.has(o.material)) { seen.add(o.material); this.dust(o.material, 0.6); } });

    const white = new THREE.MeshStandardMaterial({ color: SNOW, roughness: 0.85 });
    white.onBeforeCompile = (s) => {
      s.uniforms.uSnow = this.u.uSnow;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSnow;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y -= (1. - uSnow) * .2;");
    };
    white.customProgramCacheKey = () => "drift";
    const lying = (bins: Bins, to: THREE.Object3D) => { const x = new THREE.Mesh(bins.merge().get("s")!, white); x.receiveShadow = true; to.add(x); };

    const s = new Bins(), tm = 1.95 / 2.3, tw = 1.5 / 1.55, y0 = EAVES + 0.05 + 0.075;
    const mainY = y0 - 0.35 * tm, wingY = y0 - 0.3 * tw;
    s.add("s", drift([-4.48, mainY, 0.95], [6.76, 0, 0], [0, 2.65 * tm, -2.65], 84, 34, 0.42, 0.085, 1, 0.12));
    s.add("s", drift([-4.48, mainY, -4.35], [6.76, 0, 0], [0, 2.65 * tm, 2.65], 60, 20, 0.62, 0.08, 7, 0.12));
    s.add("s", drift([-0.8, wingY, -0.7], [0, 0, 2.88], [-1.85, 1.85 * tw, 0], 40, 30, 0.43, 0.085, 3, 0.12));
    s.add("s", drift([-4.5, wingY, -0.7], [0, 0, 2.88], [1.85, 1.85 * tw, 0], 40, 30, 0.48, 0.085, 5, 0.12));
    // Porch, chimney, hedge, fence, lawns, planters
    s.add("s", drift([-1.05, 2.53, 1.22], [1.3, 0, 0], [0, 0.27, -0.64], 20, 10, 0.75, 0.06, 2, 0.1));
    s.add("s", drift([0.48, 7.68, -1.63], [0.84, 0, 0], [0, 0, -0.79], 12, 12, 0.8, 0.05, 4));
    s.add("s", drift([-6.96, 1.2, 3.62], [0.72, 0, 0], [0, 0, -7.84], 10, 90, 0.72, 0.14, 6));
    s.add("s", drift([2.1, 1.76, -4.56], [4.35, 0, 0], [0, 0, -0.12], 50, 3, 0.9, 0.07, 8, 0.1));
    s.add("s", drift([-6.3, 0.02, 4.97], [1.86, 0, 0], [0, 0, -9.2], 26, 110, 0.4, 0.09, 9, 0.1));
    s.add("s", drift([-7.05, 0.02, 4.97], [0.8, 0, 0], [0, 0, -9.2], 10, 80, 0.6, 0.1, 12, 0.1));
    s.add("s", drift([0.56, 0.02, 4.97], [1.6, 0, 0], [0, 0, -3.7], 26, 50, 0.42, 0.08, 10, 0.1));
    s.add("s", drift([6.47, 0.02, 4.97], [0.3, 0, 0], [0, 0, -9.6], 6, 110, 0.7, 0.1, 11, 0.1));
    s.add("s", drift([2.2, 0.02, 4.98], [4.5, 0, 0], [0, 0, -0.22], 60, 4, 0.6, 0.09, 13, 0.1));
    s.add("s", drift([2.2, 0.02, -3.8], [4.5, 0, 0], [0, 0, -0.75], 50, 10, 0.6, 0.1, 14, 0.1));
    lying(s, this.group);
    const v = new Bins();
    v.add("s", drift([-1.75, 1.99, 0.62], [2.05, 0, 0], [0, 0, -1.24], 40, 24, 0.8, 0.075, 3));
    v.add("s", drift([1.25, 1.235, 0.6], [0.62, -0.17, 0], [0, 0, -1.2], 14, 22, 0.55, 0.05, 8));
    lying(v, this.onVan);
    this.snowman();
    this.wreath();
    this.santaHat();

    // ---------- Fairy lights ----------
    const wire = new Bins(), at: THREE.Vector3[] = [], rnd = random(3);
    const string = (points: V3[], sag: number, step: number) => {
      for (let i = 1; i < points.length; i++) {
        const a = new THREE.Vector3(...points[i - 1]), b = new THREE.Vector3(...points[i]), n = Math.max(1, Math.round(a.distanceTo(b) / 0.62));
        for (let k = 0; k < n; k++) {
          const p = a.clone().lerp(b, k / n), q = a.clone().lerp(b, (k + 1) / n), c = p.clone().add(q).multiplyScalar(0.5);
          c.y -= sag * 2;
          const curve = new THREE.QuadraticBezierCurve3(p, c, q);
          wire.add("w", new THREE.TubeGeometry(curve, 6, 0.008, 4), { color: "#20342a" });
          const m = Math.round(p.distanceTo(q) / step);
          for (let j = 0; j < m; j++) { const l = curve.getPoint((j + 0.5) / m); l.y -= 0.032; at.push(l); }
        }
      }
    };
    string([[-0.74, 4.29, 1.235], [2.32, 4.29, 1.235]], 0.055, 0.155);
    string([[-4.56, 4.17, 2.27], [-2.65, 5.97, 2.27], [-0.72, 4.17, 2.27]], 0.03, 0.155);
    string([[2.06, 2.24, 0.1], [5.1, 2.24, 0.1], [5.1, 2.24, -3.64]], 0.05, 0.17);
    // Round the bush by the door
    for (let i = 0; i < 26; i++) { const a = i * 0.95, y = i / 26; at.push(new THREE.Vector3(0.42 + Math.cos(a) * 0.27 * Math.sqrt(1 - (y * 1.7 - 0.8) ** 2 * 0.8), 0.48 + y * 0.54, 0.92 + Math.sin(a) * 0.27 * Math.sqrt(1 - (y * 1.7 - 0.8) ** 2 * 0.8))); }
    const wires = new THREE.Mesh(wire.merge().get("w")!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    this.bulbs = new THREE.MeshBasicMaterial({ color: "#fff", toneMapped: false });
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 7, 5).scale(1, 1.35, 1), this.bulbs, at.length), o = new THREE.Object3D(), c = new THREE.Color();
    at.forEach((p, i) => { o.position.copy(p); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); bulbs.setColorAt(i, c.set(i % 5 === 0 ? "#fff1cf" : "#ffd98f")); });
    bulbs.frustumCulled = false;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at.flatMap((p) => [p.x, p.y, p.z]), 3));
    g.setAttribute("seed", new THREE.Float32BufferAttribute(at.map(() => rnd()), 1));
    const glow = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: `attribute float seed; uniform float uScale, uTime, uPower, uSnow; varying float a;
        void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); p.z += .08; float t = .72 + .28 * sin(uTime * (1.1 + seed * 1.7) + seed * 40.);
        a = t * uPower * uSnow; gl_PointSize = (.2 + .26 * uPower) * uScale / -p.z; gl_Position = projectionMatrix * p; }`,
      fragmentShader: "uniform sampler2D uMap; varying float a; void main(){ float d = texture2D(uMap, gl_PointCoord).a; gl_FragColor = vec4(1., .72 + d * .2, .34 + d * .3, d * d * a); }",
    }));
    glow.frustumCulled = false;
    glow.renderOrder = 6;
    this.group.add(wires, bulbs, glow);

    // ---------- Falling snow ----------
    const N = 620, f = new THREE.BufferGeometry(), r = random(8);
    f.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: N * 3 }, r), 3));
    f.setAttribute("seed", new THREE.Float32BufferAttribute(Array.from({ length: N }, r), 1));
    this.flakes = new THREE.Points(f, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute float seed; uniform float uScale, uTime, uSnow; varying float a;
        void main(){ float fall = .55 + seed * .5, h = fract(position.y - uTime * fall / 12.);
        vec3 w = vec3(-10. + position.x * 19.5, -2.2 + h * 12., -7. + position.z * 17.);
        w.x += sin(uTime * (.5 + seed * .6) + seed * 30.) * .35 + (1. - h) * .8; w.z += cos(uTime * (.4 + seed * .5) + seed * 50.) * .3;
        vec4 p = modelViewMatrix * vec4(w, 1.); float side = 1. - smoothstep(.72, 1., length(position.xz - .5) * 2. / 1.25);
        a = smoothstep(0., .12, h) * (1. - smoothstep(.86, 1., h)) * side * (.55 + seed * .45) * uSnow;
        gl_PointSize = max(2., (.05 + seed * .06) * uScale / -p.z); gl_Position = projectionMatrix * p; }`,
      fragmentShader: "uniform sampler2D uMap; varying float a; void main(){ gl_FragColor = vec4(1., 1., 1., smoothstep(.15, .75, texture2D(uMap, gl_PointCoord).a) * a); }",
    }));
    this.flakes.frustumCulled = false;
    this.flakes.renderOrder = 11;
    this.group.add(this.flakes);
    stage.scene.add(this.group);
    van.body.add(this.onVan);
    worker.head.add(this.hat);
  }

  /** Whitens what faces up, thickest at the edges of the lawn. */
  private dust(material: THREE.Material, amount: number) {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey(), mine = { value: amount };
    material.onBeforeCompile = (s, r) => {
      before.call(material, s, r);
      Object.assign(s.uniforms, { uSnow: this.u.uSnow, uSnowNoise: this.u.uNoise, uCover: mine });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSnowP, vSnowN;").replace("#include <project_vertex>", /* glsl */ `#include <project_vertex>
        { vec4 sp = vec4(transformed, 1.); vec3 sn = objectNormal;
        #ifdef USE_INSTANCING
          sp = instanceMatrix * sp; sn = mat3(instanceMatrix) * sn;
        #endif
        vSnowP = (modelMatrix * sp).xyz; vSnowN = normalize(mat3(modelMatrix) * sn); }`);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSnowP, vSnowN; uniform sampler2D uSnowNoise; uniform float uSnow, uCover; float gSnow;")
        .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
          {
            float n = texture2D(uSnowNoise, vSnowP.xz * .31).r * .55 + texture2D(uSnowNoise, vSnowP.xz * 1.9 + vSnowP.y).g * .45;
            float rim = min(min(vSnowP.x + 7.2, 6.8 - vSnowP.x), min(vSnowP.z + 4.9, abs(5. - vSnowP.z)));
            float low = 1. - step(.2, vSnowP.y);
            float cover = uCover + low * (.16 * (1. - smoothstep(0., .9, rim)) - .1);
            float face = smoothstep(.3, .8, abs(normalize(vSnowN).y));
            gSnow = face * smoothstep(1. - cover - .07, 1. - cover + .1, n + .06) * uSnow;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .955, 1.), gSnow * .94);
          }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .9, gSnow);");
    };
    material.customProgramCacheKey = () => `${key}-snow`;
    material.needsUpdate = true;
  }

  private solid(b: Bins, to: THREE.Object3D) {
    const m = new THREE.Mesh(b.merge().get("k")!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    return m;
  }

  private snowman() {
    const b = new Bins(), k = "k", x = 1.42, z = 1.72, ball = (y: number, r: number, sy = 0.92) => b.add(k, new THREE.SphereGeometry(r, 22, 16).scale(1, sy, 1).translate(0, y, 0), { color: SNOW });
    ball(0.25, 0.29); ball(0.64, 0.205); ball(0.95, 0.15, 1);
    b.add(k, new THREE.ConeGeometry(0.024, 0.17, 8).rotateX(Math.PI / 2).translate(0, 0.95, 0.21), { color: "#ef7a22" });
    for (const s of [1, -1]) b.add(k, new THREE.SphereGeometry(0.017, 8, 6).translate(s * 0.052, 0.995, 0.136), { color: "#15181b" });
    for (let i = -2; i <= 2; i++) b.add(k, new THREE.SphereGeometry(0.011, 6, 5).translate(i * 0.027, 0.893 + i * i * 0.006, 0.142 - i * i * 0.003), { color: "#15181b" });
    for (const y of [0.58, 0.68, 0.76]) b.add(k, new THREE.SphereGeometry(0.018, 8, 6).translate(0, y, 0.2 - Math.abs(y - 0.63) * 0.25), { color: "#15181b" });
    // Triton blue scarf, and arms from the hedge
    b.add(k, new THREE.TorusGeometry(0.125, 0.036, 8, 22).rotateX(Math.PI / 2).translate(0, 0.825, 0), { color: "#1470bd" });
    b.box(k, [0.05, 0.56, 0.17], [0.12, 0.83, 0.2], { color: "#1470bd" }); b.box(k, [0.05, 0.54, 0.168], [0.12, 0.57, 0.202], { color: "#ffffff" });
    for (const s of [1, -1]) { b.beam(k, [s * 0.17, 0.68, 0], [s * 0.45, 0.88, 0.05], 0.018, 0.018, { color: "#5b4433" }); b.beam(k, [s * 0.37, 0.82, 0.035], [s * 0.42, 0.97, 0.07], 0.012, 0.012, { color: "#5b4433" }); }
    // One of Matt's caps
    b.add(k, new THREE.SphereGeometry(0.142, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1).translate(0, 1.012, 0), { color: "#1470bd" });
    b.add(k, new THREE.CylinderGeometry(0.115, 0.115, 0.012, 18).scale(1, 1, 0.9).translate(0, 1.018, 0.12), { color: "#0f5a9b" });
    const m = this.solid(b, this.group);
    m.position.set(x, 0.02, z);
    m.rotation.y = 0.45;
  }

  private wreath() {
    const b = new Bins(), k = "k", rnd = random(17), R = 0.2, greens = ["#24522a", "#2f6a34", "#1d4323", "#3d7a3c"];
    b.add(k, new THREE.TorusGeometry(R, 0.042, 8, 26), { color: "#1f4a26" });
    for (let i = 0; i < 150; i++) {
      const a = rnd() * 6.283, out = (rnd() - 0.5) * 1.7, g = new THREE.ConeGeometry(0.014, 0.095, 4).translate(0, 0.045, 0).rotateX(0.5 + rnd() * 0.5).rotateZ(-a - Math.PI / 2 + out);
      b.add(k, g.translate(Math.cos(a) * (R + (rnd() - 0.5) * 0.05), Math.sin(a) * (R + (rnd() - 0.5) * 0.05), 0.015 + rnd() * 0.02), { color: greens[i % 4] });
    }
    for (let i = 0; i < 13; i++) { const a = i * 0.51 + rnd() * 0.2; b.add(k, new THREE.SphereGeometry(0.018, 8, 6).translate(Math.cos(a) * (R + (rnd() - 0.5) * 0.06), Math.sin(a) * (R + (rnd() - 0.5) * 0.06), 0.062), { color: i % 4 ? "#d3202b" : "#f4c95a" }); }
    for (const s of [1, -1]) {
      b.add(k, new THREE.SphereGeometry(1, 12, 8).scale(0.068, 0.04, 0.024).rotateZ(s * 0.3).translate(s * 0.062, -R + 0.012, 0.075), { color: "#c4161f" });
      b.beam(k, [s * 0.012, -R, 0.07], [s * 0.06, -R - 0.15, 0.06], 0.036, 0.01, { color: "#a81119" });
    }
    b.add(k, new THREE.SphereGeometry(0.026, 10, 8).translate(0, -R + 0.005, 0.088), { color: "#d91f2a" });
    this.solid(b, this.group).position.set(-0.4, 1.6, 0.545);
  }

  private santaHat() {
    const b = new Bins(), k = "k", rings: [number, number, number, number][] = [[0, 1.675, 0, 0.17], [0, 1.72, 0, 0.17], [0, 1.78, -0.012, 0.15], [0.012, 1.84, -0.035, 0.118], [0.045, 1.885, -0.07, 0.086], [0.1, 1.9, -0.105, 0.058], [0.152, 1.872, -0.135, 0.036], [0.176, 1.815, -0.15, 0.022]];
    const path = new THREE.CatmullRomCurve3(rings.map(([x, y, z]) => new THREE.Vector3(x, y - 1.43, z))), N = 22, S = 20, pos: number[] = [], idx: number[] = [], right = new THREE.Vector3(1, 0, 0), t = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const at = (i / N) * (rings.length - 1), j = Math.min(rings.length - 2, Math.floor(at)), rad = THREE.MathUtils.lerp(rings[j][3], rings[j + 1][3], at - j) * (1 + 0.035 * Math.sin(i * 1.4));
      path.getPoint(at / (rings.length - 1), p);
      path.getTangent(at / (rings.length - 1), t);
      right.addScaledVector(t, -right.dot(t)).normalize();
      w.crossVectors(right, t);
      for (let q = 0; q < S; q++) { const a = (q / S) * Math.PI * 2, c = Math.cos(a) * rad, n = Math.sin(a) * rad * 1.05; pos.push(p.x + right.x * c + w.x * n, p.y + right.y * c + w.y * n, p.z + right.z * c + w.z * n); if (i) { const e = (i - 1) * S + q, f = (i - 1) * S + ((q + 1) % S); idx.push(e, e + S, f, f, e + S, f + S); } }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    b.add(k, g, { color: "#c8141d" });
    // Fluffy band and bobble
    const rnd = random(2);
    const fluff = (geo: THREE.BufferGeometry, amount: number) => { const q = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < q.count; i++) { const f = (rnd() - 0.3) * amount; q.setXYZ(i, q.getX(i) + n.getX(i) * f, q.getY(i) + n.getY(i) * f, q.getZ(i) + n.getZ(i) * f); } return geo; };
    b.add(k, fluff(new THREE.TorusGeometry(0.168, 0.031, 9, 34).rotateX(Math.PI / 2 - 0.1).scale(1, 1.1, 1.06), 0.007).translate(0, 1.688 - 1.43, 0.002), { color: "#fbfbf8" });
    b.add(k, fluff(new THREE.SphereGeometry(0.043, 14, 10), 0.009).translate(0.18, 1.79 - 1.43, -0.152), { color: "#fbfbf8" });
    this.solid(b, this.hat);
  }

  show(on: boolean, instant: boolean) {
    this.want = on ? 1 : 0;
    if (instant) this.u.uSnow.value = this.want;
    this.apply();
  }
  private apply() {
    const v = this.u.uSnow.value > 0.001;
    this.group.visible = this.hat.visible = this.onVan.visible = v;
  }

  /** Returns true while the snow is settling or clearing. */
  step(dt: number, scale: number, now: Sky, reduced: boolean) {
    const { uSnow, uTime, uPower, uScale } = this.u, before = uSnow.value;
    uTime.value += dt;
    uScale.value = scale;
    uPower.value = 0.5 + 0.5 * now.rooms;
    this.bulbs.color.setScalar(0.92 + now.rooms * 0.35);
    this.flakes.visible = !reduced;
    if (before === this.want) return false;
    uSnow.value = THREE.MathUtils.clamp(before + Math.sign(this.want - before) * dt * 0.9, 0, 1);
    this.apply();
    return true;
  }
}
