import * as THREE from "three";

export type StageOptions = { onReady: () => void; onFail: () => void; reduced: boolean };

/** Renderer, sizing, pausing and drag-to-turn, shared by the house and the van. */
export abstract class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(24, 1, 1, 200);
  readonly renderer: THREE.WebGLRenderer;
  protected width = 1;
  protected height = 1;
  /** Turn applied by dragging, in degrees. */
  protected yaw = 0;
  protected yawLimit = Infinity;
  protected dragging = false;
  /** Set while only the slow sway is running: half the frame rate is plenty. */
  protected idle = false;
  private spin = 0;
  private frame = 0;
  protected last = 0;
  private visible = true;
  private started = false;
  private dead = false;
  private readonly cleanup: (() => void)[] = [];
  protected onTap?: (ndc: THREE.Vector2) => void;

  constructor(protected readonly host: HTMLElement, protected readonly options: StageOptions) {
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
    el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;touch-action:pan-y;cursor:grab";
    host.appendChild(el);

    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, k: K | string, f: (e: never) => void) => {
      t.addEventListener(k, f as EventListener);
      this.cleanup.push(() => t.removeEventListener(k, f as EventListener));
    };
    let x = 0, y = 0, moved = 0, id = -1;
    on(el, "pointerdown", (e: PointerEvent) => {
      if (id !== -1) return;
      id = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      moved = 0;
      this.spin = 0;
    });
    on(el, "pointermove", (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x;
      moved += Math.abs(dx) + Math.abs(e.clientY - y);
      x = e.clientX;
      y = e.clientY;
      if (moved < 7) return;
      if (!this.dragging) {
        this.dragging = true;
        el.setPointerCapture(id);
        el.style.cursor = "grabbing";
      }
      const turn = (-dx / this.width) * 130;
      this.turn(turn);
      this.spin = this.spin * 0.6 + turn * 0.4;
      this.invalidate();
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (e.type === "pointerup" && moved < 7) {
        const b = el.getBoundingClientRect();
        this.onTap?.(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2));
      }
      if (this.options.reduced) this.spin = 0;
      this.dragging = false;
      el.style.cursor = "grab";
      this.invalidate();
    };
    on(el, "pointerup", up);
    on(el, "pointercancel", up);
    on(el, "webglcontextlost", (e: Event) => {
      e.preventDefault();
      if (!this.dead) options.onFail();
    });
    on(document, "visibilitychange", () => this.invalidate());

    const io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.invalidate();
    }, { rootMargin: "60px" });
    io.observe(host);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    this.cleanup.push(() => io.disconnect(), () => ro.disconnect());
  }

  private turn(by: number) {
    // Resistance towards the limits instead of a hard stop
    const room = 1 - Math.min(1, Math.abs(this.yaw) / this.yawLimit);
    this.yaw += Math.sign(by) === Math.sign(this.yaw) ? by * Math.sqrt(room) : by;
    this.yaw = Math.max(-this.yawLimit, Math.min(this.yawLimit, this.yaw));
  }

  /** Advance animation. Return true while more frames are needed. */
  protected abstract update(dt: number): boolean;

  protected resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.started) this.draw(0); // same task, so the cleared canvas is never shown
  }

  /** Compile everything first, then show the first complete frame. */
  protected async start() {
    this.resize();
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.dead) return;
    this.started = true;
    this.draw(0);
    this.renderer.domElement.style.opacity = "1";
    this.options.onReady();
    this.last = 0;
    this.invalidate();
  }

  get isStarted() {
    return this.started;
  }

  private held = 0;
  /** Keep showing the last frame until `wait` is done, instead of stalling the page on it. */
  protected async hold(wait: Promise<unknown>) {
    this.held++;
    await wait.catch(() => {});
    this.held--;
    this.last = 0;
    this.invalidate();
  }

  invalidate() {
    if (this.frame || this.held || this.dead || !this.started || !this.visible || document.hidden) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (this.held) return;
    if (this.idle && !this.dragging && this.last && now - this.last < 30) return this.invalidate();
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    let more = this.draw(dt);
    if (!this.dragging && Math.abs(this.spin) > 0.01) {
      this.turn(this.spin * dt * 60);
      this.spin *= Math.exp(-dt * 4);
      more = true;
    }
    if (more && this.visible && !document.hidden) this.invalidate();
    else this.last = 0;
  };

  private draw(dt: number) {
    const more = this.update(dt);
    this.renderer.render(this.scene, this.camera);
    return more;
  }

  get isDisposed() {
    return this.dead;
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
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

/** Soft daylight: warm sun, blue sky fill, and a small studio for reflections. */
export function light(stage: Stage, reach: number, map: number, centre = new THREE.Vector3(), from = new THREE.Vector3(-0.42, 0.95, 0.85)) {
  const { scene, renderer } = stage;
  const room = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec3 p; void main(){ float h = normalize(p).y;
        vec3 c = mix(vec3(.95, 1.02, 1.1), vec3(.32, .58, .95), smoothstep(0., .75, h));
        c = mix(vec3(.3, .29, .27), c, smoothstep(-.12, .04, h));
        c += vec3(1.5, 1.3, 1.) * smoothstep(.55, 1., dot(normalize(p), normalize(vec3(-.55, .7, .6)))); gl_FragColor = vec4(c, 1.); }`,
    }),
  );
  room.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.02).texture;
  scene.environmentIntensity = 0.62;
  pmrem.dispose();
  sky.geometry.dispose();
  sky.material.dispose();

  const sun = new THREE.DirectionalLight("#fff0d9", 3.1);
  sun.position.copy(centre).add(from.multiplyScalar(reach * 1.6));
  sun.target.position.copy(centre);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(map);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 4 });
  scene.add(sun, sun.target);
  return sun;
}

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Look at a point from an angle, far enough back that w x h fits. */
export function frame(camera: THREE.PerspectiveCamera, at: THREE.Vector3, az: number, el: number, w: number, h: number) {
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.max(h / 2 / t, w / 2 / (t * camera.aspect));
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  camera.position.set(at.x + Math.sin(a) * Math.cos(e) * d, at.y + Math.sin(e) * d, at.z + Math.cos(a) * Math.cos(e) * d);
  camera.lookAt(at);
}
