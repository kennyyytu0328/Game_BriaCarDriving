import {
  Channels,
  SAMPLE_RATE,
  createRng,
  decay,
  fadeTail,
  filter,
  filterChain,
  generate,
  mix,
  noise,
  normalize,
  normalizeRms,
  saturate,
  sawSample,
  seconds,
} from './dsp';

const TAU = Math.PI * 2;

export type EngineId = 'bria' | 'mghs' | 'scooter';

interface EngineSpec {
  cylinders: number;
  /** RPM points that get their own loop; the engine voice crossfades between them. */
  rpms: number[];
  /** Exhaust pressure pulse decay in seconds. */
  pulse: number;
  /** Exhaust pipe reflection delay in seconds and its feedback. */
  pipeDelay: number;
  pipeFeedback: number;
  /** Body / muffler resonances: [frequency, Q, gain dB]. */
  resonances: Array<[number, number, number]>;
  /** Per-cylinder strength difference; this is what makes the note growl. */
  unevenness: number;
  brightness: number;
}

export const ENGINE_SPECS: Record<EngineId, EngineSpec> = {
  bria: {
    cylinders: 4,
    rpms: [950, 1900, 3200, 4700, 6200, 7600],
    pulse: 0.0021,
    pipeDelay: 0.0047,
    pipeFeedback: -0.52,
    resonances: [[135, 1.6, 6], [410, 1.8, 6], [1150, 1.6, 5], [2700, 1.4, 4]],
    unevenness: 0.2,
    brightness: 5200,
  },
  mghs: {
    cylinders: 4,
    rpms: [850, 1700, 2900, 4200, 5500, 6800],
    pulse: 0.0032,
    pipeDelay: 0.0068,
    pipeFeedback: -0.58,
    resonances: [[95, 1.5, 7], [260, 1.7, 6], [720, 1.6, 4], [1900, 1.3, 2]],
    unevenness: 0.28,
    brightness: 3600,
  },
  scooter: {
    cylinders: 1,
    rpms: [1700, 3000, 4600, 6400, 8400],
    pulse: 0.0026,
    pipeDelay: 0.0031,
    pipeFeedback: -0.45,
    resonances: [[180, 1.8, 6], [560, 2, 6], [1500, 1.6, 5], [3300, 1.4, 3]],
    unevenness: 0,
    brightness: 4600,
  },
};

/**
 * One steady-RPM engine loop: individual combustion pulses (each slightly different)
 * are fired into a pipe reflection and muffler resonances. The loop covers whole
 * four-stroke cycles, so it repeats without a seam.
 */
function renderEngineLoop(spec: EngineSpec, rpm: number, seed: number): Channels {
  const cyclesPerSecond = rpm / 120;
  const cycles = Math.max(8, Math.round(cyclesPerSecond * 1.1));
  const length = Math.round((cycles / cyclesPerSecond) * SAMPLE_RATE);
  const firings = cycles * spec.cylinders;
  const rng = createRng(seed);
  const cylinderLevel = Array.from(
    { length: spec.cylinders },
    () => 1 + (rng() * 2 - 1) * spec.unevenness
  );

  const pulses = new Float32Array(length);
  const pulseLength = seconds(spec.pulse * 7);
  const attack = 0.00025;
  for (let n = 0; n < firings; n++) {
    const jitter = (rng() * 2 - 1) * 0.012;
    const start = Math.round(((n + jitter + 1) / firings) * length);
    const level = cylinderLevel[n % spec.cylinders] * (0.92 + rng() * 0.16);
    for (let i = 0; i < pulseLength; i++) {
      const t = i / SAMPLE_RATE;
      const envelope = Math.min(1, t / attack) * Math.exp(-t / spec.pulse);
      pulses[(start + i) % length] += level * envelope * (0.85 + (rng() * 2 - 1) * 0.38);
    }
  }

  return normalizeRms(
    [0, 1].map((side) => {
      const delay = Math.round(spec.pipeDelay * (side === 0 ? 1 : 1.13) * SAMPLE_RATE);
      const pipe = Float32Array.from(pulses);
      for (let i = 0; i < length * 2; i++) {
        const at = i % length;
        pipe[at] = pulses[at] + pipe[(at - delay + length) % length] * spec.pipeFeedback;
      }
      const intake = filter(
        noise(length, createRng(seed + 7 + side)),
        { type: 'bandpass', freq: 900 + rpm * 0.16, q: 0.8 },
        true
      );
      const body = filterChain(
        mix([pipe, 1], [intake, 0.05]),
        [
          { type: 'highpass', freq: 42, q: 0.7 },
          ...spec.resonances.map(([freq, q, gainDb]) => ({
            type: 'peak' as const,
            freq: freq * (side === 0 ? 1 : 1.05),
            q,
            gainDb,
          })),
        ],
        true
      );
      const [level] = normalizeRms([body], 0.4);
      return filterChain(
        saturate(level, 1.8),
        [
          { type: 'highpass', freq: 48, q: 0.7 },
          { type: 'lowpass', freq: spec.brightness, q: 0.7 },
        ],
        true
      );
    }),
    0.22
  );
}

export function engineSampleName(engine: EngineId, rpm: number): string {
  return `engine:${engine}:${rpm}`;
}

export function engineRenderers(): Array<[string, () => Channels]> {
  return (Object.keys(ENGINE_SPECS) as EngineId[]).flatMap((id) =>
    ENGINE_SPECS[id].rpms.map((rpm, index): [string, () => Channels] => [
      engineSampleName(id, rpm),
      () => renderEngineLoop(ENGINE_SPECS[id], rpm, 1000 + index * 13),
    ])
  );
}

/** Periodic slow wobble built from whole cycles per loop. */
function wobble(progress: number, cycles: number[], offset: number): number {
  return cycles.reduce((sum, n, i) => sum + Math.sin(TAU * (n * progress + offset * (i + 1))), 0) / cycles.length;
}

/** Rubber stick-slip squeal: a few wandering, rough tones rather than plain filtered noise. */
function renderTireSqueal(): Channels {
  const length = seconds(2.5);
  return normalizeRms(
    [0, 1].map((side) => {
      const sum = new Float32Array(length);
      const grain = filter(noise(length, createRng(210 + side)), { type: 'lowpass', freq: 190, q: 0.7 }, true);
      [720, 905, 1190].forEach((freq, voice) => {
        const wander = new Float32Array(length);
        let total = 0;
        for (let i = 0; i < length; i++) {
          const slow = wobble(i / length, [3 + voice, 7, 11 + side], 0.17 * (voice + 1) + side * 0.31);
          wander[i] = (freq * (1 + 0.035 * slow + 0.16 * grain[i])) / SAMPLE_RATE;
          total += wander[i];
        }
        const correction = Math.round(total) / total;
        let phase = 0;
        for (let i = 0; i < length; i++) {
          const inc = wander[i] * correction;
          const swell = 0.6 + 0.4 * wobble(i / length, [5 + voice * 2, 13], 0.4 * voice);
          sum[i] += sawSample(phase, inc) * swell * (1 - voice * 0.22);
          phase += inc;
          if (phase >= 1) phase -= 1;
        }
      });
      const hiss = filter(noise(length, createRng(220 + side)), { type: 'bandpass', freq: 2600, q: 0.8 }, true);
      return filterChain(
        mix([sum, 0.5], [hiss, 0.35]),
        [
          { type: 'highpass', freq: 520, q: 0.8 },
          { type: 'peak', freq: 1500, q: 1.4, gainDb: 6 },
          { type: 'lowpass', freq: 4200, q: 0.7 },
        ],
        true
      );
    }),
    0.2
  );
}

/** Low, gritty scrub of a sliding tyre on coarse asphalt. */
function renderTireScrub(): Channels {
  const length = seconds(2.5);
  return normalizeRms(
    [230, 231].map((seed) => {
      const grit = filter(noise(length, createRng(seed + 10)), { type: 'lowpass', freq: 60, q: 0.7 }, true);
      const [rough] = normalizeRms([grit], 0.45);
      return filterChain(
        noise(length, createRng(seed)).map((x, i) => x * Math.max(0.15, 0.7 + rough[i])),
        [
          { type: 'bandpass', freq: 620, q: 0.6 },
          { type: 'peak', freq: 330, q: 1.2, gainDb: 5 },
        ],
        true
      );
    }),
    0.2
  );
}

function renderRoadRumble(): Channels {
  const length = seconds(3);
  return normalizeRms(
    [240, 241].map((seed) =>
      filterChain(
        noise(length, createRng(seed)),
        [
          { type: 'lowpass', freq: 210, q: 0.7 },
          { type: 'peak', freq: 85, q: 1, gainDb: 5 },
          { type: 'highpass', freq: 38, q: 0.7 },
        ],
        true
      )
    ),
    0.2
  );
}

/** Wide pink-ish noise bed shared by wind and surf. */
function renderAir(): Channels {
  const length = seconds(4);
  return normalizeRms(
    [250, 251].map((seed) => {
      const white = noise(length, createRng(seed));
      return mix(
        [filter(white, { type: 'lowpass', freq: 300, q: 0.5 }, true), 2.4],
        [filter(white, { type: 'lowpass', freq: 1500, q: 0.5 }, true), 0.8],
        [white, 0.22]
      );
    }),
    0.2
  );
}

/** Exhaust overrun: a hard crack, a low thump and a few trailing crackles. */
function renderBackfire(variant: number): Channels {
  const rng = createRng(300 + variant);
  const length = seconds(0.6);
  const pops = [
    { at: 0, level: 1 },
    ...Array.from({ length: 2 + variant }, () => ({ at: 0.05 + rng() * 0.3, level: 0.2 + rng() * 0.4 })),
  ];
  return normalize(
    [0, 1].map((side) => {
      const source = noise(length, createRng(310 + variant * 2 + side));
      const burst = source.map((x, i) => {
        const t = i / SAMPLE_RATE;
        return pops.reduce(
          (sum, pop) => (t < pop.at ? sum : sum + x * pop.level * decay(t - pop.at, 0.045)),
          0
        );
      });
      const thump = generate(length, (t) =>
        pops.reduce(
          (sum, pop) =>
            t < pop.at
              ? sum
              : sum + pop.level * Math.sin(TAU * 78 * (t - pop.at)) * decay(t - pop.at, 0.13),
          0
        )
      );
      const crack = filterChain(burst, [
        { type: 'peak', freq: 950, q: 0.9, gainDb: 8 },
        { type: 'lowpass', freq: 5200, q: 0.6 },
      ]);
      return fadeTail(saturate(mix([crack, 0.8], [thump, 0.9]), 2.4), 0.05);
    })
  );
}

/** Turbo blow-off: pressurised hiss with a fluttering release. */
function renderBlowOff(): Channels {
  const length = seconds(0.55);
  return normalize(
    [330, 331].map((seed) =>
      fadeTail(
        filterChain(noise(length, createRng(seed)), [
          { type: 'highpass', freq: 1400, q: 0.7 },
          { type: 'peak', freq: 3600, q: 1.3, gainDb: 8 },
        ]).map((x, i) => {
          const t = i / SAMPLE_RATE;
          const flutter = 0.62 + 0.38 * Math.sin(TAU * (27 * t - 11 * t * t));
          return x * Math.min(1, t / 0.012) * decay(t, 0.55) * flutter;
        }),
        0.05
      )
    )
  );
}

/** Guardrail / rock-wall hit: body thud, bent sheet metal modes and debris. */
function renderCrash(): Channels {
  const length = seconds(0.95);
  const rng = createRng(340);
  const modes = Array.from({ length: 14 }, () => ({
    freq: 240 + Math.pow(rng(), 1.6) * 4200,
    t60: 0.08 + rng() * 0.38,
    level: 0.3 + rng() * 0.7,
  }));
  return normalize(
    [0, 1].map((side) => {
      const ring = generate(length, (t) =>
        modes.reduce(
          (sum, mode) =>
            sum + mode.level * Math.sin(TAU * mode.freq * (1 + side * 0.012) * t) * decay(t, mode.t60),
          0
        )
      );
      const thud = generate(length, (t) => Math.sin(TAU * (62 * t + 1.4 * (1 - Math.exp(-t * 30)))) * decay(t, 0.3));
      const debris = filter(noise(length, createRng(350 + side)), { type: 'bandpass', freq: 2400, q: 0.5 }).map(
        (x, i) => x * (decay(i / SAMPLE_RATE, 0.12) + 0.25 * decay(i / SAMPLE_RATE, 0.8))
      );
      return fadeTail(saturate(mix([ring, 0.13], [thud, 1.1], [debris, 1.3]), 2), 0.08);
    })
  );
}

interface ClickSpec {
  modes: Array<[number, number, number]>;
  snap: number;
  snapFreq: number;
  duration: number;
}

/** Tiny struck-metal click made of decaying modes [freq, t60, level] plus a noise snap. */
function renderClick(spec: ClickSpec, seed: number): Channels {
  const rng = createRng(seed);
  const length = seconds(spec.duration);
  const tuned = spec.modes.map(([freq, t60, level]) => ({
    freq: freq * (0.97 + rng() * 0.06),
    t60: t60 * (0.85 + rng() * 0.3),
    level: level * (0.8 + rng() * 0.4),
  }));
  const ring = generate(length, (t) =>
    tuned.reduce((sum, mode) => sum + mode.level * Math.sin(TAU * mode.freq * t) * decay(t, mode.t60), 0)
  );
  const snap = filter(noise(length, rng), { type: 'bandpass', freq: spec.snapFreq, q: 0.9 }).map(
    (x, i) => x * decay(i / SAMPLE_RATE, 0.006)
  );
  return normalize([fadeTail(mix([ring, 1], [snap, spec.snap]), 0.003)]);
}

const FREEHUB_CLICK: ClickSpec = {
  modes: [[860, 0.02, 0.45], [2950, 0.014, 0.8], [4350, 0.011, 0.9], [6900, 0.007, 0.5]],
  snap: 2.2,
  snapFreq: 5600,
  duration: 0.03,
};

const CHAIN_CLICK: ClickSpec = {
  modes: [[1250, 0.012, 0.6], [2300, 0.01, 0.6], [3700, 0.006, 0.3]],
  snap: 1.4,
  snapFreq: 2900,
  duration: 0.025,
};

/** Derailleur shift: cable click, then the chain dropping onto the next cog. */
function renderShift(): Channels {
  const [first] = renderClick({ ...CHAIN_CLICK, duration: 0.05 }, 390);
  const [second] = renderClick(
    { modes: [[540, 0.05, 0.9], [1680, 0.035, 0.8], [3150, 0.02, 0.5]], snap: 1.6, snapFreq: 2400, duration: 0.09 },
    391
  );
  const offset = seconds(0.055);
  const out = new Float32Array(offset + second.length);
  out.set(first.map((x) => x * 0.55));
  second.forEach((x, i) => {
    out[offset + i] += x;
  });
  return normalize([out]);
}

export const BACKFIRE_VARIANTS = 3;
export const CLICK_VARIANTS = 5;

function variants(name: string, count: number, render: (n: number) => Channels): Array<[string, () => Channels]> {
  return Array.from({ length: count }, (_, n): [string, () => Channels] => [`${name}:${n}`, () => render(n)]);
}

export function effectRenderers(): Array<[string, () => Channels]> {
  return [
    ['tireSqueal', renderTireSqueal],
    ['tireScrub', renderTireScrub],
    ['road', renderRoadRumble],
    ['air', renderAir],
    ['blowOff', renderBlowOff],
    ['collision', renderCrash],
    ['shift', renderShift],
    ...variants('backfire', BACKFIRE_VARIANTS, renderBackfire),
    ...variants('freehub', CLICK_VARIANTS, (n) => renderClick(FREEHUB_CLICK, 360 + n)),
    ...variants('chain', CLICK_VARIANTS, (n) => renderClick(CHAIN_CLICK, 375 + n)),
  ];
}
