import type { ComparisonId } from "@/lib/site";
import { washJobs } from "./wash-jobs";
import { LANCE_STRIDE, LanceMesh, unit } from "./wash-lance";
import { dropFrag, dropVert, lanceFrag, lanceVert, pictureFrag, pictureVert, stateFrag, stripFrag, stripVert } from "./wash-shaders";
import type { WashSound } from "./wash-sound";

export type Nozzle = "wash" | "write";
export type WashOptions = {
  host: HTMLElement;
  /** How far the spray and lance may leave the photo, in px: sides, top, bottom. */
  spill: () => [number, number, number];
  phone: boolean;
  calm: boolean;
  onProgress: (percent: number) => void;
  onFinish: () => void;
  onLost: () => void;
};

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, n: number) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

const FINISH_AT = 88;
const COLS = 48;
const MAX_JETS = 16;
const MAX_DROPS = 520;
/** Strength of the jet: photo units of dirt lifted per second under the middle of the fan. */
const POWER = 15;

type Drop = { x: number; y: number; vx: number; vy: number; g: number; life: number; age: number; size: number; grow: number; c: [number, number, number]; a: number; soft: boolean };
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
type Photos = { before: WebGLTexture; after: WebGLTexture; tint: ImageData };

/** Two layers of smooth tiling noise (R broad, G fine), so shaders can look noise up instead of computing it. */
function noisePixels() {
  const size = 256, out = new Uint8Array(size * size * 4);
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const layer = (steps: number[]) => {
    const sum = new Float32Array(size * size);
    let weight = 1, total = 0;
    for (const n of steps) {
      const grid = Float32Array.from({ length: n * n }, random);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const fx = (x / size) * n, fy = (y / size) * n, ix = Math.floor(fx), iy = Math.floor(fy);
        const u = smooth(0, 1, fx - ix), v = smooth(0, 1, fy - iy), jx = (ix + 1) % n, jy = (iy + 1) % n;
        sum[y * size + x] += weight * mix(mix(grid[iy * n + ix], grid[iy * n + jx], u), mix(grid[jy * n + ix], grid[jy * n + jx], u), v);
      }
      total += weight; weight *= 0.6;
    }
    return sum.map((n) => clamp((n / total - 0.5) * 1.7 + 0.5) * 255);
  };
  const broad = layer([16, 32, 64]), fine = layer([42, 85, 128]);
  for (let i = 0; i < size * size; i++) { out[i * 4] = broad[i]; out[i * 4 + 1] = fine[i]; out[i * 4 + 3] = 255; }
  return out;
}

export class WashEngine {
  private canvas = document.createElement("canvas");
  private gl: WebGL2RenderingContext;
  private progs: Record<"state" | "picture" | "strip" | "drop" | "lance", Prog>;
  private noise: WebGLTexture;
  private quad: WebGLBuffer;
  private dyn: WebGLBuffer;
  private vaos: Record<"quad" | "strip" | "drop" | "lance", WebGLVertexArrayObject>;
  private states: Target[] = [];
  private photos = new Map<ComparisonId, Promise<Photos>>();
  private live: Photos | null = null;
  private id: ComparisonId = "patio";
  private lance = new LanceMesh();
  private strip = new Float32Array(4 * 120);
  private dropData = new Float32Array(MAX_DROPS * 11);
  private drops: Drop[] = [];

  private w = 0; private h = 0; private spill: [number, number, number] = [0, 0, 0];
  private dpr = 1; private maxDpr: number; private quality = 1;
  private grid = new Float32Array(0); private weight = new Float32Array(0); private rows = 0; private total = 1;
  private percent = 0;

  private nozzle: Nozzle = "wash";
  private spraying = false;
  private at: [number, number] = [0, 0]; private trail: [number, number][] = [];
  private fan = 0; private speed = 0;
  private hands: [number, number, number] = [0, 0, 0]; private lift = 1; private away = 1; private wantAway = 1; private power = 0;
  private script: { path: [number, number][]; duration: number; age: number; done: () => void; boost: number } | null = null;
  private keys: [number, number] = [0, 0];
  private sweep = -1; private finished = false;
  private peek = 0; private wantPeek = 0;
  private owed = [0, 0, 0, 0];
  private buzz = 0; private lifted = 0;

  private raf = 0; private last = 0; private time = 0; private quietAt = 0;
  private shown = false; private gone = false; private slow = 0;
  sound: WashSound | null = null;

  constructor(private o: WashOptions) {
    const gl = this.canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL is not available");
    this.gl = gl;
    this.maxDpr = Math.min(devicePixelRatio || 1, o.phone ? 1.5 : 2);
    this.dpr = this.maxDpr;
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.style.cssText = "position:absolute;pointer-events:none;max-width:none";
    this.canvas.addEventListener("webglcontextlost", this.lost);

    this.progs = {
      state: this.program(pictureVert, stateFrag), picture: this.program(pictureVert, pictureFrag),
      strip: this.program(stripVert, stripFrag), drop: this.program(dropVert, dropFrag), lance: this.program(lanceVert, lanceFrag),
    };
    this.quad = gl.createBuffer(); this.dyn = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = (buffer: WebGLBuffer, prog: Prog, stride: number, attrs: [string, number, number][]) => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (const [name, size, offset] of attrs) {
        const l = gl.getAttribLocation(prog.p, name);
        if (l < 0) continue;
        gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, offset * 4);
      }
      return v;
    };
    this.vaos = {
      quad: vao(this.quad, this.progs.picture, 2, [["a", 2, 0]]),
      strip: vao(this.dyn, this.progs.strip, 4, [["a", 4, 0]]),
      drop: vao(this.dyn, this.progs.drop, 11, [["a", 4, 0], ["color", 4, 4], ["look", 3, 8]]),
      lance: vao(this.dyn, this.progs.lance, LANCE_STRIDE, [["a", 3, 0], ["n", 3, 3], ["color", 4, 6]]),
    };
    this.noise = this.texture(gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePixels());
    o.host.append(this.canvas);
    this.resize();
  }

  // Setup

  private lost = (e: Event) => { e.preventDefault(); if (!this.gone) this.o.onLost(); };

  private program(vert: string, frag: string): Prog {
    const { gl } = this, p = gl.createProgram();
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(([type, source]) => {
      const s = gl.createShader(type as number)!;
      gl.shaderSource(s, source as string); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s);
    });
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Shader failed");
    const u: Prog["u"] = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i)!.name.replace("[0]", "");
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  private texture(wrap: number) {
    const { gl } = this, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }

  private target(w: number, h: number): Target {
    const { gl } = this, tex = this.texture(gl.CLAMP_TO_EDGE), fb = gl.createFramebuffer();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  }

  private freeStates() { for (const s of this.states) { this.gl.deleteTexture(s.tex); this.gl.deleteFramebuffer(s.fb); } this.states = []; }

  resize() {
    const { host, spill } = this.o, w = host.clientWidth, h = host.clientHeight, s = spill();
    if (!w || !h) return;
    const changed = Math.abs(w - this.w) > 1 || Math.abs(h - this.h) > 1;
    if (!changed && s.every((n, i) => n === this.spill[i]) && this.canvas.width) return;
    this.w = w; this.h = h; this.spill = s;
    this.fitCanvas();
    if (changed) {
      // A finished job stays finished; anything else starts again at the new size
      const done = this.finished;
      this.freeStates();
      this.reset();
      if (done) this.showDone();
    }
    this.wake();
  }

  private fitCanvas() {
    const [x, top, bottom] = this.spill, W = this.w + x * 2, H = this.h + top + bottom;
    this.canvas.width = Math.round(W * this.dpr); this.canvas.height = Math.round(H * this.dpr);
    Object.assign(this.canvas.style, { left: `${-x}px`, top: `${-top}px`, width: `${W}px`, height: `${H}px` });
  }

  // Photos

  /** Fetches and uploads both photos once; call early to have the next job ready. */
  preload(id: ComparisonId) {
    let p = this.photos.get(id);
    if (!p) {
      const [pw, ph] = washJobs[id].size, need = Math.max(this.w, (this.h * pw) / ph) * this.dpr;
      const width = need <= 480 ? 480 : need <= 800 || pw <= 800 ? 800 : need <= 1200 || pw <= 1200 ? 1200 : 1600;
      const get = async (side: string) => {
        const img = new Image();
        img.src = `/img/ba-${id}-${side}-${width}.webp`;
        await img.decode();
        return img;
      };
      p = Promise.all([get("before"), get("after")]).then(([b, a]) => {
        const { gl } = this;
        if (this.gone) throw new Error("Closed");
        const [before, after] = [b, a].map((img) => {
          const t = this.texture(gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          return t;
        });
        const small = document.createElement("canvas");
        small.width = small.height = 64;
        const c = small.getContext("2d", { willReadFrequently: true })!;
        c.drawImage(b, 0, 0, 64, 64);
        return { before, after, tint: c.getImageData(0, 0, 64, 64) };
      });
      p.catch(() => this.photos.delete(id));
      this.photos.set(id, p);
    }
    return p;
  }

  /** Swaps to another job, dirty again. */
  async load(id: ComparisonId) {
    this.id = id;
    const photos = await this.preload(id);
    if (this.gone || this.id !== id) return false;
    this.live = photos;
    this.reset();
    this.frame(performance.now(), true);
    return true;
  }

  private crop(): [number, number, number, number] {
    const { size: [pw, ph], focus } = washJobs[this.id], k = Math.min(pw / this.w, ph / this.h);
    const cw = (this.w * k) / pw, ch = (this.h * k) / ph;
    return [(1 - cw) * focus[0], (1 - ch) * focus[1], cw, ch];
  }

  // Play

  /** All the dirt back. */
  reset() {
    if (!this.w) return;
    const { gl } = this;
    this.script = null; this.spraying = false; this.trail = []; this.drops = [];
    this.finished = false; this.sweep = -1; this.peek = this.wantPeek = 0; this.wantAway = 1; this.owed.fill(0);
    if (!this.states.length) {
      const sw = Math.round(Math.min(this.o.phone ? 512 : 768, this.w * this.maxDpr)), sh = Math.round((sw * this.h) / this.w);
      this.states = [this.target(sw, sh), this.target(sw, sh)];
    }
    gl.clearColor(0, 0, 0, 0);
    for (const s of this.states) { gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.clear(gl.COLOR_BUFFER_BIT); }

    this.rows = Math.max(1, Math.round((COLS * this.h) / this.w));
    this.grid = new Float32Array(COLS * this.rows); this.weight = new Float32Array(COLS * this.rows);
    const { dirt } = washJobs[this.id], [cx, cy, cw, ch] = this.crop();
    this.total = 0;
    for (let i = 0; i < this.weight.length; i++) {
      const x = cx + (((i % COLS) + 0.5) / COLS) * cw, y = cy + ((Math.floor(i / COLS) + 0.5) / this.rows) * ch;
      let inside = false;
      for (let a = 0, b = dirt.length - 1; a < dirt.length; b = a++) {
        const [ax, ay] = dirt[a], [bx, by] = dirt[b];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      }
      this.total += this.weight[i] = inside ? 1 : 0.07;
    }
    this.percent = 0; this.o.onProgress(0);
    this.wake();
  }

  private showDone() {
    this.grid.fill(1); this.percent = 100; this.finished = true; this.o.onProgress(100);
    this.sweep = 2; this.step(0, []); this.sweep = -1;
  }

  setNozzle(n: Nozzle) { this.nozzle = n; }

  /** Moves the lance over the photo, spraying along the way if the trigger is held. */
  aim(points: [number, number][], spray: boolean) {
    if (this.finished || this.sweep > -1) return;
    if (this.script) { if (!spray) return; this.script = null; this.trail = []; }
    const end = points[points.length - 1];
    if (!end) return;
    const starting = spray && !this.spraying;
    if (this.wantAway) this.place(end);
    this.wantAway = 0;
    if (spray) this.trail.push(...(starting ? [end] : points));
    else this.trail = [];
    if (starting) this.at = [...end];
    else if (!spray) this.at = [...end];
    this.spraying = spray;
    this.wake();
  }

  private place(p: [number, number]) {
    this.at = [...p];
    if (this.away > 0.95) this.hands = this.wantHands();
  }

  release() { if (!this.script) { this.spraying = false; this.trail = []; } this.wake(); }
  leave() { if (!this.script) { this.release(); this.wantAway = 1; } }
  get position() { return this.at; }
  get busy() { return !!this.script; }

  /** Keyboard: a direction to move in, and whether the trigger is held. */
  steer(x: number, y: number, spray: boolean) {
    if (this.finished || this.sweep > -1) return;
    this.keys = [x, y];
    if ((x || y || spray) && this.wantAway) this.aim([[this.w / 2, this.h * 0.6]], false);
    if (this.script && (x || y || spray)) this.script = null;
    if (!this.script) this.spraying = spray;
    this.wake();
  }

  private run(path: [number, number][], duration: number, boost: number, done: () => void) {
    this.release();
    this.wantAway = 0; this.place(path[0]);
    this.script = { path, duration, age: -0.35, boost, done };
    this.wake();
  }

  /** Shows what to do: one short stroke, then the lance lifts off. */
  demo() {
    if (this.o.calm || this.percent > 0 || this.script || this.finished || !this.live) return;
    const { w, h } = this, y = washJobs[this.id].demo * h;
    const path = Array.from({ length: 30 }, (_, i): [number, number] => { const t = i / 29; return [w * mix(0.2, 0.62, t), y + Math.sin(t * Math.PI * 1.6) * h * -0.05]; });
    this.run(path, 1.3, 1.4, () => { this.wantAway = 1; });
  }

  /** Washes the whole photo by itself. */
  cleanAll() {
    if (this.finished || this.sweep > -1) return;
    if (this.o.calm) { this.finish(); return; }
    const { w, h } = this, gap = this.brush()[0] * 1.75, n = Math.ceil(h / gap), path: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const y = Math.min(h, (i + 0.5) * gap), left = i % 2 === 0;
      path.push([left ? w * 0.02 : w * 0.98, y], [left ? w * 0.98 : w * 0.02, y]);
    }
    this.run(path, 4.4, 2, () => this.finish());
  }

  private finish() {
    if (this.finished || this.sweep > -1) return;
    this.script = null; this.spraying = false; this.trail = []; this.wantAway = 1;
    if (this.o.calm) { this.showDone(); this.sound?.ding(); this.o.onFinish(); }
    else this.sweep = -0.12;
    this.wake();
  }

  /** Shows the photo from before the job while true. */
  before(on: boolean) { this.wantPeek = on ? 1 : 0; this.wake(); }

  setShown(on: boolean) { this.shown = on; if (on) this.wake(); else { this.sound?.spray(false, 0); cancelAnimationFrame(this.raf); this.raf = 0; } }

  private brush(): [number, number] {
    const { w } = this;
    if (this.nozzle === "write") { const r = clamp(w * 0.021, 8.5, 15); return [r, r]; }
    const r = clamp(w * 0.105, 34, 78);
    return [r, r * 0.42];
  }

  // Loop

  private wake() {
    this.quietAt = this.time + 8;
    if (!this.raf && this.shown && !this.gone && this.live) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (this.gone || !this.shown) return;
    this.frame(now);
    const still = !this.spraying && !this.script && this.sweep <= -1 && !this.drops.length && this.time > this.quietAt;
    if (!still) this.raf = requestAnimationFrame(this.tick);
  };

  private frame(now: number, still = false) {
    if (!this.live || !this.states.length) return;
    const raw = still ? 0 : (now - this.last) / 1000, dt = Math.min(raw, 0.05);
    this.last = now; this.time += dt;
    if (!still) this.pace(raw);
    const { w, h } = this;

    const s = this.script;
    let boost = 1;
    if (s) {
      s.age += dt; boost = s.boost;
      if (s.age >= 0) {
        this.spraying = true;
        const from = clamp((s.age - dt) / s.duration), to = clamp(s.age / s.duration);
        for (let i = 1; i <= 4; i++) this.trail.push(along(s.path, mix(from, to, i / 4)));
      }
      if (s.age >= s.duration) { this.script = null; this.spraying = false; s.done(); }
    }
    const [kx, ky] = this.keys;
    if (kx || ky) {
      const v = w * 0.85 * dt / Math.hypot(kx, ky);
      const p: [number, number] = [clamp(this.at[0] + kx * v, 0, w), clamp(this.at[1] + ky * v, 0, h)];
      if (this.spraying) this.trail.push(p); else this.at = p;
      this.quietAt = this.time + 8;
    }

    const start: [number, number] = [...this.at];
    const jets = this.spraying && dt ? this.jets(dt) : [];
    const moved = Math.hypot(this.at[0] - start[0], this.at[1] - start[1]);
    this.speed = mix(this.speed, clamp(moved / (dt || 1) / (w * 2)), ease(12, dt));

    // The lance follows with a little weight, so it swings towards wherever the water goes
    const want = this.wantHands(), follow = ease(7, dt);
    this.hands = this.hands.map((n, i) => mix(n, want[i], follow)) as [number, number, number];
    this.lift = mix(this.lift, this.spraying ? 0 : 1, ease(this.spraying ? 20 : 7, dt));
    this.away = mix(this.away, this.wantAway, ease(this.wantAway ? 4 : 9, dt));
    this.power = mix(this.power, this.spraying ? 1 : 0, ease(this.spraying ? 26 : 18, dt));
    this.peek = mix(this.peek, this.wantPeek, this.o.calm ? 1 : ease(13, dt));

    if (this.sweep > -1) {
      this.sweep += dt * 1.25;
      if (!this.o.calm) this.sweepSpray();
      if (this.sweep > 1.2) {
        this.sweep = -1; this.finished = true; this.grid.fill(1);
        this.percent = 100; this.o.onProgress(100);
        this.burst(); this.sound?.ding(); navigator.vibrate?.([18, 50, 30]);
        this.o.onFinish();
      } else this.report(Math.max(this.percent, Math.round(mix(FINISH_AT, 99, clamp(this.sweep)))));
      this.quietAt = this.time + 8;
    }
    this.step(dt, jets, boost);
    this.moveDrops(dt);
    this.sound?.spray(this.spraying || this.sweep > -1, this.sweep > -1 ? 0.8 : this.speed);
    this.draw();
  }

  /** Drops the resolution once if the phone cannot keep up. */
  private pace(raw: number) {
    if (raw > 0.2 || this.quality < 1) return;
    this.slow = clamp(this.slow + (raw > 0.024 ? 1 : -1), 0, 60);
    if (this.slow >= 40) { this.quality = 0.55; this.dpr = Math.min(this.dpr, 1); this.fitCanvas(); }
  }

  private wantHands(): [number, number, number] {
    const { w, h, at: [x, y] } = this, k = this.scale();
    return [mix(x, w * 0.86, 0.42) + 215 * k, mix(y, h * 1.05, 0.4) + 280 * k, 270 * k];
  }
  private scale() { return clamp(this.w / 720, 0.6, 1.12); }

  /** Turns the finger's path since the last frame into places the jet hit. */
  private jets(dt: number): number[][] {
    const [half, thick] = this.brush(), pts: [number, number][] = [this.at, ...this.trail];
    const { trail } = this; this.trail = [];
    const end = pts[pts.length - 1], dx = end[0] - pts[0][0], dy = end[1] - pts[0][1], far = Math.hypot(dx, dy);
    if (far > 1.5) {
      let turn = Math.atan2(dy, dx) + Math.PI / 2 - this.fan;
      turn -= Math.round(turn / Math.PI) * Math.PI;
      this.fan += turn * ease(far > half ? 40 : 12, dt);
    }
    const n = trail.length ? Math.min(MAX_JETS, Math.max(1, Math.ceil(far / (thick * 0.55)))) : 1;
    const out: number[][] = [];
    for (let i = 1; i <= n; i++) { const [x, y] = trail.length ? along(pts, i / n) : end; out.push([x, y, this.fan, dt / n]); }
    this.at = [...end];
    this.washGrid(out, half, thick);
    if (!this.o.calm) this.sprayDrops(out, half);
    return out;
  }

  private rate(boost = 1) { return (this.nozzle === "write" ? 60 : POWER) * boost; }

  private washGrid(jets: number[][], half: number, thick: number) {
    const cell = this.w / COLS, rate = this.rate(this.script?.boost);
    this.lifted = 0;
    for (const [x, y, a, dt] of jets) {
      const c = Math.cos(a), s = Math.sin(a), reach = Math.ceil(half / cell) + 1, gx = Math.floor(x / cell), gy = Math.floor(y / cell);
      for (let j = Math.max(0, gy - reach); j <= Math.min(this.rows - 1, gy + reach); j++)
        for (let i = Math.max(0, gx - reach); i <= Math.min(COLS - 1, gx + reach); i++) {
          const px = (i + 0.5) * cell - x, py = (j + 0.5) * cell - y, u = Math.abs(px * c + py * s) / half, v = Math.abs(py * c - px * s) / thick;
          const hit = smooth(1.05, 0.72, u) * smooth(1.1, 0.2, v) * rate * dt, k = j * COLS + i;
          if (hit <= 0) continue;
          const next = Math.min(1, this.grid[k] + hit);
          this.lifted += next - this.grid[k]; this.grid[k] = next;
        }
    }
    let sum = 0;
    for (let i = 0; i < this.grid.length; i++) sum += this.weight[i] * smooth(0.2, 0.62, this.grid[i]);
    this.report(Math.min(99, Math.round((sum / this.total) * 100)));
    if (this.nozzle === "wash" && !this.script && this.percent >= FINISH_AT) this.finish();
    // A light buzz while dirt is actually coming off
    if (!this.script && this.lifted > 0.6 && this.time > this.buzz) { this.buzz = this.time + 0.11; navigator.vibrate?.(6); }
  }

  private report(percent: number) { if (percent !== this.percent) { this.percent = percent; this.o.onProgress(percent); } }

  // Spray

  private drop(d: Drop) { if (this.drops.length < MAX_DROPS * this.quality) this.drops.push(d); }

  private sprayDrops(jets: number[][], half: number) {
    const [x, y, a] = jets[jets.length - 1], k = this.scale(), q = this.quality, small = this.nozzle === "write" ? 0.5 : 1;
    const c = Math.cos(a), s = Math.sin(a), tint = this.live!.tint, crop = this.crop();
    // Water bounces on in the direction the lance is pointing
    const push = unit([x - this.hands[0], y - this.hands[1], 0]);
    const spot = () => { const u = (Math.random() * 2 - 1) * half * 0.9; return [x + c * u, y + s * u]; };
    for (let i = Math.random() * 5 * q * small; i < 4 * small; i++) {
      const [px, py] = spot(), v = (90 + Math.random() * 330) * k, spin = (Math.random() - 0.5) * 2.6, cs = Math.cos(spin), sn = Math.sin(spin);
      this.drop({ x: px, y: py, vx: (push[0] * cs - push[1] * sn) * v, vy: (push[0] * sn + push[1] * cs) * v - 40 * k, g: 760 * k, life: 0.35 + Math.random() * 0.45, age: 0, size: (2.5 + Math.random() * 4) * k, grow: 0, c: [0.9, 0.97, 1], a: 0.85, soft: false });
    }
    if (Math.random() < 0.5 * q) {
      const [px, py] = spot();
      this.drop({ x: px, y: py, vx: push[0] * 50 * k + (Math.random() - 0.5) * 60, vy: push[1] * 60 * k - 20, g: -14, life: 0.7 + Math.random() * 0.7, age: 0, size: (50 + Math.random() * 50) * k * small, grow: 120 * k * small, c: [0.93, 0.97, 1], a: 0.2, soft: true });
    }
    for (let i = Math.min(7, this.lifted * 1.1) * q * small; i > Math.random(); i--) {
      const [px, py] = spot(), v = (120 + Math.random() * 380) * k, spin = (Math.random() - 0.5) * 2.2, cs = Math.cos(spin), sn = Math.sin(spin);
      const tx = clamp(Math.floor((crop[0] + (px / this.w) * crop[2]) * 64), 0, 63), ty = clamp(Math.floor((crop[1] + (py / this.h) * crop[3]) * 64), 0, 63), o = (ty * 64 + tx) * 4;
      const c3 = [0, 1, 2].map((n) => (tint.data[o + n] / 255) * (0.45 + Math.random() * 0.4)) as Drop["c"];
      this.drop({ x: px, y: py, vx: (push[0] * cs - push[1] * sn) * v, vy: (push[0] * sn + push[1] * cs) * v - 90 * k, g: 980 * k, life: 0.6 + Math.random() * 0.6, age: 0, size: (2.5 + Math.random() * 5.5) * k, grow: 0, c: c3, a: 1, soft: false });
    }
  }

  private sweepSpray() {
    const y = this.sweep * this.h, k = this.scale();
    if (y < 0 || y > this.h) return;
    for (let i = 0; i < 9 * this.quality; i++) {
      const x = Math.random() * this.w, mist = i % 4 === 0;
      this.drop(mist
        ? { x, y, vx: (Math.random() - 0.5) * 40, vy: -20, g: 0, life: 0.8, age: 0, size: 90 * k, grow: 130 * k, c: [0.94, 0.98, 1], a: 0.2, soft: true }
        : { x, y, vx: (Math.random() - 0.5) * 260 * k, vy: (-120 - Math.random() * 330) * k, g: 900 * k, life: 0.7, age: 0, size: (3 + Math.random() * 4) * k, grow: 0, c: [0.9, 0.97, 1], a: 0.9, soft: false });
    }
  }

  private burst() {
    const k = this.scale();
    for (let i = 0; i < 170 * this.quality; i++) {
      const side = i % 2 ? 1 : -1, v = (380 + Math.random() * 720) * k, a = -Math.PI / 2 + side * (0.1 + Math.random() * 0.62), mist = i % 9 === 0;
      this.drop({ x: this.w * (0.5 - side * 0.34) + (Math.random() - 0.5) * 60, y: this.h * 0.98, vx: Math.cos(a) * v * (mist ? 0.35 : 1), vy: Math.sin(a) * v * (mist ? 0.4 : 1), g: mist ? 30 : 1050 * k, life: 0.9 + Math.random() * 0.7, age: 0,
        size: (mist ? 120 : 3 + Math.random() * 6) * k, grow: mist ? 150 * k : 0, c: [0.92, 0.98, 1], a: mist ? 0.22 : 0.95, soft: mist });
    }
  }

  private moveDrops(dt: number) {
    this.drops = this.drops.filter((d) => {
      d.age += dt; d.vy += d.g * dt;
      if (d.soft) { const slow = Math.exp(-2.4 * dt); d.vx *= slow; d.vy *= slow; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.size += d.grow * dt;
      return d.age < d.life;
    });
  }

  // Drawing

  private use(p: Prog, vao: WebGLVertexArrayObject) { this.gl.useProgram(p.p); this.gl.bindVertexArray(vao); return p.u; }
  private bind(u: Prog["u"], textures: Record<string, WebGLTexture>) {
    const { gl } = this;
    Object.entries(textures).forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[name], i); });
  }

  /** One step of dirt and water, from one texture to the other. */
  private step(dt: number, jets: number[][], boost = 1) {
    const { gl } = this, [from, to] = this.states, u = this.use(this.progs.state, this.vaos.quad), [half, thick] = this.brush();
    // Eight-bit textures only fade in whole steps, so small amounts are saved up until they count
    const fade = [0.24, 0.42, 0.62, 3.4].map((perSecond, i) => {
      this.owed[i] += perSecond * dt * 255;
      const whole = Math.floor(this.owed[i]); this.owed[i] -= whole;
      return whole / 255;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.viewport(0, 0, to.w, to.h);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    this.bind(u, { state: from.tex, noise: this.noise });
    gl.uniform4f(u.box, 0, 0, 1, 1); gl.uniform1f(u.flip, 1);
    gl.uniform2f(u.size, this.w, this.h); gl.uniform2f(u.brush, half, thick);
    gl.uniform1i(u.count, jets.length);
    if (jets.length) gl.uniform4fv(u.jet, jets.flat());
    gl.uniform1f(u.rate, this.rate(boost)); gl.uniform1f(u.t, this.time % 60);
    gl.uniform1f(u.fall, this.o.calm ? 0 : dt * this.h * 0.17); gl.uniform1f(u.sweep, this.sweep);
    gl.uniform1f(u.write, this.nozzle === "write" ? 1 : 0); gl.uniform4fv(u.loss, fade);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.states = [to, from];
  }

  private picture(box: [number, number, number, number], flip: number, radius: number) {
    const { gl } = this, u = this.use(this.progs.picture, this.vaos.quad), { before, after } = this.live!;
    this.bind(u, { before, after, state: this.states[0].tex, noise: this.noise });
    gl.uniform4fv(u.box, box); gl.uniform1f(u.flip, flip); gl.uniform4fv(u.crop, this.crop()); gl.uniform2f(u.size, this.w, this.h);
    gl.uniform3fv(u.mud, washJobs[this.id].mud); gl.uniform1f(u.t, this.time % 60); gl.uniform1f(u.peek, this.peek);
    gl.uniform1f(u.radius, radius); gl.uniform1f(u.write, this.nozzle === "write" ? 1 : 0); gl.uniform1f(u.calm, this.o.calm ? 0 : 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private draw() {
    const { gl, w, h } = this, [sx, top, bottom] = this.spill, W = w + sx * 2, H = h + top + bottom, view: [number, number, number, number] = [sx, top, W, H];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.picture([sx / W, top / H, w / W, h / H], -1, 20);

    if (this.away < 0.985) this.drawLance(view);
    if (this.drops.length) {
      const d = this.dropData;
      this.drops.forEach((p, i) => {
        const t = p.age / p.life, fade = p.soft ? Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) : 1 - t * t;
        const v = Math.hypot(p.vx, p.vy), long = p.soft ? -1 : clamp(v / 900, 0, 0.6) * (p.c[0] > 0.8 ? 1 : 0.4);
        d.set([p.x, p.y, p.soft ? p.size : p.size * (1 + long * 2.2), Math.atan2(p.vy, p.vx), ...p.c, p.a * Math.max(0, fade), long, 0, 0], i * 11);
      });
      const u = this.use(this.progs.drop, this.vaos.drop);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, this.drops.length * 11), gl.DYNAMIC_DRAW);
      gl.uniform4fv(u.view, view); gl.uniform1f(u.dpr, this.dpr);
      gl.drawArrays(gl.POINTS, 0, this.drops.length);
    }
  }

  private drawLance(view: [number, number, number, number]) {
    const { gl, w, h } = this, k = this.scale(), [x, y] = this.at, shake = this.power * 1.1;
    const dir = unit([this.hands[0] - x, this.hands[1] - y, this.hands[2]]);
    const off = mix(74, 120, this.lift) * k, slide = this.away * (h + 260) ;
    const tip: [number, number, number] = [
      x + dir[0] * off + slide * 0.5 + (Math.random() - 0.5) * shake,
      y + dir[1] * off + slide + (Math.random() - 0.5) * shake,
      dir[2] * off + this.lift * 26 * k,
    ];
    const eye: [number, number, number] = [w / 2, h / 2, Math.max(w, h) * 1.35];
    this.lance.build(tip, dir, k, Math.sin(this.time * 2) * 0.3 + this.speed);

    // Shadow and water lie flat on the photo
    const s = this.strip;
    let n = 0;
    const put = (px: number, py: number, u: number, v: number) => { s.set([px, py, u, v], n++ * 4); };
    const ground = (d: number): [number, number] => { const z = tip[2] + dir[2] * d; return [tip[0] + dir[0] * d + z * 0.36, tip[1] + dir[1] * d + z * 0.42]; };
    const far = 385 * k, a = ground(0), b = ground(far), sl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / sl, ny = (b[0] - a[0]) / sl;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, r = mix(9, 34, t) * k, px = mix(a[0], b[0], t), py = mix(a[1], b[1], t);
      put(px + nx * r, py + ny * r, 1, t); put(px - nx * r, py - ny * r, -1, t);
    }
    const shadow = n;
    const [half] = this.brush(), scale = eye[2] / (eye[2] - tip[2]);
    const from = [eye[0] + (tip[0] - eye[0]) * scale, eye[1] + (tip[1] - eye[1]) * scale], c = Math.cos(this.fan), sn = Math.sin(this.fan);
    const reach = half * 1.02 * this.power;
    // Keep the fan from twisting over itself
    const turn = (from[0] - x) * -sn + (from[1] - y) * c > 0 ? 1 : -1;
    const px = -(from[1] - y), py = from[0] - x, pl = Math.hypot(px, py) || 1;
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, spread = Math.pow(t, 0.85);
      for (const e of [1, -1]) {
        const cx = mix(from[0], x, t) + e * (mix((px / pl) * 2 * k * turn, c * reach, spread)), cy = mix(from[1], y, t) + e * (mix((py / pl) * 2 * k * turn, sn * reach, spread));
        put(cx, cy, e, t);
      }
    }
    const u = this.use(this.progs.strip, this.vaos.strip);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn); gl.bufferData(gl.ARRAY_BUFFER, s.subarray(0, n * 4), gl.DYNAMIC_DRAW);
    this.bind(u, { noise: this.noise });
    gl.uniform4fv(u.view, view); gl.uniform2f(u.size, w, h); gl.uniform1f(u.t, this.time % 20);
    gl.uniform1f(u.shade, 1); gl.uniform1f(u.power, 1 - this.away);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, shadow);
    if (this.power > 0.02) {
      gl.uniform1f(u.shade, 0); gl.uniform1f(u.power, this.power);
      gl.drawArrays(gl.TRIANGLE_STRIP, shadow, n - shadow);
    }

    const l = this.use(this.progs.lance, this.vaos.lance);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.bufferData(gl.ARRAY_BUFFER, this.lance.data.subarray(0, this.lance.count * LANCE_STRIDE), gl.DYNAMIC_DRAW);
    gl.uniform4fv(l.view, view); gl.uniform3fv(l.eye, eye);
    gl.drawArrays(gl.TRIANGLES, 0, this.lance.count);
    gl.disable(gl.DEPTH_TEST);
  }

  /** The photo as it is now, without the lance, as pixels ready for a 2D canvas. */
  snapshot(width = 1200): ImageData | null {
    if (!this.live || !this.w) return null;
    const { gl } = this, height = Math.round((width * this.h) / this.w), t = this.target(width, height), pixels = new Uint8ClampedArray(width * height * 4);
    gl.viewport(0, 0, width, height); gl.disable(gl.BLEND);
    this.picture([0, 0, 1, 1], 1, 0);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb);
    return new ImageData(pixels, width, height);
  }

  dispose() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    this.sound?.spray(false, 0);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.canvas.remove();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

/** The point a fraction `t` of the way along a path. */
function along(path: [number, number][], t: number): [number, number] {
  const spans = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  let left = spans.reduce((a, b) => a + b, 0) * t;
  for (let i = 0; i < spans.length; i++) {
    if (left <= spans[i] && spans[i]) return [mix(path[i][0], path[i + 1][0], left / spans[i]), mix(path[i][1], path[i + 1][1], left / spans[i])];
    left -= spans[i];
  }
  return [...path[path.length - 1]];
}
