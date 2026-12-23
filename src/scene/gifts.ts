import * as THREE from 'three';
import { moving } from './compact';
import { box, seeded, standard } from './kit';

const rnd = seeded(5);

export interface Gift { group: THREE.Group; lid: THREE.Group; touch: THREE.Mesh; open: boolean }

export function addGifts(scene: THREE.Scene): Gift[] {
  // angle around the tree, distance, width, height, depth, paper, ribbon
  const gifts = [
    [1.35, 4.2, 1.1, 0.8, 0.9, '#0a3a78', '#e6edf7'],
    [1.75, 3.9, 0.75, 1.05, 0.75, '#e8edf5', '#0fb4cf'],
    [1.6, 4.95, 0.7, 0.45, 0.7, '#b3142b', '#e2bd6a'],
    [-1.4, 4.1, 1, 0.7, 1, '#b3142b', '#e8edf5'],
    [-1.78, 4, 0.8, 1, 0.8, '#0a3a78', '#e2bd6a'],
    [-1.6, 4.95, 0.65, 0.5, 0.65, '#0fa3bd', '#ffffff'],
  ] as const;
  const inside = standard(0x120d10, 1);
  return gifts.map(([angle, distance, w, h, d, paper, ribbon]) => {
    const group = new THREE.Group();
    const wrap = standard(paper, 0.5);
    const satin = standard(ribbon, 0.3, 0.15);
    const cut = h * 0.76; // height where the lid starts
    box(group, wrap, [w, cut, d], [0, cut / 2, 0]);
    box(group, satin, [w * 0.16, cut, d + 0.03], [0, cut / 2, 0]);
    box(group, satin, [w + 0.03, cut, d * 0.16], [0, cut / 2, 0]);
    box(group, inside, [w * 0.88, 0.02, d * 0.88], [0, cut + 0.005, 0], false);

    // The lid turns on its back edge.
    const lid = moving(new THREE.Group());
    lid.position.set(0, cut, -d / 2);
    group.add(lid);
    const top = h - cut;
    box(lid, wrap, [w + 0.06, top, d + 0.06], [0, top / 2, d / 2]);
    box(lid, satin, [w * 0.16, top + 0.02, d + 0.09], [0, top / 2 + 0.01, d / 2]);
    box(lid, satin, [w + 0.09, top + 0.02, d * 0.16], [0, top / 2 + 0.01, d / 2]);
    for (const side of [-1, 1]) box(lid, satin, [0.22, 0.16, 0.16], [side * 0.17, top + 0.1, d / 2]);
    box(lid, satin, [0.14, 0.14, 0.14], [0, top + 0.07, d / 2]);

    const touch = box(group, inside, [w * 1.15, h + 0.3, d * 1.15], [0, (h + 0.3) / 2, 0], false);
    touch.visible = false; // still found by touch
    group.position.set(Math.sin(angle) * distance, 0.1, Math.cos(angle) * distance);
    // Turned so the lid opens away from the visitor.
    group.rotation.y = angle * 0.35 + rnd.range(-0.3, 0.3);
    scene.add(group);
    return { group, lid, touch, open: false };
  });
}

/** One moment of the lid; t goes from 0 (closed) to 1 (open), with a small bounce. */
export function moveLid({ lid }: Gift, t: number) {
  const bounce = t < 1 ? Math.sin(t * Math.PI) * 0.35 : 0;
  lid.rotation.x = -(t * 1.9 + bounce);
}
