import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Paint } from './kit';

/** Marks something that moves on its own, so it is not joined to its surroundings. */
export function moving<T extends THREE.Object3D>(object: T): T {
  object.userData.moving = true;
  return object;
}

interface Batch {
  owner: THREE.Object3D;
  look: string;
  shadow: boolean;
  receive: boolean;
  source: Paint;
  geometries: THREE.BufferGeometry[];
}

/**
 * Joins the hundreds of small boxes of a scene into a few large pieces. Each piece is one order to
 * the graphics card, which is what slow phones struggle with. Colors move into the vertices, so
 * parts with different colors can share a piece. Textures, transparent and moving parts stay apart.
 */
export function compact(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const batches = new Map<string, Batch>();
  const joined: THREE.Mesh[] = [];
  root.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh) || mesh instanceof THREE.InstancedMesh) return;
    const source = mesh.material as Paint;
    if (!mesh.visible || mesh.userData.moving || source.transparent || source.map) return;

    let owner = mesh.parent!;
    while (owner !== root && !owner.userData.moving) owner = owner.parent!;
    const look = describe(source);
    const key = [owner.id, look, mesh.castShadow, mesh.receiveShadow].join('|');
    if (!batches.has(key)) {
      batches.set(key, { owner, look, shadow: mesh.castShadow, receive: mesh.receiveShadow, source, geometries: [] });
    }
    const toOwner = owner.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    batches.get(key)!.geometries.push(painted(mesh.geometry, source.color).applyMatrix4(toOwner));
    joined.push(mesh);
  });
  for (const mesh of joined) mesh.removeFromParent();

  const materials = new Map<string, Paint>();
  for (const { owner, look, shadow, receive, source, geometries } of batches.values()) {
    if (!materials.has(look)) {
      const material = source.clone() as Paint;
      material.color.set(0xffffff);
      material.vertexColors = true;
      materials.set(look, material);
    }
    const mesh = new THREE.Mesh(mergeGeometries(geometries), materials.get(look));
    mesh.castShadow = shadow;
    mesh.receiveShadow = receive;
    owner.add(mesh);
  }
}

/** Everything about a material except its color. */
function describe(material: Paint) {
  const { type, side, toneMapped } = material;
  const surface = material instanceof THREE.MeshStandardMaterial ? [material.roughness, material.metalness] : [];
  const glow = material instanceof THREE.MeshBasicMaterial ? [] : [material.emissive.getHex(), material.emissiveIntensity];
  return [type, side, toneMapped, ...surface, ...glow].join(',');
}

function painted(original: THREE.BufferGeometry, color: THREE.Color) {
  const geometry = original.clone();
  geometry.deleteAttribute('uv');
  const count = geometry.attributes.position!.count;
  const own = original.attributes.color;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r * (own ? own.getX(i) : 1);
    colors[i * 3 + 1] = color.g * (own ? own.getY(i) : 1);
    colors[i * 3 + 2] = color.b * (own ? own.getZ(i) : 1);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
