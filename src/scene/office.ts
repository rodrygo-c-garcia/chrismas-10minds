import * as THREE from 'three';
import { CAROL_SECONDS, carol, starts } from '../data/carol';
import { addLaptop, addMonitor, drawPictures, type Computer, type Pictures } from './computers';
import { moving } from './compact';
import { box, clamp, isPhone, put, radialGlow, seeded, standard, texture, vec, voxels, type Cell } from './kit';

// Scale: one metre is about 3.3 units.
const WALL_Z = -17;
const CEILING = 19;
const rnd = seeded(41);

const plane = new THREE.PlaneGeometry(1, 1);
const wall = standard(0x16294a, 0.9);
const mullion = standard(0x0c1626, 0.5, 0.4);
const wood = standard(0xb98d62, 0.55);
const dark = standard(0x141a24, 0.45, 0.3);
const metal = standard(0xaab4c2, 0.35, 0.8);
const navyFabric = standard(0x27405f, 0.95);
const redFabric = standard(0x9c2434, 0.95);
const cyan = standard(0x0ec3df, 0.6);
const leaf = standard(0x3f9a68, 0.85);
const pot = standard(0xe5e9ef, 0.7);
/** Seats that spin when touched. rest is the angle they come back to. */
export interface Chair { group: THREE.Group; touch: THREE.Mesh; rest: number }

const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x0ec3df });

export function addOffice(scene: THREE.Scene, brandLogo: HTMLImageElement) {
  const treeGlow = addFloor(scene);
  addWalls(scene);

  const pictures = drawPictures(brandLogo);
  const computers: Computer[] = [];
  const chairs: Chair[] = [];
  // x, z, turn, first screen, number of monitors (one monitor also gets a laptop)
  const desks = [
    [-10.5, -6.5, 0.28, 0, 2], [10.5, -6.5, -0.28, 1, 1],
    [-19.5, -8.5, 0.42, 2, 2], [19.5, -8.5, -0.42, 3, 2],
    [-7, -13, 0.08, 3, 2], [7, -13, -0.08, 2, 2],
    [-16.5, -13.6, 0.2, 1, 1], [16.5, -13.6, -0.2, 0, 1],
  ] as const;
  desks.forEach(([x, z, turn, screen, monitors], i) => {
    const desk = new THREE.Group();
    desk.position.set(x, 0, z);
    desk.rotation.y = turn;
    scene.add(desk);
    computers.push(...fillDesk(desk, pictures, screen, monitors, i));
    chairs.push(addChair(desk, i % 3 ? navyFabric : redFabric));
  });

  addPlant(scene, -14.8, 0, -4.2, 2.3);
  addPlant(scene, 14.9, 0, -4.4, 2.1);
  addPlant(scene, -26, 0, -13, 2.6);
  addPlant(scene, 26, 0, -13, 2.6);
  addLamps(scene);
  return { treeGlow, pictures, computers, chairs, racks: [addRack(scene, -1), addRack(scene, 1)] };
}

function addFloor(scene: THREE.Scene) {
  const planks = texture(64, 64, (g, w) => {
    for (let row = 0; row < 8; row++) {
      let x = -Math.floor(rnd.range(0, 20));
      while (x < w) {
        const length = Math.floor(rnd.range(16, 30));
        g.fillStyle = rnd.pick(['#33303f', '#383444', '#2f2c3b', '#3c3848']);
        g.fillRect(x, row * 8, length, 8);
        g.fillStyle = '#221f2c';
        g.fillRect(x, row * 8, 1, 8);
        x += length;
      }
      g.fillStyle = '#262331';
      g.fillRect(0, row * 8, w, 1);
    }
  }, true);
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
  planks.repeat.set(6, 6);
  planks.anisotropy = 16;
  const floor = put(scene, plane, standard(0xffffff, 0.9, 0, { map: planks }), [90, 90, 1], [0, 0, 22]);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;

  const rug: Cell[] = [];
  for (let x = -16; x <= 16; x++) {
    for (let z = -16; z <= 16; z++) {
      const d = Math.hypot(x, z);
      if (d >= 16.3) continue;
      const color = d > 14.9 ? '#0ec3df' : d > 13.6 ? '#0a2a55' : (x + z) % 2 ? '#103a70' : '#0e3363';
      rug.push([x * 0.42, 0.05, z * 0.42, color]);
    }
  }
  voxels(scene, rug, standard(0xffffff, 0.95), [0.42, 0.1, 0.42]);

  // Warm light the tree throws on the floor.
  const treeGlow = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    map: radialGlow(256, [[0, '#7a4b22'], [0.45, '#38200d'], [1, '#000']]),
  });
  put(scene, plane, treeGlow, [26, 26, 1], [0, 0.012, 0], false).rotation.x = -Math.PI / 2;
  return treeGlow;
}

function addWalls(scene: THREE.Scene) {
  const city = texture(384, 96, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#07101f');
    sky.addColorStop(0.7, '#1a3154');
    sky.addColorStop(1, '#3a4763');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const rows = [['#14243f', 0.35, 0.75, 0.35], ['#0b172b', 0.2, 0.6, 0.75]] as const;
    for (const [color, low, high, light] of rows) {
      for (let x = -4; x < w;) {
        const width = Math.floor(rnd.range(12, 26));
        const height = Math.floor(rnd.range(low, high) * h);
        g.fillStyle = color;
        g.fillRect(x, h - height, width, height);
        for (let y = h - height + 3; y < h - 2; y += 4) {
          for (let wx = x + 2; wx < x + width - 2; wx += 3) {
            if (rnd.next() > 0.34) continue;
            const alpha = light * rnd.range(0.35, 1);
            g.fillStyle = rnd.next() < 0.75 ? `rgba(255,206,140,${alpha})` : `rgba(150,215,240,${alpha})`;
            g.fillRect(wx, y, 1, 2);
          }
        }
        x += width + Math.floor(rnd.range(0, 3));
      }
    }
  }, true);
  put(scene, plane, new THREE.MeshBasicMaterial({ map: city, toneMapped: false, color: 0xb8b8b8 }), [62, 14, 1], [0, 9.5, WALL_Z - 0.6], false);
  box(scene, wall, [72, 2.6, 0.6], [0, 1.3, WALL_Z]);
  box(scene, wall, [72, 3, 0.6], [0, CEILING - 1.5, WALL_Z]);
  for (let i = 0; i <= 8; i++) {
    box(scene, i % 2 ? mullion : wall, [i % 2 ? 0.22 : 1.1, CEILING, 0.7], [-31 + i * 7.75, CEILING / 2, WALL_Z]);
  }
  box(scene, mullion, [72, 0.2, 0.65], [0, 9.6, WALL_Z]);
  box(scene, mullion, [72, 0.25, 1.1], [0, 2.7, WALL_Z + 0.2]);
  for (const side of [-1, 1]) box(scene, wall, [0.6, CEILING, 62], [side * 34, CEILING / 2, WALL_Z + 31]);
  box(scene, standard(0x0d182b, 0.95), [72, 0.4, 62], [0, CEILING + 0.2, WALL_Z + 31], false);
}

function fillDesk(desk: THREE.Group, { start }: Pictures, screen: number, monitors: number, index: number): Computer[] {
  const at = (i: number) => start[i % start.length]!;
  box(desk, wood, [6.4, 0.16, 3], [0, 2.52, 0]);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) box(desk, dark, [0.13, 2.45, 0.13], [x * 2.95, 1.22, z * 1.3]);
    box(desk, dark, [0.13, 0.13, 2.6], [x * 2.95, 0.3, 0]);
  }
  const computers = monitors === 2
    ? [addMonitor(desk, at(screen), -1.25, 0.16), addMonitor(desk, at(screen + 1), 1.25, -0.16)]
    : [addMonitor(desk, at(screen), -0.5, 0, 3), addLaptop(desk, at(screen + 2))];
  // Keyboard, mouse and mug.
  box(desk, dark, [1.5, 0.05, 0.5], [0, 2.63, 0.65]);
  box(desk, metal, [1.4, 0.03, 0.4], [0, 2.665, 0.65]);
  box(desk, dark, [0.18, 0.07, 0.3], [1.15, 2.64, 0.65]);
  box(desk, index % 2 ? cyan : pot, [0.24, 0.32, 0.24], [-2.2, 2.75, 0.55]);
  if (index % 2) addPlant(desk, -2.7, 2.6, -0.7, 0.55);
  if (index % 3 !== 1) {
    box(desk, dark, [0.75, 1.6, 1.6], [2.3, 0.85, -0.2]);
    box(desk, cyanGlow, [0.05, 1.2, 0.03], [2.3, 0.9, 0.62], false);
  }
  return computers;
}

function addChair(desk: THREE.Group, fabric: THREE.Material): Chair {
  const chair = new THREE.Group();
  chair.position.set(rnd.range(-0.5, 0.5), 0, 2.35);
  chair.rotation.y = rnd.range(-0.45, 0.45);
  desk.add(chair);
  box(chair, fabric, [1.5, 0.2, 1.4], [0, 1.55, 0]);
  box(chair, fabric, [1.4, 1.7, 0.16], [0, 2.75, 0.72]).rotation.x = 0.12;
  box(chair, dark, [0.12, 1.1, 0.1], [0, 1.95, 0.76]);
  box(chair, metal, [0.15, 1.2, 0.15], [0, 0.9, 0]);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    box(chair, dark, [0.75, 0.08, 0.12], [Math.cos(a) * 0.36, 0.26, Math.sin(a) * 0.36]).rotation.y = -a;
    box(chair, dark, [0.16, 0.16, 0.16], [Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72]);
  }
  for (const side of [-1, 1]) {
    box(chair, dark, [0.1, 0.6, 0.1], [side * 0.78, 1.9, 0.1]);
    box(chair, dark, [0.16, 0.07, 0.8], [side * 0.78, 2.2, 0]);
  }
  const touch = box(chair, dark, [1.7, 3.6, 1.7], [0, 1.8, 0.1], false);
  touch.visible = false; // still found by touch
  moving(chair);
  return { group: chair, touch, rest: chair.rotation.y };
}

function addPlant(parent: THREE.Object3D, x: number, y: number, z: number, scale: number) {
  const plant = new THREE.Group();
  plant.position.set(x, y, z);
  plant.scale.setScalar(scale);
  parent.add(plant);
  box(plant, pot, [0.7, 0.6, 0.7], [0, 0.3, 0]);
  box(plant, pot, [0.8, 0.14, 0.8], [0, 0.62, 0]);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const tilt = rnd.range(0.25, 0.85);
    const length = rnd.range(0.8, 1.5);
    const direction = vec(Math.cos(a) * tilt, 1, Math.sin(a) * tilt).normalize();
    const blade = box(plant, leaf, [0.2, length, 0.16], [0, 0, 0]);
    blade.quaternion.setFromUnitVectors(vec(0, 1, 0), direction);
    blade.position.copy(direction).multiplyScalar(length / 2).add(vec(0, 0.65, 0));
  }
}

const RACK_ROWS = 11;
const RACK_COLUMNS = 9;
const RACK_HIDDEN = 5; // lower rows, behind the desks
const RACK_COLORS = ['#0ec3df', '#5fd08a', '#f7c873', '#ff5a6e'];

/** A server rack whose lights can play the carol like an equalizer. */
function addRack(scene: THREE.Scene, side: number) {
  const rack = new THREE.Group();
  rack.position.set(side * 11.8, 0, -14.9);
  rack.rotation.y = -side * 0.25;
  scene.add(rack);
  const touch = box(rack, dark, [2.6, 7, 2.6], [0, 3.5, 0]);
  const cells: Cell[] = [];
  for (let row = 0; row < RACK_ROWS; row++) {
    const y = 0.75 + row * 0.57;
    box(rack, mullion, [2.3, 0.46, 0.06], [0, y, 1.31]);
    for (let i = 0; i < RACK_COLUMNS; i++) cells.push([(i - 4) * 0.23, y, 1.35, rnd.next() < 0.45 ? rnd.pick(RACK_COLORS) : '#17304a']);
  }
  const lights = voxels(rack, cells, new THREE.MeshBasicMaterial(), [0.13, 0.13, 0.03], { shadow: false });
  const color = new THREE.Color();
  const paint = (pick: (index: number) => THREE.ColorRepresentation) => {
    cells.forEach((_, i) => lights.setColorAt(i, color.set(pick(i))));
    lights.instanceColor!.needsUpdate = true;
  };
  return {
    touch,
    /** One moment of the carol; t goes from 0 to 1, when the usual lights return. */
    dance(t: number) {
      if (t >= 1) return paint((i) => cells[i]![3]);
      const now = t * CAROL_SECONDS;
      const note = Math.max(0, starts.findLastIndex((at) => at <= now));
      const [pitch] = carol[note]!;
      const fade = Math.max(0, 1 - (now - starts[note]!) * 1.4);
      paint((i) => {
        const row = Math.floor(i / RACK_COLUMNS);
        const column = i % RACK_COLUMNS;
        // Taller bars for higher notes, tallest where the note sits.
        const peak = ((pitch - 480) / 310) * (RACK_COLUMNS - 1);
        const height = (3.5 + (pitch - 480) / 110) * Math.exp(-(((column - peak) / 4) ** 2)) * (0.45 + 0.55 * fade) + 0.6;
        const level = row - RACK_HIDDEN;
        return level < height ? RACK_COLORS[clamp(Math.floor(level / 1.5), 0, 3)]! : '#17304a';
      });
    },
  };
}

function addLamps(scene: THREE.Scene) {
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffdca8 });
  const shade = standard(0x10203a, 0.5, 0.3, { side: THREE.DoubleSide });
  const cone = new THREE.CylinderGeometry(0.35, 1.1, 0.8, 4, 1, true).rotateY(Math.PI / 4);
  const halo = new THREE.SpriteMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    map: radialGlow(128, [[0, '#8a6636'], [0.35, '#33230f'], [1, '#000']]),
  });
  for (const [x, z] of [[-10.5, -6.5], [10.5, -6.5], [-19.5, -8.5], [19.5, -8.5]] as const) {
    put(scene, cone, shade, [1, 1, 1], [x, 10.6, z], false);
    box(scene, bulb, [0.5, 0.4, 0.5], [x, 10.35, z], false);
    box(scene, dark, [0.04, CEILING - 11, 0.04], [x, (CEILING + 11) / 2, z], false);
    const glow = new THREE.Sprite(halo);
    glow.scale.setScalar(6);
    glow.position.set(x, 10.3, z);
    scene.add(glow);
    if (isPhone) continue; // the glow is enough on a small screen
    const light = new THREE.PointLight(0xffcf96, 34, 13, 1.8);
    light.position.set(x, 9.6, z + 0.4);
    scene.add(light);
  }
}
