import { SampleBank, getSample } from './sampleBank';
import { ENGINE_SPECS, EngineId, engineSampleName } from './vehicleSamples';

interface EngineLayer {
  rpm: number;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

const RESPONSE_SECONDS = 0.045;

/** Continuously running engine: crossfades between RPM loops and opens up under throttle. */
export class EngineVoice {
  private readonly tone: BiquadFilterNode;
  private readonly level: GainNode;
  private layers: EngineLayer[] = [];
  private engine: EngineId | null = null;
  private load = 0;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly bank: SampleBank,
    destination: AudioNode
  ) {
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.9;
    this.level = ctx.createGain();
    this.level.gain.value = 0;
    this.tone.connect(this.level);
    this.level.connect(destination);
  }

  /** @param rpmNorm 0 (idle) .. 1 (redline) */
  public update(dt: number, engine: EngineId, rpmNorm: number, throttle: number): void {
    if (engine !== this.engine) this.setEngine(engine);
    const now = this.ctx.currentTime;
    this.load += (throttle - this.load) * Math.min(1, dt * 9);

    const { rpms } = ENGINE_SPECS[engine];
    const idle = rpms[0];
    const redline = rpms[rpms.length - 1];
    // Combustion is never perfectly steady; more so near idle
    const flutter = 1 + (Math.random() - 0.5) * 0.012 * (1.4 - rpmNorm);
    const rpm = (idle + (redline - idle) * rpmNorm) * flutter;

    this.layers.forEach((layer, index) => {
      layer.source.playbackRate.setTargetAtTime(rpm / layer.rpm, now, RESPONSE_SECONDS);
      const weight = this.layerWeight(rpm, index);
      layer.gain.gain.setTargetAtTime(Math.sin((weight * Math.PI) / 2), now, RESPONSE_SECONDS);
    });
    const cutoff = 650 + rpmNorm * 1900 + this.load * (900 + rpmNorm * 4200);
    this.tone.frequency.setTargetAtTime(cutoff, now, 0.05);
    this.level.gain.setTargetAtTime(0.27 + rpmNorm * 0.13 + this.load * 0.22, now, 0.06);
  }

  public silence(): void {
    this.level.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    if (this.engine) {
      this.releaseLayers();
      this.engine = null;
    }
  }

  private layerWeight(rpm: number, index: number): number {
    const center = this.layers[index].rpm;
    const neighbour = rpm < center ? this.layers[index - 1] : this.layers[index + 1];
    if (!neighbour) return 1;
    return Math.max(0, 1 - Math.abs(rpm - center) / Math.abs(neighbour.rpm - center));
  }

  private setEngine(engine: EngineId): void {
    this.releaseLayers();
    this.engine = engine;
    this.layers = ENGINE_SPECS[engine].rpms.map((rpm) => {
      const source = this.ctx.createBufferSource();
      source.buffer = getSample(this.bank, engineSampleName(engine, rpm));
      source.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(this.tone);
      source.start();
      return { rpm, source, gain };
    });
  }

  private releaseLayers(): void {
    const now = this.ctx.currentTime;
    for (const layer of this.layers) {
      layer.gain.gain.setTargetAtTime(0, now, 0.04);
      layer.source.stop(now + 0.3);
    }
    this.layers = [];
  }
}
