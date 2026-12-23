import * as THREE from 'three';
import { unitBox, vec } from './kit';

/** Advances an animation by some seconds. Returns false when it ends. */
export type Effect = (dt: number) => boolean;

const PARTY = ['#0ec3df', '#f7c873', '#ff5a6e', '#ffffff', '#5fd08a'];
const SPARK = ['#ffd166', '#ffb347', '#fff2c4'];
const materials = new Map<string, THREE.MeshBasicMaterial>();
const plain = (color: string) => {
  if (!materials.has(color)) materials.set(color, new THREE.MeshBasicMaterial({ color }));
  return materials.get(color)!;
};

/** Small cubes thrown upwards that fall back to the ground. */
function burst(scene: THREE.Scene, from: THREE.Vector3, colors: string[], count: number, size: number, power: number, life: number): Effect {
  const pieces = Array.from({ length: count }, (_, i) => {
    const mesh = new THREE.Mesh(unitBox, plain(colors[i % colors.length]!));
    mesh.scale.setScalar(size * (0.6 + Math.random() * 0.6));
    mesh.position.copy(from);
    scene.add(mesh);
    const a = Math.random() * Math.PI * 2;
    return { mesh, speed: vec(Math.cos(a) * 1.7, power * (0.65 + Math.random() * 0.45), Math.sin(a) * 1.7) };
  });
  let age = 0;
  return (dt) => {
    age += dt;
    for (const { mesh, speed } of pieces) {
      speed.y -= 8 * dt;
      mesh.position.addScaledVector(speed, dt);
      mesh.rotation.x += dt * 9;
      mesh.rotation.z += dt * 7;
      if (mesh.position.y < 0.15) mesh.position.y = 0.15;
    }
    if (age < life) return true;
    for (const { mesh } of pieces) scene.remove(mesh);
    return false;
  };
}

export const confetti = (scene: THREE.Scene, from: THREE.Vector3) => burst(scene, from, PARTY, 26, 0.09, 6, 1.9);
export const sparks = (scene: THREE.Scene, from: THREE.Vector3) => burst(scene, from, SPARK, 12, 0.07, 3.4, 0.9);

/** Grey cubes that rise, grow and fade for some seconds. */
export function smoke(scene: THREE.Scene, from: THREE.Vector3, seconds: number): Effect {
  const LIFE = 2.2;
  const puffs = Array.from({ length: 34 }, (_, i) => {
    const material = new THREE.MeshBasicMaterial({ color: i % 3 ? '#b4bbc7' : '#7d8593', transparent: true, depthWrite: false, opacity: 0 });
    const mesh = new THREE.Mesh(unitBox, material);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, material, delay: (i / 34) * LIFE, drift: Math.random() * Math.PI * 2, spin: Math.random() - 0.5 };
  });
  let age = 0;
  return (dt) => {
    age += dt;
    let alive = false;
    for (const { mesh, material, delay, drift, spin } of puffs) {
      const own = age - delay;
      const born = Math.floor(own / LIFE) * LIFE + delay; // when this puff last left the computer
      mesh.visible = own >= 0 && born < seconds;
      if (own < 0) alive = true;
      if (!mesh.visible) continue;
      alive = true;
      const t = (own % LIFE) / LIFE;
      mesh.position.set(from.x + Math.sin(drift + t * 3) * (0.2 + t * 0.95), from.y + t * 4.2, from.z + Math.cos(drift) * t * 0.4);
      mesh.scale.setScalar(0.24 + t * 0.85);
      mesh.rotation.set(spin * t * 4, drift + t, spin * t * 3);
      material.opacity = Math.min(1, t * 8) * (1 - t) * 0.9;
    }
    if (alive) return true;
    for (const { mesh, material } of puffs) {
      scene.remove(mesh);
      material.dispose();
    }
    return false;
  };
}
