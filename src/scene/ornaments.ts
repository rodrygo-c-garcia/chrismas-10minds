import * as THREE from 'three';
import type { Technology } from '../data/technologies';
import { box, put, radialGlow, raster, standard, voxels, type Cell } from './kit';
import type { Hook } from './tree';

const GRID = 30;
const CUBE = 1.16 / GRID;
const TOP = 1.24; // where the sphere hangs from, in radii above its center

export interface Sphere {
  technology: Technology;
  hook: Hook;
  /** Hanging point: turning it makes the sphere swing. */
  pivot: THREE.Group;
  ball: THREE.Mesh;
  badge: THREE.Group;
}

/** Glass spheres with a cube-built logo inside. */
export class Ornaments {
  readonly spheres: Sphere[] = [];
  private readonly plate: Cell[] = [];
  private readonly plateMaterial = new THREE.MeshBasicMaterial({ toneMapped: false });
  private readonly logoMaterial = new THREE.MeshBasicMaterial({ toneMapped: false });
  private readonly gold = standard(0xe0b04e, 0.6, 0.2);
  private readonly shape = new THREE.SphereGeometry(1, 36, 24);
  private readonly glass = glassMaterial();
  private readonly faces: Map<string, Cell[]>;
  private readonly shine = new THREE.Sprite(new THREE.SpriteMaterial({
    transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending,
    map: radialGlow(128, [[0, '#fff0c8'], [0.4, '#6b5128'], [1, '#000']]),
  }));

  constructor(private tree: THREE.Group, hooks: Hook[], technologies: Technology[], logos: HTMLImageElement[]) {
    for (let y = -9; y <= 9; y++) {
      for (let x = -9; x <= 9; x++) if (Math.hypot(x, y) < 9.4) this.plate.push([x * 0.086, y * 0.086, 0, '#f4f8ff']);
    }
    this.faces = new Map(technologies.map(({ id }, i) => [id, toCubes(logos[i]!)]));
    spread(hooks, technologies.length).forEach((logo, i) => this.hang(technologies[logo]!, hooks[i]!));
    this.shine.scale.setScalar(4.2);
    this.shine.renderOrder = 4;
  }

  hang(technology: Technology, hook: Hook): Sphere {
    const { at, radius } = hook;
    const pivot = new THREE.Group();
    pivot.position.set(at.x, at.y + TOP * radius, at.z);
    pivot.scale.setScalar(radius);
    this.tree.add(pivot);
    const body = new THREE.Group();
    body.position.y = -TOP;
    pivot.add(body);
    const badge = new THREE.Group();
    body.add(badge);
    voxels(badge, this.plate, this.plateMaterial, [0.086, 0.086, 0.08], { shadow: false });
    voxels(badge, this.faces.get(technology.id)!, this.logoMaterial, [CUBE, CUBE, 0.12], { shadow: false });
    const ball = put(body, this.shape, this.glass, [1, 1, 1], [0, 0, 0]);
    ball.receiveShadow = false;
    ball.renderOrder = 2;
    box(body, this.gold, [0.34, 0.2, 0.34], [0, 1.06, 0], false);
    box(body, this.gold, [0.1, 0.2, 0.1], [0, TOP, 0], false);
    const sphere = { technology, hook, pivot, ball, badge };
    this.spheres.push(sphere);
    return sphere;
  }

  remove(sphere: Sphere) {
    this.spheres.splice(this.spheres.indexOf(sphere), 1);
    this.tree.remove(sphere.pivot);
    sphere.badge.traverse((part) => { if (part instanceof THREE.InstancedMesh) part.dispose(); });
  }

  /** True when a new sphere would touch another one. */
  blocked({ at, radius }: Hook) {
    return this.spheres.some(({ hook }) => hook.at.distanceTo(at) < (hook.radius + radius) * 0.9);
  }

  /** Keeps every logo facing the visitor. */
  face(yaw: number) {
    for (const { badge } of this.spheres) badge.rotation.y = yaw;
  }

  /** Brightness of the logos, from 0 to 1. */
  light(power: number) {
    this.plateMaterial.color.setScalar(0.2 + 0.52 * power);
    this.logoMaterial.color.setScalar(0.24 + 0.56 * power);
  }

  /** One moment of the swing after a touch; t goes from 0 to 1. */
  swing({ pivot, ball }: Sphere, t: number) {
    const fade = (1 - t) ** 2;
    pivot.rotation.set(Math.sin(t * 22) * 0.16 * fade, 0, Math.sin(t * 26) * 0.42 * fade);
    ball.parent!.add(this.shine);
    this.shine.material.opacity = t < 1 ? Math.min(1, t * 12) * (1 - t) : 0;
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

function toCubes(logo: HTMLImageElement) {
  const pixel = raster(GRID, GRID, (g) => g.drawImage(logo, 0, 0, GRID, GRID));
  const cells: Cell[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const [r, g, b, a] = pixel(x, y);
      if (a > 100) cells.push([(x + 0.5 - GRID / 2) * CUBE, (GRID / 2 - y - 0.5) * CUBE, 0.1, `rgb(${r},${g},${b})`]);
    }
  }
  return cells;
}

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
