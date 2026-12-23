const TURN_LIMITS = { low: 0.02, high: 0.32, home: 0.09 };
const AUTO_TURN = 0.11; // radians per second, about one turn per minute
const ZOOM_LIMITS = { near: 0.5, far: 1.35 };
const TAP_DISTANCE = 8; // pixels a finger may move and still count as a touch
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** View state. The tree turns slowly on its own; the visitor's drag, buttons and keys take over. */
export class Controls {
  yaw = 0;
  pitch = TURN_LIMITS.home;
  zoom = 1;
  dragging = false;
  /** Holds the slow turn, for example while a text is open. */
  paused = false;
  onChange = () => {};
  onTap = (_x: number, _y: number) => {};
  onHover = (_x: number, _y: number) => {};
  readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private speed = 0;
  private goal: number | null = null;
  private pinch = 0;
  private travel = 0; // pixels moved since the press; two fingers never count as a touch
  private pointers = new Map<number, { x: number; y: number }>();

  constructor(private stage: HTMLElement, canvas: HTMLElement) {
    stage.addEventListener('pointerdown', this.press);
    stage.addEventListener('pointermove', this.move);
    stage.addEventListener('pointerup', this.release);
    stage.addEventListener('pointercancel', this.release);
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(Math.exp(e.deltaY * 0.0009));
    }, { passive: false });
    canvas.addEventListener('keydown', this.type);
  }

  get active() {
    return this.dragging || this.speed !== 0 || this.goal !== null;
  }

  turn(by: number) {
    this.speed = 0;
    const target = (this.goal ?? this.yaw) + by;
    if (this.reducedMotion.matches) this.yaw = target;
    else this.goal = target;
    this.onChange();
  }

  reset() {
    this.zoom = 1;
    this.pitch = TURN_LIMITS.home;
    this.goal = null;
    this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)); // shortest way back
    this.turn(-this.yaw);
  }

  /** Advances the slow turn, the short glide after a drag and the button turns. */
  step(dt: number) {
    if (!this.active && !this.paused && !this.reducedMotion.matches) this.yaw += AUTO_TURN * dt;
    if (!this.dragging && this.speed) {
      this.yaw += this.speed;
      this.speed *= Math.exp(-dt * 6);
      if (Math.abs(this.speed) < 2e-4) this.speed = 0;
    }
    if (this.goal !== null) {
      this.yaw += (this.goal - this.yaw) * (1 - Math.exp(-dt * 9));
      if (Math.abs(this.goal - this.yaw) < 0.001) {
        this.yaw = this.goal;
        this.goal = null;
      }
    }
  }

  /** Jumps to the end of any pending turn. */
  settle() {
    if (this.goal !== null) this.yaw = this.goal;
    this.goal = null;
    this.speed = 0;
  }

  private zoomBy(factor: number) {
    this.zoom = clamp(this.zoom * factor, ZOOM_LIMITS.near, ZOOM_LIMITS.far);
    this.onChange();
  }

  private tilt(by: number) {
    this.pitch = clamp(this.pitch + by, TURN_LIMITS.low, TURN_LIMITS.high);
    this.onChange();
  }

  private press = (e: PointerEvent) => {
    if (e.button) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.stage.setPointerCapture(e.pointerId);
    this.stage.classList.add('dragging');
    this.dragging = true;
    this.goal = null;
    this.speed = this.pinch = 0;
    this.travel = this.pointers.size > 1 ? Infinity : 0;
  };

  private move = (e: PointerEvent) => {
    const last = this.pointers.get(e.pointerId);
    if (!last) {
      if (e.pointerType === 'mouse') this.onHover(e.clientX, e.clientY);
      return;
    }
    const [dx, dy] = [e.clientX - last.x, e.clientY - last.y];
    last.x = e.clientX;
    last.y = e.clientY;
    const [a, b] = [...this.pointers.values()];
    if (a && b) {
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch && distance) this.zoomBy(this.pinch / distance);
      this.pinch = distance;
      return;
    }
    this.travel += Math.hypot(dx, dy);
    if (this.travel < TAP_DISTANCE) return;
    this.speed = -dx * 0.006;
    this.yaw += this.speed;
    this.tilt(dy * 0.003);
  };

  private release = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return;
    this.pinch = 0;
    if (this.pointers.size) return;
    this.dragging = false;
    this.stage.classList.remove('dragging');
    if (this.reducedMotion.matches) this.speed = 0;
    this.onChange();
    if (e.type === 'pointerup' && this.travel < TAP_DISTANCE) this.onTap(e.clientX, e.clientY);
  };

  private type = (e: KeyboardEvent) => {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => this.turn(0.25),
      ArrowRight: () => this.turn(-0.25),
      ArrowUp: () => this.tilt(0.05),
      ArrowDown: () => this.tilt(-0.05),
      '+': () => this.zoomBy(0.92),
      '=': () => this.zoomBy(0.92),
      '-': () => this.zoomBy(1.08),
    };
    const action = actions[e.key];
    if (!action || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    action();
  };
}
