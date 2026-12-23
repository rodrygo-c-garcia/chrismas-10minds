import { carol, starts } from '../data/carol';
import highBark from '../assets/sounds/bark-high.mp3?url';
import lowBark from '../assets/sounds/bark-low.mp3?url';
import type { DogName } from '../scene/dogs';

const BARKS: Record<DogName, string> = { black: highBark, dalmatian: lowBark };
const MUTED_KEY = 'navidad-10minds:muted';

/** Recorded barks and bells made in the browser. They only play after a touch. */
export class Sound {
  muted = read(MUTED_KEY) === '1';
  private context: AudioContext | undefined;
  private files: Partial<Record<DogName, Promise<ArrayBuffer>>> = {};
  private barks: Partial<Record<DogName, Promise<AudioBuffer>>> = {};
  private barking: Partial<Record<DogName, AudioBufferSourceNode>> = {};

  toggle() {
    this.muted = !this.muted;
    write(MUTED_KEY, this.muted ? '1' : '0');
    return this.muted;
  }

  /** Downloads the recordings, so the first bark answers at once. */
  preload() {
    for (const dog of ['black', 'dalmatian'] as const) {
      const file = (this.files[dog] ??= download(BARKS[dog]));
      file.catch(() => {}); // a failed download is handled when she barks
    }
  }

  /** Two real barks, timed with the two hops of the dog. */
  async bark(dog: DogName) {
    const audio = this.start();
    if (!audio) return;
    try {
      this.preload();
      const recording = (this.barks[dog] ??= audio.decodeAudioData(await this.files[dog]!));
      const buffer = await recording;
      this.barking[dog]?.stop();
      // A slightly different pitch each time, so repeated barks do not sound copied.
      const bark = new AudioBufferSourceNode(audio, { buffer, playbackRate: 0.96 + Math.random() * 0.08 });
      bark.connect(new GainNode(audio, { gain: 0.8 })).connect(audio.destination);
      bark.start();
      this.barking[dog] = bark;
    } catch {
      // Without the recording the dog still hops and shows its bubble. The next touch tries again.
      delete this.files[dog];
      delete this.barks[dog];
    }
  }

  /** Soft bells. Notes are frequencies in hertz, gap is the time between them or when each one starts. */
  private bells(notes: number[], gap: number | number[]) {
    const audio = this.start();
    if (!audio) return;
    notes.forEach((note, i) => {
      const at = audio.currentTime + 0.02 + (typeof gap === 'number' ? i * gap : gap[i]!);
      for (const [ratio, level] of [[1, 0.13], [2.76, 0.035]] as const) {
        const tone = new OscillatorNode(audio, { type: 'sine', frequency: note * ratio });
        const volume = new GainNode(audio, { gain: 0 });
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(level, at + 0.008);
        volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
        tone.connect(volume).connect(audio.destination);
        tone.start(at);
        tone.stop(at + 0.95);
      }
    });
  }

  sphere() { this.bells([1318.5, 1760], 0.07); }
  gift() { this.bells([783.99, 987.77, 1174.66, 1567.98], 0.08); }
  hang() { this.bells([1046.5, 1568], 0.1); }
  /** A scale that climbs with the lights. */
  lightUp() { this.bells([392, 440, 493.88, 587.33, 659.25, 783.99, 880, 987.77, 1174.66, 1567.98], 0.36); }

  carol() { this.bells(carol.map(([note]) => note), starts); }

  /** Filtered noise that slides from one tone to another: a click, a whoosh or a puff. */
  private air(from: number, to: number, seconds: number, level: number) {
    const audio = this.start();
    if (!audio) return;
    const at = audio.currentTime + 0.01;
    const noise = new AudioBuffer({ length: Math.ceil(audio.sampleRate * seconds), sampleRate: audio.sampleRate });
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const filter = new BiquadFilterNode(audio, { type: 'bandpass', frequency: from, Q: 0.9 });
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    const volume = new GainNode(audio, { gain: 0 });
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(level, at + seconds * 0.15);
    volume.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    const source = new AudioBufferSourceNode(audio, { buffer: noise });
    source.connect(filter).connect(volume).connect(audio.destination);
    source.start(at);
  }

  click() { this.air(2600, 1800, 0.04, 0.5); }
  chair() { this.air(500, 260, 0.9, 0.22); }
  glitch() { this.air(3200, 600, 0.22, 0.3); }
  crash() { this.bells([392, 311.13, 233.08], 0.14); }
  puff() { this.air(700, 90, 1.1, 0.9); }

  private start() {
    if (this.muted) return;
    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }
}

async function download(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.arrayBuffer();
}

/** Storage can be blocked, for example in private windows; the page works without it. */
export function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* not saved */ }
}
