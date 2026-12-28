import { RouteId } from '../track/routeConfig';
import { CarState } from '../vehicle/carPhysics';
import { createSampleBank, loadSamples } from './audio/sampleBank';
import { LoopVoice, SfxMixer } from './audio/sfxMixer';
import { VehicleSounds, speedRatio } from './audio/vehicleSounds';
import { RenderedSamples } from './audio/renderSamples';
import { BgmPlayer, BgmTrackId } from './bgm';

const MASTER_LEVEL = 0.8;
const SFX_LEVEL = 0.5;

const ROUTE_BGM: Partial<Record<RouteId, BgmTrackId>> = {
  coastal: 'coastal',
  oldstreet: 'synthwave',
};

/**
 * Game audio: background music plus vehicle and ambience sound effects.
 * All sounds are synthesised at start-up (see `audio/renderSamples.ts`), no audio files are shipped.
 */
export class AudioEngine {
  public readonly bgm = new BgmPlayer();

  /** Dropped once copied into audio buffers, so the raw samples can be freed. */
  private samples: Promise<RenderedSamples> | null = loadSamples();
  private ctx: AudioContext | null = null;
  private mixer: SfxMixer | null = null;
  private vehicle: VehicleSounds | null = null;
  private surf: LoopVoice | null = null;

  private sfxMuted = false;
  private isCoastalRoute = false;
  private wavePhase = 0;

  public isMuted(): boolean {
    return this.sfxMuted;
  }

  /** Must be called from a user gesture; sound starts once the samples are ready. */
  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;
    // Resume inside the gesture: the nodes are only created later, which older Safari may not accept
    void ctx.resume();
    const pending = this.samples;
    this.samples = null;
    pending
      ?.then((samples) => this.build(ctx, samples))
      .catch((error: unknown) => console.error('Audio is unavailable:', error));
  }

  /** Builds the whole mix on any audio context (also usable for offline rendering). */
  public build(ctx: BaseAudioContext, samples: RenderedSamples): void {
    const bank = createSampleBank(ctx, samples);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 4;
    limiter.ratio.value = 14;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.14;
    const master = ctx.createGain();
    master.gain.value = MASTER_LEVEL;
    master.connect(limiter);
    limiter.connect(ctx.destination);

    this.mixer = new SfxMixer(ctx, bank, master);
    this.mixer.input.gain.value = this.sfxMuted ? 0 : SFX_LEVEL;
    this.vehicle = new VehicleSounds(ctx, bank, this.mixer);
    this.surf = this.mixer.createLoop('air', 'lowpass', 340);
    this.bgm.init(ctx, master, bank);
  }

  public setMuted(mute: boolean): void {
    this.sfxMuted = mute;
    this.mixer?.setLevel(mute ? 0 : SFX_LEVEL);
  }

  public toggleMute(): boolean {
    this.setMuted(!this.sfxMuted);
    return this.sfxMuted;
  }

  public cycleBgmTrack(): BgmTrackId {
    this.unlock();
    return this.bgm.cycleTrack();
  }

  public setRouteMode(routeId: RouteId): void {
    this.isCoastalRoute = routeId === 'coastal';
    // Pair each route with its own music, unless the player turned the music off
    if (this.bgm.getTrackId() !== 'off') {
      this.bgm.setTrack(ROUTE_BGM[routeId] ?? 'eurobeat');
    }
  }

  public update(dt: number, state: CarState, throttle: number): void {
    if (!this.vehicle || !this.surf) return;
    this.vehicle.update(dt, state, throttle);
    this.updateSurf(dt, this.surf);
    this.bgm.setDrivingEnergy(speedRatio(state), state.isDrifting);
  }

  /** Two overlapping swells so the waves never repeat exactly. */
  private updateSurf(dt: number, surf: LoopVoice): void {
    const now = surf.gain.context.currentTime;
    if (!this.isCoastalRoute) {
      surf.gain.gain.setTargetAtTime(0, now, 0.2);
      return;
    }
    this.wavePhase += dt * 0.78; // ~8 second wave cycle
    const swell = 0.5 + 0.5 * Math.sin(this.wavePhase);
    const crossSwell = 0.5 + 0.5 * Math.sin(this.wavePhase * 1.63 + 1.1);
    surf.gain.gain.setTargetAtTime(0.18 + swell * swell * 0.4 + crossSwell * 0.12, now, 0.15);
    surf.filter.frequency.setTargetAtTime(300 + swell * swell * 2600 + crossSwell * 400, now, 0.15);
  }
}
