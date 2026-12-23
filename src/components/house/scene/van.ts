import * as THREE from "three";
import { Bins } from "./geometry";
import { canvas, loadImage, texture } from "./textures";

// Everything is measured off the photo of the real van. Photo pixels: x 30-1510, ground at y 832, 338px per metre.
const PX = 338, LEFT = 30, GROUND = 832, L = 1480 / PX, TOP = 700 / PX;
const mx = (x: number) => (x - LEFT) / PX - L / 2;
const my = (y: number) => (GROUND - y) / PX;

/** Outline from the rear bumper, over the roof, round the front bumper and back underneath. */
const OUTLINE: [number, number][] = [
  [60, 708], [44, 690], [46, 625], [62, 600], [72, 480], [88, 340], [112, 215], [140, 182], [220, 171], [420, 165], [600, 168], [740, 180],
  [820, 197], [880, 222], [960, 262], [1060, 317], [1150, 368], [1190, 384], [1280, 404], [1370, 430], [1430, 456], [1475, 492], [1497, 545], [1508, 600], [1508, 660], [1490, 696], [1440, 712], [1300, 716], [1000, 714], [700, 714], [400, 714], [160, 714], [80, 712], [60, 708],
];
const HALF = 0.9;
const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);
/** Half width: leans in above the waistline, tapers round the nose. */
const half = (x: number, y: number) =>
  HALF * (1 - 0.15 * smooth(1.05, 2.05, y) ** 1.2 - 0.17 * smooth(1.45, 2.3, x) ** 1.6 - 0.04 * smooth(-1.9, -2.25, x));

function livery(logo: HTMLImageElement | null, font: string, flip: boolean) {
  const W = 2048, H = 1024, [c, g] = canvas(W, H);
  const sx = W / 1480, sy = H / 700;
  const base = () => (flip ? g.setTransform(-sx, 0, 0, sy, W + LEFT * sx, -132 * sy) : g.setTransform(sx, 0, 0, sy, -LEFT * sx, -132 * sy));
  base();
  const path = (fill: string, d: string) => { g.fillStyle = fill; g.fill(new Path2D(d)); };
  const line = (d: string, w = 2, s = "#8f9ba5") => { g.strokeStyle = s; g.lineWidth = w; g.stroke(new Path2D(d)); };
  // Lettering is placed by its left edge in the photo, and stays readable on the mirrored side
  const text = (t: string, x: number, y: number, size: number, weight = 700, centre = false, fill = "#1a2440") => {
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = fill;
    const w = g.measureText(t).width, l = centre ? x - w / 2 : x;
    g.save();
    if (flip) { g.translate(l + w, y); g.scale(-1, 1); } else g.translate(l, y);
    g.fillText(t, 0, 0);
    g.restore();
  };
  g.fillStyle = "#fdfeff";
  g.fillRect(0, 100, 1600, 800);

  path("#35a3e3", "M244 582C290 470 400 425 510 450C600 470 660 510 692 549C600 520 480 520 432 566C392 625 440 700 628 707L441 713C430 640 385 585 330 577C300 573 270 576 244 582Z");
  path("#8fcdf3", "M412 588C430 525 560 505 692 549C600 535 505 548 482 590C466 640 500 668 520 676C450 668 405 635 412 588Z");
  path("#1377c9", "M372 592C392 572 425 570 446 572C405 610 440 700 628 707L441 713C436 660 415 620 372 592Z");
  // Pressed panel and shut lines
  line("M190 210H640Q704 214 706 280V360Q704 414 640 416H170Q120 412 122 350L140 260Q152 212 190 210Z", 3, "#c5cfd6");
  line("M722 192Q726 420 772 700M722 192L880 212Q1000 250 1145 400Q1170 480 1148 655Q1140 690 1060 692L772 700", 2.5);
  line("M772 640H1150", 1.5, "#c5cfd6");
  line("M1165 392Q1300 420 1372 448", 2, "#aab5bd");
  // Side window
  path("#10171d", "M764 228Q880 226 966 268Q1040 312 1098 372L1100 436L812 420Q790 400 764 228Z");
  const glass = g.createLinearGradient(780, 230, 1000, 430);
  glass.addColorStop(0, "#a8bfcc"); glass.addColorStop(0.38, "#55707f"); glass.addColorStop(0.42, "#33485a"); glass.addColorStop(1, "#18242d");
  g.fillStyle = glass;
  g.fill(new Path2D("M778 238Q880 238 956 276Q1010 310 1042 350L1044 422L822 410Q800 392 778 238Z"));
  path("#10171d", "M1112 372L1206 440L1152 444L1124 430Z");
  // Handle, repeater, headlight, tail light
  path("#1c242b", "M787 466H870V478H787Z");
  path("#a9b4bb", "M806 462Q828 456 850 462V484Q828 492 806 484Z");
  path("#1c242b", "M790 467H868V477H790Z");
  path("#e9eef1", "M1178 524H1198V533H1178Z");
  path("#7b8b96", "M1370 430Q1450 440 1482 492L1424 494Q1390 480 1370 430Z");
  path("#a3151f", "M56 402L84 404L82 562L52 556Z");
  path("#dd3a3e", "M60 410L80 411L79 470L57 468Z");
  // Black bumpers, sills and arches
  path("#23292e", "M0 612L90 618Q160 625 172 660L176 760H0Z");
  path("#23292e", "M1386 575Q1440 548 1520 542V760H1380Z");
  path("#23292e", "M430 712L1160 690V760H430Z");
  for (const x of [270, 1275]) path("#15191c", `M${x - 122} 760V730A122 122 0 0 1 ${x + 122} 730V760Z`);

  if (logo) {
    const w = 236, h = (w * logo.naturalHeight) / logo.naturalWidth;
    g.save();
    if (flip) { g.translate(203 + w, 218); g.scale(-1, 1); } else g.translate(203, 218);
    g.drawImage(logo, 0, 0, w, h);
    g.restore();
  }
  ["Exterior", "Cleaning", "Services"].forEach((t, i) => text(t, 487, 281 + i * 49, 43, 600));
  text("Get in touch today for a", 594, 449, 17.5, 600, true);
  text("free quote!", 594, 470, 17.5, 600, true);
  const dot = (x: number, y: number, r: number) => { g.fillStyle = "#1a2440"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  dot(449, 501, 12); dot(446, 531, 8); dot(446, 552, 8);
  g.fillStyle = "#fff";
  g.beginPath(); g.roundRect(444, 493, 10, 16, 3); g.fill();
  g.fillRect(441, 528, 10, 6);
  g.strokeStyle = "#fff"; g.lineWidth = 1.4; g.beginPath(); g.arc(446, 552, 4.5, 0, 7); g.stroke();
  text("07585172895", 468, 512, 35, 700);
  text("contact@tritonexteriorcleaning.co.uk", 467, 537, 14.6, 600);
  text("www.tritonexteriorcleaning.co.uk", 467, 557, 14.6, 600);
  ["Driveways & Patios", "Gutter Cleaning & Clearance", "Pressure Washing", "Fascias & Soffits", "Windows & Conservatories", "More Services Available on Request"]
    .forEach((t, i) => { dot(887, 474 + i * 18, 3); text(t, 895, 479 + i * 18, 13, 600); });
  ["#0b0f14", "#1b2f9e", "#d8327f"].forEach((f, i) => { g.fillStyle = f; g.beginPath(); g.roundRect(182 + i * 61, 458, 43, 43, 9); g.fill(); });
  text("♪", 194, 491, 32, 700, false, "#fff");
  text("f", 258, 494, 36, 700, false, "#fff");
  g.strokeStyle = "#fff"; g.lineWidth = 3;
  g.beginPath(); g.roundRect(313, 467, 25, 25, 7); g.stroke();
  g.beginPath(); g.arc(325.5, 479.5, 6, 0, 7); g.stroke();
  text("@TritonExteriorCleaning", 163, 521, 14.6, 600);
  return texture(c);
}

function rear(logo: HTMLImageElement | null, font: string) {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = "#fbfcfd";
  g.fillRect(0, 0, 1024, 1024);
  const l = g.createLinearGradient(0, 90, 200, 400);
  l.addColorStop(0, "#9fb6c3"); l.addColorStop(0.5, "#4b6474"); l.addColorStop(1, "#1c2933");
  for (const x of [130, 540]) {
    g.fillStyle = "#10171d"; g.beginPath(); g.roundRect(x, 90, 354, 320, 40); g.fill();
    g.fillStyle = l; g.beginPath(); g.roundRect(x + 16, 106, 322, 288, 30); g.fill();
  }
  g.strokeStyle = "#95a1aa"; g.lineWidth = 6;
  g.beginPath(); g.moveTo(512, 40); g.lineTo(512, 1024); g.stroke();
  g.strokeRect(80, 40, 864, 1100);
  if (logo) g.drawImage(logo, 160, 470, 300, (300 * logo.naturalHeight) / logo.naturalWidth);
  g.fillStyle = "#1a2440"; g.font = `700 46px ${font}`;
  g.fillText("07585172895", 556, 610);
  g.fillStyle = "#1c242b"; g.beginPath(); g.roundRect(556, 780, 130, 34, 14); g.fill();
  return texture(c);
}

function wheelFace() {
  const [c, g] = canvas(256, 256);
  g.translate(128, 128);
  const l = g.createRadialGradient(-20, -30, 10, 0, 0, 126);
  l.addColorStop(0, "#f2f5f7"); l.addColorStop(0.55, "#c3cbd1"); l.addColorStop(0.8, "#dfe5e8"); l.addColorStop(1, "#8f9aa2");
  g.fillStyle = l;
  g.beginPath(); g.arc(0, 0, 127, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) {
    g.save(); g.rotate((i / 9) * Math.PI * 2);
    g.fillStyle = "#2b3238"; g.beginPath(); g.ellipse(0, -84, 17, 13, 0, 0, 7); g.fill();
    g.strokeStyle = "rgb(255 255 255 / .55)"; g.lineWidth = 3; g.beginPath(); g.ellipse(0, -84, 19, 15, 0, 0.3, 2.8); g.stroke();
    g.restore();
  }
  g.strokeStyle = "#98a3ab"; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 52, 0, 7); g.stroke();
  g.fillStyle = "#aab4bb"; g.beginPath(); g.arc(0, 0, 25, 0, 7); g.fill();
  g.fillStyle = "#6c777f"; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill();
  return texture(c);
}

export type Van = { group: THREE.Group; body: THREE.Group; /** Turn the wheels for this distance travelled. */ roll: (metres: number) => void };

/** Triton's van. Nose towards +x, centred, standing on y = 0. Livery on both sides. */
export async function buildVan(): Promise<Van> {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-poppins").trim() || "sans-serif";
  const [logo] = await Promise.all([loadImage("/logo.webp"), document.fonts.load(`700 20px ${family}`).catch(() => null), document.fonts.load(`600 20px ${family}`).catch(() => null)]);

  const curve = new THREE.CatmullRomCurve3(OUTLINE.map(([x, y]) => new THREE.Vector3(mx(x), my(y), 0)), false, "catmullrom", 0.35);
  const N = 220, R = 0.13;
  const rim = curve.getPoints(N);
  const out = rim.map((_, i) => {
    const a = rim[Math.max(0, i - 1)], b = rim[Math.min(N, i + 1)];
    return new THREE.Vector3(-(b.y - a.y), b.x - a.x, 0).normalize();
  });

  const surface = (cols: number, rows: number, at: (i: number, j: number) => { p: THREE.Vector3; uv: [number, number] }, turned: boolean) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
      const v = at(i, j);
      pos.push(v.p.x, v.p.y, v.p.z);
      uv.push(...v.uv);
      if (i < cols && j < rows) {
        const a = i * (rows + 1) + j, b = a + rows + 1;
        if (turned) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  // Each side: rings running in from the outline to a spine, rounded over at the edge
  const steps = [0, 0.004, 0.015, 0.035, 0.06, 0.095, 0.13];
  const ROWS = steps.length + 5;
  const side = (s: 1 | -1) => surface(N, ROWS, (i, j) => {
    const p = rim[i], core = new THREE.Vector3(THREE.MathUtils.clamp(p.x, -1.6, 1.35), 0.72, 0);
    const d = core.clone().sub(p), len = d.length();
    const e = j < steps.length ? steps[j] : R + ((len - R) * (j - steps.length + 1)) / (ROWS - steps.length + 1);
    const q = p.clone().addScaledVector(d, Math.min(1, e / len));
    if (j === ROWS) q.copy(core);
    const k = Math.max(0, R - e);
    q.z = s * (half(q.x, q.y) - R + Math.sqrt(R * R - k * k));
    const u = (q.x + L / 2) / L;
    return { p: q, uv: [s > 0 ? u : 1 - u, q.y / TOP] };
  }, s > 0);

  /** Skin across the width between two points along the outline. */
  const skin = (a: number, b: number, inset: number, lift: number, taper = 0) => {
    const i0 = Math.round(a * N), n = Math.round(b * N) - i0;
    return surface(n, 12, (i, j) => {
      const k = i0 + i, w = (j / 12) * 2 - 1, p = rim[k].clone().addScaledVector(out[k], lift);
      const h = half(rim[k].x, rim[k].y) - R - inset - taper * (i / n);
      // Slight crown, so highlights roll across the roof and screen
      p.addScaledVector(out[k], (1 - w * w) * 0.02);
      p.z = w * h;
      return { p, uv: [1 - j / 12, i / n], };
    }, true);
  };

  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = body, shadow = true) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = shadow;
    o.receiveShadow = true;
    to.add(o);
    return o;
  };
  const paint = (map: THREE.Texture | null, color = "#ffffff") => new THREE.MeshPhysicalMaterial({ map, color, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 1.45, side: THREE.DoubleSide });
  mesh(side(1), paint(livery(logo, family, false)));
  mesh(side(-1), paint(livery(logo, family, true)));
  mesh(skin(0, 1, 0, 0), paint(null, "#fdfeff"));

  // Where along the outline a photo position falls
  const along = (x: number, y: number) => {
    let best = 0, d = Infinity;
    rim.forEach((p, i) => { const e = Math.hypot(p.x - mx(x), p.y - my(y)); if (e < d) { d = e; best = i; } });
    return best / N;
  };
  const glass = new THREE.MeshPhysicalMaterial({ color: "#1c2a33", roughness: 0.06, clearcoat: 1, envMapIntensity: 1.7, side: THREE.DoubleSide });
  mesh(skin(along(862, 214), along(1152, 370), -0.035, 0.008), glass, body, false);
  mesh(skin(along(66, 560), along(116, 205), -0.02, 0.008), paint(rear(logo, family)), body, false);

  const b = new Bins(), sideAt = (x: number, y: number) => half(mx(x), my(y));
  // Bumpers wrap the ends
  const black = "#23292e";
  mesh(skin(0, along(62, 600), -0.07, 0.025), new THREE.MeshStandardMaterial({ color: black, roughness: 0.75, side: THREE.DoubleSide }));
  mesh(skin(along(1500, 555), along(1440, 712), -0.08, 0.02), new THREE.MeshStandardMaterial({ color: black, roughness: 0.75, side: THREE.DoubleSide }));
  const bar = (key: string, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, color: string, r = 0.02) => {
    const w = mx(x1) - mx(x0), h = my(y0) - my(y1), s = new THREE.Shape();
    const k = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
    s.moveTo(k, 0); s.lineTo(w - k, 0); s.quadraticCurveTo(w, 0, w, k); s.lineTo(w, h - k); s.quadraticCurveTo(w, h, w - k, h);
    s.lineTo(k, h); s.quadraticCurveTo(0, h, 0, h - k); s.lineTo(0, k); s.quadraticCurveTo(0, 0, k, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.abs(z1 - z0), bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
    g.translate(mx(x0), my(y1), Math.min(z0, z1));
    b.add(key, g, { color });
  };
  for (const s of [1, -1]) {
    const z = s * sideAt(800, 600);
    bar("trim", 463, 580, 765, 625, z - s * 0.02, z + s * 0.022, black, 0.05);
    bar("trim", 770, 580, 1105, 625, z - s * 0.02, z + s * 0.022, black, 0.05);
    // Door mirror
    const m = new THREE.SphereGeometry(1, 20, 14).scale(0.085, 0.13, 0.12).translate(mx(1072), my(398), s * (sideAt(1072, 398) + 0.13));
    b.add("trim", m, { color: "#1f262b" });
    b.beam("trim", [mx(1085), my(425), s * 0.8], [mx(1075), my(420), s * (sideAt(1072, 398) + 0.1)], 0.07, 0.05, { color: "#1f262b" });
    // Tail light on the corner, headlight on the nose
    b.add("lamp", new THREE.CapsuleGeometry(0.052, 0.36, 6, 12).scale(0.8, 1, 1.2).rotateZ(-0.06).translate(mx(76), my(478), s * (sideAt(76, 478) - 0.055)), { color: "#c01d28" });
    b.add("lamp", new THREE.SphereGeometry(1, 24, 16).scale(0.19, 0.07, 0.13).rotateZ(-0.55).rotateY(s * 0.42).translate(mx(1432), my(481), s * (sideAt(1432, 481) - 0.115)), { color: "#c4d3dc" });
  }
  // Grille and lower intake
  const nose = (y0: number, y1: number, w: number, color: string) => {
    const x = mx(1500);
    b.box("trim", [x - 0.05, my(y0), -w], [x + 0.045, my(y1), w], { color });
  };
  nose(584, 556, 0.42, "#14181b");
  nose(676, 628, 0.5, "#0e1113");

  // Tubular roof rack: raised hoop, lower rails, feet
  const tube = (pts: [number, number, number][], r: number, closed = false) =>
    b.add("rack", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, "catmullrom", 0.12), pts.length * 12, r, 10, closed), { color: "#15191d" });
  const rw = 0.66, x0 = mx(92), x1 = mx(850), yt = my(80), yl = my(134);
  for (const s of [1, -1]) {
    tube([[x0, yl, s * rw], [x0 + 0.03, yt - 0.09, s * rw], [x0 + 0.14, yt, s * rw], [mx(500), yt - 0.02, s * rw], [mx(755), yt - 0.05, s * rw], [mx(800), yt - 0.09, s * rw], [x1, yl - 0.07, s * rw]], 0.02);
    tube([[x0, yl, s * rw], [mx(500), yl, s * rw], [mx(800), yl - 0.03, s * rw], [x1, yl - 0.07, s * rw]], 0.019);
    for (const x of [205, 470, 780]) b.box("rack", [mx(x) - 0.07, my(172), s * rw - 0.03], [mx(x) + 0.07, yl, s * rw + 0.03], { color: "#15191d" });
    for (const x of [262, 420, 625]) b.beam("rack", [mx(x), yl, s * rw], [mx(x), yt - 0.02, s * rw], 0.035, 0.035, { color: "#15191d" });
  }
  for (const x of [120, 205, 340, 470, 625, 780]) b.beam("rack", [mx(x), yl, -rw], [mx(x), yl, rw], 0.034, 0.034, { color: "#15191d" });
  tube([[x0 + 0.14, yt, -rw], [x0 + 0.14, yt, rw]], 0.02);
  tube([[x1, yl - 0.07, -rw], [x1, yl - 0.07, rw]], 0.02);
  for (const s of [1, -1]) for (const x of [x0, x1]) b.add("rack", new THREE.SphereGeometry(0.024, 10, 8).translate(x, x === x0 ? yl : yl - 0.07, s * rw), { color: "#15191d" });

  const mats: Record<string, THREE.Material> = {
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    rack: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.3 }),
    lamp: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.15, clearcoat: 1 }),
  };
  for (const [k, g] of b.merge()) mesh(g, mats[k]);

  // Wheels
  const wr = 0.31, tyre = new THREE.LatheGeometry([[0.2, -0.09], [0.285, -0.095], [0.306, -0.075], [wr, -0.04], [wr, 0.04], [0.306, 0.075], [0.285, 0.095], [0.215, 0.09], [0.2, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateX(Math.PI / 2);
  const face = new THREE.LatheGeometry([[0, 0.075], [0.07, 0.075], [0.1, 0.05], [0.16, 0.062], [0.2, 0.05], [0.218, 0.086]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateX(Math.PI / 2);
  const fp = face.attributes.position, fuv = face.attributes.uv;
  for (let i = 0; i < fp.count; i++) fuv.setXY(i, 0.5 + fp.getX(i) / 0.436, 0.5 + fp.getY(i) / 0.436);
  const rubber = new THREE.MeshStandardMaterial({ color: "#1b1e20", roughness: 0.9, side: THREE.DoubleSide });
  const steel = new THREE.MeshStandardMaterial({ map: wheelFace(), roughness: 0.32, metalness: 0.35, side: THREE.DoubleSide });
  const wheels: THREE.Group[] = [];
  for (const x of [270, 1275]) for (const s of [1, -1]) {
    const w = new THREE.Group(), turn = new THREE.Group();
    mesh(tyre, rubber, turn);
    mesh(face, steel, turn, false);
    if (s < 0) w.rotation.y = Math.PI;
    w.add(turn);
    w.position.set(mx(x), wr, s * 0.82);
    group.add(w);
    turn.userData.dir = s;
    wheels.push(turn);
  }
  return { group, body, roll: (m) => wheels.forEach((w) => { w.rotation.z = (-m / wr) * w.userData.dir; }) };
}
