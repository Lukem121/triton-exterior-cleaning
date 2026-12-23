import * as THREE from "three";
import type { Part } from "./parts";

type Grime = {
  part: Part;
  noise: THREE.Texture;
  /** ground: patches. wall: streaks running down. */
  kind: "ground" | "wall";
  amount: number;
  moss?: string;
  dirt?: string;
};

const HEAD = /* glsl */ `
uniform sampler2D uNoise; uniform float uWash, uWet; uniform vec3 uFrom, uDir;
varying vec3 vWp;
float gFront, gClean;
// Ragged wash line: 1 behind it, 0 ahead of it
void washLine(vec3 p) {
  vec2 q = vec2(p.x + p.z * .37, p.z - p.x * .21 + p.y);
  float n = texture2D(uNoise, q * .23).r * .65 + texture2D(uNoise, q * .9).g * .35;
  float d = uWash * 1.3 - .15 - dot(p - uFrom, uDir) - (n - .5) * .34;
  gClean = uWash <= 0. ? 0. : uWash >= 1. ? 1. : smoothstep(0., .025, d);
  gFront = uWash <= 0. || uWash >= 1. ? 0. : smoothstep(-.012, .012, d) * (1. - smoothstep(.02, .11, d));
}
`;

/** Adds washable grime to a standard material. All parts share one noise texture. */
export function grimy<M extends THREE.MeshStandardMaterial>(material: M, o: Grime): M {
  const uniforms = {
    ...o.part.uniforms,
    uNoise: { value: o.noise },
    uAmount: { value: o.amount },
    uMoss: { value: new THREE.Color(o.moss ?? "#4d6323") },
    uDirt: { value: new THREE.Color(o.dirt ?? "#3b3327") },
  };
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${HEAD}\nuniform float uAmount; uniform vec3 uMoss, uDirt; float gGrime;`)
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
        washLine(vWp);
        {
          ${o.kind === "ground" ? /* glsl */ `
          float a = texture2D(uNoise, vWp.xz * .13).r, b = texture2D(uNoise, vWp.zx * .55 + .3).g, c = texture2D(uNoise, vWp.xz * 1.7).b;
          float g = smoothstep(.34, .62, a * .6 + b * .4) * .75 + .25;
          g *= .72 + c * .5;
          float hue = smoothstep(.42, .6, b * .6 + a * .4);
          ` : /* glsl */ `
          float along = vWp.x + vWp.z;
          float a = texture2D(uNoise, vec2(along * .9, vWp.y * .07)).g, b = texture2D(uNoise, vec2(along * .22, vWp.y * .2)).r, c = texture2D(uNoise, vec2(along, vWp.y) * 1.3).b;
          float g = smoothstep(.36, .74, a * .55 + b * .45) * .85 + .18;
          g *= .65 + c * .7;
          float hue = smoothstep(.35, .62, b);
          `}
          gGrime = clamp(g * uAmount, 0., .94) * (1. - gClean);
          vec3 col = mix(uDirt, uMoss, hue) * (.7 + c * .6);
          diffuseColor.rgb = mix(diffuseColor.rgb, col, gGrime);
          float wet = max(uWet, gFront) * gClean;
          diffuseColor.rgb *= 1. - .26 * wet;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), gFront * (.3 + .5 * c));
          diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, .8), gGrime);
        }`)
      .replace("#include <roughnessmap_fragment>", /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .95, gGrime);
        roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .16), uWet * gClean);`)
      // After dark: less light gets out through dirty glass, and some rooms are dimmer
      .replace("#include <emissivemap_fragment>", /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance *= (1. - gGrime * .72) * pow(vColor.r, 5.);`);
  };
  material.customProgramCacheKey = () => `grime-${o.kind}`;
  return material;
}

/** Instanced moss, leaves and weeds: blown up and away as the wash line passes. */
export function debris(material: THREE.MeshStandardMaterial, part: Part, noise: THREE.Texture) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, part.uniforms, { uNoise: { value: noise } });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWash; uniform vec3 uFrom, uDir;")
      .replace("#include <project_vertex>", /* glsl */ `
        vec3 org = instanceMatrix[3].xyz;
        float rnd = fract(sin(dot(org, vec3(12.98, 78.2, 37.7))) * 43758.5);
        float t = uWash <= 0. ? 0. : uWash >= 1. ? 1. : clamp((uWash * 1.3 - .15 - dot(org - uFrom, uDir)) * 4.5, 0., 1.);
        vec3 fly = normalize(uDir + vec3(0., .001, 0.)) * t * (.5 + rnd) + vec3(rnd - .5, 0., .35) * t + vec3(0., sin(t * 2.6) * (.35 + rnd * .5), 0.);
        vec4 mvPosition = vec4(transformed * (1. - t * t), 1.);
        mvPosition = instanceMatrix * mvPosition;
        mvPosition.xyz += fly;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  material.customProgramCacheKey = () => "debris";
  return material;
}

/** Shared by everything in one version of the walls or drive, so it can be wiped on and off. */
export type Wipe = { uEdge: { value: number }; uKeep: { value: number }; uAxis: { value: THREE.Vector3 }; uLift: { value: THREE.Vector2 }; uGlow: { value: number } };
/** `lift`: how far the passing edge pushes the surface up, and outwards. */
export const createWipe = (axis: [number, number, number], lift: [number, number]): Wipe => ({ uEdge: { value: 1e3 }, uKeep: { value: 1 }, uAxis: { value: new THREE.Vector3(...axis) }, uLift: { value: new THREE.Vector2(...lift) }, uGlow: { value: 0 } });

/** Shows a material on one side of a moving edge only, with a bright line and a ripple as it goes by. */
export function wiped<M extends THREE.MeshStandardMaterial>(material: M, wipe: Wipe, key = "plain"): M {
  const grime = material.onBeforeCompile, base = key === "plain" ? "plain" : material.customProgramCacheKey();
  material.onBeforeCompile = (s, renderer) => {
    grime.call(material, s, renderer);
    Object.assign(s.uniforms, wipe);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vWipe; uniform vec3 uAxis; uniform vec2 uLift; uniform float uEdge, uGlow;")
      .replace("#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
        vWipe = dot(position, uAxis);
        float bump = uGlow * exp(-pow((vWipe - uEdge) * 2.6, 2.));
        transformed += vec3(0., uLift.x, 0.) * bump + normal * uLift.y * bump;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWipe; uniform float uEdge, uKeep, uGlow;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif ((uEdge - vWipe) * uKeep < 0.) discard;")
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb += vec3(.85, .95, 1.) * uGlow * exp(-abs(uEdge - vWipe) * 9.);");
  };
  material.customProgramCacheKey = () => `wipe-${base}`;
  return material;
}

/** Gloss paint that is rolled on from the top. */
export function painted(material: THREE.MeshStandardMaterial, paint: { uNew: { value: THREE.Color }; uOld: { value: THREE.Color }; uLine: { value: number } }) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, paint);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vDoor;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDoor = position.xy;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vDoor; uniform vec3 uNew, uOld; uniform float uLine;")
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
        float roll = vDoor.y - uLine + sin(vDoor.x * 22.) * .025;
        diffuseColor.rgb *= mix(uOld, uNew, smoothstep(0., .01, roll));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .05, smoothstep(0., .01, roll) * (1. - smoothstep(.1, .9, roll)) * step(-1., uLine));");
  };
  material.customProgramCacheKey = () => "painted";
  return material;
}
