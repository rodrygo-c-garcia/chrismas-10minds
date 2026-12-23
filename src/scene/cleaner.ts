import * as THREE from 'three';
import { Clay } from './clay';
import { moving } from './compact';
import { box, clamp, standard, unitBox, vec, type Size } from './kit';

const SPEED = 1.5; // units per second
const AWAY = 5; // seconds out of view before she comes back
const ARM = 1.05;
const DOWN = vec(0, -1, 0);
const UP = vec(0, 1, 0);

const SHIRT = '#c9e6f7';
const SKIN = '#dba27c';
const HAIR = '#3a261e';
const TROUSERS = '#1a1a20';

/** A gentle face in finer cubes: flat and smooth, with every feature resting on the front. */
function buildHead() {
  const head = moving(new THREE.Group());
  const fine = 0.048;
  // Skin glows a little and takes no shadows, so the face is always clear and even.
  const skin = standard(0xffffff, 0.9, 0, { emissive: 0x6b4330, emissiveIntensity: 0.38 });
  const face = new Clay(fine, 0.012)
    .block([0, 0.46, 0.05], [0.46, 0.45, 0.42], SKIN)
    .ball([-0.47, 0.42, 0], [0.08, 0.12, 0.09], SKIN).ball([0.47, 0.42, 0], [0.08, 0.12, 0.09], SKIN)
    .build(head, skin);
  face.receiveShadow = false;

  const hairMaterial = standard(0xffffff, 0.75, 0, { emissive: 0x2a1a12, emissiveIntensity: 0.3 });
  const hair = new Clay(fine, 0.05)
    .block([0, 0.58, -0.08], [0.52, 0.5, 0.45], HAIR)
    .limb([0.08, 0.92, 0.38], [-0.42, 0.74, 0.38], 0.12, 0.1, HAIR) // fringe, parted to one side
    .limb([0.08, 0.92, 0.38], [0.44, 0.76, 0.38], 0.12, 0.09, HAIR)
    .limb([-0.48, 0.74, 0.3], [-0.5, 0.5, 0.26], 0.08, 0.05, HAIR)
    .limb([0.48, 0.74, 0.3], [0.5, 0.5, 0.26], 0.08, 0.05, HAIR)
    .build(head, hairMaterial);
  hair.receiveShadow = false;

  const FRONT = 0.475;
  const flat = (color: string) => new THREE.MeshBasicMaterial({ color });
  const iris = flat('#3b2217');
  const shine = flat('#ffffff');
  const brow = flat('#4a3024');
  const blush = flat('#d98a72');
  const lips = flat('#a84f49');
  const nose = flat('#bd8360');
  const eyes = [-1, 1].map((side) => {
    const eye = moving(new THREE.Group());
    eye.position.set(side * 0.19, 0.44, FRONT);
    head.add(eye);
    box(eye, iris, [0.1, 0.15, 0.03], [0, 0, 0], false);
    box(eye, iris, [0.13, 0.09, 0.028], [0, 0, 0], false); // softens the corners
    box(eye, shine, [0.04, 0.05, 0.03], [0.022, 0.035, 0.008], false);
    box(eye, iris, [0.05, 0.025, 0.03], [side * 0.08, 0.06, 0], false).rotation.z = side * 0.5; // lashes
    box(head, brow, [0.15, 0.028, 0.03], [side * 0.2, 0.615, FRONT], false).rotation.z = -side * 0.03;
    box(head, blush, [0.12, 0.06, 0.02], [side * 0.29, 0.3, FRONT - 0.008], false);
    box(head, standard(0xf2c14e, 0.35, 0.4), [0.05, 0.06, 0.05], [side * 0.5, 0.29, 0.03], false); // earrings
    box(head, lips, [0.035, 0.035, 0.03], [side * 0.105, 0.222, FRONT], false); // corners of the smile
    return eye;
  });
  box(head, lips, [0.18, 0.035, 0.03], [0, 0.19, FRONT], false);
  box(head, nose, [0.07, 0.045, 0.05], [0, 0.335, FRONT], false);

  const ponytail = moving(new THREE.Group());
  ponytail.position.set(0, 0.8, -0.5);
  head.add(ponytail);
  new Clay(fine, 0.05)
    .limb([0, 0, 0], [0, 0.02, -0.22], 0.12, 0.16, HAIR)
    .limb([0, 0.02, -0.22], [0, -0.95, -0.32], 0.17, 0.06, HAIR)
    .build(ponytail, hairMaterial);
  box(head, standard(0x0ec3df, 0.6), [0.27, 0.27, 0.1], [0, 0.8, -0.54]);
  return { head, eyes, ponytail };
}

/** The woman who cleans the office: pale blue polo shirt, black trousers and a ponytail. */
function buildCleaner() {
  const cloth = standard(0xffffff, 0.8);
  const person = moving(new THREE.Group());
  const part = (parent: THREE.Object3D, at: Size, clay: Clay) => {
    const group = moving(new THREE.Group());
    group.position.set(...at);
    parent.add(group);
    clay.build(group, cloth);
    return group;
  };

  const legs = [-1, 1].map((side) => part(person, [side * 0.23, 2, 0], new Clay()
    .limb([0, 0, 0], [0, -1.72, 0], 0.25, 0.18, TROUSERS)
    .ball([0, -1.87, 0.1], [0.19, 0.14, 0.31], '#eef2f6')));

  const torso = part(person, [0, 2, 0], new Clay()
    .ball([0, 0.08, 0], [0.45, 0.3, 0.33], TROUSERS)
    .ball([0, 0.72, 0], [0.48, 0.62, 0.35], SHIRT)
    .ball([0, 1.2, 0], [0.56, 0.27, 0.31], SHIRT)
    .limb([0, 1.4, 0], [0, 1.68, 0.02], 0.15, 0.15, SKIN));
  const collar = standard(0x9fcde6, 0.8);
  for (const side of [-1, 1]) box(torso, collar, [0.2, 0.09, 0.12], [side * 0.13, 1.42, 0.2]).rotation.z = side * 0.5;

  const { head, eyes, ponytail } = buildHead();
  head.position.set(0, 1.62, 0.02);
  torso.add(head);

  const arms = [-1, 1].map((side) => part(torso, [side * 0.55, 1.22, 0.02], new Clay()
    .limb([0, 0, 0], [0, -0.38, 0], 0.18, 0.17, SHIRT)
    .limb([0, -0.38, 0], [0, -0.92, 0], 0.125, 0.1, SKIN)
    .ball([0, -1, 0], [0.12, 0.12, 0.12], SKIN)));

  const mop = part(person, [0, 0, 0], new Clay()
    .ball([0, 0.1, 0], [0.48, 0.13, 0.34], '#dfe7ef')
    .ball([0, 0.2, 0], [0.24, 0.12, 0.18], '#c3cfdb'));
  const handle = moving(box(person, standard(0x0ec3df, 0.5), [0.09, 1, 0.09], [0, 0, 0]));

  const touch = box(person, cloth, [1.8, 5, 3], [0, 2.5, 0.8], false);
  touch.visible = false; // still found by touch
  person.scale.setScalar(1.06);
  return { person, legs, torso, head, eyes, ponytail, arms, mop, handle, touch };
}

/** Depth of the walk: along the desks, and behind the tree in the middle. */
const lane = (x: number) => THREE.MathUtils.lerp(-5.2, -0.9, THREE.MathUtils.smoothstep(Math.abs(x), 4.6, 7.4));

/** Mop position around her feet: long strokes forward with a small sideways curve. */
const stroke = (time: number) => vec(Math.sin(time * 1.5) * 0.45, 0, 1.75 + Math.sin(time * 3) * 0.5);

const TRAIL = 46; // wet marks
const DRY = 6; // seconds a mark lasts

export function addCleaner(scene: THREE.Scene) {
  const her = buildCleaner();
  scene.add(her.person);

  // Wet floor: a sheen that fades as it dries.
  const wet = new THREE.InstancedMesh(unitBox, new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }), TRAIL);
  wet.frustumCulled = false;
  scene.add(wet);
  const matrix = new THREE.Matrix4();
  const flat = new THREE.Quaternion();
  const color = new THREE.Color();

  // The walk as points at equal distances, so her pace does not change in the curves.
  let route: THREE.Vector3[] = [];
  let length = 1;

  function layout(halfWidth: number) {
    const edge = Math.min(32, halfWidth + 3);
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 81 }, (_, i) => {
      const x = -edge + (i / 80) * edge * 2;
      return vec(x, 0, lane(x));
    }));
    length = curve.getLength();
    route = curve.getSpacedPoints(300);
  }

  /** Where she is at a moment; null while she is out of view. */
  function place(time: number) {
    const done = (((time % (length / SPEED + AWAY)) * SPEED) / length) * 300;
    if (time < 0 || done >= 299) return null;
    const i = Math.floor(done);
    const at = route[i]!.clone().lerp(route[i + 1]!, done - i);
    const ahead = route[Math.min(300, i + 6)]!.clone().sub(route[Math.max(0, i - 6)]!);
    // Turned a little to the visitor, so her face can be seen.
    return { at, turn: Math.atan2(ahead.x, ahead.z) - 0.65 };
  }

  const mopSpot = (time: number) => {
    const spot = place(time);
    return spot && stroke(time).multiplyScalar(1.06).applyAxisAngle(UP, spot.turn).add(spot.at);
  };

  function pose(time: number) {
    const step = time * 3;
    her.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(step + i * Math.PI) * 0.3; });
    const reach = Math.sin(time * 3);
    her.torso.rotation.set(0.2 + reach * 0.07, Math.sin(time * 1.5) * 0.12, 0);
    her.torso.position.y = 2 + Math.abs(Math.cos(step)) * 0.03;
    // A quick blink every few seconds.
    const blink = time % 3.7 < 0.13 ? 0.12 : 1;
    for (const eye of her.eyes) eye.scale.y = blink;
    // She looks up from the floor, a little towards the visitor.
    her.head.rotation.set(-0.12, -0.35, Math.sin(time * 1.5) * 0.05);
    her.ponytail.rotation.set(-0.1 + Math.sin(step) * 0.12, 0, Math.sin(time * 1.5) * 0.22);

    const floor = stroke(time);
    const grip = vec(0.1 + floor.x * 0.12, 3.55, 0.95 + reach * 0.1);
    her.mop.position.copy(floor);
    her.mop.rotation.y = Math.sin(time * 1.5) * 0.4;
    const pole = grip.clone().sub(floor.setY(0.2));
    her.handle.position.copy(floor).addScaledVector(pole, 0.5);
    her.handle.scale.y = pole.length();
    her.handle.quaternion.setFromUnitVectors(UP, pole.clone().normalize());

    // Each hand reaches for its place on the pole.
    her.torso.updateMatrix();
    const toTorso = her.torso.matrix.clone().invert();
    her.arms.forEach((arm, i) => {
      const hand = floor.clone().addScaledVector(pole, i ? 0.86 : 0.74).applyMatrix4(toTorso).sub(arm.position);
      arm.scale.y = clamp(hand.length() / ARM, 0.75, 1.25);
      arm.quaternion.setFromUnitVectors(DOWN, hand.normalize());
    });
  }

  return {
    touch: her.touch,
    head: her.head,
    /** halfWidth is how far to each side the visitor sees at her distance. */
    layout,
    /** With reduced motion she stays still, working on the left side. */
    animate(time: number, still: boolean) {
      const moment = still ? (length / SPEED) * 0.27 : time;
      const spot = place(moment);
      her.person.visible = spot !== null;
      if (spot) {
        her.person.position.copy(spot.at);
        her.person.rotation.y = spot.turn;
        pose(moment);
      }
      for (let i = 0; i < TRAIL; i++) {
        // Marks stay where they were made: each one belongs to a fixed moment.
        const made = (Math.floor(moment / (DRY / TRAIL)) - i) * (DRY / TRAIL);
        const mark = mopSpot(made);
        const fade = mark ? clamp(1 - (moment - made) / DRY, 0, 1) : 0;
        wet.setMatrixAt(i, matrix.compose(mark ? mark.setY(0.115) : vec(0, -1, 0), flat, vec(0.95, 0.01, 0.7)));
        wet.setColorAt(i, color.set('#7f9bb0').multiplyScalar(fade * 0.055));
      }
      wet.instanceMatrix.needsUpdate = true;
      wet.instanceColor!.needsUpdate = true;
    },
    get inView() { return her.person.visible; },
  };
}
