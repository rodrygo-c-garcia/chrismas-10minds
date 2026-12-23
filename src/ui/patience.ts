/** Milliseconds without touches after which a computer forgets the earlier ones. */
export const CALM = 1500;
/** Milliseconds a burnt computer needs to come back. */
export const REPAIR = 6500;

export type Mood = 'off' | 'on' | 'glitch' | 'crash' | 'smoke' | 'broken';

/** How much one computer puts up with. Slow touches switch it; quick ones end in smoke. */
export class Patience {
  private on = true;
  private touches = 0;
  private last = -Infinity;
  private repaired = -Infinity;

  tap(now: number): Mood {
    if (now < this.repaired) return 'broken';
    if (now - this.last > CALM) this.touches = 0;
    this.last = now;
    this.touches++;
    if (this.touches < 3) {
      this.on = !this.on;
      return this.on ? 'on' : 'off';
    }
    this.on = true; // it comes back switched on
    if (this.touches < 5) return 'glitch';
    if (this.touches < 7) return 'crash';
    this.touches = 0;
    this.repaired = now + REPAIR;
    return 'smoke';
  }
}
