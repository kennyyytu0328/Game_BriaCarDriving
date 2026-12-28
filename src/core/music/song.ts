/**
 * Compact song format: melodies are written as "NOTE:LENGTH" tokens (length in 16th notes,
 * "-" is a rest), rhythms as 16-character bar patterns, chords as names such as "Fmaj7".
 */

export const STEPS_PER_BAR = 16;

export type DrumVoice = 'kick' | 'snare' | 'clap' | 'hatClosed' | 'hatOpen' | 'shaker' | 'tom';
export type LeadSound = 'saw' | 'epiano' | 'mallet' | 'softsaw';

/** Pattern characters: X accent, x normal, . ghost, - rest. */
export type DrumPattern = Partial<Record<DrumVoice, string>>;

export interface SectionDefinition {
  chords: string[];
  drums?: DrumPattern;
  /** Drum pattern for the final bar, usually a fill. */
  fill?: DrumPattern;
  /** Bass rhythm: r root, o octave up, f fifth, - rest. */
  bass?: string;
  lead?: { sound: LeadSound; notes: string; level?: number };
  /** Sustained pad level. */
  pad?: number;
  /** Rhythmic chord stabs and the sound that plays them. */
  stabs?: { sound: 'saw' | 'epiano'; pattern: string; level: number };
  /** Palm-muted (x) and ringing (X) distorted power chords. */
  guitar?: string;
  /** 16th-note arpeggio level. */
  arp?: number;
  impact?: boolean;
  /** Bars of noise riser leading into the next section. */
  riserBars?: number;
}

export interface SongDefinition {
  label: string;
  bpm: number;
  /** 0..0.33, delays every second 16th note. */
  swing: number;
  /** How far the music ducks under each kick, 0..1. */
  pump: number;
  /** Delay time in 16th notes. */
  echoSteps: number;
  sections: SectionDefinition[];
}

export interface NoteEvent {
  midi: number;
  steps: number;
}

export interface CompiledBar {
  section: SectionDefinition;
  drums: DrumPattern;
  chord: number[];
  root: number;
  /** Lead notes keyed by step within the bar. */
  lead: Map<number, NoteEvent>;
  isSectionStart: boolean;
  startsRiser: boolean;
}

const PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORD_TONES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  '6': [0, 4, 7, 9],
  sus4: [0, 5, 7],
  add9: [0, 4, 7, 14],
};

function pitchClass(letter: string, accidental: string): number {
  return PITCH_CLASS[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
}

export function parseNotes(source: string): Array<NoteEvent & { start: number }> {
  let start = 0;
  return source
    .trim()
    .split(/\s+/)
    .flatMap((token) => {
      const match = /^(?:-|([A-G])([#b]?)(\d)):(\d+)$/.exec(token);
      if (!match) throw new Error(`Invalid note token: ${token}`);
      const [, letter, accidental, octave, length] = match;
      const event = { start, steps: Number(length) };
      start += event.steps;
      if (!letter) return [];
      return [{ ...event, midi: pitchClass(letter, accidental) + (Number(octave) + 1) * 12 }];
    });
}

/** Voices a chord around middle C so consecutive chords stay close together. */
export function parseChord(name: string): { root: number; notes: number[] } {
  const match = /^([A-G])([#b]?)(.*)$/.exec(name);
  const tones = match && CHORD_TONES[match[3]];
  if (!match || !tones) throw new Error(`Invalid chord: ${name}`);
  const pitch = (pitchClass(match[1], match[2]) + 12) % 12;
  const notes = tones
    .map((tone) => 55 + ((((pitch + tone - 55) % 12) + 12) % 12))
    .sort((a, b) => a - b);
  // Bass roots sit between E1 (28) and D#2 (39)
  return { root: 28 + ((pitch - 4 + 12) % 12), notes };
}

export function compileSong(song: SongDefinition): CompiledBar[] {
  return song.sections.flatMap((section) => {
    const notes = section.lead ? parseNotes(section.lead.notes) : [];
    const bars = section.chords.length;
    return section.chords.map((chordName, bar): CompiledBar => {
      const { root, notes: chord } = parseChord(chordName);
      const isLast = bar === bars - 1;
      return {
        section,
        drums: (isLast && section.fill) || section.drums || {},
        chord,
        root,
        lead: new Map(
          notes
            .filter((note) => Math.floor(note.start / STEPS_PER_BAR) === bar)
            .map((note) => [note.start % STEPS_PER_BAR, { midi: note.midi, steps: note.steps }])
        ),
        isSectionStart: bar === 0,
        startsRiser: section.riserBars !== undefined && bar === bars - section.riserBars,
      };
    });
  });
}
