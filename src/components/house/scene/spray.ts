import * as THREE from "three";
import { random, softDot } from "./textures";

const COUNT = 700, GRAVITY = 5;

/** Water: droplets and mist, simulated on the CPU, drawn in one call. */
export class Spray {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly pos = new Float32Array(COUNT * 3);
  private readonly vel = new Float32Array(COUNT * 3);
  private readonly look = new Float32Array(COUNT * 2); // size, opacity
  private readonly life = new Float32Array(COUNT);
  private readonly span = new Float32Array(COUNT).fill(1);
  private readonly mist = new Uint8Array(COUNT);
  private next = 0;
  private alive = 0;
  readonly rnd = random(77);

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("look", new THREE.BufferAttribute(this.look, 2).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: softDot() }, scale: { value: 1 }, tone: { value: 1 } },
      vertexShader: "attribute vec2 look; uniform float scale; varying float a; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); a = look.y; gl_PointSize = look.x * scale / -p.z; gl_Position = projectionMatrix * p; }",
      fragmentShader: "uniform sampler2D map; uniform float tone; varying float a; void main(){ gl_FragColor = vec4(vec3(.95, .985, 1.) * tone, texture2D(map, gl_PointCoord).a * a); }",
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    this.points.visible = false;
  }

  emit(p: THREE.Vector3, v: THREE.Vector3, spread: number, mist: boolean, span: number) {
    const i = this.next, r = this.rnd;
    this.next = (i + 1) % COUNT;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set([v.x + (r() - 0.5) * spread, v.y + (r() - 0.5) * spread, v.z + (r() - 0.5) * spread], i * 3);
    this.life[i] = this.span[i] = span * (0.7 + r() * 0.6);
    this.mist[i] = +mist;
  }

  /** Returns whether any water is still in the air. */
  step(dt: number) {
    this.alive = 0;
    for (let i = 0; i < COUNT; i++) {
      if (this.life[i] <= 0) { this.look[i * 2 + 1] = 0; continue; }
      this.life[i] -= dt;
      this.alive++;
      const m = this.mist[i], k = i * 3, age = 1 - Math.max(0, this.life[i]) / this.span[i];
      this.vel[k + 1] -= (m ? 0.25 : GRAVITY) * dt;
      for (let a = 0; a < 3; a++) {
        if (m) this.vel[k + a] *= 1 - 1.8 * dt;
        this.pos[k + a] += this.vel[k + a] * dt;
      }
      if (this.pos[k + 1] < 0.06) this.pos[k + 1] = 0.06;
      this.look[i * 2] = m ? 0.35 + age * 1.1 : 0.07;
      this.look[i * 2 + 1] = m ? 0.26 * (1 - age) : 0.95 * (1 - age * age);
    }
    this.points.visible = this.alive > 0;
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.look.needsUpdate = true;
    return this.alive > 0;
  }
}
