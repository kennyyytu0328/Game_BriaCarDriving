import { SampleBank, getSample } from './sampleBank';
import { createReverb } from './spaces';

export interface LoopVoice {
  gain: GainNode;
  filter: BiquadFilterNode;
  source: AudioBufferSourceNode;
}

interface OneShotOptions {
  gain: number;
  rate?: number;
  pan?: number;
  /** Send into the valley echo, 0..1. */
  echo?: number;
  time?: number;
}

/** Shared sound-effect bus with a mountain-valley echo. */
export class SfxMixer {
  public readonly input: GainNode;
  private readonly valley: ConvolverNode;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly bank: SampleBank,
    destination: AudioNode
  ) {
    this.input = ctx.createGain();
    this.input.connect(destination);
    this.valley = createReverb(ctx, {
      duration: 1.5,
      preDelay: 0.05,
      brightness: [3800, 700],
      echoes: [[0.12, 0.5], [0.27, 0.32], [0.46, 0.18]],
    });
    this.valley.connect(this.input);
  }

  public setLevel(level: number): void {
    this.input.gain.setTargetAtTime(level, this.ctx.currentTime, 0.04);
  }

  /** Starts a silent, endlessly looping sample whose gain and tone the caller drives. */
  public createLoop(name: string, filterType: BiquadFilterType, frequency: number): LoopVoice {
    const source = this.ctx.createBufferSource();
    source.buffer = getSample(this.bank, name);
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.input);
    source.start(0, Math.random() * source.buffer.duration);
    return { gain, filter, source };
  }

  public play(name: string, { gain, rate = 1, pan = 0, echo = 0, time = 0 }: OneShotOptions): void {
    const source = this.ctx.createBufferSource();
    source.buffer = getSample(this.bank, name);
    source.playbackRate.value = rate;
    const level = this.ctx.createGain();
    level.gain.value = gain;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = pan;
    source.connect(level);
    level.connect(panner);
    panner.connect(this.input);
    if (echo > 0) {
      const send = this.ctx.createGain();
      send.gain.value = echo;
      panner.connect(send);
      send.connect(this.valley);
    }
    source.start(time);
  }
}
