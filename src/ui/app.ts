import type { Object3D, Vector3Like } from 'three';
import { technologies, type Technology } from '../data/technologies';
import { tips } from '../data/tips';
import type { TreeScene } from '../scene';
import { Controls } from '../scene/controls';
import type { DogName } from '../scene/dogs';
import type { Sphere } from '../scene/ornaments';
import { CALM, Patience, REPAIR } from './patience';
import { read, Sound, write } from './sound';

const HUNG_KEY = 'navidad-10minds:spheres';
const HUNG_LIMIT = 12;
/** loading: not ready · dark: lights off · lit: everything on · hanging: choosing a place · flat: no 3D */
type State = 'loading' | 'dark' | 'lit' | 'hanging' | 'flat';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = byId('stage');
const canvas = byId<HTMLCanvasElement>('scene');
const bubble = byId('bubble');
const picker = byId<HTMLDialogElement>('picker');
const controls = new Controls(stage, canvas);
const sound = new Sound();

let scene: TreeScene | undefined;
let chosen: Technology | undefined;
let bubbleTimer = 0;
let nextTip = Math.floor(Math.random() * tips.length);
let nextGift = 0;
let nextChair = 0;
const hung: { sphere: Sphere; point: [number, number, number] }[] = [];

const state = () => document.body.dataset.state as State;
const setState = (next: State) => { document.body.dataset.state = next; };

/* ---- Bubble ---- */

function closeBubble() {
  clearTimeout(bubbleTimer);
  bubble.hidden = true;
  scene?.follow(null);
  controls.paused = state() === 'hanging';
}

/** Shows a text next to an object. Short ones close on their own; the rest hold the tree still. */
function showBubble(object: Object3D, title: string, text = '', lift = 0.7) {
  clearTimeout(bubbleTimer);
  bubble.hidden = false;
  bubble.classList.toggle('short', !text);
  byId('bubble-title').textContent = title;
  byId('bubble-text').textContent = text;
  byId('live').textContent = `${title}. ${text}`;
  if (text) controls.paused = true;
  else {
    controls.paused = state() === 'hanging';
    bubbleTimer = window.setTimeout(closeBubble, Math.max(1700, title.length * 85));
  }
  scene!.follow({
    object,
    lift,
    move(x, y) {
      const { offsetWidth: w, offsetHeight: h } = bubble;
      const left = Math.min(innerWidth - w - 12, Math.max(12, x - w / 2));
      const top = Math.max(12, y - h - 8);
      bubble.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    },
  });
}

/* ---- What each thing does ---- */

function lightUp() {
  if (state() !== 'dark') return;
  setState('lit');
  scene!.lightUp();
  sound.lightUp();
  byId('live').textContent = 'El árbol está encendido.';
  byId('hang').focus({ preventScroll: true });
}

function bark(dog: DogName) {
  const head = scene!.bark(dog);
  void sound.bark(dog);
  showBubble(head, dog === 'black' ? '¡Guau, guau!' : '¡Guauf, guauf!', '', 1.35);
}

function toggleGift(index: number) {
  const { open, object } = scene!.toggleGift(index);
  if (!open) return closeBubble();
  sound.gift();
  showBubble(object, 'Consejo de programación', tips[nextTip++ % tips.length]);
}

function touchSphere(sphere: Sphere) {
  sound.sphere();
  showBubble(scene!.touchSphere(sphere), sphere.technology.name, sphere.technology.line);
}

/* ---- Office ---- */

const patience = new Map<number, Patience>();
const recoveries = new Map<number, number>();
const COMPUTER_LIFT = 1.1;

/** Puts a computer back to normal after some time without touches. */
function recover(index: number, delay: number, done?: (screen: Object3D) => void) {
  clearTimeout(recoveries.get(index));
  recoveries.set(index, window.setTimeout(() => {
    const screen = scene?.setScreen(index, 'home');
    if (screen) done?.(screen);
  }, delay));
}

function touchComputer(index: number) {
  if (!patience.has(index)) patience.set(index, new Patience());
  const mood = patience.get(index)!.tap(performance.now());
  const say = (object: Object3D, text: string) => showBubble(object, text, '', COMPUTER_LIFT);
  if (mood === 'broken') return sound.click();
  clearTimeout(recoveries.get(index));
  const screen = scene!.setScreen(index, mood);
  if (mood === 'off' || mood === 'on') {
    sound.click();
    closeBubble();
  } else if (mood === 'glitch') {
    sound.glitch();
    say(screen, '¿Probaste apagar y prender?');
    recover(index, CALM * 2);
  } else if (mood === 'crash') {
    sound.crash();
    say(screen, '¡Ay, no! ¿Y ahora?');
    recover(index, CALM * 2);
  } else {
    sound.puff();
    say(screen, '¡Puf!');
    // The noise startles both dogs.
    (['black', 'dalmatian'] as const).forEach((dog, i) => setTimeout(() => {
      scene?.bark(dog);
      void sound.bark(dog);
    }, 450 + i * 350));
    recover(index, REPAIR, (object) => {
      sound.sphere();
      // Do not replace a text someone may be reading.
      if (bubble.hidden || bubble.classList.contains('short')) say(object, 'Se arregló sola. Nadie tocó nada.');
    });
  }
}

function spinChair(index: number) {
  scene!.spinChair(index);
  sound.chair();
}

function playRacks() {
  if (scene!.playRacks()) sound.carol();
}

/* ---- Hanging spheres ---- */

function save() {
  write(HUNG_KEY, JSON.stringify(hung.map(({ sphere, point }) => [sphere.technology.id, ...point])));
  byId('remove-mine').hidden = hung.length === 0;
}

function restore() {
  let saved: unknown;
  try { saved = JSON.parse(read(HUNG_KEY) ?? '[]'); } catch { saved = []; }
  if (!Array.isArray(saved)) saved = [];
  for (const entry of (saved as unknown[]).slice(0, HUNG_LIMIT)) {
    if (!Array.isArray(entry)) continue;
    const [id, x, y, z] = entry as unknown[];
    const technology = technologies.find((t) => t.id === id);
    if (technology && [x, y, z].every((n) => typeof n === 'number' && Number.isFinite(n))) {
      hangAt(technology, [x, y, z] as [number, number, number]);
    }
  }
  save();
}

function hangAt(technology: Technology, point: [number, number, number]) {
  const [x, y, z] = point;
  const sphere = scene!.hang(technology, { x, y, z });
  if (sphere) hung.push({ sphere, point });
  return sphere;
}

function openPicker() {
  if (hung.length >= HUNG_LIMIT) {
    byId('picker-note').textContent = `Ya colgaste ${HUNG_LIMIT} esferas. Quítalas para colgar otras.`;
  } else {
    byId('picker-note').textContent = 'Se guarda en este navegador.';
  }
  for (const button of picker.querySelectorAll<HTMLButtonElement>('[data-technology]')) button.disabled = hung.length >= HUNG_LIMIT;
  closeBubble();
  picker.showModal();
}

function startHanging(technology: Technology) {
  chosen = technology;
  picker.close();
  setState('hanging');
  controls.paused = true;
  hangMessage(`Toca el árbol donde quieras colgar ${technology.name}.`);
  byId('hang-for-me').focus({ preventScroll: true });
}

const hangMessage = (text: string) => { byId('hang-message').textContent = text; };

function stopHanging() {
  chosen = undefined;
  setState('lit');
  controls.paused = !bubble.hidden && !bubble.classList.contains('short');
  byId('hang').focus({ preventScroll: true });
}

function hangHere(point: Vector3Like | null) {
  if (!chosen) return;
  const sphere = point && hangAt(chosen, [point.x, point.y, point.z]);
  if (!sphere) return hangMessage('Ahí ya hay una esfera. Prueba un poco más al costado.');
  sound.hang();
  save();
  const { name } = chosen;
  stopHanging();
  showBubble(sphere.ball, `¡${name} ya está en el árbol!`);
}

/* ---- Touch, mouse and keyboard ---- */

controls.onTap = (x, y) => {
  const target = scene?.pick(x, y);
  if (state() === 'hanging') {
    if (target?.kind === 'tree') hangHere(target.point);
    else if (target?.kind === 'sphere') hangHere(null);
    else hangMessage(`Toca una rama del árbol para colgar ${chosen!.name}.`);
    return;
  }
  if (target?.kind === 'dog') bark(target.dog);
  else if (target?.kind === 'gift') toggleGift(target.index);
  else if (target?.kind === 'computer') touchComputer(target.index);
  else if (target?.kind === 'chair') spinChair(target.index);
  else if (target?.kind === 'rack') playRacks();
  else if (target?.kind === 'cleaner') showBubble(scene!.cleanerHead, '¡Cuidado, piso mojado!', '', 1.6);
  else if (state() === 'dark' && target) lightUp();
  else if (target?.kind === 'sphere') touchSphere(target.sphere);
  else closeBubble();
};

let hoverRequest = 0;
controls.onHover = (x, y) => {
  if (hoverRequest) return;
  hoverRequest = requestAnimationFrame(() => {
    hoverRequest = 0;
    const kind = scene?.pick(x, y)?.kind;
    const useful = state() === 'hanging'
      ? kind === 'tree'
      : kind !== undefined && kind !== 'other' && (kind !== 'tree' || state() === 'dark');
    stage.classList.toggle('touchable', useful);
  });
};

const click = (id: string, action: () => void) => byId(id).addEventListener('click', action);
click('left', () => controls.turn(0.5));
click('right', () => controls.turn(-0.5));
click('reset', () => controls.reset());
click('light-up', lightUp);
click('hang', openPicker);
click('hang-for-me', () => hangHere(scene!.freePlace()));
click('hang-cancel', stopHanging);
click('bubble-close', () => { closeBubble(); canvas.focus({ preventScroll: true }); });
click('picker-close', () => picker.close());
click('remove-mine', () => {
  for (const { sphere } of hung.splice(0)) scene!.remove(sphere);
  save();
  picker.close();
});
click('bark-black', () => bark('black'));
click('bark-dalmatian', () => bark('dalmatian'));
click('open-gift', () => toggleGift(nextGift++ % scene!.giftCount));
click('touch-computer', () => touchComputer(0));
click('spin-chair', () => spinChair(nextChair++ % scene!.chairCount));
click('play-racks', playRacks);
click('next-sphere', () => {
  const sphere = scene!.nextSphereInView();
  if (sphere) touchSphere(sphere);
});
picker.addEventListener('click', (event) => {
  const { left, right, top, bottom } = picker.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  // Clicks from the keyboard have no position.
  if (event.detail && (x < left || x > right || y < top || y > bottom)) return picker.close(); // the backdrop
  const id = (event.target as HTMLElement).closest<HTMLElement>('[data-technology]')?.dataset.technology;
  const technology = technologies.find((t) => t.id === id);
  if (technology) startHanging(technology);
});
document.addEventListener('keydown', ({ code }) => {
  if (code !== 'Escape' || picker.open) return;
  if (state() === 'hanging') stopHanging();
  else closeBubble();
});

const soundButton = byId('sound');
const paintSound = () => {
  soundButton.setAttribute('aria-pressed', String(!sound.muted));
  soundButton.title = sound.muted ? 'Activar sonido' : 'Silenciar';
};
click('sound', () => { sound.toggle(); paintSound(); });
paintSound();

/* ---- Start ---- */

function showFlatTree(message: string) {
  if (picker.open) picker.close();
  closeBubble();
  scene = undefined;
  setState('flat');
  canvas.hidden = true;
  byId('fallback').hidden = false;
  byId('note').textContent = message;
  controls.onChange = () => {
    controls.settle();
    byId('turntable').style.setProperty('--yaw', `${(-controls.yaw * 180) / Math.PI - 20}deg`);
  };
  controls.onChange();
}

// three.js loads after the page text, in its own file.
import('../scene')
  .then(async ({ startScene }) => {
    scene = await startScene(stage, canvas, controls, () =>
      showFlatTree('Vista simplificada: se interrumpió el 3D. Recarga para volver a intentarlo.'));
    byId('fallback').hidden = true;
    restore();
    sound.preload();
    setState('dark');
  })
  .catch((error) => {
    console.error(error);
    showFlatTree('Vista simplificada: no se pudo mostrar el 3D.');
  });
