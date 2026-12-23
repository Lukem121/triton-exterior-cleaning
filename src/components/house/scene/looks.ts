import * as THREE from "three";
import type { ServiceId } from "@/lib/site";
import { doorHex, type Look } from "../look";
import { Bins } from "./geometry";
import { DRIVE, EAVES, FRAMES, HOLES, houseModel, type HouseModel } from "./house";
import { createWipe, debris, grimy, painted, wiped, type Wipe } from "./materials";
import type { Part } from "./parts";
import { random } from "./textures";

type Hole = [number, number, number, number];

// ---------- Black and white timber framing ----------
let oak: THREE.BufferGeometry | undefined;
function timberGeometry() {
  if (oak) return oak;
  const b = new Bins(), rnd = random(5), color = () => new THREE.Color("#2a2420").offsetHSL(0, 0, (rnd() - 0.5) * 0.035);
  const LOW = 0.36, MID = 2.5, HIGH = 4.6;
  /** Corner posts, rails and window posts, plus uprights at the places given for each floor. */
  const frame = (m: THREE.Matrix4, x0: number, x1: number, holes: Hole[], down: number[], up: number[], mid = MID, plate = true) => {
    const bar = (a: number, c: number, d: number, e: number, out = 0.04) => { if (d - a > 0.06 && e - c > 0.06) b.box("oak", [a, c, -0.02], [d, e, out + rnd() * 0.006], { matrix: m, color: color() }); };
    const slant = (p: [number, number], q: [number, number], w = 0.13) => b.beam("oak", [p[0], p[1], 0.012], [q[0], q[1], 0.012], 0.05, w, { matrix: m, color: color() });
    /** Upright, broken wherever there is a window or door. */
    const post = (x: number, w: number, from: number, to: number) => {
      let bits: [number, number][] = [[from, to]];
      for (const h of holes) if (x + w / 2 > h[0] - 0.1 && x - w / 2 < h[2] + 0.1) bits = bits.flatMap(([p, q]) => [[p, Math.min(q, h[1] - 0.12)], [Math.max(p, h[3] + 0.2), q]] as [number, number][]);
      for (const [p, q] of bits) bar(x - w / 2, p, x + w / 2, q);
    };
    bar(x0, mid, x1, mid + 0.24, 0.06);
    if (plate) bar(x0, 4.4, x1, 4.7, 0.05); else bar(x0, 4.58, x1, 4.78, 0.055);
    bar(x0, LOW, x1, LOW + 0.1, 0.05);
    post(x0 + 0.08, 0.16, LOW, HIGH); post(x1 - 0.08, 0.16, LOW, HIGH);
    for (const x of down) post(x, 0.11, LOW, mid);
    for (const x of up) post(x, 0.11, mid, HIGH);
    return { bar, slant, post };
  };
  // Nothing across the doorway
  const f = frame(FRAMES.front, -1.1, 2.02, HOLES.front, [0.3, 1.78, 0.92, 1.28], [-0.92, -0.4, 0.14, 0.5, 1.1, 1.7]);
  f.slant([1.92, 2.8], [1.72, 3.6], 0.09);
  const G = -2.65, w = frame(FRAMES.wing, -4.22, -1.08, HOLES.wing, [-3.7, -3.15, -2.65, -2.15, -1.6], [-3.42, -2.87, -2.43, -1.88], 2.4, false);
  for (const s of [1, -1]) {
    // Braces either side of the upstairs window
    w.slant([G + s * 1.42, 2.72], [G + s * 0.84, 3.52]); w.slant([G + s * 1.42, 4.5], [G + s * 0.84, 3.7]);
    // Rafters, short uprights and a pair of braces up in the gable
    w.slant([G + s * 1.62, EAVES + 0.02], [G, EAVES + 1.56], 0.16);
    w.post(G + s * 0.52, 0.1, 4.7, 5.6); w.post(G + s * 1, 0.1, 4.7, 5.14);
    w.slant([G + s * 0.05, 5.5], [G + s * 0.47, 4.86], 0.1);
  }
  w.post(G, 0.13, 4.7, 6.05);
  const r = frame(FRAMES.right, -0.62, 4, HOLES.right, [0.05, 0.6, 1.2, 1.8, 2.4, 3, 3.5], [0.93, 1.42, 1.78, 2.27, -0.2, 3.4], MID, false);
  const l = frame(FRAMES.left, -4, 0.6, [], [-3.4, -2.8, -2.2, -1.6, -1, -0.4, 0.1], [-2.8, -2.2, -1.6, -1, -0.4], MID, false);
  for (const [side, c] of [[r, 1.7], [l, -1.7]] as const) for (const s of [1, -1]) {
    side.slant([c + s * 2.2, 2.8], [c + s * 1.1, 4.5]);
    side.slant([c + s * 2.32, EAVES], [c, EAVES + 1.97], 0.16);
    for (const [d, top] of [[0.55, 6.1], [1.1, 5.65], [1.65, 5.15]]) side.post(c + s * d, 0.1, 4.7, top);
    if (s > 0) side.post(c, 0.13, 4.7, 6.5);
  }
  const t = frame(FRAMES.turn, -1.92, -0.6, [], [-1.48, -1.04], [], 2.4);
  t.slant([-1.76, 2.72], [-1.26, 4.35]); t.slant([-0.76, 2.72], [-1.26, 4.35]);
  frame(FRAMES.left, 0.6, 1.92, [], [1.04, 1.48], [1.04, 1.48], 2.4);
  return (oak = b.merge().get("oak")!);
}

// ---------- Brick up to the damp course, when the walls above are rendered ----------
let plinth: THREE.BufferGeometry | undefined;
function plinthGeometry() {
  if (plinth) return plinth;
  const b = new Bins();
  for (const [x0, x1] of [[-1.07, -0.93], [0.13, 2.03]]) b.box("k", [x0, 0, 0.6], [x1, 0.36, 0.63]);
  b.box("k", [2, 0, -0.1], [2.03, 0.36, 0.63]); b.box("k", [-4.23, 0, -4], [-4.2, 0.36, 0.6]);
  return (plinth = b.merge().get("k")!);
}

// ---------- Other driveways ----------
const drives: Partial<Record<Look["drive"], THREE.BufferGeometry>> = {};
function driveGeometry(kind: "tarmac" | "concrete") {
  if (drives[kind]) return drives[kind]!;
  const b = new Bins(), rnd = random(9), c = (hex: string, v: number) => new THREE.Color(hex).offsetHSL(0, 0, (rnd() - 0.5) * v);
  const [main, path] = DRIVE;
  if (kind === "concrete") {
    b.box("k", [main[0], 0.005, main[1]], [main[2], 0.045, main[3]], { color: "#6d675c" }); b.box("k", [path[0], 0.005, path[1]], [path[2], 0.045, path[3]], { color: "#6d675c" });
    const w = (main[2] - main[0]) / 3, d = (main[3] - main[1]) / 2;
    for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) b.paver("k", main[0] + x * w + 0.012, main[1] + z * d + 0.012, main[0] + (x + 1) * w - 0.012, main[1] + (z + 1) * d - 0.012, 0.02, 0.078, 0.02, c("#c3beb2", 0.035));
    b.paver("k", path[0] + 0.012, path[1], path[2] - 0.012, path[3] - 0.012, 0.02, 0.078, 0.02, c("#c3beb2", 0.03));
  } else {
    const kerb = (x0: number, z0: number, x1: number, z1: number) => {
      const along = x1 - x0 > z1 - z0, len = along ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 0.3));
      for (let i = 0; i < n; i++) { const p = (len * i) / n, q = (len * (i + 1)) / n; b.paver("k", (along ? x0 + p : x0) + 0.006, (along ? z0 : z0 + p) + 0.006, (along ? x0 + q : x1) - 0.006, (along ? z1 : z0 + q) - 0.006, 0.02, 0.084, 0.012, c("#a5a49d", 0.05)); }
    };
    for (const r of DRIVE) b.box("k", [r[0] + 0.02, 0.005, r[1] - (r === main ? 0 : 0.02)], [r[2] - 0.02, 0.072, r[3] - 0.02], { color: "#3d4045" });
    kerb(-4.4, 1.95, -4.26, 5); kerb(0.36, 1.06, 0.5, 5); kerb(-1.05, 1.06, -0.91, 1.95); kerb(-4.26, 4.86, 0.36, 5); kerb(-4.26, 1.95, -0.91, 2.05);
  }
  return (drives[kind] = b.merge().get("k")!);
}

// ---------- Putting it together ----------
type Version = { group: THREE.Group; wipe: Wipe; span: [number, number]; extra?: boolean };
type Set = { now: Version; next?: Version; t: number };

const PART_OF: Record<string, ServiceId> = { render: "soft-washing", fascia: "fascia-soffit-gutter", frame: "windows-conservatories", glass: "windows-conservatories", clear: "windows-conservatories", poly: "windows-conservatories", block: "pressure-washing", bed: "pressure-washing", slab: "patio-repointing", sand: "patio-repointing" };
const INFILL: Record<Look["walls"], string> = { brick: "#fbf8f1", render: "#f4e3bd", timber: "#ffffff" };
const SWAP = 0.85;

/** The house as one scene sees it: its own materials and dirt, and the visitor's choice of walls, drive and door. */
export class House {
  readonly group = new THREE.Group();
  /** Everything a tap can land on. Check `visible` too: other looks are kept here, hidden. */
  readonly tappable: THREE.Object3D[] = [];
  readonly solid: HouseModel["solid"];
  readonly samples: HouseModel["samples"];
  readonly materials: Record<string, THREE.MeshStandardMaterial>;
  private readonly walls: Set;
  private readonly drive: Set;
  private readonly versions = new Map<string, Version>();
  private readonly paint = { uNew: { value: new THREE.Color() }, uOld: { value: new THREE.Color() }, uLine: { value: -9 } };
  private look: Look;
  private rolling = 1;
  private readonly tint = { from: new THREE.Color(), to: new THREE.Color(), t: 1 };

  static async build(parts: Record<ServiceId, Part>, look: Look) {
    return new House(await houseModel(), parts, look);
  }

  private constructor(private readonly model: HouseModel, private readonly parts: Record<ServiceId, Part>, look: Look) {
    const { geometry, scatters, textures: T } = model, noise = T.noise;
    this.look = look;
    this.solid = model.solid;
    this.samples = model.samples;
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...p });
    const grime = (kind: "ground" | "wall") => (id: ServiceId, amount: number, m: THREE.MeshStandardMaterial, moss?: string, dirt?: string) => grimy(m, { part: parts[id], noise, kind, amount, moss, dirt });
    const ground = grime("ground"), wall = grime("wall"), W: ServiceId = "windows-conservatories";
    this.materials = {
      brick: std({ map: T.brick.map, bumpMap: T.brick.bump, bumpScale: 1.6 }),
      roof: std({ map: T.roof, roughness: 0.75 }),
      render: wall("soft-washing", 0.8, std({ map: T.render, color: INFILL[look.walls], roughness: 0.92 }), "#5f7038", "#55503f"),
      fascia: wall("fascia-soffit-gutter", 0.8, std({ color: "#ffffff", roughness: 0.35, side: THREE.DoubleSide }), "#5b6637", "#4d463a"),
      frame: wall(W, 0.62, std({ color: "#ffffff", roughness: 0.35 }), "#66703f", "#59513f"),
      glass: wall(W, 0.72, std({ map: T.pane, roughness: 0.05, metalness: 0.15, envMapIntensity: 1.5, emissive: "#ffc27a", emissiveMap: T.room, emissiveIntensity: 0 }), "#7a7a5c", "#75695a"),
      clear: wall(W, 0.6, std({ color: "#cfe6f0", roughness: 0.04, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8, emissive: "#ffb566", emissiveIntensity: 0 }), "#78805a", "#7b705f"),
      poly: wall(W, 0.85, std({ map: T.rib, color: "#e9f3f8", roughness: 0.22, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2, emissive: "#ffb566", emissiveIntensity: 0 }), "#56662f", "#4f4938"),
      slab: ground("patio-repointing", 0.72, std({ map: T.stone, bumpMap: T.stone, bumpScale: 1.2, roughness: 0.75 }), "#4c5a2c", "#3a342a"),
      sand: ground("patio-repointing", 1.5, std({ color: "#dccba2", map: T.sand, roughness: 1 }), "#3b4c1c", "#241d15"),
      stone: std({ map: T.trim }),
      lawn: std({ map: T.lawn, roughness: 1 }),
      earth: std({ map: T.earth, roughness: 1 }),
      base: std({ roughness: 0.5 }),
      dark: std({ roughness: 0.9 }),
      door: painted(std({ roughness: 0.2 }), this.paint),
      lamp: std({ roughness: 0.2, emissive: "#ffd08a", emissiveIntensity: 0 }),
      metal: std({ roughness: 0.35, metalness: 0.5 }),
      clay: std({ roughness: 0.8 }),
      wood: std({ map: T.wood }),
      fence: std({ roughness: 0.8 }),
      paving: std({ map: T.paving }),
      road: std({ map: T.road, roughness: 0.95 }),
      leaf: new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }),
    };
    this.paint.uNew.value.set(doorHex(look.door));

    const flat = ["clear", "poly", "lawn", "road", "sand", "lamp"];
    for (const [key, g] of geometry) {
      if (["wall", "block", "bed", "target", "core"].includes(key)) continue;
      const m = this.mesh(g, this.materials[key], PART_OF[key], !flat.includes(key));
      if (key === "clear") m.renderOrder = 1;
      if (key === "poly") m.renderOrder = 2;
      this.group.add(m);
    }
    this.group.add(this.mesh(geometry.get("core")!, this.materials.dark, undefined, true, false));
    const target = new THREE.Mesh(geometry.get("target")!, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    target.userData.part = "gutter-clearance";
    this.group.add(target);
    this.tappable.push(target);

    const moss = new Map<string, THREE.Material>();
    for (const s of scatters) {
      const material = s.material === "leaf" ? this.materials.leaf : moss.get(s.material) ?? debris(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), parts[s.material], noise);
      if (s.material !== "leaf") moss.set(s.material, material);
      const m = new THREE.InstancedMesh(s.geometry, material, 0);
      m.instanceMatrix = s.matrix;
      m.instanceColor = s.color;
      m.count = s.matrix.count;
      m.castShadow = s.shadow;
      m.receiveShadow = true;
      m.frustumCulled = false;
      if (s.gutter) m.userData.part = "gutter-clearance";
      this.group.add(m);
    }
    this.walls = { now: this.version(`walls-${look.walls}`), t: 1 };
    this.drive = { now: this.version(`drive-${look.drive}`), t: 1 };
    this.walls.now.group.visible = this.drive.now.group.visible = true;
  }

  private mesh(g: THREE.BufferGeometry, material: THREE.Material, part?: ServiceId, shadow = true, tap = true) {
    const m = new THREE.Mesh(g, material);
    m.castShadow = shadow;
    m.receiveShadow = true;
    if (part) m.userData.part = part;
    if (tap) this.tappable.push(m);
    return m;
  }

  private version(id: string): Version {
    const found = this.versions.get(id);
    if (found) return found;
    const { geometry, textures: T } = this.model, group = new THREE.Group(), walls = id.startsWith("walls"), kind = id.slice(6);
    const wipe = walls ? createWipe([0.82, 0.3, -0.5], [0, 0.07]) : createWipe([0.7, 0, 0.7], [0.16, 0]);
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...p });
    const put = (g: THREE.BufferGeometry, m: THREE.MeshStandardMaterial, part?: ServiceId, shadow = true, key?: string) => group.add(this.mesh(g, wiped(m, wipe, key), part, shadow));
    const grime = (id: ServiceId, kind: "ground" | "wall", amount: number, m: THREE.MeshStandardMaterial, moss?: string, dirt?: string) => grimy(m, { part: this.parts[id], noise: T.noise, kind, amount, moss, dirt });
    const S: ServiceId = "soft-washing", P: ServiceId = "pressure-washing", brick = () => std({ map: T.brick.map, bumpMap: T.brick.bump, bumpScale: 1.6 });
    if (id === "walls-brick") put(geometry.get("wall")!, brick());
    else if (walls) {
      put(geometry.get("wall")!, grime(S, "wall", 0.8, std({ map: T.render, color: INFILL[kind as Look["walls"]], roughness: 0.92 }), "#5f7038", "#55503f"), S, true, "grime");
      put(plinthGeometry(), brick());
      if (kind === "timber") put(timberGeometry(), grime(S, "wall", 0.5, std({ roughness: 0.75 }), "#6d7a48", "#7a7362"), S, true, "grime");
    } else if (kind === "block") {
      put(geometry.get("bed")!, grime(P, "ground", 1.4, std({ roughness: 1 }), "#3d551a", "#2b2419"), P, false, "grime");
      put(geometry.get("block")!, grime(P, "ground", 0.92, std({ map: T.block }), "#46591f", "#342d23"), P, true, "grime");
    } else if (kind === "tarmac") put(driveGeometry("tarmac"), grime(P, "ground", 0.85, std({ map: T.road, roughness: 0.92 }), "#6f7c42", "#827b6b"), P, true, "grime");
    else put(driveGeometry("concrete"), grime(P, "ground", 0.92, std({ map: T.block, roughness: 0.9 }), "#4d5e27", "#3f392e"), P, true, "grime");
    group.visible = false;
    this.group.add(group);
    const span: [number, number] = walls ? [-3.8, 6.2] : [-2.5, 4];
    const v = { group, wipe, span, extra: walls && kind !== "brick" };
    this.versions.set(id, v);
    return v;
  }

  /** Extra places for water to run when all the walls are being washed. */
  get wallSamples() { return (this.walls.next ?? this.walls.now).extra ? this.model.wallSamples : null; }

  /** Changes to a look. `ready` is given anything new so its shaders can be prepared before it is shown. */
  async setLook(look: Look, instant: boolean, ready: (o: THREE.Object3D) => Promise<unknown>) {
    const old = this.look;
    this.look = look;
    const swaps: [Set, Version][] = [];
    if (look.walls !== old.walls) swaps.push([this.walls, this.version(`walls-${look.walls}`)]);
    if (look.drive !== old.drive) swaps.push([this.drive, this.version(`drive-${look.drive}`)]);
    await Promise.all(swaps.map(([, v]) => ready(v.group)));
    for (const [set, v] of swaps) {
      // A newer choice came in while this one was being prepared
      if (v !== this.versions.get(set === this.walls ? `walls-${this.look.walls}` : `drive-${this.look.drive}`)) continue;
      this.finish(set);
      if (v === set.now) continue;
      set.next = v;
      set.t = 0;
      v.group.visible = true;
      if (set === this.walls) {
        this.tint.from.copy(this.materials.render.color);
        this.tint.to.set(INFILL[look.walls]);
        this.tint.t = 0;
      }
      this.edge(set);
      if (instant) this.finish(set);
    }
    if (look.door !== old.door) {
      this.paint.uOld.value.copy(this.paint.uNew.value);
      this.paint.uNew.value.set(doorHex(look.door));
      this.rolling = instant ? 1 : 0;
      this.paint.uLine.value = instant ? -9 : 2.3;
    }
    if (instant) { this.tint.t = 1; if (look.walls) this.materials.render.color.set(INFILL[look.walls]); }
  }

  private edge(set: Set) {
    const { now, next, t } = set;
    if (!next) return;
    const k = t * t * (3 - 2 * t), at = next.span[0] + (next.span[1] - next.span[0]) * k, glow = Math.sin(Math.PI * Math.min(1, t)) ** 0.4;
    now.wipe.uEdge.value = next.wipe.uEdge.value = at;
    next.wipe.uKeep.value = 1;
    now.wipe.uKeep.value = -1;
    now.wipe.uGlow.value = next.wipe.uGlow.value = glow;
  }
  private finish(set: Set) {
    if (!set.next) return;
    set.now.group.visible = false;
    set.now = set.next;
    set.next = undefined;
    set.t = 1;
    Object.assign(set.now.wipe.uEdge, { value: 1e3 });
    set.now.wipe.uKeep.value = 1;
    set.now.wipe.uGlow.value = 0;
  }

  /** Moves any swap along. Returns whether one is still going. */
  step(dt: number) {
    let busy = false;
    for (const set of [this.walls, this.drive]) if (set.next) {
      busy = true;
      set.t += dt / SWAP;
      if (set.t >= 1) this.finish(set);
      else this.edge(set);
    }
    if (this.tint.t < 1) {
      this.tint.t = Math.min(1, this.tint.t + dt / SWAP);
      this.materials.render.color.lerpColors(this.tint.from, this.tint.to, this.tint.t);
      busy = true;
    }
    if (this.rolling < 1) {
      this.rolling = Math.min(1, this.rolling + dt / 0.9);
      this.paint.uLine.value = 2.3 - 3.4 * this.rolling ** 0.8;
      if (this.rolling === 1) this.paint.uLine.value = -9;
      busy = true;
    }
    return busy;
  }

  /** Rooms and lamps, 0 off to 1 on. */
  glow(rooms: number, lamps: number) {
    const m = this.materials;
    m.glass.emissiveIntensity = rooms * 1.5;
    m.clear.emissiveIntensity = rooms * 0.1;
    m.poly.emissiveIntensity = rooms * 0.32;
    m.lamp.emissiveIntensity = lamps * 2.6;
  }
}
