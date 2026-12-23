import * as THREE from 'three';
import { moving } from './compact';
import { box, put, seeded, standard, texture } from './kit';

/** What a screen shows. home is the picture it had before the last touch. */
export type ScreenMode = 'off' | 'on' | 'home' | 'glitch' | 'crash' | 'smoke';

export interface Computer {
  group: THREE.Group;
  touch: THREE.Mesh;
  screen: THREE.MeshBasicMaterial;
  mode: ScreenMode;
  picture: THREE.Texture;
  /** Programs opened so far: each start shows the next one. */
  starts: number;
}

const rnd = seeded(77);
const plane = new THREE.PlaneGeometry(1, 1);
const dark = standard(0x141a24, 0.45, 0.3);
const metal = standard(0xaab4c2, 0.35, 0.8);

/* ---- Pictures, drawn small so they look made of pixels ---- */

/** Code is drawn as pixel bars: [indent, ...[colour, length]] per line. */
type Bar = [color: string, length: number];
type Line = [indent: number, ...Bar[]];
const PINK = '#ff7ab8', SKY = '#6fd3f2', GOLD = '#f7c873', TEXT = '#d7e3f4', MUTED = '#7f93b3', GREEN = '#5fd08a';

const picture = (background: string, draw: (g: CanvasRenderingContext2D) => void) =>
  texture(96, 54, (g, w, h) => {
    g.fillStyle = background;
    g.fillRect(0, 0, w, h);
    draw(g);
  }, true);

const write = (g: CanvasRenderingContext2D, text: string, y: number, size: number, color: string) => {
  g.fillStyle = color;
  g.font = `700 ${size}px Poppins, sans-serif`;
  g.textAlign = 'center';
  g.fillText(text, 48, y);
};

const editor = (lines: Line[]) => picture('#0d1828', (g) => {
  g.fillStyle = '#1c3050';
  g.fillRect(0, 0, 96, 5);
  ['#ff6b6b', GOLD, GREEN].forEach((color, i) => {
    g.fillStyle = color;
    g.fillRect(2 + i * 4, 1, 2, 2);
  });
  lines.forEach(([indent, ...bars], row) => {
    let x = 6 + indent * 4;
    for (const [color, length] of bars) {
      g.fillStyle = color;
      g.fillRect(x, 9 + row * 5, length, 3);
      x += length + 2;
    }
  });
});

const building = (done: number) => picture('#08121f', (g) => {
  write(g, 'npm run build', 20, 11, TEXT);
  g.fillStyle = '#1c3050';
  g.fillRect(12, 30, 72, 9);
  g.fillStyle = '#0ec3df';
  g.fillRect(12, 30, 72 * done, 9);
});

const pixelTree = (rows: number) => picture('#08121f', (g) => {
  const lights = ['#f7c873', '#ff5a6e', '#0ec3df'];
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i <= row; i++) {
      g.fillStyle = (row * 3 + i * 2) % 5 === 0 ? lights[(row + i) % 3]! : '#46a873';
      g.fillRect(46 - row * 3 + i * 6, 9 + row * 5, 4, 4);
    }
  }
  if (rows < 7) return;
  g.fillStyle = GOLD;
  g.fillRect(46, 3, 4, 4);
  g.fillStyle = '#8a5a3a';
  g.fillRect(45, 44, 6, 6);
});

const glitch = () => picture('#101a2c', (g) => {
  for (let y = 0; y < 54; y += 3) {
    g.fillStyle = rnd.pick(['#0ec3df', '#ff5a9d', '#101a2c', '#101a2c', '#2b3f63', '#d7e3f4']);
    g.fillRect(Math.floor(rnd.range(-30, 60)), y, Math.floor(rnd.range(20, 80)), 3);
  }
});

export function drawPictures(brandLogo: HTMLImageElement) {
  return {
    /** What the screens show at first. */
    start: [
      editor([[0, [SKY, 10], [GOLD, 8]], [0, [PINK, 11], [SKY, 14]], [1, [PINK, 10], [TEXT, 7], [SKY, 12]], [0], [1, [SKY, 5]], [1, [TEXT, 9]], [2, [PINK, 10], [TEXT, 15]], [1, [TEXT, 2]], [0, [TEXT, 2]]]),
      editor([[0, [PINK, 11], [SKY, 7]], [1, [PINK, 16], [SKY, 4], [TEXT, 12]], [2, [PINK, 3], [TEXT, 7], [GOLD, 9]], [2, [TEXT, 17]], [3, [GOLD, 16], [TEXT, 9]], [1, [TEXT, 2]], [0, [TEXT, 2]]]),
      editor([[0, [PINK, 5], [TEXT, 6], [PINK, 5], [SKY, 8]], [0], [0, [PINK, 3], [PINK, 5], [TEXT, 4], [TEXT, 7]], [1, [TEXT, 11], [GOLD, 9]], [1, [TEXT, 4], [SKY, 7]], [0, [TEXT, 2]], [0], [0, [MUTED, 26]]]),
      picture('#08121f', (g) => {
        g.fillStyle = '#003066';
        g.beginPath();
        g.arc(48, 27, 24, 0, Math.PI * 2);
        g.fill();
        g.drawImage(brandLogo, 24, 3, 48, 48);
      }),
    ],
    /** Programs that open when a screen is switched on, picture by picture. */
    programs: [
      [building(0.1), building(0.4), building(0.75), building(1), picture('#0c2b22', (g) => {
        write(g, '0', 32, 32, GREEN);
        write(g, 'errores', 47, 14, TEXT);
      })],
      [1, 2, 3, 4, 5, 6, 7].map(pixelTree),
    ],
    off: picture('#04070d', () => {}),
    glitch: [glitch(), glitch(), glitch()],
    crash: picture('#1c4fb8', (g) => {
      write(g, ':(', 30, 28, '#ffffff');
      write(g, 'ay, ay, ay', 46, 11, '#d7e3f4');
    }),
  };
}
export type Pictures = ReturnType<typeof drawPictures>;

/* ---- Machines ---- */

function computer(group: THREE.Group, start: THREE.Texture, touch: THREE.Mesh, starts: number): Computer {
  touch.visible = false; // still found by touch
  moving(group);
  const screen = new THREE.MeshBasicMaterial({ map: start, toneMapped: false, color: 0xd8d8d8 });
  return { group, touch, screen, mode: 'home', picture: start, starts };
}

export function addMonitor(desk: THREE.Group, start: THREE.Texture, x: number, turn: number, width = 2.3): Computer {
  const group = new THREE.Group();
  const height = width * 0.5625;
  const middle = 0.62 + height / 2;
  group.position.set(x, 2.6, -0.65);
  group.rotation.y = turn;
  desk.add(group);
  box(group, dark, [0.8, 0.05, 0.5], [0, 0.03, 0]);
  box(group, metal, [0.14, 0.75, 0.08], [0, 0.4, -0.08]);
  box(group, dark, [width + 0.12, height + 0.12, 0.09], [0, middle, 0]);
  const pc = computer(group, start, box(group, dark, [width + 0.2, height + 0.3, 0.3], [0, middle, 0], false), x < 0 ? 0 : 1);
  put(group, plane, pc.screen, [width, height, 1], [0, middle, 0.05], false);
  return pc;
}

export function addLaptop(desk: THREE.Group, start: THREE.Texture): Computer {
  const group = new THREE.Group();
  group.position.set(2.2, 2.6, 0.1);
  group.rotation.y = -0.3;
  desk.add(group);
  box(group, metal, [1.15, 0.05, 0.8], [0, 0.03, 0]);
  const lid = new THREE.Group();
  lid.position.set(0, 0.05, -0.4);
  lid.rotation.x = -0.2;
  group.add(lid);
  box(lid, metal, [1.15, 0.75, 0.04], [0, 0.375, 0]);
  const pc = computer(group, start, box(group, dark, [1.25, 0.95, 0.9], [0, 0.45, -0.1], false), 1);
  put(lid, plane, pc.screen, [1.05, 0.64, 1], [0, 0.38, 0.025], false);
  return pc;
}
