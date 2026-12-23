import * as THREE from "three";
import { LAMPS } from "./house";
import type { House } from "./looks";
import { light, type Stage } from "./stage";
import { softDot } from "./textures";

type RGB = THREE.ColorRepresentation;
/** Angles in degrees: az 0 shines on the front of the house, negative comes from the van's side. */
type SkySpec = { az: number; el: number; sun: RGB; power: number; env: number; over: RGB; under: RGB; fill: number; exposure: number; rooms: number; lamps: number };
export type Sky = Omit<SkySpec, "sun" | "over" | "under"> & { sun: THREE.Color; over: THREE.Color; under: THREE.Color };
export const sky = (s: SkySpec): Sky => ({ ...s, sun: new THREE.Color(s.sun), over: new THREE.Color(s.over), under: new THREE.Color(s.under) });

export const SKIES = {
  day: sky({ az: -26.3, el: 45, sun: "#fff0d9", power: 3.1, env: 0.62, over: "#ffffff", under: "#ffffff", fill: 0, exposure: 1, rooms: 0, lamps: 0 }),
  evening: sky({ az: -58, el: 17, sun: "#ff9a4d", power: 4.2, env: 0.3, over: "#c9a2c4", under: "#8a5a3c", fill: 0.65, exposure: 1.02, rooms: 0.6, lamps: 0.45 }),
  night: sky({ az: 34, el: 50, sun: "#9dbdf5", power: 1.05, env: 0.14, over: "#4a6fb5", under: "#1c2a44", fill: 0.55, exposure: 1.12, rooms: 1, lamps: 1 }),
};

export function mixSky(a: Sky, b: Sky, t: number, out: Sky) {
  for (const k of ["az", "el", "power", "env", "fill", "exposure", "rooms", "lamps"] as const) out[k] = THREE.MathUtils.lerp(a[k], b[k], t);
  for (const k of ["sun", "over", "under"] as const) out[k].lerpColors(a[k], b[k], t);
  return out;
}

/** Sun or moon, sky and lamps, all set from one description so any two times of day can be blended. */
export class Daylight {
  readonly now: Sky = sky({ ...SKIES.day });
  private readonly sun: THREE.DirectionalLight;
  private readonly fill = new THREE.HemisphereLight("#fff", "#fff", 0);
  private readonly lamps = new THREE.Group();
  private readonly halos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly full: number[];

  constructor(private readonly stage: Stage, private readonly house: House, private readonly reach: number, map: number, private readonly centre: THREE.Vector3) {
    this.sun = light(stage, reach, map, centre);
    this.sun.shadow.normalBias = 0.06;
    const spot = new THREE.SpotLight("#ffd9a3", 36, 13, 1.12, 0.75, 1.6);
    spot.position.set(LAMPS[0][0], LAMPS[0][1] + 0.1, LAMPS[0][2]);
    spot.target.position.set(LAMPS[0][0] + 1.5, 0, LAMPS[0][2] - 0.7);
    const bulb = (p: number[], power: number, reach: number) => { const l = new THREE.PointLight("#ffbe73", power, reach, 1.7); l.position.set(p[0], p[1], p[2]); return l; };
    const all = [spot, bulb([0.3, 2.0, 1.35], 9, 8), bulb([2.55, 2.45, 0.75], 10, 8), bulb([3.7, 1.7, -1.5], 9, 7)];
    this.full = all.map((l) => l.intensity);
    this.lamps.add(...all, spot.target);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(LAMPS.flat(), 3));
    g.setAttribute("size", new THREE.Float32BufferAttribute([3.4, 1.5, 1.5], 1));
    this.halos = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { map: { value: softDot() }, scale: { value: 1 }, power: { value: 0 } },
      vertexShader: "attribute float size; uniform float scale; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); p.z += .3; gl_PointSize = size * scale / -p.z; gl_Position = projectionMatrix * p; }",
      fragmentShader: "uniform sampler2D map; uniform float power; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(1., .74, .4, a * a * power); }",
    }));
    this.halos.renderOrder = 5;
    this.lamps.visible = this.halos.visible = false;
    stage.scene.add(this.fill, this.lamps, this.halos);
  }

  /** Works out the shaders for the lamplit version ahead of time, without showing it. */
  async prepare() {
    if (this.lamps.visible) return;
    this.lamps.visible = true;
    const done = this.stage.renderer.compileAsync(this.stage.scene, this.stage.camera);
    this.lamps.visible = false;
    await done;
  }

  set(s: Sky) {
    if (s !== this.now) mixSky(s, s, 0, this.now);
    const { sun, fill, stage } = this, a = THREE.MathUtils.degToRad(s.az), e = THREE.MathUtils.degToRad(s.el), d = this.reach * 2.14;
    sun.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d).add(this.centre);
    sun.color.copy(s.sun);
    sun.intensity = s.power;
    fill.color.copy(s.over);
    fill.groundColor.copy(s.under);
    fill.intensity = s.fill;
    stage.scene.environmentIntensity = s.env;
    stage.scene.environmentRotation.y = a + THREE.MathUtils.degToRad(26.3);
    stage.renderer.toneMappingExposure = s.exposure;
    const on = s.lamps > 0.004;
    this.lamps.visible = this.halos.visible = on;
    if (on) this.lamps.children.forEach((l, i) => { if (l instanceof THREE.Light) l.intensity = this.full[i] * s.lamps; });
    this.halos.material.uniforms.power.value = s.lamps * 0.75;
    this.house.glow(s.rooms, s.lamps);
    stage.renderer.shadowMap.needsUpdate = true;
  }

  scale(v: number) { this.halos.material.uniforms.scale.value = v; }
}
