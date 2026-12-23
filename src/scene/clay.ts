import * as THREE from 'three';
import { clamp, seeded, vec, voxels, type Cell, type Size } from './kit';

const rnd = seeded(88);

/** Models a shape from round volumes, then turns it into cubes. Later volumes repaint earlier ones. */
export class Clay {
  /** cube is the size of each cube; grain is how much its shade varies. */
  constructor(private cube = 0.085, private grain = 0.08) {}

  private slots = new Map<string, { slot: Size; color: THREE.Color }>();

  private fill(low: Size, high: Size, inside: (p: THREE.Vector3) => boolean, color: string) {
    const from = low.map((n) => Math.floor(n / this.cube)) as Size;
    const to = high.map((n) => Math.ceil(n / this.cube)) as Size;
    for (let x = from[0]; x <= to[0]; x++) {
      for (let y = from[1]; y <= to[1]; y++) {
        for (let z = from[2]; z <= to[2]; z++) {
          if (inside(vec(x, y, z).multiplyScalar(this.cube))) {
            this.slots.set(`${x},${y},${z}`, { slot: [x, y, z], color: new THREE.Color(color) });
          }
        }
      }
    }
    return this;
  }

  ball([x, y, z]: Size, [rx, ry, rz]: Size, color: string) {
    return this.fill([x - rx, y - ry, z - rz], [x + rx, y + ry, z + rz],
      (p) => ((p.x - x) / rx) ** 2 + ((p.y - y) / ry) ** 2 + ((p.z - z) / rz) ** 2 <= 1, color);
  }

  /** A box with rounded corners and flat sides. */
  block([x, y, z]: Size, [rx, ry, rz]: Size, color: string) {
    return this.fill([x - rx, y - ry, z - rz], [x + rx, y + ry, z + rz],
      (p) => ((p.x - x) / rx) ** 4 + ((p.y - y) / ry) ** 4 + ((p.z - z) / rz) ** 4 <= 1, color);
  }

  limb(from: Size, to: Size, r1: number, r2: number, color: string) {
    const a = vec(...from);
    const ab = vec(...to).sub(a);
    const r = Math.max(r1, r2);
    const low = from.map((n, i) => Math.min(n, to[i]!) - r) as Size;
    const high = from.map((n, i) => Math.max(n, to[i]!) + r) as Size;
    return this.fill(low, high, (p) => {
      const t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
      return p.distanceTo(a.clone().addScaledVector(ab, t)) <= r1 + (r2 - r1) * t;
    }, color);
  }

  /** Adds round spots to the coat. */
  spots(count: number, small: number, large: number, color: string, allowed: (p: THREE.Vector3) => boolean = () => true) {
    const skin = [...this.slots.values()].filter(({ slot: [x, y, z] }) =>
      !this.slots.has(`${x + 1},${y},${z}`) || !this.slots.has(`${x - 1},${y},${z}`) ||
      !this.slots.has(`${x},${y + 1},${z}`) || !this.slots.has(`${x},${y},${z + 1}`));
    const chosen: { at: THREE.Vector3; r: number }[] = [];
    for (let tries = 0; tries < count * 30 && chosen.length < count; tries++) {
      const at = vec(...rnd.pick(skin).slot).multiplyScalar(this.cube);
      const r = rnd.range(small, large);
      if (allowed(at) && chosen.every((s) => s.at.distanceTo(at) > s.r + r + this.cube)) chosen.push({ at, r });
    }
    for (const cell of this.slots.values()) {
      const p = vec(...cell.slot).multiplyScalar(this.cube);
      if (chosen.some((s) => s.at.distanceTo(p) < s.r)) cell.color.set(color);
    }
    return this;
  }

  build(parent: THREE.Object3D, material: THREE.Material) {
    const has = (x: number, y: number, z: number) => this.slots.has(`${x},${y},${z}`);
    const cells: Cell[] = [];
    for (const { slot: [x, y, z], color } of this.slots.values()) {
      const buried = has(x + 1, y, z) && has(x - 1, y, z) && has(x, y + 1, z) && has(x, y - 1, z) && has(x, y, z + 1) && has(x, y, z - 1);
      if (!buried) cells.push([x * this.cube, y * this.cube, z * this.cube, color.clone().multiplyScalar(rnd.range(1 - this.grain, 1 + this.grain))]);
    }
    return voxels(parent, cells, material, [this.cube, this.cube, this.cube]);
  }
}
