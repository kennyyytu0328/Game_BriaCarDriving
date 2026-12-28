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
  saturate,
  seconds,
} from './dsp';

const TAU = Math.PI * 2;

function renderKick(): Channels {
  const length = seconds(0.36);
  const rng = createRng(11);
  let phase = 0;
  const body = generate(length, (t) => {
    const freq = 47 + 95 * Math.exp(-t * 34) + 420 * Math.exp(-t * 260);
    phase += freq / SAMPLE_RATE;
    return Math.sin(TAU * phase) * Math.min(1, decay(Math.max(0, t - 0.05), 0.3));
  });
  const click = filter(noise(length, rng), { type: 'bandpass', freq: 3800, q: 0.8 }).map(
    (x, i) => x * decay(i / SAMPLE_RATE, 0.014)
  );
  return normalize([fadeTail(saturate(mix([body, 1], [click, 0.9]), 1.9), 0.03)]);
}

function renderSnare(): Channels {
  const length = seconds(0.42);
  const tone = generate(
    length,
    (t) =>
      Math.sin(TAU * (188 * t + 1.6 * (1 - Math.exp(-t * 60)))) * decay(t, 0.16) +
      0.5 * Math.sin(TAU * 332 * t) * decay(t, 0.1)
  );
  return normalize(
    [21, 22].map((seed) => {
      const rattle = filterChain(noise(length, createRng(seed)), [
        { type: 'highpass', freq: 1300, q: 0.7 },
        { type: 'peak', freq: 4800, q: 0.9, gainDb: 5 },
      ]).map((x, i) => {
        const t = i / SAMPLE_RATE;
        return x * (0.75 * decay(t, 0.17) + 0.25 * decay(t, 0.42));
      });
      return fadeTail(saturate(mix([tone, 0.85], [rattle, 0.6]), 1.7), 0.03);
    })
  );
}

function renderClap(): Channels {
  const length = seconds(0.34);
  const bursts = [0, 0.011, 0.023, 0.031];
  return normalize(
    [31, 32].map((seed) =>
      fadeTail(
        filterChain(noise(length, createRng(seed)), [
          { type: 'highpass', freq: 750, q: 0.7 },
          { type: 'bandpass', freq: 1550, q: 0.75 },
        ]).map((x, i) => {
          const t = i / SAMPLE_RATE;
          const env = bursts.reduce((sum, start, n) => {
            if (t < start) return sum;
            return sum + decay(t - start, n === bursts.length - 1 ? 0.26 : 0.018);
          }, 0);
          return x * env;
        }),
        0.03
      )
    )
  );
}

/** Metallic noise source: inharmonic square partials blended with white noise. */
function metal(length: number, seed: number): Float32Array {
  const partials = [2.0, 3.0, 4.16, 5.43, 6.79, 8.21].map((ratio) => ratio * (205 + seed * 0.4));
  const ring = generate(length, (t) =>
    partials.reduce((sum, freq) => sum + (Math.sin(TAU * freq * t) > 0 ? 1 : -1), 0)
  );
  return mix([ring, 0.1], [noise(length, createRng(seed)), 0.55]);
}

function renderHat(length: number, t60: number, cutoff: number): Channels {
  return normalize(
    [41, 47].map((seed) =>
      fadeTail(
        filterChain(metal(length, seed), [
          { type: 'highpass', freq: cutoff, q: 0.8 },
          { type: 'highpass', freq: cutoff, q: 0.8 },
        ]).map((x, i) => x * decay(i / SAMPLE_RATE, t60))
      )
    )
  );
}

function renderCrash(): Channels {
  const length = seconds(2.4);
  return normalize(
    [51, 58].map((seed) =>
      fadeTail(
        filterChain(metal(length, seed), [
          { type: 'highpass', freq: 3200, q: 0.7 },
          { type: 'peak', freq: 7600, q: 0.8, gainDb: 4 },
        ]).map((x, i) => {
          const t = i / SAMPLE_RATE;
          return x * (0.55 * decay(t, 0.5) + 0.45 * decay(t, 2.4));
        }),
        0.1
      )
    )
  );
}

function renderTom(): Channels {
  let phase = 0;
  const length = seconds(0.4);
  const body = generate(length, (t) => {
    phase += (105 + 90 * Math.exp(-t * 22)) / SAMPLE_RATE;
    return Math.sin(TAU * phase) * decay(t, 0.38);
  });
  const skin = filter(noise(length, createRng(61)), { type: 'bandpass', freq: 1800, q: 0.7 }).map(
    (x, i) => x * decay(i / SAMPLE_RATE, 0.05)
  );
  return normalize([fadeTail(saturate(mix([body, 1], [skin, 0.6]), 1.4), 0.03)]);
}

function renderShaker(): Channels {
  const length = seconds(0.11);
  return normalize([
    fadeTail(
      filter(noise(length, createRng(71)), { type: 'bandpass', freq: 6800, q: 1.1 }).map((x, i) => {
        const t = i / SAMPLE_RATE;
        return x * Math.min(1, t / 0.018) * decay(Math.max(0, t - 0.018), 0.1);
      })
    ),
  ]);
}

/** Sub drop + noise burst that lands on the first beat of a big section. */
function renderImpact(): Channels {
  const length = seconds(1.8);
  let phase = 0;
  const sub = generate(length, (t) => {
    phase += (32 + 60 * Math.exp(-t * 5)) / SAMPLE_RATE;
    return Math.sin(TAU * phase) * decay(t, 1.6);
  });
  return normalize(
    [81, 82].map((seed) => {
      const air = filter(noise(length, createRng(seed)), { type: 'lowpass', freq: 2400, q: 0.6 }).map(
        (x, i) => x * decay(i / SAMPLE_RATE, 1.1)
      );
      return fadeTail(mix([sub, 1], [air, 0.45]), 0.1);
    })
  );
}

/** Upward noise sweep; two seconds long and stretched to the bar length by the player. */
function renderRiser(): Channels {
  const length = seconds(2);
  return normalize(
    [91, 92].map((seed) => {
      const source = noise(length, createRng(seed));
      let low = 0;
      let band = 0;
      // State-variable filter so the centre frequency can sweep per sample
      return fadeTail(
        source.map((x, i) => {
          const p = i / length;
          const f = 2 * Math.sin((Math.PI * (350 * Math.pow(20, p))) / SAMPLE_RATE);
          low += f * band;
          band += f * (x - low - 0.55 * band);
          return band * p * p;
        }),
        0.015
      );
    })
  );
}

export const DRUM_RENDERERS = {
  kick: renderKick,
  snare: renderSnare,
  clap: renderClap,
  hatClosed: () => renderHat(seconds(0.07), 0.06, 7200),
  hatOpen: () => renderHat(seconds(0.3), 0.3, 6400),
  crash: renderCrash,
  tom: renderTom,
  shaker: renderShaker,
  impact: renderImpact,
  riser: renderRiser,
} as const;

export type DrumName = keyof typeof DRUM_RENDERERS;
