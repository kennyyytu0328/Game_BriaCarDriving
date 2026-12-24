import { RouteId } from '../track/routeConfig';
import { CarState, PHYSICS } from '../vehicle/carPhysics';
import { BgmSynth, BgmTrackId } from './bgm';

/**
 * Unified Web Audio API Sound Engine:
 * - Foxtron Bria mode: Procedural Engine rev synth, drift tire screech, and exhaust backfire SFX
 * - GIANT Road Bike mode: Loud, crisp high-engagement carbon-wheel freehub ratchet ("搭搭搭搭" angry-bee buzz
 *   when coasting), mechanical drivetrain chain tick while pedaling, derailleur gear-shift click, and aero wind rush!
 * - Built-in dynamic Touge BGM synthesizer (Eurobeat / Synthwave / OFF)
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private bikeHubGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private oceanFilter: BiquadFilterNode | null = null;
  private oceanGain: GainNode | null = null;
  private oceanWavePhase = 0;
  private isCoastalRoute = false;

  private noiseBuffer: AudioBuffer | null = null;
  private sfxMuted = false;
  private started = false;

  private freehubTimer = 0;
  private chainTickTimer = 0;
  private prevBikeGear = 1;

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

    const master = ctx.createGain();
    master.gain.value = 0.72;
    master.connect(ctx.destination);

    const sfxBus = ctx.createGain();
    sfxBus.gain.value = this.sfxMuted ? 0 : 0.24;
    sfxBus.connect(master);
    this.sfxGain = sfxBus;

    // Dedicated high-clarity mechanical bike hub & drivetrain bus (cuts cleanly above BGM!)
    const hubBus = ctx.createGain();
    hubBus.gain.value = this.sfxMuted ? 0 : 0.78;
    hubBus.connect(master);
    this.bikeHubGain = hubBus;

    // 1. Car Engine Synth (sawtooth + sub triangle -> lowpass filter)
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

    // 2. Shared White Noise Buffer for tire screech, wind rush, freehub clicks, backfires & BGM drums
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

    // Cycling aero wind rush chain
    const windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 1.1;

    const windGain = ctx.createGain();
    windGain.gain.value = 0;

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(sfxBus);
    windSource.start();

    this.windFilter = windFilter;
    this.windGain = windGain;

    // Coastal ocean wave surf ambience chain (gentle rolling lowpass filtered surf)
    const oceanSource = ctx.createBufferSource();
    oceanSource.buffer = buffer;
    oceanSource.loop = true;

    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 340;
    oceanFilter.Q.value = 0.85;

    const oceanGain = ctx.createGain();
    oceanGain.gain.value = 0;

    oceanSource.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(sfxBus);
    oceanSource.start();

    this.oceanFilter = oceanFilter;
    this.oceanGain = oceanGain;

    // 3. Initialize procedural Touge BGM synthesizer on master bus
    this.bgm.init(ctx, master, buffer);

    this.started = true;
  }

  public setMuted(mute: boolean): void {
    this.sfxMuted = mute;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.sfxGain?.gain.setTargetAtTime(mute ? 0 : 0.24, now, 0.04);
      this.bikeHubGain?.gain.setTargetAtTime(mute ? 0 : 0.78, now, 0.04);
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

  public setRouteMode(routeId: RouteId): void {
    this.isCoastalRoute = routeId === 'coastal';
    if (!this.isCoastalRoute && this.ctx && this.oceanGain) {
      this.oceanGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    }
    // Automatically pair thematic BGM per route (unless muted/off)
    if (this.bgm.getTrackId() !== 'off') {
      if (routeId === 'coastal') {
        this.bgm.setTrack('coastal');
      } else if (routeId === 'oldstreet') {
        this.bgm.setTrack('synthwave');
      } else {
        this.bgm.setTrack('eurobeat');
      }
    }
  }

  public update(dt: number, state: CarState): void {
    if (!this.started || !this.ctx) return;
    const now = this.ctx.currentTime;
    const isBike = state.vehicleType === 'bike';

    // Gentle rolling coastal ocean surf ambience on the coastal route
    if (this.oceanGain && this.oceanFilter) {
      if (this.isCoastalRoute) {
        this.oceanWavePhase += dt * 0.78; // ~8 second wave cycle
        const swell = 0.5 + 0.5 * Math.sin(this.oceanWavePhase);
        const swell2 = 0.5 + 0.5 * Math.sin(this.oceanWavePhase * 1.63 + 1.1);
        const waveEnv = 0.14 + swell * 0.18 + swell2 * 0.08;
        this.oceanGain.gain.setTargetAtTime(waveEnv, now, 0.15);
        this.oceanFilter.frequency.setTargetAtTime(240 + swell * 460 + swell2 * 180, now, 0.15);
      } else {
        this.oceanGain.gain.setTargetAtTime(0, now, 0.2);
      }
    }

    if (isBike) {
      // Silence car engine rumble cleanly on road bike
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);

      const speedNorm = Math.min(1, state.speedAbs / PHYSICS.BIKE_MAX_SPEED);
      this.windGain?.gain.setTargetAtTime(speedNorm * 0.34, now, 0.08);
      this.windFilter?.frequency.setTargetAtTime(340 + speedNorm * 950, now, 0.08);

      if (!this.sfxMuted) {
        // 1. LOUD Iconic High-Engagement Carbon Freehub Ratchet ("搭搭搭搭 / 棘輪花鼓聲") when coasting!
        if (!state.isPedaling && state.speedAbs > 1.5) {
          const clicksPerSec = 18 + speedNorm * 38; // 18 -> 56 Hz DT-Swiss style angry-bee buzz!
          this.freehubTimer += dt;
          const interval = 1 / clicksPerSec;
          if (this.freehubTimer >= interval) {
            this.freehubTimer = this.freehubTimer % interval;
            this.playFreehubRatchetClick(speedNorm);
          }
          this.chainTickTimer = 0;
        } else if (state.isPedaling && state.speedAbs > 0.6) {
          // 2. Crisp mechanical chain & cassette gear engagement whir while actively pedaling!
          const ticksPerSec = 10 + speedNorm * 16;
          this.chainTickTimer += dt;
          const interval = 1 / ticksPerSec;
          if (this.chainTickTimer >= interval) {
            this.chainTickTimer = this.chainTickTimer % interval;
            this.playChainGearTick(speedNorm);
          }
          this.freehubTimer = 0;
        } else {
          this.freehubTimer = 0;
          this.chainTickTimer = 0;
        }

        // 3. Crisp mechanical derailleur shift "喀嗒" click when changing cassette gears!
        if (state.gear !== this.prevBikeGear && state.gear >= 1 && state.speedAbs > 2) {
          this.playDerailleurShift();
        }
      }
      this.prevBikeGear = state.gear;

      // Slim rear-tire skid hiss when locking rear brake
      const targetSkid = state.isDrifting ? state.driftIntensity * 0.22 : 0;
      this.screechGain?.gain.setTargetAtTime(targetSkid, now, 0.05);
      if (state.isDrifting) {
        this.screechFilter?.frequency.setTargetAtTime(1950 + state.driftIntensity * 620, now, 0.05);
      }

      this.bgm.setDrivingEnergy(speedNorm, state.isDrifting);
      return;
    }

    // Foxtron Bria / MG HS / Yamaha 155cc Sport Scooter engine audio
    const isScooter = state.vehicleType === 'scooter';
    const isMgHs = state.vehicleType === 'mghs';

    if (isScooter) {
      // Punchy 155cc single-cylinder CVT scooter thrum + high-speed wind rush
      const speedNorm = Math.min(1, state.speedAbs / PHYSICS.SCOOTER_MAX_SPEED);
      const scooterFreq = 68 + state.rpm * 148;
      this.engineOsc1?.frequency.setTargetAtTime(scooterFreq, now, 0.04);
      this.engineOsc2?.frequency.setTargetAtTime(scooterFreq * 0.5, now, 0.04);
      this.engineFilter?.frequency.setTargetAtTime(360 + state.rpm * 1550, now, 0.05);
      this.engineGain?.gain.setTargetAtTime(0.14 + state.rpm * 0.22, now, 0.06);
      this.windGain?.gain.setTargetAtTime(speedNorm * 0.24, now, 0.08);
      this.windFilter?.frequency.setTargetAtTime(380 + speedNorm * 820, now, 0.08);
    } else {
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      const baseFreq = (isMgHs ? 40 : 46) + state.rpm * (isMgHs ? 142 : 158) + state.gear * 6;
      this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
      this.engineFilter?.frequency.setTargetAtTime(220 + state.rpm * (isMgHs ? 1150 : 1250), now, 0.05);
      this.engineGain?.gain.setTargetAtTime(0.15 + state.rpm * 0.2, now, 0.06);
    }

    const targetScreech = state.isDrifting ? state.driftIntensity * 0.28 : 0;
    this.screechGain?.gain.setTargetAtTime(targetScreech, now, 0.05);
    if (state.isDrifting) {
      const pitchMod = 1250 + state.driftIntensity * 520 + Math.min(state.speedAbs * 10, 300);
      this.screechFilter?.frequency.setTargetAtTime(pitchMod, now, 0.05);
    }

    if (state.backfireTriggered && !this.sfxMuted) {
      this.playBackfire();
    }

    const maxSpd = isScooter
      ? PHYSICS.SCOOTER_MAX_SPEED
      : isMgHs
        ? PHYSICS.MGHS_MAX_SPEED
        : PHYSICS.MAX_SPEED;
    const speedNorm = Math.min(1, state.speedAbs / maxSpd);
    this.bgm.setDrivingEnergy(speedNorm, state.isDrifting);
  }

  /**
   * Loud, razor-sharp metallic carbon-wheel freehub pawl click (high-engagement road hub).
   */
  private playFreehubRatchetClick(speedNorm: number): void {
    if (!this.ctx || !this.bikeHubGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Layer A: Crisp resonant metallic pawl ping (3.6 kHz -> 1.4 kHz)
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(3400 + speedNorm * 950, now);
    osc.frequency.exponentialRampToValueAtTime(1250, now + 0.011);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3800 + speedNorm * 800, now);
    bp.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.46 + speedNorm * 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.013);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.bikeHubGain);
    osc.start(now);
    osc.stop(now + 0.015);

    // Layer B: Sharp carbon-rim acoustic transient snap
    const snap = this.ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(5200, now);
    hp.Q.value = 2.5;

    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.32, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.008);

    snap.connect(hp);
    hp.connect(sGain);
    sGain.connect(this.bikeHubGain);
    snap.start(now);
    snap.stop(now + 0.01);
  }

  /**
   * Audible mechanical road-bike chain & cassette gear roller whir while pedaling.
   */
  private playChainGearTick(speedNorm: number): void {
    if (!this.ctx || !this.bikeHubGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600 + speedNorm * 900, now);
    filter.Q.value = 4.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.20 + speedNorm * 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bikeHubGain);
    src.start(now);
    src.stop(now + 0.016);
  }

  /**
   * Crisp mechanical road derailleur gear-shift click ("喀嗒") when changing cassette cogs.
   */
  private playDerailleurShift(): void {
    if (!this.ctx || !this.bikeHubGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.032);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.bikeHubGain);
    osc.start(now);
    osc.stop(now + 0.038);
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
