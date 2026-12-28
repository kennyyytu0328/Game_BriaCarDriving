/**
 * Small offline DSP toolkit used to pre-render the game's sounds into sample buffers.
 * Everything here is pure (no Web Audio objects) so it can run inside a Web Worker.
 */

export const SAMPLE_RATE = 44100;

/** One mono channel or a [left, right] pair. */
export type Channels = Float32Array[];

export type Rng = () => number;

/** Deterministic PRNG (mulberry32), returns 0..1. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function seconds(duration: number): number {
  return Math.round(duration * SAMPLE_RATE);
}

/** Exponential decay reaching -60 dB at `t60` seconds. */
export function decay(t: number, t60: number): number {
  return Math.exp((-6.9078 * t) / t60);
}

export type FilterType = 'lowpass' | 'highpass' | 'bandpass' | 'peak';

export interface FilterSpec {
  type: FilterType;
  freq: number;
  q: number;
  gainDb?: number;
}

function biquadCoefficients({ type, freq, q, gainDb = 0 }: FilterSpec): number[] {
  const w = (2 * Math.PI * Math.min(freq, SAMPLE_RATE * 0.48)) / SAMPLE_RATE;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);

  if (type === 'peak') {
    const amp = Math.pow(10, gainDb / 40);
    const a0 = 1 + alpha / amp;
    return [
      (1 + alpha * amp) / a0,
      (-2 * cos) / a0,
      (1 - alpha * amp) / a0,
      (-2 * cos) / a0,
      (1 - alpha / amp) / a0,
    ];
  }

  const a0 = 1 + alpha;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  if (type === 'lowpass') {
    const b = (1 - cos) / 2 / a0;
    return [b, 2 * b, b, a1, a2];
  }
  if (type === 'highpass') {
    const b = (1 + cos) / 2 / a0;
    return [b, -2 * b, b, a1, a2];
  }
  return [alpha / a0, 0, -alpha / a0, a1, a2];
}

/**
 * Returns a filtered copy. With `loop` the signal is run through twice and only the
 * second pass is kept, so the filter state is periodic and the loop point stays seamless.
 */
export function filter(input: Float32Array, spec: FilterSpec, loop = false): Float32Array {
  const [b0, b1, b2, a1, a2] = biquadCoefficients(spec);
  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let pass = loop ? 0 : 1; pass < 2; pass++) {
    for (let i = 0; i < input.length; i++) {
      const x = input[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      out[i] = y;
    }
  }
  return out;
}

export function filterChain(input: Float32Array, specs: FilterSpec[], loop = false): Float32Array {
  return specs.reduce((signal, spec) => filter(signal, spec, loop), input);
}

export function noise(length: number, rng: Rng): Float32Array {
  return new Float32Array(length).map(() => rng() * 2 - 1);
}

/** Sums weighted signals; the result is as long as the longest input. */
export function mix(...layers: Array<[Float32Array, number]>): Float32Array {
  const out = new Float32Array(Math.max(...layers.map(([signal]) => signal.length)));
  for (const [signal, gain] of layers) {
    for (let i = 0; i < signal.length; i++) out[i] += signal[i] * gain;
  }
  return out;
}

export function saturate(input: Float32Array, drive: number): Float32Array {
  const norm = 1 / Math.tanh(drive);
  return input.map((x) => Math.tanh(x * drive) * norm);
}

/** Generates a signal from a function of time in seconds. */
export function generate(length: number, fn: (t: number, i: number) => number): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = fn(i / SAMPLE_RATE, i);
  return out;
}

/** Scales all channels together so the loudest peak hits `peak`. */
export function normalize(channels: Channels, peak = 0.95): Channels {
  let max = 1e-9;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) max = Math.max(max, Math.abs(channel[i]));
  }
  return channels.map((channel) => channel.map((x) => (x * peak) / max));
}

/** Scales all channels together to a target RMS, so sustained loops match in loudness. */
export function normalizeRms(channels: Channels, rms: number): Channels {
  let sum = 0;
  let count = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) sum += channel[i] * channel[i];
    count += channel.length;
  }
  const scale = rms / Math.sqrt(sum / count + 1e-12);
  return channels.map((channel) => channel.map((x) => x * scale));
}

/** Short linear fade-out that removes the click at the end of a one-shot. */
export function fadeTail(input: Float32Array, duration = 0.01): Float32Array {
  const n = Math.min(input.length, seconds(duration));
  return input.map((x, i) => (i >= input.length - n ? (x * (input.length - 1 - i)) / n : x));
}

/** Band-limited sawtooth sample (polyBLEP). `phase` is 0..1, `inc` the phase step per sample. */
export function sawSample(phase: number, inc: number): number {
  let value = 2 * phase - 1;
  if (phase < inc) {
    const x = phase / inc;
    value -= x + x - x * x - 1;
  } else if (phase > 1 - inc) {
    const x = (phase - 1) / inc;
    value -= x * x + x + x + 1;
  }
  return value;
}
