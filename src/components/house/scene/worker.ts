import * as THREE from "three";
import { J, LANCE, POLE, SHIN, THIGH, buildLance, buildPole, buildWasher, buildWorker, type Bones } from "./worker-model";

export type Tool = "lance" | "pole";
type Side = "L" | "R";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const UP = V(0, 1, 0);

/** Surface height, so boots rest on the paving, not in it. */
export const groundAt = (x: number, z: number) =>
  z > 5.62 ? 0.026 : z > 5 ? 0.071 : x > 2.2 && z > 0.25 ? 0.086 : x < 0.5 && x > -4.4 && z > 1.95 ? 0.08 : 0.02;

/** Where he waits, and where the washer is parked. */
export const PITCH = { x: 0.55, z: 6.4, face: 0.5 };
const WASHER = { x: -0.32, z: 6.12, yaw: 1.15 };
const HANDLE = 0.35 + 0.4; // his distance behind the washer's centre when pushing

type Foot = { at: THREE.Vector3; yaw: number; from: THREE.Vector3; fromYaw: number; swing: number; lift: number };

export class Worker {
  readonly group = new THREE.Group();
  readonly washer = buildWasher();
  private readonly lance = buildLance();
  private readonly pole = buildPole();
  private readonly hose: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private root!: THREE.Group;
  private b!: Bones;

  // Travel
  private readonly at = V(-3.95, 0, 5.33);
  private yaw = Math.PI / 2;
  private face = PITCH.face;
  private path: THREE.Vector3[] = [];
  private gone = 0;
  private length = 0;
  private speed = 0;
  private top = 2;
  private phase = 0;
  private readonly feet: Record<Side, Foot> = { L: this.foot(), R: this.foot() };
  private pushing = false;
  private stage: "hidden" | "push" | "round" | "ready" = "hidden";

  // Acting
  private tool: Tool = "lance";
  private toolScale = 1;
  private target?: THREE.Vector3;
  private readonly aimPoint = V(0, 1, 0);
  private readonly aimNormal = V(0, 0, 1);
  private work = 0;
  private walk = 0;
  private reach = POLE.short;
  private twist = 0;
  private time = 0;
  private still = 0;
  private gesture: "wave" | "thumb" | null = null;
  private gestureTime = 0;
  private free = 0;
  private look = { yaw: 0, pitch: 0 };
  private nextWave = 1.6;
  readonly tip = V();
  readonly tipDirection = V(0, 0, 1);

  static async create() {
    const w = new Worker(), { root, bones } = await buildWorker();
    w.root = root;
    w.b = bones;
    bones.head.scale.setScalar(1.1); // a touch of character
    w.group.add(root);
    return w;
  }

  private constructor() {
    this.group.add(this.washer, this.lance, this.pole.group);
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < HOSE_N; i++) for (let j = 0; j < HOSE_R; j++) {
      const a = i * HOSE_R + j, b = i * HOSE_R + ((j + 1) % HOSE_R);
      idx.push(a, b, a + HOSE_R, b, b + HOSE_R, a + HOSE_R);
    }
    g.setIndex(idx);
    for (const n of ["position", "normal"]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array((HOSE_N + 1) * HOSE_R * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.hose = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#f4d34a", roughness: 0.5 }));
    this.hose.frustumCulled = false;
    this.hose.castShadow = this.hose.receiveShadow = true;
    this.group.add(this.hose);
    this.group.visible = false;
  }

  private foot(): Foot {
    return { at: V(), yaw: 0, from: V(), fromYaw: 0, swing: -1, lift: 0 };
  }

  // ---------- Orders ----------
  get out() { return this.stage === "ready"; }
  get travelling() { return this.path.length > 0; }
  /** Close enough, and settled enough, to put water on the wall. */
  get arrived() { return this.out && this.length - this.gone < 0.35; }
  get position() { return this.at; }
  /** For a hat. */
  get head() { return this.b.head; }

  /** Out from behind the van, pushing the washer to its pitch. */
  emerge() {
    if (this.stage !== "hidden") return;
    this.stage = "push";
    this.pushing = true;
    this.group.visible = true;
    const end = V(WASHER.x - Math.sin(WASHER.yaw) * HANDLE, 0, WASHER.z - Math.cos(WASHER.yaw) * HANDLE);
    this.plant();
    this.follow([V(-2.0, 0, 5.34), end], WASHER.yaw, 2.3);
  }

  /** Straight to standing somewhere, with no animation. */
  place(x: number, z: number, face: number, tool: Tool) {
    this.stage = "ready";
    this.pushing = false;
    this.group.visible = true;
    this.at.set(x, 0, z);
    this.yaw = this.face = face;
    this.path = [];
    this.gone = this.length = this.speed = this.walk = this.work = 0;
    this.tool = this.want = tool;
    this.toolScale = 1;
    this.gesture = null;
    this.target = undefined;
    this.plant();
  }

  go(x: number, z: number, face: number, tool: Tool, hurry: number) {
    this.want = tool;
    this.target = undefined;
    this.gesture = null;
    this.nextWave = 7;
    const d = Math.hypot(x - this.at.x, z - this.at.z);
    if (d < 0.12) { this.face = face; return; }
    const way: THREE.Vector3[] = [];
    // The washer is the only thing in his way: pass it on the house side
    const near = this.at.z > 5.3 || z > 5.3, crosses = Math.min(this.at.x, x) < WASHER.x + 0.3;
    if (near && crosses) way.push(V(0.35, 0, 5.35));
    way.push(V(x, 0, z));
    this.follow(way, face, clamp(d / hurry, 1.7, 3.5));
  }
  private want: Tool = "lance";

  aim(point: THREE.Vector3 | null, normal?: THREE.Vector3) {
    if (!point) { this.target = undefined; return; }
    this.target ??= V();
    this.target.copy(point);
    if (normal) this.aimNormal.copy(normal);
    this.gesture = null;
  }

  /** Turn on the spot, stepping round, until he's three-quarters on to a point. */
  turnTo(p: THREE.Vector3) {
    if (this.travelling) return;
    const to = Math.atan2(p.x - this.at.x, p.z - this.at.z);
    this.face = to - Math.sign(wrap(to - this.face)) * Math.min(0.35, Math.abs(wrap(to - this.face)));
  }

  act(g: "wave" | "thumb") {
    if (!this.out || this.travelling || this.target) return false;
    this.gesture = g;
    this.gestureTime = 0;
    return true;
  }

  private follow(points: THREE.Vector3[], face: number, top: number) {
    this.path = [this.at.clone(), ...points];
    this.gone = 0;
    this.length = this.path.slice(1).reduce((s, p, i) => s + p.distanceTo(this.path[i]), 0);
    this.face = face;
    this.top = top;
    this.still = 0;
  }

  private along(d: number, out: THREE.Vector3) {
    for (let i = 1; i < this.path.length; i++) {
      const l = this.path[i].distanceTo(this.path[i - 1]);
      if (d <= l || i === this.path.length - 1) return out.lerpVectors(this.path[i - 1], this.path[i], l ? clamp(d / l, 0, 1) : 1);
      d -= l;
    }
    return out;
  }

  // ---------- Feet: planted in the world, moved only by stepping ----------
  private readonly t1 = V();
  private readonly t2 = V();
  private stance(side: Side, x: number, z: number, yaw: number, out: THREE.Vector3) {
    // Working stance: left foot leads
    const s = side === "L" ? 1 : -1, wide = this.stage === "ready" ? 0.135 : 0.1, lead = this.stage === "ready" ? s * 0.055 : 0;
    const c = Math.cos(yaw), n = Math.sin(yaw), lx = s * wide;
    out.set(x + lx * c + lead * n, 0, z - lx * n + lead * c);
    return out.setY(groundAt(out.x, out.z));
  }
  private plant() {
    for (const k of ["L", "R"] as const) {
      const f = this.feet[k];
      this.stance(k, this.at.x, this.at.z, this.yaw, f.at);
      f.yaw = this.yaw;
      f.swing = -1;
      f.lift = 0;
    }
  }

  private travel(dt: number) {
    const left = this.length - this.gone;
    if (this.path.length) {
      this.speed = Math.min(this.top, this.speed + 11 * dt, Math.sqrt(2 * 7 * Math.max(0, left)) + 0.25);
      this.gone = Math.min(this.length, this.gone + this.speed * dt);
      const before = this.t1.copy(this.at);
      this.along(this.gone, this.at);
      const dx = this.at.x - before.x, dz = this.at.z - before.z;
      const heading = left > 0.55 && dx * dx + dz * dz > 1e-9 ? Math.atan2(dx, dz) : this.face;
      this.yaw += wrap(heading - this.yaw) * (1 - Math.exp(-(this.pushing ? 7 : 11) * dt));
      if (this.length - this.gone < 0.002) this.path = [];
    } else {
      this.speed = 0;
      this.yaw += wrap(this.face - this.yaw) * (1 - Math.exp(-9 * dt));
    }
    const run = smoothstep(this.speed, 1.9, 3.1), period = lerp(0.74, 0.5, smoothstep(this.speed, 0.8, 3.2)), sw = lerp(0.46, 0.62, run);
    const stride = this.speed * period * (1 - sw), going = this.path.length > 0;
    // Stationary feet take one tidy step each if they've been left behind
    const lost = (["L", "R"] as const).some((k) => this.feet[k].swing < 0 && this.off(k) > 0.05);
    const active = going || lost || this.feet.L.swing >= 0 || this.feet.R.swing >= 0;
    if (active) this.phase = (this.phase + dt / period) % 1;
    for (const k of ["L", "R"] as const) {
      const f = this.feet[k], p = (this.phase + (k === "L" ? 0 : 0.5)) % 1;
      if (p < sw && f.swing < 0 && p < sw * 0.5 && (going || this.off(k) > 0.05)) {
        f.from.copy(f.at);
        f.fromYaw = f.yaw;
        f.swing = p;
      }
      if (f.swing < 0) continue;
      const u = p >= sw || p < f.swing ? 1 : p / sw;
      f.swing = p;
      const ahead = this.gone + this.speed * Math.max(0, sw - p) * period + stride / 2;
      let yaw = this.yaw;
      if (going && ahead < this.length - 0.05) {
        this.along(ahead, this.t1);
        const s = k === "L" ? 0.075 : -0.075;
        this.t2.set(this.t1.x + s * Math.cos(yaw), 0, this.t1.z - s * Math.sin(yaw));
        this.t2.y = groundAt(this.t2.x, this.t2.z);
      } else {
        const e = going ? this.path[this.path.length - 1] : this.at;
        yaw = this.face;
        this.stance(k, e.x, e.z, yaw, this.t2);
      }
      const e = u * u * (3 - 2 * u);
      f.at.lerpVectors(f.from, this.t2, e);
      f.lift = Math.sin(Math.PI * Math.min(1, u)) ** 1.2 * lerp(0.07, 0.17, run) + (run * 0.07 * Math.sin(Math.PI * Math.min(1, u * 1.5)));
      f.yaw = f.fromYaw + wrap(yaw - f.fromYaw) * e;
      if (u >= 1) { f.swing = -1; f.lift = 0; }
    }
    this.walk = damp(this.walk, going ? 1 : 0, going ? 12 : 8, dt);
    return active;
  }
  private off(k: Side) {
    this.stance(k, this.at.x, this.at.z, this.face, this.t2);
    return Math.hypot(this.t2.x - this.feet[k].at.x, this.t2.z - this.feet[k].at.z);
  }

  // ---------- Frame ----------
  /** Returns "moving" while he needs smooth frames, "idle" when breathing is all that's left. */
  update(dt: number, camera: THREE.Vector3, still = false): "moving" | "idle" {
    if (this.stage === "hidden") return "idle";
    this.time += dt;
    let moving = this.travel(dt);

    if (this.stage === "push" && !this.path.length) {
      this.stage = "round";
      this.pushing = false;
      this.follow([V(-0.45, 0, 5.36), V(0.35, 0, 5.52), V(PITCH.x, 0, PITCH.z)], PITCH.face, 2.6);
    } else if (this.stage === "round" && this.length - this.gone < 0.7) this.stage = "ready";

    if (!moving && !this.target && !this.gesture) {
      this.still += dt;
      if (this.still > this.nextWave && this.out && !still) {
        this.gesture = "wave";
        this.gestureTime = 0;
        this.nextWave = 11;
        this.still = 0;
      }
    }
    if (this.gesture) {
      this.gestureTime += dt;
      moving = true;
      if (this.gestureTime > (this.gesture === "wave" ? 2 : 1.7)) this.gesture = null;
    }

    // Tools change hands with a quick shrink and grow, early in the walk
    if (this.want !== this.tool) {
      this.toolScale -= dt / 0.12;
      if (this.toolScale <= 0) { this.tool = this.want; this.toolScale = 0; }
      moving = true;
    } else if (this.toolScale < 1) { this.toolScale = Math.min(1, this.toolScale + dt / 0.18); moving = true; }

    const aiming = !!this.target && this.arrived;
    this.work = damp(this.work, aiming ? 1 : 0, aiming ? 13 : 7, dt);
    if (Math.abs(this.work - (aiming ? 1 : 0)) > 0.01 || aiming) moving = true;
    if (this.target) {
      if (this.work < 0.02) this.aimPoint.copy(this.target);
      else this.aimPoint.lerp(this.target, 1 - Math.exp(-14 * dt));
    }
    this.free = damp(this.free, this.gesture ? 1 : 0, 9, dt);
    this.pose(dt, camera, still);
    return moving || this.free > 0.02 ? "moving" : "idle";
  }

  // Scratch
  private readonly inv = new THREE.Matrix4();
  private readonly pelvisP = V();
  private readonly pelvisQ = new THREE.Quaternion();
  private readonly chestQ = new THREE.Quaternion();
  private readonly chestP = V();
  private readonly base = V();
  private readonly dir = V();
  private readonly e = new THREE.Euler();
  private readonly q = new THREE.Quaternion();

  /** A point given in the resting body, carried along by the chest. */
  private onChest(x: number, y: number, z: number, out: THREE.Vector3) {
    return out.set(x, y - J.chest, z).applyQuaternion(this.chestQ).add(this.chestP);
  }

  private pose(dt: number, camera: THREE.Vector3, still: boolean) {
    const b = this.b, w = this.work, walk = this.walk, t = still ? 0 : this.time, run = walk * smoothstep(this.speed, 1.9, 3.1);
    const gait = this.phase * Math.PI * 2;
    const groundY = damp(this.root.position.y, groundAt(this.at.x, this.at.z), 14, dt || 1);
    this.root.position.set(this.at.x, groundY, this.at.z);
    this.root.rotation.y = this.yaw;
    this.root.updateMatrix();
    this.inv.copy(this.root.matrix).invert();
    const aim = this.t1.copy(this.aimPoint).applyMatrix4(this.inv).clone();
    const calm = (1 - w) * (1 - walk);

    // Hips and trunk
    const breath = Math.sin(t * 1.9), shift = Math.sin(t * 0.55) * calm;
    const rel = clamp(Math.atan2(aim.x, aim.z), -1.25, 1.25);
    const glance = calm * (Math.sin(t * 0.37) * 0.35 + Math.sin(t * 0.83 + 1) * 0.15);
    this.twist = damp(this.twist, w * rel, 16, dt || 1);
    const high = w * smoothstep(aim.y, 1.4, 4.5);
    this.pelvisP.set(shift * 0.022 + Math.sin(gait) * 0.012 * walk, J.pelvis - 0.018 - 0.045 * w * (1 - high * 0.5) - 0.035 * walk - 0.03 * run + Math.abs(Math.cos(gait)) * 0.03 * walk - Math.abs(shift) * 0.004, 0.0 - 0.035 * w * (1 - high));
    this.pelvisQ.setFromEuler(this.e.set(0.05 * w + 0.07 * run, this.twist * 0.3 + Math.sin(gait) * 0.12 * walk, -shift * 0.035 + Math.cos(gait) * 0.03 * walk, "YXZ"));
    const lean = lerp(0.015 * breath * calm, 0.16, w) - high * 0.24 + 0.05 * walk + 0.12 * run + (this.pushing ? 0.2 : 0);
    this.chestQ.setFromEuler(this.e.set(lean, this.twist * 0.62 - Math.sin(gait) * 0.2 * walk * (this.pushing ? 0 : 1) + glance * 0.25, shift * 0.045, "YXZ"));
    b.pelvis.position.copy(this.pelvisP);
    b.pelvis.quaternion.copy(this.pelvisQ);
    b.chest.quaternion.copy(this.chestQ);
    this.chestP.set(0, J.chest - J.pelvis, 0).applyQuaternion(this.pelvisQ).add(this.pelvisP);
    this.chestQ.premultiply(this.pelvisQ);

    // Head: at the work, at you when he waves, otherwise about the place
    const cam = this.t2.copy(camera).applyMatrix4(this.inv);
    const camYaw = clamp(Math.atan2(cam.x, cam.z), -1.1, 1.1), camPitch = clamp(-Math.atan2(cam.y - 1.6, Math.hypot(cam.x, cam.z)), -0.45, 0.2);
    let hy = glance * 1.1 + camYaw * 0.35 * calm, hp = -0.04 * calm + camPitch * 0.4 * calm;
    if (this.gesture) { hy = camYaw; hp = camPitch + (this.gesture === "thumb" ? 0.22 * Math.max(0, Math.sin((this.gestureTime - 0.25) * 9)) * Math.exp(-this.gestureTime * 1.2) : 0); }
    if (w > 0.3) { hy = rel; hp = -Math.atan2(aim.y - 1.55, Math.max(0.5, Math.hypot(aim.x, aim.z))) * 0.8; }
    this.look.yaw = damp(this.look.yaw, hy, 8, dt || 1);
    this.look.pitch = damp(this.look.pitch, clamp(hp, -0.75, 0.6), 8, dt || 1);
    this.q.copy(this.chestQ).invert();
    b.head.quaternion.setFromEuler(this.e.set(this.look.pitch, this.look.yaw, 0, "YXZ")).premultiply(this.q);

    // Legs
    for (const k of ["L", "R"] as const) {
      const f = this.feet[k], s = k === "L" ? 1 : -1;
      const hip = V(s * J.hipX, 0, 0).applyQuaternion(this.pelvisQ).add(this.pelvisP);
      const ankle = f.at.clone();
      ankle.y += f.lift;
      const footYaw = f.yaw - this.yaw + s * 0.16 * (1 - walk);
      ankle.applyMatrix4(this.inv);
      // Heel peels off the ground as the body passes over it
      const back = -(ankle.z - this.pelvisP.z), u = f.swing;
      let pitch = u >= 0 ? lerp(0.75, -0.3, smoothstep(u, 0.05, 0.5)) * lerp(0.7, 1, run) * walk : clamp((back - 0.16) * 2.4, 0, 0.9) * walk;
      if (this.length - this.gone < 0.05) pitch *= 0.4;
      ankle.y += J.ankle + Math.max(0, Math.sin(pitch)) * 0.11;
      if (pitch > 0) ankle.z += Math.sin(pitch) * 0.03;
      const forward = V(Math.sin(footYaw) + s * 0.1, 0, Math.cos(footYaw));
      const end = this.limb(`thigh${k}`, `shin${k}`, this.pelvisQ, hip, ankle, THIGH, SHIN, forward, 1);
      this.q.setFromEuler(this.e.set(pitch, footYaw, 0, "YXZ"));
      b[`foot${k}`].quaternion.copy(end).invert().multiply(this.q);
    }

    this.hands(dt, aim, t, gait, calm, camYaw);
    this.root.updateMatrixWorld(true);
    if (!this.pushing) this.layHose();
    this.hose.visible = !this.pushing;
  }

  private hands(dt: number, aim: THREE.Vector3, t: number, gait: number, calm: number, camYaw: number) {
    const w = this.work, walk = this.walk, lance = this.tool === "lance", base = this.base, dir = this.dir;
    if (this.pushing) {
      // Both hands on the trolley; it rolls ahead of him
      this.washer.position.set(this.at.x + Math.sin(this.yaw) * HANDLE, groundAt(this.at.x, this.at.z), this.at.z + Math.cos(this.yaw) * HANDLE);
      this.washer.rotation.y = this.yaw;
      this.lance.visible = this.pole.group.visible = false;
      for (const k of ["L", "R"] as const) this.arm(k, V(k === "L" ? 0.09 : -0.09, 0.97, 0.4), V(k === "L" ? -1 : 1, 0, 0), 1);
      return;
    }
    this.washer.position.set(WASHER.x, groundAt(WASHER.x, WASHER.z), WASHER.z);
    this.washer.rotation.y = WASHER.yaw;

    // Right hand: idle hold, blended towards the working hold
    if (lance) {
      this.onChest(-0.3, 0.86 + 0.012 * Math.sin(t * 1.9), 0.13, base);
      dir.set(0.1 + 0.05 * Math.sin(t * 0.6) * calm, -0.6, 0.8);
      // Two-handed carry while on the move
      base.lerp(this.onChest(-0.2, 1.0, 0.2, this.t1), walk);
      dir.lerp(this.t1.set(0.5, -0.28, 0.75), walk).normalize();
    } else {
      this.onChest(-0.36, 1.06, 0.17, base);
      dir.set(-0.03, 1, 0.03);
      base.lerp(this.onChest(-0.27, 1.02, 0.2, this.t1), walk);
      dir.lerp(this.t1.set(0.05, 0.93, 0.38), walk).normalize();
    }
    if (w > 0.001) {
      const hold = lance ? this.onChest(-0.2, 1.06, 0.2, this.t1) : this.onChest(-0.25, 1.05, 0.24, this.t1);
      if (lance) hold.y += Math.sin(this.time * 47) * 0.0025;
      base.lerp(hold, w);
      dir.lerp(this.t2.copy(aim).sub(base).normalize(), w).normalize();
    }
    const twoHanded = Math.max(w, walk * (lance ? 1 : 0)) * (1 - this.free);

    // Place the tool in the world, fully formed or part way through a swap
    const held = lance ? this.lance : this.pole.group, spare = lance ? this.pole.group : this.lance;
    this.root.updateMatrixWorld(true);
    held.visible = this.toolScale > 0.02;
    held.position.copy(base).applyMatrix4(this.root.matrix);
    const worldDir = this.tipDirection.copy(dir).transformDirection(this.root.matrix);
    aimAlong(held, worldDir);
    held.scale.setScalar(Math.max(0.02, this.toolScale));
    const far = aim.distanceTo(base);
    this.reach = damp(this.reach, lerp(POLE.short, clamp(far, 1.1, 7), w), w > 0.5 ? 30 : 9, dt || 1);
    if (!lance) {
      this.pole.inner.scale.z = Math.max(0.05, this.reach - 0.66);
      this.pole.head.position.z = this.reach - 0.02;
      // Bristles turn to the surface
      const facing = this.t1.copy(worldDir).lerp(this.t2.copy(this.aimNormal).negate(), w * 0.85).normalize();
      this.q.copy(held.quaternion).invert();
      aimAlong(this.pole.head, facing);
      this.pole.head.quaternion.premultiply(this.q);
    }
    this.tip.copy(held.position).addScaledVector(worldDir, lance ? LANCE.tip : this.reach);
    // The other tool rides on the trolley
    spare.visible = true;
    spare.scale.setScalar(1);
    this.washer.updateMatrixWorld(true);
    if (lance) {
      this.pole.inner.scale.z = 0.09;
      this.pole.head.position.z = 0.75;
      this.pole.head.quaternion.identity();
      spare.position.set(0.245, 0.86, -0.2).applyMatrix4(this.washer.matrixWorld);
      aimAlong(spare, this.t1.set(0, 0.97, -0.22).transformDirection(this.washer.matrixWorld));
    } else {
      spare.position.set(0.25, 0.3, 0.16).applyMatrix4(this.washer.matrixWorld);
      aimAlong(spare, this.t1.set(0, 0.95, -0.3).transformDirection(this.washer.matrixWorld));
    }

    this.arm("R", base, dir, 1);
    // Left hand: on the tool, hanging, waving or thumbs up
    const grip = this.t1.copy(base).addScaledVector(dir, lance ? LANCE.left : POLE.left).clone();
    const rest = this.onChest(0.29, 0.83 + 0.006 * Math.sin(t * 1.9), 0.03 - Math.sin(gait) * 0.2 * walk, V());
    if (walk > 0.1) rest.y += 0.06 * walk;
    const palm = V(-1, 0, 0.25), thumb = V(0, 0.15, 1);
    let curl = 0.45;
    if (this.free > 0.01) {
      const g = this.gestureTime, thumbing = this.gesture === "thumb" || (!this.gesture && this.lastGesture === "thumb");
      if (this.gesture) this.lastGesture = this.gesture;
      const c = Math.cos(camYaw), n = Math.sin(camYaw);
      const p = thumbing ? V(0.36, 1.3, 0.3) : V(0.4 + Math.sin(g * 11) * 0.075, 1.66, 0.16);
      this.onChest(p.x, p.y, p.z, p);
      rest.lerp(p, this.free);
      palm.lerp(thumbing ? V(-1, 0, 0.1) : V(n, 0, c), this.free);
      thumb.lerp(thumbing ? V(0, 1, 0) : V(-c, 0.1 + Math.sin(g * 11) * 0.45, n), this.free);
      curl = lerp(curl, thumbing ? 1 : 0.04, this.free);
    }
    this.arm("L", grip, dir, twoHanded, rest, palm.normalize(), thumb.normalize(), curl, this.gesture === "thumb" ? this.free : 0);
  }
  private lastGesture: "wave" | "thumb" = "wave";

  private readonly grip = V(0, -0.082, 0.036);
  /**
   * Arm to a tool (point + direction) and/or a free pose. `hold` blends between them.
   * In hand space fingers run down -y, the palm faces +z, and a gripped bar lies along x.
   */
  private arm(k: Side, point: THREE.Vector3, along: THREE.Vector3, hold: number, rest?: THREE.Vector3, palm?: THREE.Vector3, thumb?: THREE.Vector3, curl = 1, thumbOut = 0) {
    const s = k === "L" ? 1 : -1, b = this.b;
    const shoulder = this.onChest(s * J.shoulderX, J.shoulderY, 0, V());
    const x = along.clone().multiplyScalar(s), handQ = new THREE.Quaternion(), wrist = V(), m = new THREE.Matrix4();
    let fore = point.clone().sub(shoulder).normalize();
    const pole = V(s * 0.75, -0.75, -0.55).applyQuaternion(this.chestQ);
    let end = this.chestQ;
    for (let i = 0; i < 2; i++) {
      // Knuckles carry on from the forearm as nearly as the bar allows
      const y = fore.clone().negate().addScaledVector(x, fore.dot(x)).normalize(), z = x.clone().cross(y);
      handQ.setFromRotationMatrix(m.makeBasis(x, y, z));
      wrist.copy(this.grip).applyQuaternion(handQ).negate().add(point);
      if (hold < 1 && rest && palm && thumb) {
        const fx = thumb.clone().multiplyScalar(s).addScaledVector(palm, -thumb.dot(palm) * s).normalize();
        const freeQ = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(fx, palm.clone().cross(fx), palm));
        handQ.slerp(freeQ, 1 - hold);
        wrist.lerp(rest, 1 - hold);
      }
      end = this.limb(`arm${k}`, `fore${k}`, this.chestQ, shoulder, wrist, J.upper, J.fore, pole, -1);
      fore = V(0, -1, 0).applyQuaternion(end);
    }
    b[`hand${k}`].quaternion.copy(end).invert().multiply(handQ);
    const c = lerp(curl, 1, hold);
    b[`curl${k}`].rotation.x = -1.35 * c;
    b[`tips${k}`].rotation.x = -1.6 * c;
    // Thumb wraps across the bar, or sticks up
    b[`thumb${k}`].rotation.set(-0.9 * c * (1 - thumbOut), 0, s * lerp(-0.35 * c, 0.75, thumbOut));
  }

  /** Two-bone reach. Returns the lower bone's rotation in body space. */
  private limb(upper: "thighL" | "thighR" | "armL" | "armR", lower: "shinL" | "shinR" | "foreL" | "foreR", parent: THREE.Quaternion, a: THREE.Vector3, c: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, bend: 1 | -1) {
    const d = c.clone().sub(a), dist = clamp(d.length(), Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.998);
    d.normalize();
    const out = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    const cos = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const mid = a.clone().addScaledVector(d, cos * l1).addScaledVector(out, sin * l1), tip = a.clone().addScaledVector(d, dist);
    const orient = (from: THREE.Vector3, to: THREE.Vector3) => {
      const y = from.clone().sub(to).normalize(), z = out.clone().multiplyScalar(bend).addScaledVector(y, -out.dot(y) * bend).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
    };
    const q1 = orient(a, mid), q2 = orient(mid, tip);
    this.b[upper].quaternion.copy(parent).invert().multiply(q1);
    this.b[lower].quaternion.copy(q1).invert().multiply(q2);
    return q2;
  }

  // ---------- Hose: off the reel, along the ground, up to whatever he's holding ----------
  private readonly curve = new THREE.CatmullRomCurve3(Array.from({ length: 8 }, () => V()), false, "centripetal");
  private readonly line = Array.from({ length: HOSE_N + 1 }, () => V());
  private layHose() {
    const held = this.tool === "lance" ? this.lance : this.pole.group, tail = this.tool === "lance" ? LANCE.tail : POLE.tail, p = this.curve.points, r = HOSE_W;
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw);
    const beside = (right: number, back: number, y: number, out: THREE.Vector3) => { out.set(this.at.x - c * right - n * back, 0, this.at.z + n * right - c * back); return out.setY(groundAt(out.x, out.z) + y); };
    p[0].set(0.03, 0.52, 0.03).applyMatrix4(this.washer.matrixWorld);
    p[1].set(0.34, 0.2, 0.08).applyMatrix4(this.washer.matrixWorld);
    p[2].set(0.62, 0.0, 0.3).applyMatrix4(this.washer.matrixWorld);
    p[7].copy(held.position).addScaledVector(this.tipDirection, -tail * this.toolScale);
    beside(0.26, 0.7, r, p[5]);
    // Hangs from his hand in one slack curve and lands behind him
    p[6].copy(p[7]).lerp(p[5], 0.45).addScaledVector(this.tipDirection, -0.06);
    p[6].y = Math.max(p[5].y + (p[7].y - p[5].y) * 0.3, r);
    const gap = Math.hypot(p[5].x - p[2].x, p[5].z - p[2].z), sag = Math.min(0.5, gap * 0.2);
    const dx = (p[5].x - p[2].x) / (gap || 1), dz = (p[5].z - p[2].z) / (gap || 1);
    p[3].copy(p[2]).lerp(p[5], 0.35).add(this.t1.set(-dz * sag, 0, dx * sag));
    p[4].copy(p[2]).lerp(p[5], 0.72).add(this.t1.set(dz * sag * 0.8, 0, -dx * sag * 0.8));
    for (const i of [2, 3, 4]) p[i].y = groundAt(p[i].x, p[i].z) + r;

    // Ease the corners out: rubber hose doesn't kink. It goes round the bucket, not through it
    const line = this.line, bucket = this.t1.set(0.02, 0, 0.46).applyMatrix4(this.washer.matrixWorld);
    for (let i = 0; i <= HOSE_N; i++) this.curve.getPoint(i / HOSE_N, line[i]);
    for (let pass = 0; pass < 14; pass++) for (let i = 1; i < HOSE_N; i++) {
      const bx = line[i].x - bucket.x, bz = line[i].z - bucket.z, away = Math.hypot(bx, bz);
      if (away < 0.17 && line[i].y < 0.3) { line[i].x += (bx / (away || 1)) * (0.17 - away); line[i].z += (bz / (away || 1)) * (0.17 - away); }
      line[i].x = (line[i - 1].x + line[i].x * 2 + line[i + 1].x) / 4;
      line[i].y = Math.max(groundAt(line[i].x, line[i].z) + r, (line[i - 1].y + line[i].y * 2 + line[i + 1].y) / 4);
      line[i].z = (line[i - 1].z + line[i].z * 2 + line[i + 1].z) / 4;
    }
    this.skinHose();
  }

  /** Wraps the rubber round the line it's lying along. */
  private skinHose() {
    const line = this.line, r = HOSE_W, pos = this.hose.geometry.attributes.position as THREE.BufferAttribute, nor = this.hose.geometry.attributes.normal as THREE.BufferAttribute;
    const tan = V(), sideV = V(1, 0, 0), up = V();
    for (let i = 0; i <= HOSE_N; i++) {
      const a = line[i];
      tan.copy(line[Math.min(HOSE_N, i + 1)]).sub(line[Math.max(0, i - 1)]).normalize();
      sideV.addScaledVector(tan, -sideV.dot(tan)).normalize();
      up.crossVectors(tan, sideV);
      for (let j = 0; j < HOSE_R; j++) {
        const g = (j / HOSE_R) * Math.PI * 2, x = Math.cos(g), y = Math.sin(g), k = i * HOSE_R + j;
        nor.setXYZ(k, sideV.x * x + up.x * y, sideV.y * x + up.y * y, sideV.z * x + up.z * y);
        pos.setXYZ(k, a.x + nor.getX(k) * r, a.y + nor.getY(k) * r, a.z + nor.getZ(k) * r);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }

  // ---------- Recording: a pose as plain numbers, so a performance can be run backwards ----------
  private moving?: THREE.Object3D[];
  private get movingParts() { return (this.moving ??= [this.root, ...Object.values(this.b), this.washer, this.lance, this.pole.group, this.pole.inner, this.pole.head]); }
  /** How many numbers a pose takes. */
  get poseSize() { return 2 + 6 + this.movingParts.length * 8 + (HOSE_N + 1) * 3; }

  store(out: Float32Array, i: number) {
    out[i++] = this.group.visible ? 1 : 0;
    out[i++] = this.hose.visible ? 1 : 0;
    this.tip.toArray(out, i); this.tipDirection.toArray(out, i + 3);
    i += 6;
    for (const o of this.movingParts) {
      o.position.toArray(out, i);
      o.quaternion.toArray(out, i + 3);
      out[i + 7] = o.scale.z * (o.visible ? 1 : 0);
      i += 8;
    }
    for (const p of this.line) { p.toArray(out, i); i += 3; }
  }

  /** Between two stored poses. */
  restore(data: Float32Array, a: number, b: number, k: number) {
    const near = k < 0.5 ? a : b, p = this.t1, q = this.q;
    this.group.visible = data[near] > 0.5;
    this.hose.visible = data[near + 1] > 0.5;
    this.tip.fromArray(data, a + 2).lerp(p.fromArray(data, b + 2), k);
    this.tipDirection.fromArray(data, a + 5).lerp(p.fromArray(data, b + 5), k).normalize();
    a += 8; b += 8;
    for (const o of this.movingParts) {
      o.position.fromArray(data, a).lerp(p.fromArray(data, b), k);
      o.quaternion.fromArray(data, a + 3).slerp(q.fromArray(data, b + 3), k);
      const s = lerp(data[a + 7], data[b + 7], k);
      if (o === this.pole.inner) o.scale.z = Math.max(0.05, s);
      else if (o === this.lance || o === this.pole.group) { o.visible = s > 0.02; o.scale.setScalar(Math.max(0.02, s)); }
      a += 8; b += 8;
    }
    // Rubber that jumps from the reel to the ground isn't worth blending
    for (const l of this.line) { l.fromArray(data, a).lerp(p.fromArray(data, b), k); a += 3; b += 3; }
    if (this.hose.visible) this.skinHose();
  }

  dispose() {
    // Geometry and materials go with the scene; the bone texture doesn't
    this.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
  }
}

const HOSE_N = 60, HOSE_R = 6, HOSE_W = 0.024;
const look = new THREE.Matrix4(), origin = V();
/** Point an object's +z along a direction. */
function aimAlong(o: THREE.Object3D, d: THREE.Vector3) {
  look.lookAt(d, origin, Math.abs(d.y) > 0.995 ? V(0, 0, 1) : UP);
  o.quaternion.setFromRotationMatrix(look);
}
