import { renderAllSamples } from './renderSamples';

const samples = renderAllSamples();
const transfer = samples.flatMap(([, channels]) => channels.map((channel) => channel.buffer as ArrayBuffer));
postMessage(samples, { transfer });
