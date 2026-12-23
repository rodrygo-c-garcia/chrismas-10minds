import * as THREE from 'three';

export type Cell = [x: number, y: number, z: number, color: THREE.ColorRepresentation];
export type Size = [x: number, y: number, z: number];
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const clamp = THREE.MathUtils.clamp;

/** Seeded random, so every visit shows the same scene. Each module owns its seed. */
export function seeded(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a: number, b: number) => a + next() * (b - a),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!,
  };
}

export const unitBox = new THREE.BoxGeometry(1, 1, 1);

/** Phones get simpler lighting: weaker graphics card, smaller screen. */
export const isPhone = matchMedia('(pointer: coarse)').matches;

export type Paint = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial | THREE.MeshBasicMaterial;

/** A plain surface. On phones it uses a cheaper material that looks almost the same. */
export function standard(
  color: THREE.ColorRepresentation,
  roughness = 0.6,
  metalness = 0,
  more: THREE.MeshLambertMaterialParameters = {},
): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  return isPhone
    ? new THREE.MeshLambertMaterial({ color, ...more })
    : new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
}

const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;

/** Joins cubes of a grid into one shape, leaving out the faces nobody can see. */
export function solid(cubes: { slot: Size; color: THREE.ColorRepresentation }[], size: Size) {
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const taken = new Set(cubes.map(({ slot }) => key(...slot)));
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const tint = new THREE.Color();
  for (const { slot, color: paint } of cubes) {
    tint.set(paint);
    for (const side of SIDES) {
      if (taken.has(key(slot[0] + side[0], slot[1] + side[1], slot[2] + side[2]))) continue;
      const axis = side.findIndex((n) => n !== 0);
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      const first = position.length / 3;
      for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
        const corner = [0, 0, 0];
        corner[axis] = side[axis]! / 2;
        corner[u] = a;
        corner[v] = b;
        position.push(...corner.map((n, i) => (slot[i]! + n) * size[i]!));
        normal.push(...side);
        color.push(tint.r, tint.g, tint.b);
      }
      const order = side[axis]! > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      index.push(...order.map((n) => first + n));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  return geometry;
}

export function put(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  size: Size,
  at: Size,
  shadow = true,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(...size);
  mesh.position.set(...at);
  mesh.castShadow = mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

export const box = (
  parent: THREE.Object3D,
  material: THREE.Material,
  size: Size,
  at: Size,
  shadow = true,
) => put(parent, unitBox, material, size, at, shadow);

/** Draws many equal cubes in one call. */
export function voxels(
  parent: THREE.Object3D,
  cells: Cell[],
  material: THREE.Material,
  size: Size,
  { shadow = true, geometry = unitBox }: { shadow?: boolean; geometry?: THREE.BufferGeometry } = {},
) {
  const mesh = new THREE.InstancedMesh(geometry, material, cells.length);
  const matrix = new THREE.Matrix4();
  const still = new THREE.Quaternion();
  const scale = vec(...size);
  const tint = new THREE.Color();
  cells.forEach(([x, y, z, color], i) => {
    mesh.setMatrixAt(i, matrix.compose(vec(x, y, z), still, scale));
    mesh.setColorAt(i, tint.set(color));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

function context(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('2D canvas is not available');
  return g;
}

export function texture(w: number, h: number, draw: Draw, pixelated = false) {
  const g = context(w, h);
  draw(g, w, h);
  const map = new THREE.CanvasTexture(g.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  if (pixelated) map.magFilter = THREE.NearestFilter;
  return map;
}

export const radialGlow = (size: number, stops: [number, string][]) =>
  texture(size, size, (g, w) => {
    const fill = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    g.fillStyle = fill;
    g.fillRect(0, 0, w, w);
  });

/** Returns the RGBA pixels of a drawing. */
export function raster(w: number, h: number, draw: Draw) {
  const g = context(w, h);
  draw(g, w, h);
  const { data } = g.getImageData(0, 0, w, h);
  return (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return [0, 0, 0, 0] as const;
    const i = (y * w + x) * 4;
    return [data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!] as const;
  };
}

export const measure = (font: string, text: string) => {
  const g = context(1, 1);
  g.font = font;
  return g.measureText(text).width;
};

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load image ${src.slice(0, 80)}`));
    image.src = src;
  });
