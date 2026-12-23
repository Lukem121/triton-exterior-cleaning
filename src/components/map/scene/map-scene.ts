import * as THREE from "three";
import { buildVan, type Van } from "@/components/house/scene/van";
import { mapBox, towns, type Town } from "@/lib/shropshire";
import { depot, grid } from "../model-data";
import type { Spot } from "../postcode";
import { baseGeometry, height, landGeometry, len, mast, random, resample, riverGeometry, roadGeometry, roadList, smooth, townMeshes, trees, type P2 } from "./land";

export type MapOptions = {
  /** Name tags to keep over their towns, most important first. "dest" follows the chosen place. */
  labels: Map<string, HTMLElement>;
  onReady: () => void;
  onFail: () => void;
  onTown: (town: Town) => void;
  onAway: (away: boolean) => void;
};
type View = { x: number; y: number; z: number; az: number; el: number; w: number; h: number };

const DEPTH = 0.2, V = new THREE.Vector3();
const FLAT: View = { x: (mapBox[0] + mapBox[2] / 2) / 1000, y: 0.1, z: (mapBox[1] + mapBox[3] / 2) / 1000, az: 0, el: 89, w: mapBox[2] / 1000, h: mapBox[3] / 1000 };
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

/** Shropshire as a model on a stand, with Triton's van driving round it. */
export class MapScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 1, 80);
  private readonly cleanup: (() => void)[] = [];
  private width = 1;
  private height = 1;
  private frame = 0;
  private last = 0;
  private ready = false;
  private dead = false;
  private visible = false;
  private seen = false;
  private dragging = false;
  private yaw = 0;
  private spin = 0;

  private view: View = { ...FLAT };
  private pace = 1.5;
  private sun!: THREE.DirectionalLight;
  private van!: Van;
  private houses: THREE.Mesh[] = [];
  private hop = -1;
  private hopT = 1;
  private follow = false;
  private spot: Spot | null = null;
  private town: Town | undefined;

  /** The current drive: evenly spaced points, how far along, and how far it will go. */
  private route: P2[] = [];
  private gone = 0;
  private goal = 0;
  private clock = 0;
  private time = 1;
  private driving = false;
  private at: P2 = [0, 0];
  private rest: P2[] = [];
  private stop = depot;
  private heading = 0;
  private odometer = 0;

  /** Where the van has been is washed clean: a small picture of the county, 255 is spotless. */
  private readonly mask = new THREE.DataTexture(new Uint8Array(grid.w * grid.h * 4), grid.w * 2, grid.h * 2, THREE.RedFormat);
  private readonly uniforms = { uMask: { value: this.mask }, uBox: { value: new THREE.Vector4(grid.x, grid.z, grid.w * grid.step, grid.h * grid.step) }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) } };
  private ring = 1;
  private drops!: THREE.InstancedMesh;
  private readonly drop = Array.from({ length: 90 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 1, s: 1 }));
  private nextDrop = 0;
  private stars: { sprite: THREE.Sprite; t: number; x: number; y: number; z: number; s: number }[] = [];
  private readonly rnd = random(77);

  constructor(private readonly host: HTMLElement, private readonly o: MapOptions) {
    const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency ?? 8) <= 4;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    const el = r.domElement;
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .5s;touch-action:pan-y;cursor:grab";
    host.prepend(el);
    this.listen(el);
    this.build(small).catch(() => { if (!this.dead) o.onFail(); });
  }

  // ---------- Set-up ----------
  private async build(small: boolean) {
    // Each heavy step gets its own turn, so scrolling stays smooth on slower phones
    const breathe = () => new Promise((f) => setTimeout(f));
    await breathe();
    if (this.dead) return;
    this.light(small ? 1024 : 2048);
    await breathe();
    if (this.dead) return;
    const { top, sides } = await landGeometry(DEPTH);
    if (this.dead) return;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, cast = false) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      mesh.castShadow = cast;
      this.scene.add(mesh);
      return mesh;
    };
    add(top, this.washed(new THREE.MeshStandardMaterial({ roughness: 0.95 }), true), true);
    add(sides, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), true);
    add(baseGeometry(-DEPTH + 0.03, 0.13), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5 }), true);
    const line = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    await breathe();
    if (this.dead) return;
    add(riverGeometry(), new THREE.MeshPhysicalMaterial({ color: "#1c86cf", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3, ...line }));
    await breathe();
    if (this.dead) return;
    add(roadGeometry(false), this.washed(new THREE.MeshStandardMaterial({ color: "#f3ead6", roughness: 0.85, ...line })));
    await breathe();
    if (this.dead) return;
    add(roadGeometry(true), this.washed(new THREE.MeshStandardMaterial({ color: "#fffaf0", roughness: 0.8, ...line })));
    await breathe();
    if (this.dead) return;
    this.scene.add(...trees(small ? 480 : 760), mast());
    await breathe();
    if (this.dead) return;
    this.houses = townMeshes(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    this.scene.add(...this.houses);
    await breathe();
    if (this.dead) return;
    this.van = await buildVan();
    if (this.dead) return;
    this.scene.add(this.van.group);

    // Soft shadow under the stand
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!, l = g.createRadialGradient(64, 64, 8, 64, 64, 63);
    l.addColorStop(0, "rgba(10,50,90,.5)");
    l.addColorStop(0.6, "rgba(10,50,90,.28)");
    l.addColorStop(1, "rgba(10,50,90,0)");
    g.fillStyle = l;
    g.fillRect(0, 0, 128, 128);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(9, 9.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    under.position.set(FLAT.x + 0.15, -DEPTH - 0.17, FLAT.z + 0.35);
    this.scene.add(under);

    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: "#f2fbff", roughness: 0.2, transparent: true, opacity: 0.85 }), this.drop.length);
    this.drops.frustumCulled = false;
    this.placeDrops(0);
    this.scene.add(this.drops);
    const star = document.createElement("canvas");
    star.width = star.height = 64;
    const s = star.getContext("2d")!;
    s.shadowColor = "rgba(20,110,180,.7)";
    s.shadowBlur = 5;
    s.fillStyle = "#fff";
    s.fill(new Path2D("M32 4C34 24 40 30 60 32C40 34 34 40 32 60C30 40 24 34 4 32C24 30 30 24 32 4Z"));
    const map = new THREE.CanvasTexture(star);
    map.colorSpace = THREE.SRGBColorSpace;
    this.stars = Array.from({ length: 14 }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, toneMapped: false }));
      sprite.visible = false;
      this.scene.add(sprite);
      return { sprite, t: 1, x: 0, y: 0, z: 0, s: 1 };
    });

    // The van starts beside Shrewsbury, in an already clean patch
    this.mask.magFilter = this.mask.minFilter = THREE.LinearFilter;
    const road = roadList.find((r) => (r.a === depot || r.b === depot) && r.main)!, end = road.a === depot ? 0 : road.line.length - 1;
    this.at = road.line[end];
    this.heading = -0.42; // parked at an angle that shows off the signwriting
    const shrewsbury = towns[0].at;
    this.wash(shrewsbury[0] / 1000, shrewsbury[1] / 1000, 0.85, 0.5);

    this.resize();
    this.poseVan(0);
    this.look();
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.dead) return;
    this.ready = true;
    this.draw(0);
    this.renderer.domElement.style.opacity = "1";
    this.o.onReady();
    this.invalidate();
  }

  /** Same soft daylight as the house at the top of the page. */
  private light(map: number) {
    const room = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec3 p; void main(){ float h = normalize(p).y;
        vec3 c = mix(vec3(.95, 1.02, 1.1), vec3(.32, .58, .95), smoothstep(0., .75, h));
        c = mix(vec3(.3, .29, .27), c, smoothstep(-.12, .04, h));
        c += vec3(1.5, 1.3, 1.) * smoothstep(.55, 1., dot(normalize(p), normalize(vec3(-.55, .7, .6)))); gl_FragColor = vec4(c, 1.); }`,
    }));
    room.add(sky);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(room, 0.02).texture;
    this.scene.environmentIntensity = 0.62;
    pmrem.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
    const sun = (this.sun = new THREE.DirectionalLight("#fff0d9", 3.1)), reach = 5.4;
    // Lower than the hero's sun, so the hills cast shade
    sun.position.set(FLAT.x - 7, 7.2, FLAT.z + 1.5);
    sun.target.position.set(FLAT.x, 0, FLAT.z);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(map);
    sun.shadow.radius = 2.5;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.012;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 22 });
    this.scene.add(sun, sun.target);
  }

  /** Dull until the van has been past. On the ground this also paints fields, hill tops and the arrival ring. */
  private washed<M extends THREE.MeshStandardMaterial>(material: M, land = false): M {
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <project_vertex>", "#include <project_vertex>\nvWp = transformed;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", /* glsl */ `#include <common>
          varying vec3 vWp; uniform sampler2D uMask; uniform vec4 uBox, uRing;
          vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
          float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
            return mix(mix(hash2(i).x, hash2(i + vec2(1, 0)).x, f.x), mix(hash2(i + vec2(0, 1)).x, hash2(i + 1.).x, f.x), f.y); }`)
        .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
          float clean = texture2D(uMask, (vWp.xz - uBox.xy) / uBox.zw).r;
          float mottle = soft(vWp.xz * 5.) * .6 + soft(vWp.xz * 17.) * .4;
          clean = smoothstep(.25, .6, clean + (mottle - .5) * .3 * step(.02, clean));
          ${land ? /* glsl */ `
          // Fields: a patchwork of strips, split at odd places, bent a little with the land
          vec2 q = mat2(.94, .34, -.34, .94) * vWp.xz * vec2(5.6, 7.4) + vec2(soft(vWp.xz * 1.5), soft(vWp.zx * 1.5 + 4.)) * 1.9 + vec2(soft(vWp.xz * 6.), soft(vWp.zx * 6. + 9.)) * .22;
          float strip = floor(q.y), wide = .75 + hash2(vec2(strip, 2.)).x * .7, u = q.x * wide + hash2(vec2(strip, 5.)).y * 9.;
          vec2 best = vec2(floor(u), strip), in2 = vec2(fract(u), fract(q.y)), split = hash2(best + 1.3);
          float gap = min(min(in2.x, 1. - in2.x) / wide, min(in2.y, 1. - in2.y));
          if (split.x < .3) { gap = min(gap, abs(in2.x - split.y * .3 - .35) / wide); best.x += step(split.y * .3 + .35, in2.x) * .5; }
          else if (split.x < .45) { gap = min(gap, abs(in2.y - .5)); best.y += step(.5, in2.y) * .5; }
          float field = hash2(best + 3.7).x, crop = hash2(best + 9.1).y, high = vWp.y;
          vec3 low = mix(vec3(.30, .50, .095), vec3(.46, .60, .15), field);
          low = mix(low, vec3(.72, .60, .22), step(.84, crop));
          low = mix(low, vec3(.36, .25, .13), step(.955, crop) * .8);
          float hedge = 1. - smoothstep(.012, .045, gap);
          float fine = 1. - smoothstep(.2, .7, fwidth(q.x) + fwidth(q.y));
          low = mix(low, vec3(.11, .23, .045), hedge * .6 * fine);
          vec3 rough = mix(vec3(.25, .40, .10), vec3(.36, .42, .14), mottle);
          vec3 heath = mix(vec3(.30, .19, .27), vec3(.42, .25, .37), mottle);
          vec3 col = mix(low, rough, smoothstep(.17, .30, high + (mottle - .5) * .08));
          col = mix(col, heath, smoothstep(.37, .45, high + (mottle - .5) * .07));
          float grey = dot(col, vec3(.3, .6, .1));
          vec3 dull = mix(vec3(grey), col, .8) * vec3(.91, .88, .77);
          col = mix(dull, col * 1.08, clean);
          float r = distance(vWp.xz, uRing.xy) + (mottle - .5) * .05;
          float foam = smoothstep(uRing.z - .11, uRing.z - .015, r) * (1. - smoothstep(uRing.z - .01, uRing.z + .012, r));
          col = mix(col, vec3(.93, .98, 1.), foam * uRing.w);
          diffuseColor.rgb = col;` : /* glsl */ `
          diffuseColor.rgb *= mix(vec3(.70, .68, .61), vec3(1.), clean);`}`);
    };
    material.customProgramCacheKey = () => `map-${land}`;
    return material;
  }

  // ---------- Input ----------
  private listen(el: HTMLCanvasElement) {
    const on = (t: EventTarget, k: string, f: (e: never) => void) => {
      t.addEventListener(k, f as EventListener);
      this.cleanup.push(() => t.removeEventListener(k, f as EventListener));
    };
    let x = 0, y = 0, moved = 0, id = -1;
    on(el, "pointerdown", (e: PointerEvent) => {
      if (id !== -1) return;
      id = e.pointerId;
      [x, y, moved, this.spin] = [e.clientX, e.clientY, 0, 0];
    });
    on(el, "pointermove", (e: PointerEvent) => {
      if (e.pointerId !== id) {
        if (e.pointerType === "mouse") el.style.cursor = this.pick(e) ? "pointer" : "grab";
        return;
      }
      const dx = e.clientX - x;
      moved += Math.abs(dx) + Math.abs(e.clientY - y);
      [x, y] = [e.clientX, e.clientY];
      if (moved < 7) return;
      if (!this.dragging) {
        this.dragging = true;
        el.setPointerCapture(id);
        el.style.cursor = "grabbing";
      }
      const turn = (-dx / this.width) * 130;
      this.yaw += turn;
      this.spin = this.spin * 0.6 + turn * 0.4;
      this.invalidate();
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      this.dragging = false;
      el.style.cursor = "grab";
      const town = e.type === "pointerup" && moved < 7 ? this.pick(e) : undefined;
      if (town) this.o.onTown(town);
      this.invalidate();
    };
    on(el, "pointerup", up);
    on(el, "pointercancel", up);
    on(el, "webglcontextlost", (e: Event) => {
      e.preventDefault();
      if (!this.dead) this.o.onFail();
    });
    on(document, "visibilitychange", () => this.invalidate());
    const io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      // Rise from flat map to model once enough of it is on screen to enjoy
      if (e.intersectionRatio > 0.45) this.seen = true;
      this.invalidate();
    }, { threshold: [0, 0.1, 0.5] });
    io.observe(this.host);
    const ro = new ResizeObserver(() => { this.resize(); if (this.ready) this.draw(0); });
    ro.observe(this.host);
    this.cleanup.push(() => io.disconnect(), () => ro.disconnect());
  }

  /** The town nearest a tap, within a fingertip. */
  private pick(e: { clientX: number; clientY: number }) {
    const b = this.renderer.domElement.getBoundingClientRect();
    let best: Town | undefined, d = 34;
    for (const t of towns) {
      const [x, y] = this.screen(t.at[0] / 1000, t.at[1] / 1000, 0.08), tag = this.o.labels.get(t.name), shown = tag?.style.visibility === "visible";
      // The name tag above the town counts too
      const dx = Math.abs(e.clientX - b.left - x), dy = e.clientY - b.top - y;
      const gap = shown && dx < tag.offsetWidth / 2 + 4 && dy < 8 && dy > -tag.offsetHeight - 14 ? 0 : Math.hypot(dx, dy);
      if (gap < d) { d = gap; best = t; }
    }
    return best;
  }

  private screen(x: number, z: number, up: number) {
    V.set(x, height(x, z) + up, z).project(this.camera);
    return [((V.x + 1) / 2) * this.width, ((1 - V.y) / 2) * this.height];
  }

  // ---------- Driving ----------
  /** Shortest way along the roads between two junctions. */
  private way(from: number, to: number): P2[] {
    const cost = new Map([[from, 0]]), via = new Map<number, { n: number; line: P2[] }>(), open = new Set([from]);
    while (open.size) {
      let n = -1, c = Infinity;
      for (const i of open) if (cost.get(i)! < c) { c = cost.get(i)!; n = i; }
      open.delete(n);
      if (n === to) break;
      for (const r of roadList) {
        if (r.a !== n && r.b !== n) continue;
        const next = r.a === n ? r.b : r.a, v = c + r.line.reduce((s, p, i) => s + (i ? len(p, r.line[i - 1]) : 0), 0) * (r.main ? 1 : 1.3);
        if (v < (cost.get(next) ?? Infinity)) { cost.set(next, v); via.set(next, { n, line: r.a === n ? r.line : [...r.line].reverse() }); open.add(next); }
      }
    }
    const out: P2[] = [];
    for (let n = to; n !== from;) {
      const v = via.get(n);
      if (!v) return [];
      out.unshift(...(out.length ? v.line.slice(0, -1) : v.line));
      n = v.n;
    }
    return out;
  }

  go(spot: Spot, town?: Town) {
    this.seen = true;
    this.spot = spot;
    this.town = town;
    this.follow = true;
    this.pace = 2.1;
    this.o.onAway(true);
    this.hopT = 1;
    let line = this.way(this.stop, spot.stop);
    // Leaving the way we came? Join the road here rather than going on into town and back
    const back = line.length ? resample(line, 0.02).slice(0, 40) : [], near = back.reduce((m, p, i) => (len(p, this.at) < len(back[m], this.at) ? i : m), 0);
    if (back.length && len(back[near], this.at) < 0.04 && near > 1) line = [this.at, ...resample(line, 0.02).slice(near + 1)];
    else line = [this.at, ...this.rest.slice(1), ...line.slice(1)];
    const even = line.length > 1 ? resample(smooth(line, 2), 0.012) : [], total = (even.length - 1) * 0.012;
    // Pull up just short, so the van does not park on top of the place
    const short = Math.min(town ? 0.26 : 0.08, total * 0.4);
    if (total < 0.3) return this.arrive();
    this.stop = spot.stop;
    this.route = even;
    this.gone = 0;
    this.goal = total - short;
    this.clock = 0;
    this.time = Math.min(7, 1.7 + this.goal * 1.05);
    this.driving = true;
    this.invalidate();
  }

  /** Back to the whole county. `clear`: also forget the chosen place. */
  home(clear = false) {
    if (clear && !this.driving) { this.spot = null; this.town = undefined; }
    this.follow = false;
    this.pace = 2;
    this.yaw %= 360;
    if (this.yaw > 180) this.yaw -= 360;
    if (this.yaw < -180) this.yaw += 360;
    this.yaw *= 0.999;
    this.straighten = true;
    this.o.onAway(false);
    this.invalidate();
  }
  private straighten = false;

  private arrive() {
    this.driving = false;
    this.ring = 0;
    const [x, z] = this.spot!.at.map((v) => v / 1000);
    this.uniforms.uRing.value.set(x, z, 0, 1);
    this.hop = this.town ? towns.indexOf(this.town) : towns.findIndex((t) => len([t.at[0] / 1000, t.at[1] / 1000], [x, z]) < 0.3);
    this.hopT = 0;
    this.stars.forEach((s, i) => {
      const a = (i / this.stars.length) * 6.28 + this.rnd(), r = 0.12 + this.rnd() * 0.42;
      s.x = x + Math.cos(a) * r;
      s.z = z + Math.sin(a) * r;
      s.y = height(s.x, s.z) + 0.06 + this.rnd() * 0.16;
      s.t = -0.25 - this.rnd() * 0.9;
      s.s = 0.09 + this.rnd() * 0.1;
    });
    this.invalidate();
  }

  private along(s: number): P2 {
    const i = Math.max(0, Math.min(this.route.length - 1.001, s / 0.012)), k = Math.floor(i), f = i - k, a = this.route[k], b = this.route[k + 1] ?? a;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  private poseVan(dt: number) {
    const g = this.van.group, size = (0.2 + 0.028 * this.camera.position.distanceTo(V.set(this.at[0], 0, this.at[1]))) / 4.4;
    g.scale.setScalar(size);
    const reach = size * 1.6, [x, z] = this.at, dx = Math.cos(this.heading), dz = -Math.sin(this.heading);
    const nose = height(x + dx * reach, z + dz * reach), tail = height(x - dx * reach, z - dz * reach), side = [height(x + dz * reach * 0.5, z - dx * reach * 0.5), height(x - dz * reach * 0.5, z + dx * reach * 0.5)];
    const pitch = Math.atan2(nose - tail, reach * 2), roll = Math.atan2(side[1] - side[0], reach);
    const y = Math.max(height(x, z), (nose + tail) / 2) + 0.016, k = dt ? 9 : 1e3;
    g.position.set(x, dt ? damp(g.position.y, y, 14, dt) : y, z);
    g.rotation.order = "YZX";
    g.rotation.set(damp(g.rotation.x, roll * 0.6, k, dt || 1), this.heading, damp(g.rotation.z, pitch, k, dt || 1));
    // A little life in the springs
    this.van.body.position.y = this.driving ? Math.sin(this.odometer * 34) * 0.018 : 0;
    this.van.roll(this.odometer / size);
  }

  // ---------- Effects ----------
  /** Clean a disc of the county, soft at the rim. */
  private wash(x: number, z: number, radius: number, rim = 0.35) {
    const { data, width: W, height: H } = this.mask.image, d = data as Uint8Array, k = grid.step / 2;
    const cx = (x - grid.x) / k, cz = (z - grid.z) / k, r = radius / k;
    for (let j = Math.max(0, Math.floor(cz - r)); j <= Math.min(H - 1, cz + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(W - 1, cx + r); i++) {
      const v = Math.min(1, (1 - Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / r) / rim) * 255;
      if (v > d[j * W + i]) d[j * W + i] = v;
    }
    this.mask.needsUpdate = true;
  }

  private placeDrops(dt: number) {
    const m = new THREE.Matrix4();
    let busy = false;
    this.drop.forEach((d, i) => {
      if (d.t < 1) {
        busy = true;
        d.t += dt / 0.75;
        d.v.y -= dt * 0.9;
        d.p.addScaledVector(d.v, dt);
        const floor = height(d.p.x, d.p.z) + 0.004;
        if (d.p.y < floor) { d.p.y = floor; d.v.multiplyScalar(0.4); }
      }
      const s = d.t < 1 ? d.s * Math.sin(Math.PI * Math.min(1, d.t * 0.75 + 0.25)) : 0;
      this.drops.setMatrixAt(i, m.makeScale(s, s, s).setPosition(d.p));
    });
    this.drops.instanceMatrix.needsUpdate = true;
    this.drops.visible = busy;
    return busy;
  }

  private spray(dt: number, speed: number) {
    const size = this.van.group.scale.x, [x, z] = this.at, dx = Math.cos(this.heading), dz = -Math.sin(this.heading);
    this.nextDrop += dt * Math.min(75, 20 + speed * 60);
    for (; this.nextDrop > 1; this.nextDrop--) {
      const d = this.drop.find((q) => q.t >= 1);
      if (!d) return;
      const s = this.rnd() < 0.5 ? -1 : 1;
      d.p.set(x - dx * size * 1.9 + dz * s * size * 0.75, height(x, z) + 0.02, z - dz * size * 1.9 - dx * s * size * 0.75);
      d.v.set(-dx * 0.12 + dz * s * 0.13 + (this.rnd() - 0.5) * 0.14, 0.16 + this.rnd() * 0.2, -dz * 0.12 - dx * s * 0.13 + (this.rnd() - 0.5) * 0.14);
      d.t = 0;
      d.s = size * (0.1 + this.rnd() * 0.2);
    }
  }

  // ---------- Camera ----------
  private want(): View {
    if (!this.seen) return FLAT;
    const wide = this.width / this.height;
    if (!this.follow) return { x: FLAT.x + 0.05, y: 0, z: FLAT.z + 0.12, az: -9, el: wide > 1 ? 50 : 56, w: wide > 1 ? 7.7 : 7.4, h: wide > 1 ? 6.9 : 7.1 };
    const w = wide > 1 ? 3.1 : 2.35, [x, z] = this.at;
    if (this.driving) {
      // Look ahead of the van, and pull back a little on long runs
      const ahead = this.along(Math.min(this.goal, this.gone + 0.45)), run = Math.min(1, this.goal / 3) * Math.sin(Math.PI * Math.min(1, this.gone / this.goal));
      return { x: (x + ahead[0]) / 2, y: height(x, z) + 0.05, z: (z + ahead[1]) / 2, az: -14 - Math.sin(this.heading) * 14, el: 38 + run * 5, w: w * (1 + run * 0.45), h: w * 0.8 * (1 + run * 0.45) };
    }
    const at = this.spot!.at.map((v) => v / 1000);
    // Swing round to a three-quarter view of the van, without turning the map too far from north
    const nose = THREE.MathUtils.radToDeg(Math.atan2(Math.cos(this.heading), -Math.sin(this.heading)));
    const az = [nose - 58, nose + 58].map((a) => ((a + 540) % 360) - 180).reduce((a, b) => (Math.abs(b + 12) < Math.abs(a + 12) ? b : a));
    return { x: x * 0.4 + at[0] * 0.6, y: height(x, z) + 0.08, z: z * 0.4 + at[1] * 0.6, az: Math.max(-60, Math.min(60, az)), el: 34, w: w * 0.74, h: w * 0.56 };
  }

  private look() {
    const { x, y, z, az, el, w, h } = this.view, t = Math.tan(THREE.MathUtils.degToRad(12)), d = Math.max(h / 2 / t, w / 2 / (t * this.camera.aspect));
    const a = THREE.MathUtils.degToRad(az + this.yaw), e = THREE.MathUtils.degToRad(el);
    this.camera.position.set(x + Math.sin(a) * Math.cos(e) * d, y + Math.sin(e) * d, z + Math.cos(a) * Math.cos(e) * d);
    this.camera.lookAt(x, y, z);
    this.camera.near = Math.max(0.5, d - 7);
    this.camera.far = d + 9;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Name tags, most important first; any that would overlap one already placed stays hidden. */
  private tags() {
    const taken: number[][] = [], rim = this.width > 560 ? 40 : 12; // clear of the faded edges
    // Keep tags off the van
    const [vx, vy] = this.screen(...this.at, 0.05), half = (this.van.group.scale.x * 2.3 * this.height) / (2 * Math.tan(THREE.MathUtils.degToRad(12)) * this.camera.position.distanceTo(this.van.group.position));
    const van = [vx - half, vy - half * 0.75, vx + half, vy + half * 0.4];
    taken.push(van);
    const hits = (b: number[], t: number[]) => b[0] < t[2] + 5 && b[2] > t[0] - 5 && b[1] < t[3] + 3 && b[3] > t[1] - 3;
    const place = (el: HTMLElement | undefined, x: number, z: number, up: number, must = false) => {
      if (!el) return;
      const [px, py] = this.screen(x, z, up), w = el.offsetWidth, h = el.offsetHeight, l = Math.max(rim, Math.min(this.width - w - rim, px - w / 2)), box = [l, py - h - 6, l + w, py - 6];
      // The chosen place always shows: lift it clear of the van instead of hiding it
      if (must && hits(box, van)) { box[1] = van[1] - h - 4; box[3] = van[1] - 4; }
      const ok = this.seen && px > -10 && px < this.width + 10 && box[1] > 2 && box[3] < this.height && (must || !taken.some((t) => hits(box, t)));
      el.style.visibility = ok ? "visible" : "hidden";
      if (!ok) return;
      taken.push(box);
      el.style.transform = `translate(${l.toFixed(1)}px,${box[1].toFixed(1)}px)`;
    };
    const { labels } = this.o, dest = labels.get("dest");
    if (this.spot && !this.town) place(dest, this.spot.at[0] / 1000, this.spot.at[1] / 1000, 0.1, true);
    else if (dest) dest.style.visibility = "hidden";
    const order = this.town ? [this.town, ...towns.filter((t) => t !== this.town)] : towns;
    for (const t of order) place(labels.get(t.name), t.at[0] / 1000, t.at[1] / 1000, t.name === "Shrewsbury" ? 0.22 : 0.14, t === this.town);
  }

  // ---------- Frames ----------
  private update(dt: number) {
    let more = false;
    if (this.driving) {
      more = true;
      this.clock += dt;
      const t = Math.min(1, this.clock / this.time), was = this.gone;
      // Quick away, steady middle, gentle stop
      const s = t < 0.2 ? (t * t) / 0.4 / 0.75 : t < 0.7 ? (t - 0.1) / 0.75 : 1 - ((1 - t) * (1 - t)) / 0.6 / 0.75;
      this.gone = s * this.goal;
      this.at = this.along(this.gone);
      this.odometer += this.gone - was;
      const a = this.along(this.gone - 0.03), b = this.along(this.gone + 0.05);
      if (len(a, b) > 1e-4) {
        const turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) - this.heading;
        this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 9));
      }
      this.wash(...this.at, 0.17, 0.6);
      if (dt) this.spray(dt, (this.gone - was) / dt);
      if (t >= 1) {
        this.rest = this.route.slice(Math.ceil(this.goal / 0.012));
        if (this.rest.length) this.rest.unshift(this.at);
        this.arrive();
      }
    }
    if (this.placeDrops(dt)) more = true;
    if (this.ring < 1) {
      more = true;
      this.ring = Math.min(1, this.ring + dt / 1.7);
      const e = 1 - (1 - this.ring) ** 3, u = this.uniforms.uRing.value;
      u.z = 0.05 + e * 0.75;
      u.w = Math.min(1, (1 - this.ring) * 2.2);
      this.wash(u.x, u.y, u.z, 0.25);
    } else this.uniforms.uRing.value.w = 0;
    if (this.hopT < 1 || this.hop >= 0) {
      this.hopT = Math.min(1, this.hopT + dt / 0.9);
      const m = this.houses[this.hop];
      if (m) {
        const b = Math.sin(this.hopT * Math.PI * 3) * (1 - this.hopT) ** 1.5;
        m.scale.set(1 - b * 0.1, 1 + b * 0.55, 1 - b * 0.1);
        more = true;
      }
      if (this.hopT === 1) { m?.scale.setScalar(1); this.hop = -1; }
    }
    for (const s of this.stars) if (s.t < 1) {
      more = true;
      s.t = Math.min(1, s.t + dt / 0.9);
      s.sprite.visible = s.t > 0 && s.t < 1;
      const k = Math.sin(Math.PI * Math.max(0, s.t)) * s.s;
      s.sprite.scale.set(k, k, 1);
      s.sprite.material.rotation = s.t * 1.1;
      s.sprite.position.set(s.x, s.y + Math.max(0, s.t) * 0.12, s.z);
    }
    if (this.straighten && !this.dragging) {
      this.yaw = damp(this.yaw, 0, 2.5, dt);
      if (Math.abs(this.yaw) < 0.1 || this.follow) this.straighten = false;
      else more = true;
    }
    if (this.dragging) this.straighten = false;

    const want = this.want(), v = this.view;
    let off = 0;
    for (const k of ["x", "y", "z", "az", "el", "w", "h"] as const) {
      v[k] = dt ? damp(v[k], want[k], this.driving ? 2.6 : this.pace, dt) : v[k];
      off += Math.abs(v[k] - want[k]) / (k === "az" || k === "el" ? 20 : 1);
    }
    if (off > 0.004) more = true;
    this.look();
    this.poseVan(dt);
    if (more) this.renderer.shadowMap.needsUpdate = true;
    this.tags();
    return more;
  }

  private draw(dt: number) {
    const more = this.update(dt);
    this.renderer.render(this.scene, this.camera);
    return more;
  }

  private invalidate() {
    if (this.frame || this.dead || !this.ready || !this.visible || document.hidden) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    let more = this.draw(dt);
    if (!this.dragging && Math.abs(this.spin) > 0.01) {
      this.yaw += this.spin * dt * 60;
      this.spin *= Math.exp(-dt * 4);
      more = true;
    }
    if (more && this.visible && !document.hidden) this.invalidate();
    else this.last = 0;
  };

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    [this.width, this.height] = [w, h];
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.cleanup.forEach((f) => f());
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of m.material ? [m.material].flat() : []) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
      if (o instanceof THREE.InstancedMesh || o instanceof THREE.Light) o.dispose();
    });
    this.mask.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
