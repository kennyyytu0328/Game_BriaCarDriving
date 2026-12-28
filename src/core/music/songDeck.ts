import { DrumName } from '../audio/drumSamples';
import { midiToFreq } from '../audio/dsp';
import { instrumentSampleName } from '../audio/renderSamples';
import { SampleBank, getSample } from '../audio/sampleBank';
import { createPingPong } from '../audio/spaces';
import { InstrumentName, nearestZone } from '../audio/synthSamples';
import {
  CompiledBar,
  DrumVoice,
  LeadSound,
  NoteEvent,
  STEPS_PER_BAR,
  SongDefinition,
  compileSong,
} from './song';

const VELOCITY: Record<string, number> = { X: 1, x: 0.72, '.': 0.34 };

const DRUM_MIX: Record<DrumVoice, { gain: number; pan: number; reverb: number }> = {
  kick: { gain: 0.6, pan: 0, reverb: 0 },
  snare: { gain: 0.5, pan: 0, reverb: 0.22 },
  clap: { gain: 0.42, pan: 0, reverb: 0.25 },
  hatClosed: { gain: 0.25, pan: 0.22, reverb: 0.02 },
  hatOpen: { gain: 0.32, pan: -0.18, reverb: 0.04 },
  shaker: { gain: 0.26, pan: -0.35, reverb: 0.05 },
  tom: { gain: 0.5, pan: 0.15, reverb: 0.2 },
};

const ARP_ORDER = [0, 1, 2, 3, 2, 1, 3, 2];
/** Extra hats fade in above this driving energy. */
const HIGH_ENERGY = 0.6;

interface VoiceOptions {
  gain: number;
  attack?: number;
  release?: number;
  /** Lowpass sweep [start Hz, end Hz] over `sweep` seconds. */
  cutoff?: [number, number];
  sweep?: number;
  resonance?: number;
  pan?: number;
  reverb?: number;
  echo?: number;
  output: AudioNode;
  /** Pitch to slide from. */
  glideFrom?: number;
  vibrato?: boolean;
}

/** Plays one song: owns its mix buses so it can be faded out and thrown away as a unit. */
export class SongDeck {
  private readonly bars: CompiledBar[];
  private readonly stepDuration: number;
  private readonly output: GainNode;
  private readonly drumBus: GainNode;
  private readonly musicBus: GainNode;
  private readonly bassBus: GainNode;
  private readonly reverbSend: GainNode;
  private readonly echoSend: GainNode;

  private step = 0;
  private nextStepTime: number;
  private previousLead = 0;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly bank: SampleBank,
    private readonly song: SongDefinition,
    destination: AudioNode,
    reverb: AudioNode,
    startTime: number
  ) {
    this.bars = compileSong(song);
    this.stepDuration = 60 / song.bpm / 4;
    this.nextStepTime = startTime;

    this.output = ctx.createGain();
    this.output.connect(destination);

    const drumGlue = ctx.createDynamicsCompressor();
    drumGlue.threshold.value = -14;
    drumGlue.ratio.value = 3;
    drumGlue.attack.value = 0.012;
    drumGlue.release.value = 0.12;
    this.drumBus = ctx.createGain();
    this.drumBus.connect(drumGlue);
    drumGlue.connect(this.output);

    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.output);
    this.bassBus = ctx.createGain();
    this.bassBus.connect(this.output);

    // Reverb return is shared, so the send must follow this deck's fade-out as well
    this.reverbSend = ctx.createGain();
    this.reverbSend.connect(reverb);
    this.echoSend = createPingPong(ctx, this.musicBus, this.stepDuration * song.echoSteps, 0.36);
  }

  /** Schedules everything that starts before `until` (context time). */
  public scheduleUntil(until: number, energy: number): void {
    const now = this.ctx.currentTime;
    // Skip ahead rather than playing a burst of late notes after the tab was throttled
    if (this.nextStepTime < now - 0.2) this.nextStepTime = now + 0.05;

    while (this.nextStepTime < until) {
      const swing = this.step % 2 === 1 ? this.song.swing * this.stepDuration : 0;
      this.playStep(this.nextStepTime + swing, energy);
      this.nextStepTime += this.stepDuration;
      this.step = (this.step + 1) % (this.bars.length * STEPS_PER_BAR);
    }
  }

  public stop(fadeSeconds: number): void {
    const now = this.ctx.currentTime;
    for (const bus of [this.output, this.reverbSend]) {
      bus.gain.setTargetAtTime(0, now, fadeSeconds / 4);
    }
    window.setTimeout(() => {
      this.output.disconnect();
      this.reverbSend.disconnect();
    }, fadeSeconds * 2000);
  }

  private playStep(time: number, energy: number): void {
    const bar = this.bars[Math.floor(this.step / STEPS_PER_BAR)];
    const step = this.step % STEPS_PER_BAR;
    if (step === 0) this.playBarStart(bar, time);
    this.playDrums(bar, step, time, energy);
    this.playBass(bar, step, time);
    this.playGuitar(bar, step, time);
    this.playStabs(bar, step, time);
    this.playArp(bar, step, time, energy);
    const note = bar.lead.get(step);
    if (note && bar.section.lead) {
      this.playLead(bar.section.lead.sound, note, time, bar.section.lead.level ?? 1);
    }
  }

  private playBarStart(bar: CompiledBar, time: number): void {
    const barDuration = this.stepDuration * STEPS_PER_BAR;
    if (bar.isSectionStart && bar.section.impact) {
      this.playOneShot('crash', time, { gain: 0.34, reverb: 0.15, output: this.drumBus });
      this.playOneShot('impact', time, { gain: 0.22, reverb: 0.2, output: this.output });
    }
    if (bar.startsRiser && bar.section.riserBars) {
      const duration = barDuration * bar.section.riserBars;
      this.playOneShot('riser', time, { gain: 0.24, reverb: 0.2, output: this.output }, 2 / duration);
    }
    if (bar.section.pad) {
      for (const midi of bar.chord) {
        this.playNote('supersaw', midi, time, barDuration, {
          gain: 0.11 * bar.section.pad,
          attack: 0.12,
          release: 0.3,
          cutoff: [900, 2400],
          sweep: barDuration,
          reverb: 0.4,
          output: this.musicBus,
        });
      }
    }
  }

  private playDrums(bar: CompiledBar, step: number, time: number, energy: number): void {
    for (const [name, pattern] of Object.entries(bar.drums) as Array<[DrumVoice, string]>) {
      const velocity = VELOCITY[pattern[step]];
      if (!velocity) continue;
      const { gain, pan, reverb } = DRUM_MIX[name];
      const humanize = name === 'kick' ? 1 : 0.92 + Math.random() * 0.16;
      const pitch = name === 'tom' ? 1.35 - step * 0.035 : 0.985 + Math.random() * 0.03;
      this.playOneShot(
        name,
        time,
        { gain: gain * velocity * humanize, pan, reverb, output: this.drumBus },
        name === 'kick' ? 1 : pitch
      );
      if (name === 'kick') this.duck(time, velocity);
    }
    if (energy > HIGH_ENERGY && step % 2 === 1 && bar.drums.kick) {
      const gain = 0.12 * ((energy - HIGH_ENERGY) / (1 - HIGH_ENERGY));
      this.playOneShot('shaker', time, { gain, pan: 0.4, output: this.drumBus });
    }
  }

  /** Sidechain-style pump: music and bass dip under the kick and swell back. */
  private duck(time: number, velocity: number): void {
    const recovery = this.stepDuration * 0.95;
    const depth = this.song.pump * velocity;
    for (const [bus, amount] of [[this.musicBus, depth], [this.bassBus, Math.min(0.9, depth * 1.3)]] as const) {
      bus.gain.setTargetAtTime(1 - amount, time, 0.004);
      bus.gain.setTargetAtTime(1, time + 0.035, recovery);
    }
  }

  private playBass(bar: CompiledBar, step: number, time: number): void {
    const pattern = bar.section.bass;
    const symbol = pattern?.[step];
    if (!pattern || !symbol || symbol === '-') return;
    let steps = 1;
    while (steps < 4 && pattern[step + steps] === '-') steps++;
    const midi = bar.root + (symbol === 'o' ? 12 : symbol === 'f' ? 7 : 0);
    const duration = this.stepDuration * steps * 0.9;
    this.playNote('bass', midi, time, duration, {
      gain: 0.24,
      attack: 0.003,
      release: 0.03,
      cutoff: [2600, 420],
      sweep: 0.16,
      resonance: 2.5,
      output: this.bassBus,
    });
  }

  private playGuitar(bar: CompiledBar, step: number, time: number): void {
    const pattern = bar.section.guitar;
    const symbol = pattern?.[step];
    if (!pattern || !symbol || symbol === '-') return;
    const ringing = symbol === 'X';
    let steps = 1;
    while (ringing && step + steps < STEPS_PER_BAR && pattern[step + steps] === '-') steps++;
    // Keep the power chord root on the low strings (D2..C#3)
    const root = bar.root < 38 ? bar.root + 12 : bar.root;
    this.playNote('guitar', root, time, ringing ? this.stepDuration * steps : this.stepDuration * 0.55, {
      gain: ringing ? 0.4 : 0.36,
      attack: 0.002,
      release: ringing ? 0.08 : 0.04,
      cutoff: ringing ? [7000, 5000] : [2600, 900],
      sweep: ringing ? 0.5 : 0.08,
      reverb: ringing ? 0.12 : 0.03,
      output: this.musicBus,
    });
  }

  private playStabs(bar: CompiledBar, step: number, time: number): void {
    const stabs = bar.section.stabs;
    const velocity = stabs && VELOCITY[stabs.pattern[step]];
    if (!stabs || !velocity) return;
    const isSaw = stabs.sound === 'saw';
    for (const midi of bar.chord) {
      this.playNote(isSaw ? 'supersaw' : 'epiano', midi, time, this.stepDuration * (isSaw ? 1.7 : 2.6), {
        gain: (isSaw ? 0.2 : 0.16) * stabs.level * velocity,
        attack: 0.003,
        release: isSaw ? 0.09 : 0.25,
        cutoff: isSaw ? [7500, 2200] : undefined,
        sweep: 0.22,
        reverb: 0.25,
        echo: 0.08,
        output: this.musicBus,
      });
    }
  }

  private playArp(bar: CompiledBar, step: number, time: number, energy: number): void {
    const level = bar.section.arp;
    if (!level) return;
    const index = ARP_ORDER[step % ARP_ORDER.length];
    const tone = bar.chord[index % bar.chord.length] + (index >= bar.chord.length ? 12 : 0);
    // The filter opens over the bar and with driving speed, so the line keeps moving
    const open = 1300 + 1500 * (step / STEPS_PER_BAR) + 2600 * energy;
    this.playNote('supersaw', tone + 12, time, this.stepDuration * 0.55, {
      gain: 0.18 * level * (step % 4 === 0 ? 1.15 : 0.85),
      attack: 0.002,
      release: 0.06,
      cutoff: [open, 500],
      sweep: 0.13,
      resonance: 3,
      pan: step % 2 === 0 ? -0.45 : 0.45,
      reverb: 0.2,
      echo: 0.3,
      output: this.musicBus,
    });
  }

  private playLead(sound: LeadSound, note: NoteEvent, time: number, level: number): void {
    const duration = this.stepDuration * note.steps * 0.94;
    const output = this.musicBus;
    if (sound === 'saw' || sound === 'softsaw') {
      const soft = sound === 'softsaw';
      const options: VoiceOptions = {
        gain: (soft ? 0.34 : 0.42) * level,
        attack: soft ? 0.03 : 0.004,
        release: soft ? 0.2 : 0.07,
        cutoff: soft ? [2400, 1800] : [9500, 4800],
        sweep: 0.25,
        reverb: soft ? 0.45 : 0.24,
        echo: 0.22,
        glideFrom: note.steps > 1 && this.previousLead ? this.previousLead : undefined,
        vibrato: note.steps >= 4,
        output,
      };
      this.playNote('supersaw', note.midi, time, duration, options);
      // Octave below thickens the hook without fighting the bass
      if (!soft) {
        this.playNote('supersaw', note.midi - 12, time, duration, { ...options, gain: options.gain * 0.4, echo: 0 });
      }
    } else {
      this.playNote(sound, note.midi, time, duration, {
        gain: (sound === 'mallet' ? 0.62 : 0.36) * level,
        attack: 0.001,
        release: 0.3,
        reverb: 0.3,
        echo: 0.28,
        output,
      });
    }
    this.previousLead = note.midi;
  }

  private playNote(
    instrument: InstrumentName,
    midi: number,
    time: number,
    duration: number,
    options: VoiceOptions
  ): void {
    const zone = nearestZone(instrument, midi);
    const buffer = getSample(this.bank, instrumentSampleName(instrument, zone));
    const looped = instrument === 'supersaw' || instrument === 'bass';
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = looped;

    const rate = midiToFreq(midi) / midiToFreq(zone);
    source.playbackRate.setValueAtTime(rate, time);
    if (options.glideFrom && Math.abs(options.glideFrom - midi) <= 12) {
      source.playbackRate.setValueAtTime(rate * Math.pow(2, (options.glideFrom - midi) / 48), time);
      source.playbackRate.exponentialRampToValueAtTime(rate, time + 0.045);
    }

    const { attack = 0.003, release = 0.05 } = options;
    const end = time + Math.max(duration, attack + 0.01);
    const stopTime = end + release * 1.6;
    if (options.vibrato) this.addVibrato(source.playbackRate, rate, time, stopTime);

    const envelope = this.ctx.createGain();
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(options.gain, time + attack);
    envelope.gain.setTargetAtTime(0, end, release / 3);

    if (options.cutoff) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = options.resonance ?? 0.8;
      filter.frequency.setValueAtTime(options.cutoff[0], time);
      filter.frequency.exponentialRampToValueAtTime(options.cutoff[1], time + (options.sweep ?? duration));
      source.connect(filter);
      filter.connect(envelope);
    } else {
      source.connect(envelope);
    }
    this.route(envelope, options);
    // Free-running oscillators: a random loop offset keeps repeated notes from sounding identical
    source.start(time, instrument === 'supersaw' ? Math.random() * buffer.duration : 0);
    source.stop(stopTime);
  }

  private addVibrato(param: AudioParam, rate: number, time: number, stopTime: number): void {
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 5.6;
    const depth = this.ctx.createGain();
    // A gain holds its default of 1 until the first event, so silence it explicitly
    depth.gain.value = 0;
    depth.gain.setValueAtTime(0, time + 0.12);
    depth.gain.linearRampToValueAtTime(rate * 0.0075, time + 0.4);
    lfo.connect(depth);
    depth.connect(param);
    lfo.start(time);
    lfo.stop(stopTime);
  }

  private playOneShot(name: DrumName, time: number, options: VoiceOptions, rate = 1): void {
    const source = this.ctx.createBufferSource();
    source.buffer = getSample(this.bank, name);
    source.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = options.gain;
    source.connect(gain);
    this.route(gain, options);
    source.start(time);
  }

  private route(voice: AudioNode, { pan, reverb, echo, output }: VoiceOptions): void {
    let last = voice;
    if (pan) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = pan;
      voice.connect(panner);
      last = panner;
    }
    last.connect(output);
    for (const [amount, send] of [[reverb, this.reverbSend], [echo, this.echoSend]] as const) {
      if (!amount) continue;
      const level = this.ctx.createGain();
      level.gain.value = amount;
      last.connect(level);
      level.connect(send);
    }
  }
}
