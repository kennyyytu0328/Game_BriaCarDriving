import { Channels } from './dsp';
import { DRUM_RENDERERS } from './drumSamples';
import { INSTRUMENTS, InstrumentName } from './synthSamples';
import { effectRenderers, engineRenderers } from './vehicleSamples';

export type RenderedSamples = Array<[name: string, channels: Channels]>;

export function instrumentSampleName(instrument: InstrumentName, zone: number): string {
  return `${instrument}:${zone}`;
}

/** Renders every sample the game uses. CPU heavy (~1s): call it from the worker. */
export function renderAllSamples(): RenderedSamples {
  const renderers: Array<[string, () => Channels]> = [
    ...Object.entries(DRUM_RENDERERS),
    ...(Object.keys(INSTRUMENTS) as InstrumentName[]).flatMap((id) =>
      INSTRUMENTS[id].zones.map((zone): [string, () => Channels] => [
        instrumentSampleName(id, zone),
        () => INSTRUMENTS[id].render(zone),
      ])
    ),
    ...engineRenderers(),
    ...effectRenderers(),
  ];
  return renderers.map(([name, render]) => [name, render()]);
}
