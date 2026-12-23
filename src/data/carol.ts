/** "Jingle Bells" (James Lord Pierpont, 1857, public domain): [note in hertz, length in beats]. */
const C = 523.25, D = 587.33, E = 659.25, F = 698.46, G = 783.99;
export const BEAT = 0.2; // seconds
export const carol: [note: number, beats: number][] = [
  [E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4],
  [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5], [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2],
];

/** When each note starts, in seconds. */
export const starts = carol.map((_, i) => carol.slice(0, i).reduce((sum, [, beats]) => sum + beats, 0) * BEAT);
export const CAROL_SECONDS = carol.reduce((sum, [, beats]) => sum + beats, 0) * BEAT;
