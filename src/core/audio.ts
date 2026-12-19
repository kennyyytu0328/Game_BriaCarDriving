import { CarState, PHYSICS } from '../vehicle/carPhysics';
import { BgmSynth, BgmTrackId } from './bgm';

/**
 * Unified Web Audio API Sound Engine:
 * - Procedural Engine rev synth, drift tire screech, and exhaust backfire SFX
 * - Built-in dynamic Touge BGM synthesizer (Eurobeat / Synthwave / OFF)
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private sfxMuted = false;
  private started = false;

  public readonly bgm = new BgmSynth();

  public isMuted(): boolean {
    return this.sfxMuted;
  }

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master output limiter/gain
    const master = ctx.createGain();
    master.gain.value = 0.72;
    master.connect(ctx.destination);

    // Dedicated SFX bus (balanced cleanly against BGM)
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = this.sfxMuted ? 0 : 0.24;
    sfxBus.connect(master);
    this.sfxGain = sfxBus;

    // 1. Engine Synth (sawtooth + sub triangle -> lowpass filter)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 55;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 27.5;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 280;
    filter.Q.value = 3.2;

    const engGain = ctx.createGain();
    engGain.gain.value = 0.18;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(engGain);
    engGain.connect(sfxBus);

    osc1.start();
    osc2.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineFilter = filter;
    this.engineGain = engGain;

    // 2. Shared White Noise Buffer for tire screech, backfires & BGM drums
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    // Tire screech chain
    const screechSource = ctx.createBufferSource();
    screechSource.buffer = buffer;
    screechSource.loop = true;

    const screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1450;
    screechFilter.Q.value = 5.5;

    const screechGain = ctx.createGain();
    screechGain.gain.value = 0;

    screechSource.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(sfxBus);
    screechSource.start();

    this.screechFilter = screechFilter;
    this.screechGain = screechGain;

    // 3. Initialize procedural Touge BGM synthesizer on master bus
    this.bgm.init(ctx, master, buffer);

    this.started = true;
  }

  public setMuted(mute: boolean): void {
    this.sfxMuted = mute;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(mute ? 0 : 0.24, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.sfxMuted);
    return this.sfxMuted;
  }

  public cycleBgmTrack(): BgmTrackId {
    this.unlock();
    return this.bgm.cycleTrack();
  }

  public update(state: CarState): void {
    if (!this.started || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Engine pitch & tone from RPM
    const baseFreq = 46 + state.rpm * 158 + state.gear * 6;
    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
    this.engineFilter?.frequency.setTargetAtTime(220 + state.rpm * 1250, now, 0.05);
    this.engineGain?.gain.setTargetAtTime(0.15 + state.rpm * 0.20, now, 0.06);

    // Tire screech modulation
    const targetScreech = state.isDrifting ? state.driftIntensity * 0.28 : 0;
    this.screechGain?.gain.setTargetAtTime(targetScreech, now, 0.05);
    if (state.isDrifting) {
      const pitchMod = 1250 + state.driftIntensity * 520 + Math.min(state.speedAbs * 10, 300);
      this.screechFilter?.frequency.setTargetAtTime(pitchMod, now, 0.05);
    }

    // Exhaust backfire pop
    if (state.backfireTriggered && !this.sfxMuted) {
      this.playBackfire();
    }

    // Feed driving energy into BGM filter & dynamic groove
    const speedNorm = Math.min(1, state.speedAbs / PHYSICS.MAX_SPEED);
    this.bgm.setDrivingEnergy(speedNorm, state.isDrifting);
  }

  private playBackfire(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    src.start(now);
    src.stop(now + 0.16);
  }
}
