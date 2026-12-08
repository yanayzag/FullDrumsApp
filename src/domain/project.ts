import type { Articulation, DrumId } from './drums';

export const PPQ = 480;

export type GridResolution = '8' | '16' | '32' | '8t';

export interface DrumHit {
  id: string;
  drum: DrumId;
  /** position in ticks from the start of the pattern (PPQ ticks per quarter) */
  tick: number;
  /** 1..127 */
  velocity: number;
  articulation: Articulation;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  archived: boolean;
  bpm: number;
  /** beats per bar; the beat unit is always a quarter note */
  beatsPerBar: number;
  bars: number;
  resolution: GridResolution;
  hits: DrumHit[];
}

export const RESOLUTIONS: { id: GridResolution; label: string; slotsPerBeat: number }[] = [
  { id: '8', label: '1/8', slotsPerBeat: 2 },
  { id: '16', label: '1/16', slotsPerBeat: 4 },
  { id: '32', label: '1/32', slotsPerBeat: 8 },
  { id: '8t', label: '1/8 טריולה', slotsPerBeat: 3 },
];

export function slotsPerBeat(res: GridResolution): number {
  return RESOLUTIONS.find((r) => r.id === res)!.slotsPerBeat;
}
export function ticksPerSlot(res: GridResolution): number {
  return PPQ / slotsPerBeat(res);
}
export function ticksPerBar(p: Pick<Project, 'beatsPerBar'>): number {
  return p.beatsPerBar * PPQ;
}
export function patternTicks(p: Pick<Project, 'beatsPerBar' | 'bars'>): number {
  return p.bars * ticksPerBar(p);
}
export function totalSlots(p: Pick<Project, 'beatsPerBar' | 'bars' | 'resolution'>): number {
  return p.bars * p.beatsPerBar * slotsPerBeat(p.resolution);
}

let idCounter = 0;
export function uid(prefix = 'h'): string {
  idCounter = (idCounter + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createProject(name: string, partial: Partial<Project> = {}): Project {
  const now = Date.now();
  return {
    id: uid('p'),
    name,
    createdAt: now,
    updatedAt: now,
    archived: false,
    bpm: 100,
    beatsPerBar: 4,
    bars: 2,
    resolution: '16',
    hits: [],
    ...partial,
  };
}

/** A basic rock beat so a new user immediately hears something. */
export function demoHits(): DrumHit[] {
  const hits: DrumHit[] = [];
  const add = (drum: DrumId, tick: number, velocity = 100, articulation: Articulation = 'normal') =>
    hits.push({ id: uid(), drum, tick, velocity, articulation });
  for (let bar = 0; bar < 2; bar++) {
    const b = bar * 4 * PPQ;
    for (let i = 0; i < 8; i++) add('hhClosed', b + i * 240, i % 2 === 0 ? 100 : 70);
    add('kick', b);
    add('kick', b + 2 * PPQ);
    add('kick', b + 2 * PPQ + 240);
    add('snare', b + PPQ, 110);
    add('snare', b + 3 * PPQ, 110);
    add('snare', b + 3 * PPQ + 360, 40, 'ghost');
  }
  add('crash', 0, 115);
  return hits;
}

export function sortHits(hits: DrumHit[]): DrumHit[] {
  return [...hits].sort((a, b) => a.tick - b.tick || a.drum.localeCompare(b.drum));
}
