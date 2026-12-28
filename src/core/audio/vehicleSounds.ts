import { CarState, PHYSICS } from '../../vehicle/carPhysics';
import { EngineVoice } from './engineVoice';
import { SampleBank } from './sampleBank';
import { LoopVoice, SfxMixer } from './sfxMixer';
import { BACKFIRE_VARIANTS, CLICK_VARIANTS } from './vehicleSamples';

const MAX_SPEED: Record<CarState['vehicleType'], number> = {
  bria: PHYSICS.MAX_SPEED,
  mghs: PHYSICS.MGHS_MAX_SPEED,
  scooter: PHYSICS.SCOOTER_MAX_SPEED,
  bike: PHYSICS.BIKE_MAX_SPEED,
};
/** Physics reports about this much RPM when standing still. */
const IDLE_RPM = 0.14;
/** Mechanical bike clicks are queued slightly ahead so their rhythm ignores frame timing. */
const CLICK_LOOKAHEAD = 0.05;
const COLLISION_COOLDOWN = 0.18;

function randomVariant(name: string, count: number): string {
  return `${name}:${Math.floor(Math.random() * count)}`;
}

export function speedRatio(state: CarState): number {
  return Math.min(1, state.speedAbs / MAX_SPEED[state.vehicleType]);
}

/** Translates vehicle state into engine, tyre, wind and mechanical sounds. */
export class VehicleSounds {
  private readonly engine: EngineVoice;
  private readonly squeal: LoopVoice;
  private readonly scrub: LoopVoice;
  private readonly road: LoopVoice;
  private readonly wind: LoopVoice;

  private boost = 0;
  private nextClickTime = 0;
  private previousBikeGear = 1;
  private lastCollisionTime = -1;

  constructor(
    private readonly ctx: BaseAudioContext,
    bank: SampleBank,
    private readonly mixer: SfxMixer
  ) {
    this.engine = new EngineVoice(ctx, bank, mixer.input);
    this.squeal = mixer.createLoop('tireSqueal', 'lowpass', 3500);
    this.scrub = mixer.createLoop('tireScrub', 'lowpass', 2500);
    this.road = mixer.createLoop('road', 'lowpass', 200);
    this.wind = mixer.createLoop('air', 'bandpass', 420);
    this.wind.filter.Q.value = 0.6;
  }

  public update(dt: number, state: CarState, throttle: number): void {
    const speed = speedRatio(state);
    if (state.vehicleType === 'bike') {
      this.engine.silence();
      this.boost = 0;
      this.updateBike(state, speed);
    } else {
      const rpm = Math.min(1, Math.max(0, (state.rpm - IDLE_RPM) / (1 - IDLE_RPM)));
      this.engine.update(dt, state.vehicleType, rpm, throttle);
      if (state.vehicleType === 'scooter') this.boost = 0;
      else this.updateTurbo(dt, rpm, throttle, state.vehicleType === 'mghs');
      if (state.backfireTriggered) {
        this.mixer.play(randomVariant('backfire', BACKFIRE_VARIANTS), {
          gain: 0.75,
          rate: (state.vehicleType === 'scooter' ? 1.35 : 0.95) + Math.random() * 0.12,
          echo: 0.35,
        });
      }
    }
    this.updateTires(state, speed);
    this.updateAir(state, speed);
    this.updateCollision(state);
  }

  private updateTurbo(dt: number, rpm: number, throttle: number, isTurboCar: boolean): void {
    const wasBoosted = this.boost > 0.45;
    const target = throttle * Math.min(1, rpm * 1.6);
    this.boost += (target - this.boost) * Math.min(1, dt * (target > this.boost ? 1.8 : 12));
    if (wasBoosted && throttle < 0.1) {
      this.mixer.play('blowOff', { gain: isTurboCar ? 0.4 : 0.22, rate: 0.94 + Math.random() * 0.12, echo: 0.15 });
      this.boost = 0;
    }
  }

  private updateTires(state: CarState, speed: number): void {
    const now = this.ctx.currentTime;
    const slide = state.isDrifting ? state.driftIntensity : 0;
    const isBike = state.vehicleType === 'bike';
    this.squeal.gain.gain.setTargetAtTime(slide * (isBike ? 0.16 : 0.42), now, slide > 0 ? 0.05 : 0.12);
    this.scrub.gain.gain.setTargetAtTime(slide * (isBike ? 0.4 : 0.7), now, 0.06);
    // Heavier slides load the tyre and lower the note; speed raises it
    const pitch = (isBike ? 1.3 : 0.92) + speed * 0.28 - slide * 0.12;
    this.squeal.source.playbackRate.setTargetAtTime(pitch, now, 0.09);
    this.squeal.filter.frequency.setTargetAtTime(2200 + slide * 2600, now, 0.06);
  }

  private updateAir(state: CarState, speed: number): void {
    const now = this.ctx.currentTime;
    const exposed = state.vehicleType === 'bike' || state.vehicleType === 'scooter';
    const airflow = speed * speed;
    this.wind.gain.gain.setTargetAtTime(airflow * (exposed ? 1.5 : 0.7), now, 0.1);
    this.wind.filter.frequency.setTargetAtTime(320 + speed * 900, now, 0.1);
    this.road.gain.gain.setTargetAtTime(speed * (exposed ? 0.25 : 0.7), now, 0.1);
    this.road.filter.frequency.setTargetAtTime(110 + speed * 260, now, 0.1);
  }

  private updateCollision(state: CarState): void {
    const now = this.ctx.currentTime;
    if (state.collisionImpact < 0.08 || now - this.lastCollisionTime < COLLISION_COOLDOWN) return;
    this.lastCollisionTime = now;
    this.mixer.play('collision', {
      gain: 0.25 + state.collisionImpact * 0.75,
      rate: 1.12 - state.collisionImpact * 0.22 + Math.random() * 0.08,
      pan: Math.max(-0.6, Math.min(0.6, state.lateralOffset * 0.15)),
      echo: 0.25,
    });
  }

  private updateBike(state: CarState, speed: number): void {
    if (state.isPedaling && state.speedAbs > 0.6) {
      this.scheduleClicks('chain', 10 + speed * 16, 0.3 + speed * 0.14);
    } else if (!state.isPedaling && state.speedAbs > 1.5) {
      this.scheduleClicks('freehub', 18 + speed * 38, 0.62 + speed * 0.25);
    }
    if (state.gear !== this.previousBikeGear && state.gear >= 1 && state.speedAbs > 2) {
      this.mixer.play('shift', { gain: 0.8, rate: 0.96 + Math.random() * 0.08 });
    }
    this.previousBikeGear = state.gear;
  }

  private scheduleClicks(name: 'chain' | 'freehub', perSecond: number, gain: number): void {
    const now = this.ctx.currentTime;
    if (this.nextClickTime < now) this.nextClickTime = now;
    while (this.nextClickTime < now + CLICK_LOOKAHEAD) {
      this.mixer.play(randomVariant(name, CLICK_VARIANTS), {
        gain: gain * (0.85 + Math.random() * 0.3),
        rate: 0.97 + Math.random() * 0.06,
        time: this.nextClickTime,
      });
      this.nextClickTime += (0.98 + Math.random() * 0.04) / perSecond;
    }
  }
}
