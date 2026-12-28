import {
  Channels,
  SAMPLE_RATE,
  createRng,
  decay,
  fadeTail,
  filterChain,
  generate,
  midiToFreq,
  mix,
  noise,
  normalize,
  normalizeRms,
  saturate,
  sawSample,
  seconds,
} from './dsp';

const TAU = Math.PI * 2;

export type InstrumentName = 'supersaw' | 'bass' | 'guitar' | 'epiano' | 'mallet';

export interface Instrument {
  /** MIDI notes that get their own rendered sample; notes in between are re-pitched. */
  zones: number[];
  loop: boolean;
  render: (midi: number) => Channels;
}

function zoneRange(from: number, to: number, step: number): number[] {
  return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
}

/** Seven detuned saws spread over the stereo field, tuned to whole cycles per loop. */
function renderSupersaw(midi: number): Channels {
  const length = seconds(2);
  const rng = createRng(500 + midi);
  const root = midiToFreq(midi);
  const voices = [-19, -12, -6, 0, 6, 12, 19].map((cents, index) => {
    const cycles = Math.round((root * Math.pow(2, cents / 1200) * length) / SAMPLE_RATE);
    const pan = index === 3 ? 0.5 : index % 2 === 0 ? 0.5 + index / 14 : 0.5 - index / 14;
    return {
      inc: cycles / length,
      phase: rng(),
      level: index === 3 ? 1 : 0.72,
      right: Math.min(1, Math.max(0, pan)),
    };
  });
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (const voice of voices) {
    let phase = voice.phase;
    const gainL = voice.level * Math.cos((voice.right * Math.PI) / 2);
    const gainR = voice.level * Math.sin((voice.right * Math.PI) / 2);
    for (let i = 0; i < length; i++) {
      const value = sawSample(phase, voice.inc);
      left[i] += value * gainL;
      right[i] += value * gainR;
      phase += voice.inc;
      if (phase >= 1) phase -= 1;
    }
  }
  const highpass = { type: 'highpass' as const, freq: root * 0.7, q: 0.7 };
  return normalizeRms(
    [left, right].map((channel) => filterChain(channel, [highpass], true)),
    0.25
  );
}

/** Mono saw pair + sub sine with drive: solid low end that stays centred. */
function renderBass(midi: number): Channels {
  const length = seconds(2);
  const root = midiToFreq(midi);
  const cycles = Math.round((root * length) / SAMPLE_RATE);
  const incA = cycles / length;
  const incB = (cycles + 1) / length;
  const raw = generate(length, (_, i) => {
    const sub = Math.sin(TAU * incA * i);
    return 0.5 * sawSample((incA * i) % 1, incA) + 0.32 * sawSample((incB * i) % 1, incB) + 0.75 * sub;
  });
  return normalizeRms([saturate(raw, 1.3)], 0.3);
}

/** Karplus-Strong plucked string. */
function pluckString(freq: number, length: number, seed: number): Float32Array {
  const period = SAMPLE_RATE / freq - 0.5;
  const size = Math.ceil(period) + 2;
  const excitation = noise(size, createRng(seed));
  const line = Float32Array.from(excitation);
  const whole = Math.floor(period);
  const frac = period - whole;
  const out = new Float32Array(length);
  let previous = 0;
  for (let i = 0; i < length; i++) {
    const a = line[(i - whole + size * 4) % size];
    const b = line[(i - whole - 1 + size * 4) % size];
    const value = a + (b - a) * frac;
    out[i] = value;
    line[i % size] = (value + previous) * 0.4985;
    previous = value;
  }
  return out;
}

/** Double-tracked distorted power chord (root + fifth + octave) through a cabinet curve. */
function renderGuitar(midi: number): Channels {
  const length = seconds(2.2);
  return normalizeRms(
    [0, 1].map((side) => {
      const detune = side === 0 ? 0.9985 : 1.0015;
      const strings = [0, 7, 12].map(
        (interval, n): [Float32Array, number] => [
          pluckString(midiToFreq(midi + interval) * detune, length, midi * 10 + n + side * 100),
          0.5,
        ]
      );
      const tight = filterChain(mix(...strings), [
        { type: 'highpass', freq: 130, q: 0.7 },
        { type: 'peak', freq: 750, q: 0.8, gainDb: 5 },
      ]);
      return fadeTail(
        filterChain(saturate(tight, 14), [
          { type: 'highpass', freq: 85, q: 0.7 },
          { type: 'peak', freq: 420, q: 1, gainDb: -4 },
          { type: 'peak', freq: 2300, q: 1.1, gainDb: 4 },
          { type: 'lowpass', freq: 4600, q: 0.8 },
          { type: 'lowpass', freq: 5600, q: 0.7 },
        ]),
        0.2
      );
    }),
    0.25
  );
}

/** Two-operator FM electric piano with a bright tine attack and stereo tremolo. */
function renderEpiano(midi: number): Channels {
  const freq = midiToFreq(midi);
  return normalize(
    [0, Math.PI].map((tremoloPhase) =>
      fadeTail(
        generate(seconds(2.4), (t) => {
          const body = Math.sin(TAU * freq * t + 1.5 * decay(t, 1.1) * Math.sin(TAU * freq * 1.002 * t));
          const tine = Math.sin(TAU * freq * t + 0.9 * decay(t, 0.22) * Math.sin(TAU * freq * 14 * t));
          const tremolo = 1 + 0.16 * Math.sin(TAU * 4.6 * t + tremoloPhase);
          return (0.65 * body + 0.35 * tine) * decay(t, 2.6) * Math.min(1, t / 0.002) * tremolo;
        }),
        0.1
      )
    ),
    0.8
  );
}

/** Wooden marimba-style mallet with a little pitched "knock". */
function renderMallet(midi: number): Channels {
  const freq = midiToFreq(midi);
  return normalize(
    [
      fadeTail(
        generate(
          seconds(0.9),
          (t) =>
            (Math.sin(TAU * freq * t) * decay(t, 0.85) +
              0.42 * Math.sin(TAU * freq * 3.93 * t) * decay(t, 0.2) +
              0.2 * Math.sin(TAU * freq * 9.2 * t) * decay(t, 0.06)) *
            Math.min(1, t / 0.001)
        ),
        0.05
      ),
    ],
    0.8
  );
}

export const INSTRUMENTS: Record<InstrumentName, Instrument> = {
  supersaw: { zones: zoneRange(48, 90, 6), loop: true, render: renderSupersaw },
  bass: { zones: zoneRange(26, 50, 6), loop: true, render: renderBass },
  guitar: { zones: zoneRange(38, 50, 4), loop: false, render: renderGuitar },
  epiano: { zones: zoneRange(48, 84, 6), loop: false, render: renderEpiano },
  mallet: { zones: zoneRange(60, 90, 6), loop: false, render: renderMallet },
};

export function nearestZone(instrument: InstrumentName, midi: number): number {
  return INSTRUMENTS[instrument].zones.reduce((best, zone) =>
    Math.abs(zone - midi) < Math.abs(best - midi) ? zone : best
  );
}
