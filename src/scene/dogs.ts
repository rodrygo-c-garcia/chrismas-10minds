import * as THREE from 'three';
import { Clay } from './clay';
import { moving } from './compact';
import { box, clamp, standard, type Size } from './kit';


const eyeShine = new THREE.MeshBasicMaterial({ color: 0xffffff });
const eyeDark = standard(0x08080b, 0.25);
const nose = standard(0x0b0b0e, 0.3);
const tongue = standard(0xe8778c, 0.6);

/** Eyes with lashes and a small nose; both dogs are female. */
function addFace(head: THREE.Group, at: { x: number; y: number; z: number }, iris: string, lash: THREE.Material, tip: Size) {
  const color = standard(iris, 0.35, 0, { emissive: iris, emissiveIntensity: 0.25 });
  for (const side of [-1, 1]) {
    box(head, color, [0.17, 0.19, 0.08], [side * at.x, at.y, at.z], false);
    box(head, eyeDark, [0.1, 0.14, 0.08], [side * at.x, at.y, at.z + 0.02], false);
    box(head, eyeShine, [0.045, 0.05, 0.08], [side * at.x + 0.03, at.y + 0.04, at.z + 0.03], false);
    for (const i of [0, 1, 2]) {
      box(head, lash, [0.03, 0.1, 0.03], [side * (at.x + 0.02 + i * 0.05), at.y + 0.13 - i * 0.02, at.z + 0.04], false).rotation.z = -side * (0.2 + i * 0.3);
    }
  }
  box(head, nose, [0.2, 0.14, 0.12], tip, false);
}

function addBow(parent: THREE.Object3D, color: string, at: Size) {
  const satin = standard(color, 0.45);
  const bow = new THREE.Group();
  bow.position.set(...at);
  parent.add(bow);
  for (const side of [-1, 1]) {
    box(bow, satin, [0.16, 0.22, 0.12], [side * 0.15, 0, 0]);
    box(bow, satin, [0.1, 0.3, 0.12], [side * 0.26, 0, 0]);
  }
  box(bow, standard(0xf7d27a, 0.4, 0.3), [0.12, 0.13, 0.16], [0, 0, 0]);
  return bow;
}

/** Collar as a ring of cubes, tilted with the neck, plus a gold tag. */
function addCollar(parent: THREE.Object3D, color: string, at: Size, radius: number, tilt: number) {
  const collar = new THREE.Group();
  collar.position.set(...at);
  collar.rotation.x = tilt;
  parent.add(collar);
  const band = standard(color, 0.5);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    box(collar, band, [radius * 0.36, 0.13, 0.08], [Math.sin(a) * radius, 0, Math.cos(a) * radius]).rotation.y = a;
  }
  box(collar, standard(0xf2c14e, 0.35, 0.4), [0.15, 0.17, 0.05], [0, -0.14, radius + 0.03]);
}

/** Slim black dog with long floppy ears. Legs, ears and tail are separate parts so she can walk. */
function slimBlackDog() {
  // A faint neutral glow separates the black coat from the dark room without an extra light.
  const coat = standard(0xffffff, 0.48, 0, { emissive: 0x17161a, emissiveIntensity: 0.4 });
  const black = '#1b1a1d';
  const soft = '#29272b';
  const dog = moving(new THREE.Group());
  const body = moving(new THREE.Group()); // bobs with each step
  dog.add(body);
  new Clay()
    .limb([0, 1.5, -0.8], [0, 1.56, -0.3], 0.27, 0.2, black) // hips to a narrow waist
    .limb([0, 1.56, -0.3], [0, 1.45, 0.45], 0.2, 0.33, black) // waist to a deep chest
    .limb([0, 1.62, 0.55], [0, 2.18, 0.92], 0.24, 0.18, black) // long neck
    .build(body, coat);
  addCollar(body, '#e0457b', [0, 1.98, 0.79], 0.25, 0.55);

  const part = (parent: THREE.Object3D, at: Size, clay: Clay) => {
    const group = moving(new THREE.Group());
    group.position.set(...at);
    parent.add(group);
    clay.build(group, coat);
    return group;
  };
  const frontLeg = () => new Clay()
    .limb([0, 0, 0], [0, -1.28, 0.03], 0.14, 0.08, soft).ball([0, -1.33, 0.1], [0.11, 0.09, 0.17], soft);
  const backLeg = () => new Clay()
    .limb([0, 0, 0], [0, -0.62, 0.12], 0.22, 0.12, soft)
    .limb([0, -0.62, 0.12], [0, -0.95, -0.12], 0.11, 0.08, soft)
    .limb([0, -0.95, -0.12], [0, -1.28, -0.04], 0.08, 0.08, soft).ball([0, -1.33, 0.05], [0.11, 0.09, 0.17], soft);
  // Diagonal pairs move together, as in a real trot.
  const legs = [
    { leg: part(dog, [-0.19, 1.42, 0.48], frontLeg()), phase: 0 },
    { leg: part(dog, [0.19, 1.42, 0.48], frontLeg()), phase: Math.PI },
    { leg: part(dog, [-0.19, 1.42, -0.78], backLeg()), phase: Math.PI },
    { leg: part(dog, [0.19, 1.42, -0.78], backLeg()), phase: 0 },
  ];

  const head = moving(new THREE.Group());
  head.position.set(0, 2.28, 0.95);
  body.add(head);
  new Clay()
    .ball([0, 0.2, 0.04], [0.32, 0.32, 0.36], black)
    .limb([0, 0.1, 0.25], [0, 0.03, 0.74], 0.2, 0.12, soft) // narrow muzzle
    .build(head, coat);
  const ears = [-1, 1].map((side) => part(head, [side * 0.29, 0.38, -0.02],
    new Clay().limb([0, 0, 0], [side * 0.12, -0.16, 0], 0.11, 0.13, black).limb([side * 0.12, -0.16, 0], [side * 0.15, -0.55, 0.05], 0.13, 0.09, soft)));
  addFace(head, { x: 0.17, y: 0.28, z: 0.36 }, '#e09a3a', standard(0x55586a, 0.6), [0, 0.12, 0.84]);
  addBow(head, '#e0457b', [0.24, 0.56, 0.1]).rotation.z = -0.3;

  const tail = part(body, [0, 1.6, -1.02],
    new Clay().limb([0, 0, 0], [0, -0.12, -0.45], 0.1, 0.07, black).limb([0, -0.12, -0.45], [0, 0.12, -0.9], 0.07, 0.05, black));
  return { dog, body, head, ears, legs, tail };
}

const REST = 5; // seconds she stands looking at the visitor
const WALK = 9; // seconds she takes to go around once
const REST_ANGLE = -0.45; // point of the loop where she faces the visitor

/** Progress (0 to 1) and speed (0 to 1) of a walk that starts and stops gently. */
function stroll(t: number) {
  const ramp = 0.14;
  const top = 1 / (1 - ramp);
  if (t < ramp) return { progress: (top * t * t) / (2 * ramp), speed: t / ramp };
  if (t > 1 - ramp) return { progress: 1 - (top * (1 - t) ** 2) / (2 * ramp), speed: (1 - t) / ramp };
  return { progress: top * (t - ramp / 2), speed: 1 };
}

/** Dalmatian on the chubby side, standing. */
function chubbyDalmatian() {
  const coat = standard(0xffffff, 0.7);
  const white = '#ece9e2';
  const ink = '#1b1b21';
  const dog = moving(new THREE.Group());
  const body = new Clay()
    .ball([0, 1.36, -0.15], [0.82, 0.7, 1.15], white) // barrel
    .ball([0, 1.08, -0.15], [0.78, 0.58, 0.88], white) // round belly
    .ball([0, 1.45, 0.65], [0.6, 0.6, 0.5], white)
    .limb([0, 1.75, 0.8], [0, 2.25, 1.08], 0.42, 0.33, white);
  for (const side of [-1, 1]) {
    body
      .limb([side * 0.38, 1.1, 0.7], [side * 0.38, 0.14, 0.74], 0.25, 0.17, white)
      .ball([side * 0.38, 0.11, 0.84], [0.2, 0.13, 0.25], white)
      .ball([side * 0.44, 1.05, -0.85], [0.32, 0.5, 0.42], white)
      .limb([side * 0.42, 0.8, -0.95], [side * 0.42, 0.14, -0.98], 0.21, 0.16, white)
      .ball([side * 0.42, 0.11, -0.88], [0.19, 0.13, 0.25], white);
  }
  body.spots(74, 0.08, 0.17, ink).build(dog, coat);
  addCollar(dog, '#d3122c', [0, 2.08, 0.99], 0.41, 0.5);

  const head = moving(new THREE.Group());
  head.position.set(0, 2.4, 1.14);
  dog.add(head);
  new Clay()
    .ball([0, 0.2, 0.02], [0.44, 0.38, 0.42], white)
    .ball([0, 0.04, 0.22], [0.4, 0.25, 0.3], white) // full cheeks
    .limb([0, 0.06, 0.3], [0, 0.02, 0.66], 0.25, 0.19, white)
    .spots(9, 0.05, 0.09, ink, (p) => p.z < 0.2 || p.y < 0)
    .ball([-0.47, 0.12, -0.04], [0.13, 0.38, 0.24], ink).ball([0.47, 0.12, -0.04], [0.13, 0.38, 0.24], ink) // floppy ears
    .build(head, coat);
  addFace(head, { x: 0.2, y: 0.26, z: 0.42 }, '#6b3f22', standard(0x1b1b21, 0.6), [0, 0.14, 0.84]);
  box(head, tongue, [0.15, 0.24, 0.06], [0, -0.22, 0.76], false).rotation.x = -0.15;
  addBow(head, '#d3122c', [-0.34, 0.52, 0.12]).rotation.z = 0.35;

  const tail = moving(new THREE.Group());
  tail.position.set(0, 1.62, -1.2);
  dog.add(tail);
  new Clay().limb([0, 0, 0], [0, 0.3, -0.35], 0.12, 0.09, white).limb([0, 0.3, -0.35], [0, 0.8, -0.42], 0.09, 0.05, white)
    .spots(5, 0.06, 0.09, ink).build(tail, coat);
  return { dog, head, tail };
}

export type DogName = 'black' | 'dalmatian';
const REACTION = 1.1; // seconds a dog jumps after a touch

/** Invisible box around a dog, easier to touch than the dog itself. */
function touchBox(dog: THREE.Group, size: Size, at: Size) {
  const mesh = box(dog, eyeDark, size, at, false);
  mesh.visible = false;
  return mesh;
}

export function addDogs(scene: THREE.Scene) {
  const black = slimBlackDog();
  const dalmatian = chubbyDalmatian();
  scene.add(black.dog, dalmatian.dog);
  const loop = { x: 0, z: 0, rx: 0, rz: 0 };
  const touch = {
    black: touchBox(black.dog, [1.1, 3, 2.9], [0, 1.5, 0.1]),
    dalmatian: touchBox(dalmatian.dog, [1.8, 3.1, 3.4], [0, 1.55, 0.1]),
  };
  const touched = { black: -REACTION, dalmatian: -REACTION };
  let dalmatianTurn = 0;
  let animated = -1;

  /** Progress of the jump after a touch, from 0 to 1. */
  const reaction = (dog: DogName, time: number) => clamp((time - touched[dog]) / REACTION, 0, 1);

  function walkBlackDog(time: number) {
    const moment = time % (REST + WALK);
    const { progress, speed } = moment < REST ? { progress: 0, speed: 0 } : stroll((moment - REST) / WALK);
    const angle = REST_ANGLE + progress * Math.PI * 2;
    black.dog.position.set(loop.x + Math.cos(angle) * loop.rx, 0, loop.z + Math.sin(angle) * loop.rz);
    black.dog.rotation.y = Math.atan2(-Math.sin(angle) * loop.rx, Math.cos(angle) * loop.rz);

    const step = progress * Math.PI * 2 * 7; // seven strides per loop, so she stops with her legs straight
    for (const { leg, phase } of black.legs) leg.rotation.x = Math.sin(step + phase) * 0.42 * speed;
    black.body.position.y = Math.abs(Math.cos(step)) * 0.06 * speed;
    const calm = 1 - speed;
    black.head.rotation.set(
      Math.sin(step * 2) * 0.05 * speed,
      -0.4 * calm + Math.sin(time * 0.9) * 0.12,
      Math.sin(time * 1.3) * 0.13 * calm,
    );
    black.ears.forEach((ear, i) => {
      ear.rotation.z = (i ? 1 : -1) * (0.05 + Math.abs(Math.sin(step)) * 0.28 * speed + Math.sin(time * 1.3) * 0.04);
    });
    black.tail.rotation.y = Math.sin(time * 6) * (0.35 + 0.25 * calm);

    // Two hops, one per bark.
    const joy = reaction('black', time);
    const hop = joy < 1 ? Math.abs(Math.sin(joy * Math.PI * 2)) : 0;
    black.dog.position.y = hop * 0.55;
    black.head.rotation.x -= hop * 0.35;
    black.ears.forEach((ear, i) => { ear.rotation.z += (i ? 1 : -1) * hop * 0.7; });
  }

  return {
    touch,
    heads: { black: black.head, dalmatian: dalmatian.head },
    react(dog: DogName, time: number) { touched[dog] = time; },
    /** Phones have less width, so the dogs come closer and turn to the front. */
    layout(narrow: boolean) {
      Object.assign(loop, narrow ? { x: -5.3, z: 4, rx: 0.45, rz: 0.9 } : { x: -8, z: 3.3, rx: 1.8, rz: 1.6 });
      dalmatian.dog.position.set(narrow ? 5.3 : 7.4, 0, narrow ? 3.4 : 4.4);
      dalmatianTurn = narrow ? -0.3 : -0.8;
      dalmatian.head.rotation.y = narrow ? 0.1 : 0.45;
      for (const { dog } of [black, dalmatian]) dog.scale.setScalar(narrow ? 1.05 : 1.3);
      animated = -1;
    },
    /** Moves both dogs. Returns whether anything changed since the last call. */
    animate(time: number) {
      if (time === animated) return false;
      animated = time;
      walkBlackDog(time);
      const joy = reaction('dalmatian', time);
      const push = joy < 1 ? Math.abs(Math.sin(joy * Math.PI * 2)) : 0;
      dalmatian.dog.position.y = push * 0.2;
      dalmatian.dog.rotation.y = dalmatianTurn + Math.sin(joy * 26) * 0.13 * (1 - joy);
      dalmatian.head.rotation.x = -push * 0.4;
      dalmatian.tail.rotation.z = Math.sin(time * (joy < 1 ? 20 : 7)) * (joy < 1 ? 0.6 : 0.38);
      dalmatian.head.rotation.z = Math.sin(time * 0.8 + 2) * 0.08;
      return true;
    },
  };
}
