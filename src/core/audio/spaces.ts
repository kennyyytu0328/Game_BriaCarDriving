import { createRng, decay } from './dsp';

interface ReverbOptions {
  duration: number;
  preDelay: number;
  /** Damping cutoff at the start and end of the tail, in Hz. */
  brightness: [number, number];
  /** Discrete echoes [seconds, level], e.g. a rock face across the valley. */
  echoes?: Array<[number, number]>;
}

/** Convolution reverb with a generated stereo impulse response whose tail darkens over time. */
export function createReverb(ctx: BaseAudioContext, options: ReverbOptions): ConvolverNode {
  const { sampleRate } = ctx;
  const length = Math.round((options.duration + options.preDelay) * sampleRate);
  const impulse = ctx.createBuffer(2, length, sampleRate);
  const start = Math.round(options.preDelay * sampleRate);
  const [bright, dark] = options.brightness;

  for (let side = 0; side < 2; side++) {
    const data = impulse.getChannelData(side);
    const rng = createRng(700 + side);
    let low = 0;
    for (let i = start; i < length; i++) {
      const t = (i - start) / sampleRate;
      const cutoff = bright * Math.pow(dark / bright, t / options.duration);
      const k = 1 - Math.exp((-2 * Math.PI * cutoff) / sampleRate);
      low += k * (rng() * 2 - 1 - low);
      data[i] = low * decay(t, options.duration);
    }
    for (const [time, level] of options.echoes ?? []) {
      const at = Math.round((time + side * 0.009) * sampleRate);
      const width = Math.round(0.006 * sampleRate);
      for (let i = 0; i < width && at + i < length; i++) {
        data[at + i] += (rng() * 2 - 1) * level * (1 - i / width);
      }
    }
  }

  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  return convolver;
}

/** Tempo-synced ping-pong delay. Returns the node to send into. */
export function createPingPong(
  ctx: BaseAudioContext,
  output: AudioNode,
  time: number,
  feedback: number
): GainNode {
  const input = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = 'bandpass';
  tone.frequency.value = 1700;
  tone.Q.value = 0.4;
  const left = ctx.createDelay(2);
  const right = ctx.createDelay(2);
  left.delayTime.value = time;
  right.delayTime.value = time;
  const repeat = ctx.createGain();
  repeat.gain.value = feedback;
  const merger = ctx.createChannelMerger(2);

  input.channelCount = 1;
  input.channelCountMode = 'explicit';
  input.connect(tone);
  tone.connect(left);
  left.connect(right);
  right.connect(repeat);
  repeat.connect(left);
  left.connect(merger, 0, 0);
  right.connect(merger, 0, 1);
  merger.connect(output);
  return input;
}
