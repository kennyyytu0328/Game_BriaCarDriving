import { DrumPattern, SectionDefinition, SongDefinition } from './song';

const chords = (names: string): string[] => names.split(' ');

// =========================================================================
// EUROBEAT — D minor, 154 BPM. Supersaw hook, double-tracked guitars, galloping bass.
// =========================================================================
const EURO_BEAT: DrumPattern = {
  kick: 'X---X---X---X---',
  clap: '----X-------X---',
  snare: '----x-------x---',
  hatOpen: '--x---x---x---x-',
  hatClosed: 'x.-.x.-.x.-.x.-.',
};
const EURO_FILL: DrumPattern = {
  kick: 'X---X---X-------',
  clap: '----X-------X---',
  snare: '----x---x-xxXxXX',
  tom: '----------x-x-x-',
  hatOpen: '--x---x---------',
};
const EURO_BUILD: DrumPattern = {
  kick: 'X---X---X---X---',
  snare: 'x---x---x---x---',
  hatOpen: '--x---x---x---x-',
};
const EURO_ROLL: DrumPattern = { snare: 'x.x.x.x.xxxxXXXX', kick: 'X---X---X-X-----' };

const EURO_RIFF = `
  D5:1 D5:1 A5:1 D5:1 F5:1 D5:1 A5:1 D5:1 G5:1 D5:1 F5:1 D5:1 E5:1 D5:1 C5:2
  D5:1 D5:1 A5:1 D5:1 F5:1 D5:1 A5:1 D5:1 C6:2 A5:2 G5:2 F5:2
  D5:1 D5:1 Bb5:1 D5:1 F5:1 D5:1 Bb5:1 D5:1 A5:1 D5:1 G5:1 D5:1 F5:1 D5:1 G5:2
  E5:1 E5:1 C6:1 E5:1 G5:1 E5:1 C6:1 E5:1 Bb5:2 A5:2 G5:2 E5:2
  D5:1 D5:1 A5:1 D5:1 F5:1 D5:1 A5:1 D5:1 G5:1 D5:1 F5:1 D5:1 E5:1 D5:1 C5:2
  F5:1 F5:1 C6:1 F5:1 A5:1 F5:1 C6:1 F5:1 D6:2 C6:2 A5:2 F5:2
  G5:1 G5:1 D6:1 G5:1 Bb5:1 G5:1 D6:1 G5:1 C6:1 G5:1 Bb5:1 G5:1 A5:1 G5:1 F5:2
  E5:2 A5:2 C#6:2 E6:4 D6:2 C#6:2 A5:2`;

const euroRiff: SectionDefinition = {
  chords: chords('Dm Dm Bb C Dm F Gm A'),
  drums: EURO_BEAT,
  fill: EURO_FILL,
  bass: 'r-ror-ror-ror-ro',
  guitar: 'X-------X-----x-',
  lead: { sound: 'saw', notes: EURO_RIFF },
  pad: 0.5,
  impact: true,
};

const euroVerse: SectionDefinition = {
  chords: chords('Dm Bb C Am Dm Bb Gm A'),
  drums: EURO_BEAT,
  fill: EURO_FILL,
  bass: 'r-oor-oor-oor-oo',
  guitar: 'x-xxx-xxx-xxx-xx',
  lead: {
    sound: 'epiano',
    notes: `
      A4:3 D5:3 F5:2 E5:3 D5:3 C5:2
      D5:6 Bb4:2 D5:4 F5:4
      E5:3 C5:3 G4:2 C5:3 D5:3 E5:2
      C5:8 -:4 E5:2 G5:2
      F5:3 E5:3 D5:2 A5:6 G5:2
      F5:3 D5:3 Bb4:2 D5:6 F5:2
      G5:3 F5:3 D5:2 G5:4 Bb5:4
      A5:8 -:2 E5:2 F5:2 G5:2`,
    level: 1.25,
  },
  arp: 0.5,
};

const euroPreChorus: SectionDefinition = {
  chords: chords('Gm Am Bb A'),
  drums: EURO_BUILD,
  fill: EURO_ROLL,
  bass: 'r-r-r-r-r-r-r-r-',
  guitar: 'X---------------',
  lead: {
    sound: 'softsaw',
    notes: `
      Bb4:4 D5:4 G5:6 F5:2
      E5:4 C5:4 A5:8
      Bb5:4 A5:4 F5:6 G5:2
      G5:4 A5:4 C#6:8`,
  },
  pad: 0.9,
  arp: 0.6,
  riserBars: 2,
};

const euroChorus: SectionDefinition = {
  chords: chords('Bb C Am Dm Bb C A7 Dm'),
  drums: { ...EURO_BEAT, hatClosed: 'xxxxxxxxxxxxxxxx' },
  fill: EURO_FILL,
  bass: 'r-ror-ror-ror-ro',
  guitar: 'X-----x-X-----x-',
  lead: {
    sound: 'saw',
    notes: `
      D5:2 F5:2 A5:3 G5:3 F5:2 G5:4
      E5:2 G5:2 C6:3 Bb5:3 A5:2 G5:4
      A5:6 E5:2 G5:4 E5:4
      F5:3 E5:3 D5:6 A4:2 C5:2
      D5:2 F5:2 Bb5:3 A5:3 G5:2 F5:4
      G5:3 A5:3 Bb5:2 C6:4 Bb5:2 A5:2
      A5:4 C#6:4 E6:3 D6:3 C#6:2
      D6:10 -:2 A4:2 C5:2`,
  },
  stabs: { sound: 'saw', pattern: '--x---x---x---x-', level: 0.8 },
  pad: 0.6,
  arp: 0.4,
  impact: true,
};

const euroBreak: SectionDefinition = {
  chords: chords('Bb F C Dm Bb F Gm A'),
  drums: { hatClosed: 'x-.-x-.-x-.-x-.-', clap: '------------x---' },
  fill: EURO_ROLL,
  lead: {
    sound: 'softsaw',
    notes: `
      D5:8 F5:8 C5:12 A4:4 E5:8 G5:8 F5:12 D5:4
      D5:8 Bb5:8 A5:12 F5:4 G5:8 Bb5:8 A5:8 C#6:8`,
  },
  stabs: { sound: 'epiano', pattern: 'x-----x---x-----', level: 0.9 },
  pad: 1.1,
  arp: 0.7,
  riserBars: 4,
  impact: true,
};

const EUROBEAT: SongDefinition = {
  label: 'Eurobeat',
  bpm: 154,
  swing: 0,
  pump: 0.45,
  echoSteps: 3,
  sections: [
    euroRiff, euroVerse, euroPreChorus, euroChorus, euroChorus,
    euroRiff, euroBreak, euroChorus, euroChorus,
  ],
};

// =========================================================================
// SYNTHWAVE — A minor, 108 BPM. Night-street groove: sub bass, wide pads, rolling hats.
// =========================================================================
const WAVE_BEAT: DrumPattern = {
  kick: 'X------x--X-----',
  snare: '----X-------X---',
  clap: '----x-------x---',
  hatClosed: 'x-x.x-xxx-x.x.xx',
  hatOpen: '------x-------x-',
};
const WAVE_FILL: DrumPattern = {
  kick: 'X------x--X-----',
  snare: '----X-----x-Xxxx',
  tom: '--------x--x--x-',
  hatClosed: 'x-x.x-xx--------',
};
const WAVE_CHORUS_BEAT: DrumPattern = {
  ...WAVE_BEAT,
  kick: 'X---x-x-X---x---',
  shaker: 'x.x.x.x.x.x.x.x.',
};

const waveIntro: SectionDefinition = {
  chords: chords('Am7 Am7 Fmaj7 G'),
  drums: { hatClosed: 'x-.-x-.-x-.-x-..', kick: 'X---------------' },
  fill: WAVE_FILL,
  pad: 1,
  arp: 1,
  riserBars: 2,
};

const waveVerse: SectionDefinition = {
  chords: chords('Am7 Am7 Fmaj7 Fmaj7 Cadd9 Cadd9 G Em7'),
  drums: WAVE_BEAT,
  fill: WAVE_FILL,
  bass: 'r--r--r---r-r-o-',
  lead: {
    sound: 'epiano',
    notes: `
      E5:6 D5:2 C5:8 -:8 A4:4 C5:4
      A4:12 C5:4 -:8 C5:4 D5:4
      E5:6 D5:2 G4:8 -:8 C5:4 E5:4
      D5:12 B4:4 -:8 B4:4 D5:4`,
    level: 1.3,
  },
  pad: 0.8,
  arp: 0.7,
  impact: true,
};

const waveChorus: SectionDefinition = {
  chords: chords('Fmaj7 G Am7 Em7 Fmaj7 G Cadd9 E7'),
  drums: WAVE_CHORUS_BEAT,
  fill: WAVE_FILL,
  bass: 'r-rr-rr-r-rr-ro-',
  lead: {
    sound: 'saw',
    notes: `
      C5:4 A4:2 C5:6 D5:2 E5:2
      D5:6 B4:2 G4:4 B4:4
      C5:4 E5:4 A5:6 G5:2
      G5:3 E5:3 B4:6 D5:4
      C5:4 A4:2 C5:6 E5:2 F5:2
      G5:6 F5:2 D5:4 G5:4
      E5:6 G5:2 C6:6 B5:2
      B5:4 G#5:4 E5:8`,
  },
  stabs: { sound: 'saw', pattern: '---x--x----x--x-', level: 0.5 },
  pad: 1,
  arp: 0.8,
  impact: true,
};

const waveBreak: SectionDefinition = {
  chords: chords('Fmaj7 Em7 Am7 G'),
  drums: { kick: 'X-------X-------', shaker: 'x.x.x.x.x.x.x.x.' },
  fill: WAVE_FILL,
  bass: 'r---------------',
  stabs: { sound: 'epiano', pattern: 'x--x--x---------', level: 1.1 },
  pad: 1.2,
  arp: 0.9,
  riserBars: 2,
};

const SYNTHWAVE: SongDefinition = {
  label: 'Synthwave',
  bpm: 108,
  swing: 0.08,
  pump: 0.5,
  echoSteps: 3,
  sections: [waveIntro, waveVerse, waveChorus, waveVerse, waveBreak, waveChorus, waveChorus],
};

// =========================================================================
// COASTAL BREEZE — C major, 118 BPM. Tropical house: mallets, e-piano, pumping saw chords.
// =========================================================================
const COAST_LIGHT: DrumPattern = {
  kick: 'X---X---X---X---',
  clap: '----x-------x---',
  shaker: 'x.x.x.x.x.x.x.x.',
};
const COAST_BEAT: DrumPattern = {
  kick: 'X---X---X---X---',
  clap: '----X-------X--.',
  snare: '----.-------.---',
  hatOpen: '--x---x---x---x-',
  shaker: 'x.xxx.xxx.xxx.xx',
  tom: '---.------.-----',
};
const COAST_FILL: DrumPattern = {
  kick: 'X---X---X-------',
  clap: '----X-------X-xx',
  snare: '--------x-x-xxxx',
  shaker: 'x.xxx.xx--------',
};
const COAST_PROGRESSION = chords('Fmaj7 G6 Em7 Am7 Fmaj7 G6 Dm7 G');

const coastVerse: SectionDefinition = {
  chords: COAST_PROGRESSION,
  drums: COAST_LIGHT,
  fill: COAST_FILL,
  bass: 'r--r--o-r--r--f-',
  lead: {
    sound: 'mallet',
    notes: `
      -:4 G5:2 E5:2 -:2 C5:2 D5:4
      -:4 B4:2 D5:2 -:2 E5:2 G5:4
      -:4 G5:2 E5:2 -:2 B4:2 D5:4
      E5:8 -:8
      -:4 A5:2 G5:2 -:2 E5:2 C5:4
      -:4 G5:2 E5:2 -:2 D5:2 B4:4
      -:4 F5:2 A5:2 -:2 C6:2 A5:4
      G5:8 -:8`,
  },
  stabs: { sound: 'epiano', pattern: 'x--x--x---x-----', level: 1.6 },
  pad: 0.9,
};

const coastBuild: SectionDefinition = {
  chords: chords('Fmaj7 G6 Am7 G'),
  drums: { kick: 'X---X---X---X---', clap: 'x---x---x---x---', shaker: 'xxxxxxxxxxxxxxxx' },
  fill: { clap: 'x-x-x-x-xxxxXXXX' },
  stabs: { sound: 'saw', pattern: 'x--x--x--x--x-x-', level: 0.6 },
  pad: 1,
  arp: 0.9,
  riserBars: 4,
};

const coastDrop: SectionDefinition = {
  chords: COAST_PROGRESSION,
  drums: COAST_BEAT,
  fill: COAST_FILL,
  bass: '--rr--ro--rr--of',
  lead: {
    sound: 'mallet',
    notes: `
      E5:3 G5:3 A5:2 G5:3 E5:3 C5:2
      D5:3 E5:3 G5:2 E5:4 D5:4
      B4:3 D5:3 G5:2 B5:3 A5:3 G5:2
      E5:8 -:2 C5:2 D5:2 E5:2
      E5:3 G5:3 A5:2 C6:3 A5:3 G5:2
      B5:3 A5:3 G5:2 D5:4 G5:4
      A5:3 F5:3 D5:2 F5:3 A5:3 C6:2
      B5:6 A5:2 G5:4 D5:4`,
    level: 1.3,
  },
  stabs: { sound: 'saw', pattern: 'x--x--x--x--x-x-', level: 1.3 },
  pad: 0.8,
  arp: 0.35,
  impact: true,
};

const COASTAL_BREEZE: SongDefinition = {
  label: 'Coastal Breeze',
  bpm: 118,
  swing: 0.12,
  pump: 0.65,
  echoSteps: 3,
  sections: [coastVerse, coastBuild, coastDrop, coastDrop, coastVerse, coastBuild, coastDrop],
};

export const SONGS = {
  eurobeat: EUROBEAT,
  synthwave: SYNTHWAVE,
  coastal: COASTAL_BREEZE,
} as const;

export type SongId = keyof typeof SONGS;
