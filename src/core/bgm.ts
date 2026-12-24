/**
 * Procedural Web Audio API Touge BGM Synthesizer (zero external MP3 dependencies).
 * Uses sample-accurate Web Audio lookahead scheduling for rock-solid timing.
 *
 * Includes two selectable driving tracks:
 * 1. "BEI-YI EUROBEAT" (148 BPM) — high-energy Initial-D-style octave bass, brass lead & driving 4-on-the-floor
 * 2. "MISTY SYNTHWAVE" (122 BPM) — melodic dawn-pass outrun synth, warm chords & pulsing bass
 */

export type BgmTrackId = 'eurobeat' | 'synthwave' | 'coastal' | 'off';

interface TrackDefinition {
  id: Exclude<BgmTrackId, 'off'>;
  label: string;
  bpm: number;
  // 64-step (4-bar, 16th-note) patterns; MIDI note numbers (0 = rest)
  bass: number[];
  lead: number[];
  arp: number[];
  chords: number[][]; // 4 bars, played on bar start
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// =========================================================================
// TRACK 1: "BEI-YI EUROBEAT" (D minor, 148 BPM: Dm -> Bb -> C -> A7)
// Classic octave-bouncing eurobeat bass + soaring touge synth brass riff!
// =========================================================================
const EUROBEAT_TRACK: TrackDefinition = {
  id: 'eurobeat',
  label: 'Eurobeat',
  bpm: 148,
  // 16th-note octave bounce (D2/D3 -> Bb1/Bb2 -> C2/C3 -> A1/A2)
  bass: [
    // Bar 1: Dm
    38, 0, 50, 0, 38, 0, 50, 0, 38, 0, 50, 0, 38, 45, 50, 0,
    // Bar 2: Bb
    34, 0, 46, 0, 34, 0, 46, 0, 34, 0, 46, 0, 34, 41, 46, 0,
    // Bar 3: C
    36, 0, 48, 0, 36, 0, 48, 0, 36, 0, 48, 0, 36, 43, 48, 0,
    // Bar 4: A7 -> turnaround
    33, 0, 45, 0, 33, 0, 45, 0, 33, 0, 45, 48, 49, 0, 45, 0,
  ],
  // Catchy high-octane synth brass hook (D5-F5-A5-G5-F5-E5...)
  lead: [
    // Bar 1 (Dm)
    74, 0, 74, 77, 81, 0, 79, 0, 77, 0, 76, 74, 0, 72, 74, 0,
    // Bar 2 (Bb)
    70, 0, 70, 74, 77, 0, 74, 0, 72, 0, 74, 77, 0, 79, 77, 0,
    // Bar 3 (C)
    72, 0, 76, 79, 84, 0, 81, 0, 79, 0, 76, 79, 0, 77, 76, 0,
    // Bar 4 (A7)
    73, 0, 76, 81, 85, 0, 81, 0, 79, 77, 76, 73, 0, 76, 73, 0,
  ],
  // Sparkling 16th-note eurobeat synth arpeggio
  arp: [
    62, 65, 69, 74, 62, 65, 69, 74, 62, 65, 69, 74, 65, 69, 74, 77,
    58, 62, 65, 70, 58, 62, 65, 70, 58, 62, 65, 70, 62, 65, 70, 74,
    60, 64, 67, 72, 60, 64, 67, 72, 60, 64, 67, 72, 64, 67, 72, 76,
    57, 61, 64, 69, 57, 61, 64, 69, 61, 64, 69, 73, 64, 69, 73, 76,
  ],
  chords: [
    [62, 65, 69], // Dm
    [58, 62, 65], // Bb
    [60, 64, 67], // C
    [57, 61, 64, 67], // A7
  ],
};

// =========================================================================
// TRACK 2: "MISTY SYNTHWAVE" (A minor, 122 BPM: Am -> F -> C -> G)
// Warm retro mountain-pass outrun cruise with lush pads & melodic synth lead
// =========================================================================
const SYNTHWAVE_TRACK: TrackDefinition = {
  id: 'synthwave',
  label: 'Synthwave',
  bpm: 122,
  // Classic pulsing 8th-note outrun bass
  bass: [
    33, 0, 33, 0, 33, 0, 33, 0, 33, 0, 33, 0, 33, 0, 40, 0,
    29, 0, 29, 0, 29, 0, 29, 0, 29, 0, 29, 0, 29, 0, 36, 0,
    36, 0, 36, 0, 36, 0, 36, 0, 36, 0, 36, 0, 36, 0, 43, 0,
    31, 0, 31, 0, 31, 0, 31, 0, 31, 0, 31, 0, 38, 0, 35, 0,
  ],
  // Soaring nostalgic synthwave melody
  lead: [
    69, 0, 0, 72, 76, 0, 0, 74, 72, 0, 71, 0, 69, 0, 0, 0,
    65, 0, 0, 69, 72, 0, 0, 76, 74, 0, 72, 0, 69, 0, 0, 0,
    72, 0, 0, 76, 79, 0, 0, 76, 74, 0, 72, 0, 74, 0, 76, 0,
    71, 0, 0, 74, 79, 0, 76, 0, 74, 0, 71, 0, 67, 0, 0, 0,
  ],
  arp: [
    57, 60, 64, 69, 64, 60, 57, 60, 57, 60, 64, 69, 64, 60, 64, 69,
    53, 57, 60, 65, 60, 57, 53, 57, 53, 57, 60, 65, 60, 57, 60, 65,
    60, 64, 67, 72, 67, 64, 60, 64, 60, 64, 67, 72, 67, 64, 67, 72,
    55, 59, 62, 67, 62, 59, 55, 59, 55, 59, 62, 67, 62, 59, 62, 67,
  ],
  chords: [
    [57, 60, 64, 67], // Am7
    [53, 57, 60, 64], // Fmaj7
    [60, 64, 67, 71], // Cmaj7
    [55, 59, 62, 67], // G
  ],
};

// =========================================================================
// TRACK 3: "COASTAL BREEZE" (C Major, 116 BPM: Fmaj7 -> G6 -> Em7 -> Am7)
// Bright, sunny seaside cycling city-pop / tropical breeze groove!
// =========================================================================
const COASTAL_BREEZE_TRACK: TrackDefinition = {
  id: 'coastal',
  label: 'Coastal Breeze',
  bpm: 116,
  // Bouncy sunlit bassline
  bass: [
    // Bar 1: Fmaj7
    41, 0, 0, 41, 0, 0, 48, 0, 41, 0, 45, 0, 48, 0, 45, 0,
    // Bar 2: G6
    43, 0, 0, 43, 0, 0, 50, 0, 43, 0, 47, 0, 50, 0, 47, 0,
    // Bar 3: Em7
    40, 0, 0, 40, 0, 0, 47, 0, 40, 0, 43, 0, 47, 0, 43, 0,
    // Bar 4: Am7 -> G
    45, 0, 0, 45, 0, 0, 52, 0, 45, 0, 48, 0, 43, 0, 47, 0,
  ],
  // Sparkling sunlit coastal melody
  lead: [
    // Bar 1 (Fmaj7)
    76, 0, 79, 0, 81, 0, 79, 76, 0, 72, 74, 0, 76, 0, 0, 0,
    // Bar 2 (G6)
    74, 0, 76, 0, 79, 0, 76, 74, 0, 71, 72, 0, 74, 0, 0, 0,
    // Bar 3 (Em7)
    76, 0, 79, 0, 83, 0, 81, 79, 0, 76, 79, 0, 74, 0, 76, 0,
    // Bar 4 (Am7)
    72, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 74, 0, 0, 0,
  ],
  // Airy major-7th arpeggio shimmer
  arp: [
    65, 69, 72, 76, 72, 69, 65, 69, 65, 69, 72, 76, 79, 76, 72, 69,
    67, 71, 74, 76, 74, 71, 67, 71, 67, 71, 74, 79, 76, 74, 71, 67,
    64, 67, 71, 74, 71, 67, 64, 67, 64, 67, 71, 76, 74, 71, 67, 64,
    69, 72, 76, 79, 76, 72, 69, 72, 67, 71, 74, 79, 76, 74, 71, 67,
  ],
  chords: [
    [65, 69, 72, 76], // Fmaj7
    [67, 71, 74, 76], // G6
    [64, 67, 71, 74], // Em7
    [69, 72, 76, 79], // Am7
  ],
};

const TRACK_MAP: Record<Exclude<BgmTrackId, 'off'>, TrackDefinition> = {
  eurobeat: EUROBEAT_TRACK,
  synthwave: SYNTHWAVE_TRACK,
  coastal: COASTAL_BREEZE_TRACK,
};

export class BgmSynth {
  private ctx: AudioContext | null = null;
  private bgmBus: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private trackId: BgmTrackId = 'eurobeat';
  private timerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private barPhraseCount = 0; // Cycles intro/verse/chorus intensity every 4 bars
  private intensity = 0.35; // 0..1 dynamically driven by speed & drift

  public getTrackId(): BgmTrackId {
    return this.trackId;
  }

  public getTrackLabel(): string {
    if (this.trackId === 'off') return 'OFF';
    return TRACK_MAP[this.trackId].label;
  }

  public init(ctx: AudioContext, destination: AudioNode, noiseBuffer: AudioBuffer): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.noiseBuffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 11000;
    filter.Q.value = 0.7;

    const bus = ctx.createGain();
    bus.gain.value = this.trackId === 'off' ? 0 : 0.42;

    filter.connect(bus);
    bus.connect(destination);

    this.masterFilter = filter;
    this.bgmBus = bus;

    if (this.trackId !== 'off') {
      this.startScheduler();
    }
  }

  public cycleTrack(): BgmTrackId {
    const order: BgmTrackId[] = ['eurobeat', 'synthwave', 'coastal', 'off'];
    const nextIdx = (order.indexOf(this.trackId) + 1) % order.length;
    this.setTrack(order[nextIdx]);
    return this.trackId;
  }

  public setTrack(id: BgmTrackId): void {
    this.trackId = id;
    if (!this.ctx || !this.bgmBus) return;

    const now = this.ctx.currentTime;
    if (id === 'off') {
      this.bgmBus.gain.setTargetAtTime(0, now, 0.08);
      this.stopScheduler();
    } else {
      this.currentStep = 0;
      this.barPhraseCount = 0;
      this.bgmBus.gain.setTargetAtTime(0.42, now, 0.08);
      this.startScheduler();
    }
  }

  /**
   * Dynamically modulate music brightness & energy with driving speed / drift!
   */
  public setDrivingEnergy(speedNorm: number, isDrifting: boolean): void {
    const target = Math.min(1, 0.25 + speedNorm * 0.55 + (isDrifting ? 0.25 : 0));
    this.intensity += (target - this.intensity) * 0.08;

    if (this.ctx && this.masterFilter) {
      const cutoff = 5200 + this.intensity * 9500;
      this.masterFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.12);
    }
  }

  private startScheduler(): void {
    if (!this.ctx) return;
    this.stopScheduler();
    this.nextStepTime = this.ctx.currentTime + 0.06;
    this.timerId = window.setInterval(() => this.schedulerTick(), 25);
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.masterFilter || this.trackId === 'off') return;
    if (this.ctx.state !== 'running') return;

    const track = TRACK_MAP[this.trackId];
    const stepDuration = 60 / track.bpm / 4; // 16th note duration in seconds

    // Prevent catch-up burst if tab was backgrounded
    if (this.nextStepTime < this.ctx.currentTime - 0.2) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }

    const lookahead = 0.14;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(track, this.currentStep, this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % 64;
      if (this.currentStep === 0) {
        this.barPhraseCount = (this.barPhraseCount + 1) % 4;
      }
    }
  }

  private scheduleStep(
    track: TrackDefinition,
    step: number,
    time: number,
    stepDur: number
  ): void {
    const stepInBar = step % 16;
    const barIdx = Math.floor(step / 16);
    const isEuro = track.id === 'eurobeat';

    // 1. Drums: Punchy 4-on-the-floor kick, gated snare on 4 & 12, crisp hi-hats
    if (stepInBar % 4 === 0) {
      this.playKick(time, isEuro ? 0.56 : 0.48);
    }
    if (stepInBar === 4 || stepInBar === 12) {
      this.playSnare(time, isEuro ? 0.30 : 0.25);
    }
    // Offbeat open hat + 16th closed hats
    if (stepInBar % 4 === 2) {
      this.playHiHat(time, true, 0.11 + this.intensity * 0.05);
    } else if (isEuro && stepInBar % 2 === 1) {
      this.playHiHat(time, false, 0.055 + this.intensity * 0.03);
    }

    // 2. Driving Bassline
    const bassMidi = track.bass[step];
    if (bassMidi > 0) {
      this.playBass(midiToFreq(bassMidi), time, stepDur * 1.65, isEuro);
    }

    // 3. Warm Chord Pad on each bar downbeat (stepInBar === 0)
    if (stepInBar === 0) {
      const chord = track.chords[barIdx];
      this.playChordPad(chord, time, stepDur * 15.5, isEuro ? 0.055 : 0.085);
    }

    // 4. Shimmering 16th-Note Synth Arp (always active in Eurobeat chorus / high driving energy)
    const arpMidi = track.arp[step];
    if (arpMidi > 0 && (this.barPhraseCount % 2 === 1 || this.intensity > 0.55 || !isEuro)) {
      this.playArp(midiToFreq(arpMidi), time, stepDur * 0.85, isEuro ? 0.075 : 0.06);
    }

    // 5. Soaring Lead Synth Riff (plays full hook on phrase 0,1,3 and drops cleanly for tension on phrase 2!)
    const leadMidi = track.lead[step];
    if (leadMidi > 0 && this.barPhraseCount !== 2) {
      // Sustain lead notes across following rests for smooth phrasing
      let holdSteps = 1;
      while (holdSteps < 4 && track.lead[(step + holdSteps) % 64] === 0) {
        holdSteps++;
      }
      this.playLead(midiToFreq(leadMidi), time, stepDur * (holdSteps * 0.92), isEuro);
    }
  }

  private playKick(time: number, volume: number): void {
    if (!this.ctx || !this.masterFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.085);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + 0.17);
  }

  private playSnare(time: number, volume: number): void {
    if (!this.ctx || !this.masterFilter || !this.noiseBuffer) return;

    // Noise burst (crisp snare snap)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1100, time);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(volume, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterFilter);
    src.start(time);
    src.stop(time + 0.15);

    // Body punch tone
    const body = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, time);
    body.frequency.exponentialRampToValueAtTime(115, time + 0.06);
    bGain.gain.setValueAtTime(volume * 0.6, time);
    bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    body.connect(bGain);
    bGain.connect(this.masterFilter);
    body.start(time);
    body.stop(time + 0.09);
  }

  private playHiHat(time: number, open: boolean, volume: number): void {
    if (!this.ctx || !this.masterFilter || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(open ? 6500 : 8500, time);

    const dur = open ? 0.095 : 0.035;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private playBass(freq: number, time: number, dur: number, bright: boolean): void {
    if (!this.ctx || !this.masterFilter) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = bright ? 4.2 : 2.5;
    filter.frequency.setValueAtTime(bright ? 1500 : 920, time);
    filter.frequency.exponentialRampToValueAtTime(bright ? 280 : 190, time + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playLead(freq: number, time: number, dur: number, euroBrass: boolean): void {
    if (!this.ctx || !this.masterFilter) return;
    // Dual detuned sawtooth for classic rich eurobeat/synthwave brass lead!
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = euroBrass ? 'sawtooth' : 'square';
    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq * 1.006, time); // warm chorus detune

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = euroBrass ? 2.4 : 1.6;
    filter.frequency.setValueAtTime(euroBrass ? 4600 : 2800, time);
    filter.frequency.exponentialRampToValueAtTime(euroBrass ? 1800 : 1100, time + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(euroBrass ? 0.13 : 0.10, time + 0.015);
    gain.gain.setValueAtTime(euroBrass ? 0.11 : 0.085, time + Math.max(0.02, dur - 0.04));
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.02);
    oscB.stop(time + dur + 0.02);
  }

  private playArp(freq: number, time: number, dur: number, volume: number): void {
    if (!this.ctx || !this.masterFilter) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }

  private playChordPad(midiNotes: number[], time: number, dur: number, volume: number): void {
    if (!this.ctx || !this.masterFilter) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.18);
    gain.gain.setValueAtTime(volume * 0.85, time + Math.max(0.2, dur - 0.35));
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(gain);
    gain.connect(this.masterFilter);

    for (const midi of midiNotes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(midi), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }
  }
}
