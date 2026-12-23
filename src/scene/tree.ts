import * as THREE from 'three';
import { box, clamp, seeded, standard, unitBox, vec, voxels, type Cell } from './kit';

export const TREE_HEIGHT = 9.9;
const CUBE = 0.2;
const rnd = seeded(20261225);

interface Sprig { at: THREE.Vector3; direction: THREE.Vector3; reach: number }
interface Bulb { at: THREE.Vector3; color: THREE.Color }
/** Where an ornament hangs, its radius and the way it faces. */
export interface Hook { at: THREE.Vector3; radius: number; outward: THREE.Vector3 }
/** lit is the height, from the floor, up to which the lights are on. */
export type Uniforms = Record<'time' | 'pixels' | 'lit', { value: number }>;

/** Distance from the trunk to the tip of the branches at a height. */
export const envelope = (y: number) =>
  Math.pow(clamp(1 - (y - 0.7) / (TREE_HEIGHT - 0.7), 0, 1), 0.95) * 3.8 + 0.06;

export const sphereRadius = (y: number) => THREE.MathUtils.lerp(0.56, 0.4, clamp((y - 1) / 8, 0, 1));

/** GLSL: 0 to 1 as the lights reach a height. */
const LIT = (height: string) => `smoothstep(0., .9, lit - ${height})`;

export function addTree(tree: THREE.Group, uniforms: Uniforms) {
  const { sprigs, tips } = growBranches();
  const bulbs = spaced(sprigs.filter((s) => s.reach > 0.62 && s.at.y > 0.6).map((s) => s.at), 300, 0.42)
    .map((p): Bulb => ({
      at: vec(p.x * 1.045, p.y + 0.12, p.z * 1.045),
      color: new THREE.Color(rnd.next() < 0.14 ? '#58ddf2' : '#ffb968'),
    }));
  const hooks = spaced(tips.filter((p) => p.y > 1.2 && p.y < 8.7 && Math.hypot(p.x, p.z) > envelope(p.y) * 0.8), 42, 1.25)
    .sort((a, b) => a.y - b.y)
    .map((p): Hook => {
      const radius = sphereRadius(p.y);
      return { radius, at: vec(p.x * 1.07, p.y - radius - 0.12, p.z * 1.07), outward: vec(p.x, 0, p.z).normalize() };
    });

  const needles = addNeedles(tree, sprigs, hooks, bulbs, uniforms);
  addBulbs(tree, bulbs, uniforms);
  box(tree, standard(0x5a3a26, 0.95), [0.5, 1.4, 0.5], [0, 0.7, 0]);
  box(tree, standard(0x003f86, 0.8), [1.7, 0.75, 1.7], [0, 0.1, 0]);
  box(tree, standard(0x0ec3df, 0.8), [1.9, 0.18, 1.9], [0, 0.5, 0]);
  return { hooks, needles };
}

/** Grows a fir: branches around the trunk, each with side twigs. */
function growBranches() {
  const sprigs: Sprig[] = [];
  const tips: THREE.Vector3[] = [];
  const twig = (from: THREE.Vector3, direction: THREE.Vector3, length: number, reach: number) => {
    const n = Math.max(1, Math.round(length / 0.3));
    const p = from.clone();
    const d = direction.clone();
    for (let i = 0; i < n; i++) {
      sprigs.push({ at: p.clone(), direction: d.clone(), reach });
      p.addScaledVector(d, length / n);
      d.add(vec(rnd.range(-0.06, 0.06), rnd.range(-0.02, 0.09), rnd.range(-0.06, 0.06))).normalize();
    }
    return p;
  };

  const branches = 250;
  for (let i = 0; i < branches; i++) {
    const t = Math.pow((i + 0.5) / branches, 1.18);
    const y = 0.75 + t * (TREE_HEIGHT - 1.15);
    const azimuth = i * 2.39996 + rnd.range(-0.25, 0.25);
    const length = envelope(y) * rnd.range(0.8, 1.07);
    const rise = THREE.MathUtils.lerp(-0.2, 0.85, Math.pow(t, 1.5)) + rnd.range(-0.07, 0.07);
    const [hx, hz] = [Math.cos(azimuth), Math.sin(azimuth)];
    const side = vec(-hz, 0, hx);
    const along = (s: number) =>
      vec(hx * s * length, y + length * (rise * s - 0.24 * s * (1 - t) + 0.21 * s ** 3), hz * s * length);
    const steps = Math.max(2, Math.round(length / 0.21));
    let previous = along(0);
    for (let k = 1; k <= steps; k++) {
      const s = k / steps;
      const p = along(s);
      const direction = p.clone().sub(previous).normalize();
      if (s > 0.12) sprigs.push({ at: previous.clone(), direction: direction.clone(), reach: s });
      if (s > 0.16 && k < steps) {
        for (const sign of [-1, 1]) {
          const twigLength = length * 0.36 * (1 - s) * Math.min(1, s * 3) + rnd.range(0.16, 0.34);
          const d = direction.clone().multiplyScalar(rnd.range(0.55, 0.85))
            .addScaledVector(side, sign).add(vec(0, rnd.range(-0.16, 0.1), 0)).normalize();
          const end = twig(p, d, twigLength, s);
          if (s > 0.55) tips.push(end);
        }
      }
      previous = p;
    }
    tips.push(previous);
  }
  twig(vec(0, TREE_HEIGHT - 0.6, 0), vec(0, 1, 0), 0.8, 1);
  return { sprigs, tips };
}

function spaced(pool: THREE.Vector3[], count: number, gap: number) {
  const chosen: THREE.Vector3[] = [];
  for (let tries = 0; tries < count * 40 && chosen.length < count; tries++) {
    const p = rnd.pick(pool);
    if (chosen.every((q) => q.distanceToSquared(p) > gap * gap)) chosen.push(p);
  }
  return chosen;
}

/** Snaps the branches to a cube grid and bakes the light of nearby bulbs into each cube. */
function addNeedles(tree: THREE.Group, sprigs: Sprig[], hooks: Hook[], bulbs: Bulb[], { lit }: Uniforms) {
  type Slot = [x: number, y: number, z: number];
  const grid = new Map<string, Slot>();
  const id = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const mark = (p: THREE.Vector3) => {
    const slot: Slot = [Math.round(p.x / CUBE), Math.round(p.y / CUBE), Math.round(p.z / CUBE)];
    grid.set(id(...slot), slot);
  };
  for (const s of sprigs) {
    mark(s.at);
    mark(s.at.clone().addScaledVector(s.direction, CUBE * 1.1));
  }
  // Keep branches from covering an ornament.
  for (const [key, [x, y, z]] of grid) {
    const p = vec(x, y, z).multiplyScalar(CUBE);
    const covers = hooks.some(({ at, radius, outward }) => {
      const d = p.clone().sub(at);
      const ahead = d.dot(outward);
      return ahead > -radius * 0.75 && d.lengthSq() - ahead * ahead < radius * radius * 1.1;
    });
    if (covers) grid.delete(key);
  }
  const sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;
  const slots = [...grid.values()].filter(([x, y, z]) => sides.some(([a, b, c]) => !grid.has(id(x + a, y + b, z + c))));

  const inner = ['#1d5a41', '#216649', '#277352', '#1a5140'];
  const fresh = ['#3c9a68', '#46a873', '#358c60'];
  const glow = new Float32Array(slots.length * 3);
  const cells = slots.map(([x, y, z], i): Cell => {
    const p = vec(x, y, z).multiplyScalar(CUBE);
    for (const bulb of bulbs) {
      const d2 = bulb.at.distanceToSquared(p);
      if (d2 >= 1) continue;
      const k = (0.75 * (1 - d2) ** 2) / (1 + d2 * 6);
      glow[i * 3]! += bulb.color.r * k;
      glow[i * 3 + 1]! += bulb.color.g * k;
      glow[i * 3 + 2]! += bulb.color.b * k;
    }
    const depth = clamp(Math.hypot(p.x, p.z) / envelope(p.y), 0, 1);
    const lit = depth > 0.55 && !grid.has(id(x, y + 1, z));
    return [p.x, p.y, p.z, new THREE.Color(rnd.pick(lit ? fresh : inner)).multiplyScalar(0.3 + 0.7 * depth)];
  });

  const geometry = unitBox.clone();
  geometry.setAttribute('aGlow', new THREE.InstancedBufferAttribute(glow, 3));
  const material = standard(0xffffff, 0.88);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lit = lit;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aGlow;varying vec3 vGlow;uniform float lit;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow=aGlow*${LIT('instanceMatrix[3].y')};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vGlow*diffuseColor.rgb;');
  };
  const size = CUBE * 0.98;
  return voxels(tree, cells, material, [size, size, size], { geometry });
}

/** Bulbs are small cubes with a soft halo that twinkles on the GPU. */
function addBulbs(tree: THREE.Group, bulbs: Bulb[], { time, pixels, lit }: Uniforms) {
  const cube = new THREE.MeshBasicMaterial({ toneMapped: false });
  cube.onBeforeCompile = (shader) => {
    shader.uniforms.lit = lit;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float lit;')
      .replace('#include <color_vertex>', `#include <color_vertex>\nvColor*=mix(.16,1.,${LIT('instanceMatrix[3].y')});`);
  };
  voxels(tree, bulbs.map(({ at, color }): Cell => [at.x, at.y, at.z, color]),
    cube, [0.09, 0.09, 0.09], { shadow: false });

  const geometry = new THREE.BufferGeometry();
  const attribute = (name: string, values: number[], size: number) =>
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  attribute('position', bulbs.flatMap((b) => b.at.toArray()), 3);
  attribute('aColor', bulbs.flatMap((b) => b.color.toArray()), 3);
  attribute('aPhase', bulbs.map(() => rnd.next() * 9), 1);
  const halos = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { time, pixels, lit },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aPhase;
      uniform float time, pixels, lit;
      varying vec3 vColor; varying float vPower;
      void main() {
        vColor = aColor;
        vPower = .8 + .2 * sin(time * (.7 + fract(aPhase) * .9) + aPhase * 6.28);
        vPower *= ${LIT('position.y')};
        vec4 view = modelViewMatrix * vec4(position, 1.);
        view.z += .09;
        gl_Position = projectionMatrix * view;
        gl_PointSize = .6 * pixels / -view.z;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vPower;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.;
        float core = smoothstep(.17, .07, d);
        float halo = pow(max(0., 1. - d), 3.2);
        gl_FragColor = vec4((vColor * halo * .95 + mix(vColor, vec3(1.), .75) * core) * vPower, 1.);
      }`,
  }));
  halos.frustumCulled = false;
  halos.renderOrder = 3;
  tree.add(halos);
}
