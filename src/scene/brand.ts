import * as THREE from 'three';
import { moving } from './compact';
import { measure, raster, seeded, solid, standard, unitBox, vec, voxels, type Cell, type Size } from './kit';
import { TREE_HEIGHT } from './tree';

export const SIGN_FONT = '900 23px Poppins';
const SIGN_TEXT = 'Feliz Navidad';
const rnd = seeded(10);

/** The official logo as a two-sided cube relief on top of the tree. */
export function addTopper(tree: THREE.Group, image: HTMLImageElement) {
  const grid = 171; // native size of the logo file
  const radius = 1.28;
  const u = (radius * 2) / grid;
  const pixel = raster(grid, grid, (g) => g.drawImage(image, 0, 0, grid, grid));
  const relief: { slot: Size; color: string }[] = [];
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      if (pixel(x, y)[3] <= 105) continue;
      relief.push({ slot: [x, -y, 0], color: '#fff' });
    }
  }
  const disc: Cell[] = [];
  for (let y = 1.5; y < grid; y += 3) {
    for (let x = 1.5; x < grid; x += 3) {
      const [px, py] = [(x - grid / 2) * u, (grid / 2 - y) * u];
      if (Math.hypot(px, py) < radius * 0.985) disc.push([px, py, 0, new THREE.Color('#002a5c').multiplyScalar(rnd.range(0.85, 1.15))]);
    }
  }
  const topper = moving(new THREE.Group());
  topper.position.y = TREE_HEIGHT + 1.3;
  tree.add(topper);
  voxels(topper, disc, standard(0xffffff, 0.55, 0, { emissive: 0x003066, emissiveIntensity: 0.25 }), [u * 2.94, u * 2.94, 0.3]);
  const white = standard(0xffffff, 0.5, 0, { emissive: 0xdcecff });
  const face = solid(relief, [u, u, 0.12]).translate((0.5 - grid / 2) * u, (grid / 2 - 0.5) * u, 0.2);
  for (const turn of [0, Math.PI]) {
    const side = moving(new THREE.Mesh(face, white)); // kept apart: its light changes
    side.rotation.y = turn;
    side.receiveShadow = true;
    topper.add(side);
  }
  return {
    group: topper,
    light(power: number) { white.emissiveIntensity = 0.04 + 0.46 * power; },
  };
}

/** "Feliz Navidad" in an arc in front of the tree: white faces on a red body. */
export function addSign(scene: THREE.Scene) {
  const width = Math.ceil(measure(SIGN_FONT, SIGN_TEXT)) + 4 + SIGN_TEXT.length;
  const height = 30;
  const pixel = raster(width, height, (g) => {
    g.font = SIGN_FONT;
    g.letterSpacing = '1px';
    g.fillStyle = '#fff';
    g.fillText(SIGN_TEXT, 2, 24);
  });
  const v = Math.min(0.07, 9.6 / width);
  const radius = 5.5;
  const cells: [number, number][] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (pixel(x, y)[3] > 120) cells.push([(x + 0.5 - width / 2) * v, (24.5 - y) * v + 0.1]);
  }
  const sign = new THREE.InstancedMesh(unitBox, standard(0xffffff, 0.45), cells.length * 2);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const color = new THREE.Color();
  cells.forEach(([x, y], i) => {
    const a = x / radius;
    turn.setFromAxisAngle(vec(0, 1, 0), a);
    const layer = (index: number, r: number, size: THREE.Vector3) =>
      sign.setMatrixAt(index, matrix.compose(vec(Math.sin(a) * r, y, Math.cos(a) * r), turn, size));
    layer(i * 2, radius + 0.13, vec(v * 0.97, v * 0.97, 0.08));
    sign.setColorAt(i * 2, color.set('#fff').multiplyScalar(rnd.range(1.15, 1.3)));
    layer(i * 2 + 1, radius, vec(v, v, 0.24));
    sign.setColorAt(i * 2 + 1, color.set('#c4122a').multiplyScalar(rnd.range(0.88, 1.12)));
  });
  sign.castShadow = sign.receiveShadow = true;
  sign.frustumCulled = false;
  scene.add(sign);
  return sign;
}
