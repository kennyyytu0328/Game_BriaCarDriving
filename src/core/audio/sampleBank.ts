import { SAMPLE_RATE } from './dsp';
import { RenderedSamples, renderAllSamples } from './renderSamples';

export type SampleBank = ReadonlyMap<string, AudioBuffer>;

/** Renders the samples off the main thread; falls back to rendering inline if workers fail. */
export function loadSamples(): Promise<RenderedSamples> {
  return new Promise<RenderedSamples>((resolve, reject) => {
    const worker = new Worker(new URL('./sampleWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<RenderedSamples>) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || 'Audio sample worker failed to start'));
    };
  }).catch((error: unknown) => {
    console.warn('Rendering audio samples on the main thread:', error);
    return renderAllSamples();
  });
}

export function createSampleBank(ctx: BaseAudioContext, samples: RenderedSamples): SampleBank {
  return new Map(
    samples.map(([name, channels]) => {
      const buffer = ctx.createBuffer(channels.length, channels[0].length, SAMPLE_RATE);
      channels.forEach((channel, index) => buffer.getChannelData(index).set(channel));
      return [name, buffer];
    })
  );
}

export function getSample(bank: SampleBank, name: string): AudioBuffer {
  const buffer = bank.get(name);
  if (!buffer) throw new Error(`Unknown audio sample: ${name}`);
  return buffer;
}
