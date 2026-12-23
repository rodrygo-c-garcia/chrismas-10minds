import * as THREE from 'three';
import type { Technology } from '../data/technologies';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isPhone, radialGlow, raster, solid, standard, type Size } from './kit';
import type { Hook } from './tree';

const GRID = 30;
const CUBE = 1.16 / GRID;
const TOP = 1.24; // where the sphere hangs from, in radii above its center

export interface Sphere {
  technology: Technology;
  hook: Hook;
  /** Hanging point: turning it makes the sphere swing. */
  pivot: THREE.Object3D;
  /** Center of the sphere. */
  body: THREE.Object3D;
  badge: THREE.Object3D;
}

/**
 * Glass spheres with a cube-built logo inside. All spheres are drawn together: one order for the
 * glass, one for the plates and one for each logo.
 */
export class Ornaments {
  readonly spheres: Sphere[] = [];
  readonly balls: THREE.InstancedMesh;
  private readonly plates: THREE.InstancedMesh;
  private readonly caps: THREE.InstancedMesh;
  private readonly logos = new Map<string, THREE.InstancedMesh>();
  private readonly plateMaterial = new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: true });
  private readonly logoMaterial = new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: true });
  private readonly shine = new THREE.Sprite(new THREE.SpriteMaterial({
    transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending,
    map: radialGlow(128, [[0, '#fff0c8'], [0.4, '#6b5128'], [1, '#000']]),
  }));

  /** extra is how many spheres visitors may add. */
  constructor(private tree: THREE.Group, hooks: Hook[], technologies: Technology[], images: HTMLImageElement[], extra: number) {
    const room = hooks.length + extra;
    const batch = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(geometry, material, room);
      mesh.frustumCulled = false;
      mesh.count = 0;
      tree.add(mesh);
      return mesh;
    };
    const plate: { slot: Size; color: string }[] = [];
    for (let y = -9; y <= 9; y++) {
      for (let x = -9; x <= 9; x++) if (Math.hypot(x, y) < 9.4) plate.push({ slot: [x, y, 0], color: '#f4f8ff' });
    }
    this.plates = batch(solid(plate, [0.086, 0.086, 0.08]), this.plateMaterial);
    technologies.forEach(({ id }, i) => this.logos.set(id, batch(toCubes(images[i]!), this.logoMaterial)));
    this.caps = batch(mergeGeometries([
      new THREE.BoxGeometry(0.34, 0.2, 0.34).translate(0, 1.06, 0),
      new THREE.BoxGeometry(0.1, 0.2, 0.1).translate(0, TOP, 0),
    ]), standard(0xe0b04e, 0.6, 0.2));
    this.balls = batch(new THREE.SphereGeometry(1, isPhone ? 20 : 36, isPhone ? 14 : 24), isPhone ? simpleGlass() : glassMaterial());
    this.balls.castShadow = true;
    this.balls.renderOrder = 2;
    spread(hooks, technologies.length).forEach((logo, i) => this.hang(technologies[logo]!, hooks[i]!));
    this.shine.scale.setScalar(4.2);
    this.shine.renderOrder = 4;
  }

  hang(technology: Technology, hook: Hook): Sphere {
    const { at, radius } = hook;
    const pivot = new THREE.Object3D();
    pivot.position.set(at.x, at.y + TOP * radius, at.z);
    pivot.scale.setScalar(radius);
    this.tree.add(pivot);
    const body = new THREE.Object3D();
    body.position.y = -TOP;
    pivot.add(body);
    const badge = new THREE.Object3D();
    body.add(badge);
    const sphere = { technology, hook, pivot, body, badge };
    this.spheres.push(sphere);
    this.place();
    return sphere;
  }

  remove(sphere: Sphere) {
    this.spheres.splice(this.spheres.indexOf(sphere), 1);
    this.tree.remove(sphere.pivot);
    this.place();
  }

  /** Copies the position of every sphere to what is drawn. */
  place() {
    const matrix = new THREE.Matrix4();
    for (const logo of this.logos.values()) logo.count = 0;
    this.spheres.forEach(({ technology, pivot, body, badge }, i) => {
      for (const part of [pivot, body, badge]) part.updateMatrix();
      matrix.multiplyMatrices(pivot.matrix, body.matrix);
      this.balls.setMatrixAt(i, matrix);
      this.caps.setMatrixAt(i, matrix);
      matrix.multiply(badge.matrix);
      this.plates.setMatrixAt(i, matrix);
      const logo = this.logos.get(technology.id)!;
      logo.setMatrixAt(logo.count++, matrix);
    });
    for (const mesh of [this.balls, this.caps, this.plates]) mesh.count = this.spheres.length;
    for (const mesh of [this.balls, this.caps, this.plates, ...this.logos.values()]) mesh.instanceMatrix.needsUpdate = true;
    this.balls.boundingSphere = null; // measured again on the next touch
  }

  /** True when a new sphere would touch another one. */
  blocked({ at, radius }: Hook) {
    return this.spheres.some(({ hook }) => hook.at.distanceTo(at) < (hook.radius + radius) * 0.9);
  }

  /** Keeps every logo facing the visitor. */
  face(yaw: number) {
    for (const { badge } of this.spheres) badge.rotation.y = yaw;
    this.place();
  }

  /** Brightness of the logos, from 0 to 1. */
  light(power: number) {
    this.plateMaterial.color.setScalar(0.2 + 0.52 * power);
    this.logoMaterial.color.setScalar(0.24 + 0.56 * power);
  }

  /** One moment of the swing after a touch; t goes from 0 to 1. */
  swing({ pivot, body }: Sphere, t: number) {
    const fade = (1 - t) ** 2;
    pivot.rotation.set(Math.sin(t * 22) * 0.16 * fade, 0, Math.sin(t * 26) * 0.42 * fade);
    body.add(this.shine);
    this.shine.material.opacity = t < 1 ? Math.min(1, t * 12) * (1 - t) : 0;
    this.place();
  }
}

/** Gives each hook a logo, using all of them evenly and keeping equal ones far apart. */
function spread(hooks: Hook[], logos: number) {
  const order: number[] = [];
  for (const { at } of hooks) {
    const scores = Array.from({ length: logos }, (_, logo) => {
      const same = hooks.filter((_, i) => order[i] === logo);
      return Math.min(20, ...same.map((hook) => hook.at.distanceTo(at))) - same.length * 4;
    });
    order.push(scores.indexOf(Math.max(...scores)));
  }
  return order;
}

function toCubes(image: HTMLImageElement) {
  const pixel = raster(GRID, GRID, (g) => g.drawImage(image, 0, 0, GRID, GRID));
  const cubes: { slot: Size; color: string }[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const [r, g, b, a] = pixel(x, y);
      if (a > 100) cubes.push({ slot: [x, -y, 0], color: `rgb(${r},${g},${b})` });
    }
  }
  return solid(cubes, [CUBE, CUBE, 0.12]).translate((0.5 - GRID / 2) * CUBE, (GRID / 2 - 0.5) * CUBE, 0.1);
}

/** Glass for phones: only the bright rim, without reflections. */
const simpleGlass = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec3 vNormal, vView;
    void main() {
      vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.);
      vNormal = mat3(modelViewMatrix) * mat3(instanceMatrix) * normal;
      vView = -view.xyz;
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vNormal, vView;
    void main() {
      vec3 n = normalize(vNormal);
      float rim = pow(1. - abs(dot(n, normalize(vView))), 2.2);
      float spark = pow(max(0., dot(n, normalize(vec3(-.5, .7, .6)))), 60.);
      gl_FragColor = vec4(vec3(.8, .9, 1.), clamp(.03 + rim * .5 + spark * .9, 0., .9));
    }`,
});

/** Clear in the middle, brighter at the rim and where light reflects. */
function glassMaterial() {
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdff1ff, metalness: 0, roughness: 0.04, clearcoat: 1, transparent: true, depthWrite: false, envMapIntensity: 3.2,
  });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2);
      float shine = smoothstep(.75, 1.6, dot(outgoingLight, vec3(.333)));
      diffuseColor.a = clamp(.02 + rim * .5 + shine * .7, 0., .9);
      #include <opaque_fragment>`);
  };
  return glass;
}
