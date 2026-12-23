import * as THREE from 'three';
import brandLogoUrl from '../assets/10minds-blanco.png?url';
import { technologies, type Technology } from '../data/technologies';
import { addSign, addTopper, SIGN_FONT } from './brand';
import { CAROL_SECONDS } from '../data/carol';
import type { ScreenMode } from './computers';
import type { Controls } from './controls';
import { addDogs, type DogName } from './dogs';
import { addCleaner } from './cleaner';
import { confetti, smoke, sparks, type Effect } from './effects';
import { addGifts, moveLid } from './gifts';
import { clamp, loadImage, vec } from './kit';
import { addLights } from './lights';
import { addOffice } from './office';
import { Ornaments, type Sphere } from './ornaments';
import { addTree, envelope, sphereRadius, type Hook } from './tree';

const FOV = 32;
const VIEW = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)); // visible height per unit of distance
const LIGHT_UP = 3.6; // seconds the lights take to climb the tree

export type Target =
  | { kind: 'dog'; dog: DogName }
  | { kind: 'gift' | 'computer' | 'chair'; index: number }
  | { kind: 'rack' | 'cleaner' }
  | { kind: 'sphere'; sphere: Sphere }
  | { kind: 'tree'; point: THREE.Vector3 }
  | { kind: 'other' };
/** lift is the distance above the object, in scene units. */
export type Follower = { object: THREE.Object3D; lift: number; move: (x: number, y: number) => void };
export type TreeScene = Awaited<ReturnType<typeof startScene>>;

/** Builds the scene and draws it on the canvas. Rejects when 3D is not available. */
export async function startScene(stage: HTMLElement, canvas: HTMLCanvasElement, controls: Controls, onLost: () => void) {
  const [brandLogo, logos] = await Promise.all([
    loadImage(brandLogoUrl),
    Promise.all(technologies.map(({ logo }) => loadImage(logo))),
    document.fonts.load(SIGN_FONT).catch(() => []), // the sign falls back to a system font
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // refreshed only when something moves
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050912);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);
  const uniforms = { time: { value: 0 }, pixels: { value: 1 }, lit: { value: 0 } };

  addLights(scene, renderer);
  const { treeGlow, pictures, computers, chairs, racks } = addOffice(scene, brandLogo);
  const gifts = addGifts(scene);
  const sign = addSign(scene);
  const dogs = addDogs(scene);
  const cleaner = addCleaner(scene);
  const tree = new THREE.Group(); // turns on its own and with the visitor's drag
  tree.position.y = 0.35;
  scene.add(tree);
  const { hooks, needles } = addTree(tree, uniforms);
  const ornaments = new Ornaments(tree, hooks, technologies, logos);
  const topper = addTopper(tree, brandLogo);

  let distance = 0;
  let request = 0;
  let last = 0;
  let drawn = 0;
  let turned: number | null = null;
  let quality = 1;
  let slowFrames = 0;
  let lost = false;
  let follower: Follower | null = null;
  let nextFront = 0;
  /** Short animations. Each one returns false when it ends. */
  const effects = new Set<Effect>();
  let dancing = false;

  const wake = () => {
    if (!request && !document.hidden && !lost) request = requestAnimationFrame(frame);
  };

  /** Runs step(t) with t from 0 to 1, or jumps to the end with reduced motion. */
  function play(seconds: number, step: (t: number) => void) {
    let t = 0;
    if (controls.reducedMotion.matches) step(1);
    else {
      effects.add((dt) => {
        t = Math.min(1, t + dt / seconds);
        step(t);
        return t < 1;
      });
    }
    renderer.shadowMap.needsUpdate = true;
    wake();
  }

  function setPower(power: number) {
    renderer.toneMappingExposure = 0.3 + 0.85 * power;
    uniforms.lit.value = power * 11.5;
    treeGlow.opacity = power;
    ornaments.light(power);
    topper.light(clamp((power - 0.85) / 0.15, 0, 1));
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const narrow = camera.aspect < 1;
    dogs.layout(narrow);
    distance = Math.max(29.5, (narrow ? 13.4 : 17) / (VIEW * camera.aspect) + 4);
    cleaner.layout(((distance + 1) * VIEW * camera.aspect) / 2);
    uniforms.pixels.value = (h * renderer.getPixelRatio()) / VIEW;
    turned = null;
    wake();
  }

  function frame(now: number) {
    request = 0;
    const gap = now - last;
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    // Weak GPU: lower the resolution in steps instead of letting the turn stutter.
    if (gap < 1000) {
      slowFrames = gap > 45 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 14 && quality > 0.5) {
        slowFrames = 0;
        quality *= 0.8;
        resize();
      }
    }
    controls.step(dt);
    const still = controls.reducedMotion.matches;
    const active = controls.active || effects.size > 0;
    if (!still) uniforms.time.value += dt;
    for (const effect of effects) if (!effect(dt)) effects.delete(effect);
    // Untouched, everything moves slowly, so about 30 fps is enough.
    if (still || active || now - drawn > 30) {
      drawn = now;
      draw();
    }
    if (!still || active) wake();
  }

  function draw() {
    const { yaw, pitch, zoom } = controls;
    const d = distance * zoom;
    const y = 5.15 + (1 - Math.min(1, zoom)) * 2.5;
    camera.position.set(0, y + Math.sin(pitch) * d, Math.cos(pitch) * d);
    camera.lookAt(0, y, 0);
    if (dogs.animate(uniforms.time.value)) renderer.shadowMap.needsUpdate = true;
    cleaner.animate(uniforms.time.value, controls.reducedMotion.matches);
    if (turned !== yaw) {
      turned = yaw;
      tree.rotation.y = -yaw;
      topper.group.rotation.y = yaw - 0.85 * Math.sin(yaw); // tilts with the turn, never edge-on
      ornaments.face(yaw);
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
    if (follower) {
      const p = follower.object.getWorldPosition(vec(0, 0, 0)).add(vec(0, follower.lift, 0)).project(camera);
      follower.move(((p.x + 1) / 2) * stage.clientWidth, ((1 - p.y) / 2) * stage.clientHeight);
    }
  }

  const raycaster = new THREE.Raycaster();
  const targets = new Map<THREE.Object3D, Target>([
    [sign, { kind: 'other' }],
    [dogs.touch.black, { kind: 'dog', dog: 'black' }],
    [dogs.touch.dalmatian, { kind: 'dog', dog: 'dalmatian' }],
    ...gifts.map((gift, index): [THREE.Object3D, Target] => [gift.touch, { kind: 'gift', index }]),
    ...computers.map((pc, index): [THREE.Object3D, Target] => [pc.touch, { kind: 'computer', index }]),
    ...chairs.map((chair, index): [THREE.Object3D, Target] => [chair.touch, { kind: 'chair', index }]),
    [cleaner.touch, { kind: 'cleaner' }],
    ...racks.map((rack): [THREE.Object3D, Target] => [rack.touch, { kind: 'rack' }]),
  ]);

  setPower(0);
  controls.onChange = wake;
  controls.reducedMotion.addEventListener('change', wake);
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    wake();
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    onLost();
  });
  canvas.hidden = false;
  resize();

  return {
    /** Finds what is under a point of the page. */
    pick(clientX: number, clientY: number): Target | null {
      const { left, top, width, height } = stage.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), camera);
      const spheres = new Map<THREE.Object3D, Sphere>(ornaments.spheres.map((s) => [s.ball, s]));
      const [hit] = raycaster.intersectObjects([needles, ...targets.keys(), ...spheres.keys()], false)
        .filter(({ object }) => object !== cleaner.touch || cleaner.inView);
      if (!hit) return null;
      const sphere = spheres.get(hit.object);
      if (sphere) return { kind: 'sphere', sphere };
      if (hit.object === needles) return { kind: 'tree', point: tree.worldToLocal(hit.point.clone()) };
      return targets.get(hit.object)!;
    },

    /** Keeps calling back with the page position of an object. */
    follow(next: Follower | null) {
      follower = next;
      wake();
    },

    /** Turns the lights on from the bottom to the logo. */
    lightUp() {
      play(LIGHT_UP, setPower);
    },

    bark(dog: DogName) {
      if (!controls.reducedMotion.matches) dogs.react(dog, uniforms.time.value);
      return dogs.heads[dog];
    },

    touchSphere(sphere: Sphere) {
      play(1.8, (t) => ornaments.swing(sphere, t));
      return sphere.ball;
    },

    /** Opens a closed gift or closes an open one. */
    toggleGift(index: number) {
      const gift = gifts[index]!;
      gift.open = !gift.open;
      const { open } = gift;
      play(open ? 0.55 : 0.3, (t) => moveLid(gift, open ? t : 1 - t));
      if (open && !controls.reducedMotion.matches) {
        effects.add(confetti(scene, gift.group.getWorldPosition(vec(0, 0, 0)).add(vec(0, 0.8, 0))));
      }
      return { open, object: gift.touch as THREE.Object3D };
    },
    giftCount: gifts.length,

    /** Changes what a computer shows. Returns the object to point at. */
    setScreen(index: number, mode: ScreenMode): THREE.Object3D {
      const pc = computers[index]!;
      const { screen, touch, group } = pc;
      const calm = controls.reducedMotion.matches;
      const wasBurnt = pc.mode === 'smoke';
      pc.mode = mode;
      const top = touch.getWorldPosition(vec(0, 0, 0)).add(vec(0, 0.4, 0.2));
      const still = () => pc.mode === mode;
      if (mode === 'off') screen.map = pictures.off;
      if (mode === 'home') screen.map = pc.picture;
      if (mode === 'on') {
        const frames = pictures.programs[pc.starts++ % pictures.programs.length]!;
        pc.picture = frames.at(-1)!;
        const run = pc.starts;
        play(1.6, (t) => {
          if (still() && pc.starts === run) screen.map = frames[Math.min(frames.length - 1, Math.floor(t * frames.length))]!;
        });
      }
      if (mode === 'glitch') {
        let age = 0;
        screen.map = pictures.glitch[0]!;
        // Two changes per second: slow enough for people sensitive to flashes.
        if (!calm) effects.add((dt) => {
          if (!still()) return false;
          age += dt;
          screen.map = pictures.glitch[Math.floor(age * 2) % 3]!;
          return true;
        });
      }
      if (mode === 'crash') {
        screen.map = pictures.crash;
        if (!calm) effects.add(sparks(scene, top));
      }
      if (mode === 'smoke') {
        screen.map = pictures.off;
        if (!calm) effects.add(smoke(scene, top, 4));
        play(0.5, (t) => { if (still()) group.rotation.z = -0.2 * Math.sin(t * 2.2) / Math.sin(2.2); });
      } else if (wasBurnt) play(0.4, (t) => { group.rotation.z = -0.2 * (1 - t); });
      wake();
      return touch;
    },
    computerCount: computers.length,

    cleanerHead: cleaner.head as THREE.Object3D,

    spinChair(index: number) {
      const { group, rest } = chairs[index]!;
      const from = group.rotation.y;
      const turns = Math.ceil((from - rest) / (Math.PI * 2) + 1.5);
      const to = rest + turns * Math.PI * 2;
      const spin = (group.userData.spin = Symbol());
      play(2.6, (t) => {
        if (group.userData.spin === spin) group.rotation.y = t < 1 ? from + (to - from) * (1 - (1 - t) ** 3) : rest;
      });
    },
    chairCount: chairs.length,

    /** Makes the servers dance. False when they already are. */
    playRacks() {
      if (dancing) return false;
      dancing = true;
      play(CAROL_SECONDS + 0.4, (t) => {
        for (const rack of racks) rack.dance(t);
        if (t >= 1) dancing = false;
      });
      return true;
    },

    /** Hangs a sphere where the tree was touched. Null when another sphere is in the way. */
    hang(technology: Technology, point: THREE.Vector3Like): Sphere | null {
      const y = clamp(point.y, 1, 9.3);
      const outward = vec(point.x, 0, point.z).normalize();
      const radius = sphereRadius(y);
      const hook: Hook = { radius, outward, at: vec(point.x, y, point.z).addScaledVector(outward, radius * 0.8) };
      if (ornaments.blocked(hook)) return null;
      const sphere = ornaments.hang(technology, hook);
      sphere.badge.rotation.y = controls.yaw;
      play(0.45, (t) => sphere.pivot.scale.setScalar(radius * (t < 1 ? Math.sin(t * 2.2) / Math.sin(2.2) : 1)));
      return sphere;
    },

    /** A free place on the side the visitor is looking at. */
    freePlace(): THREE.Vector3 | null {
      for (let tries = 0; tries < 300; tries++) {
        const y = 1.4 + Math.random() * 6.6;
        const angle = (Math.random() - 0.5) * 1.5 + controls.yaw;
        const outward = vec(Math.sin(angle), 0, Math.cos(angle));
        const point = outward.clone().multiplyScalar(envelope(y)).setY(y);
        const radius = sphereRadius(y);
        if (!ornaments.blocked({ radius, outward, at: point.clone().addScaledVector(outward, radius * 0.8) })) return point;
      }
      return null;
    },

    remove(sphere: Sphere) {
      ornaments.remove(sphere);
      renderer.shadowMap.needsUpdate = true;
      wake();
    },

    /** Goes through the spheres in view, one per call. */
    nextSphereInView(): Sphere | undefined {
      const front = vec(Math.sin(controls.yaw), 0, Math.cos(controls.yaw));
      const inView = ornaments.spheres.filter(({ hook }) => hook.outward.dot(front) > 0.6);
      return inView[nextFront++ % inView.length];
    },
  };
}
