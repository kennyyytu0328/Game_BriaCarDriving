import { SampleBank } from './audio/sampleBank';
import { createReverb } from './audio/spaces';
import { SongDeck } from './music/songDeck';
import { SONGS, SongId } from './music/songs';

export type BgmTrackId = SongId | 'off';

const BGM_LEVEL = 0.36;
const TRACK_ORDER: BgmTrackId[] = ['eurobeat', 'synthwave', 'coastal', 'off'];
const TICK_MS = 25;
const LOOKAHEAD_SECONDS = 0.16;
const CROSSFADE_SECONDS = 0.8;

/**
 * Background music player. Songs are fully arranged (see `music/songs.ts`) and played
 * live from pre-rendered instrument samples, so the mix can react to how you drive.
 */
export class BgmPlayer {
  private ctx: BaseAudioContext | null = null;
  private bank: SampleBank | null = null;
  private energyFilter: BiquadFilterNode | null = null;
  private reverb: ConvolverNode | null = null;
  private deck: SongDeck | null = null;

  private trackId: BgmTrackId = 'eurobeat';
  private timerId: number | null = null;
  private energy = 0.35; // 0..1 driven by speed & drift

  public getTrackId(): BgmTrackId {
    return this.trackId;
  }

  public getTrackLabel(): string {
    return this.trackId === 'off' ? 'OFF' : SONGS[this.trackId].label;
  }

  public init(ctx: BaseAudioContext, destination: AudioNode, bank: SampleBank): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.bank = bank;

    const level = ctx.createGain();
    level.gain.value = BGM_LEVEL;
    level.connect(destination);

    this.energyFilter = ctx.createBiquadFilter();
    this.energyFilter.type = 'lowpass';
    this.energyFilter.frequency.value = 12000;
    this.energyFilter.Q.value = 0.5;
    this.energyFilter.connect(level);

    this.reverb = createReverb(ctx, { duration: 1.9, preDelay: 0.018, brightness: [9000, 1800] });
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.9;
    this.reverb.connect(reverbReturn);
    reverbReturn.connect(this.energyFilter);

    this.startDeck();
  }

  public cycleTrack(): BgmTrackId {
    const next = TRACK_ORDER[(TRACK_ORDER.indexOf(this.trackId) + 1) % TRACK_ORDER.length];
    this.setTrack(next);
    return this.trackId;
  }

  public setTrack(id: BgmTrackId): void {
    if (id === this.trackId) return;
    this.trackId = id;
    this.startDeck();
  }

  /** Opens up the mix with speed and pushes it further while drifting. */
  public setDrivingEnergy(speedNorm: number, isDrifting: boolean): void {
    const target = Math.min(1, 0.25 + speedNorm * 0.55 + (isDrifting ? 0.25 : 0));
    this.energy += (target - this.energy) * 0.08;
    if (this.ctx && this.energyFilter) {
      const cutoff = 8000 + this.energy * 12000;
      this.energyFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.12);
    }
  }

  /** Queues notes up to the given context time. */
  public scheduleUntil(time: number): void {
    this.deck?.scheduleUntil(time, this.energy);
  }

  private startDeck(): void {
    this.deck?.stop(CROSSFADE_SECONDS);
    this.deck = null;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (!this.ctx || !this.bank || !this.energyFilter || !this.reverb || this.trackId === 'off') return;

    this.deck = new SongDeck(
      this.ctx,
      this.bank,
      SONGS[this.trackId],
      this.energyFilter,
      this.reverb,
      this.ctx.currentTime + 0.08
    );
    this.timerId = window.setInterval(() => {
      if (this.ctx?.state === 'running') this.scheduleUntil(this.ctx.currentTime + LOOKAHEAD_SECONDS);
    }, TICK_MS);
  }
}
