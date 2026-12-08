/**
 * Translator between the hit list (the single source of truth shared by live
 * playing, the step editor and the score) and a notation model that maps 1:1
 * onto VexFlow objects.
 *
 *   hits ──toNotation──▶ Score ──render──▶ VexFlow SVG
 *   hits ◀─fromNotation── Score            (round-trip, see tests)
 *   hits ◀─applyStaffClick── click on staff position + time slot
 */
import { DRUMS, PITCH_DEFAULT_DRUM, type Articulation, type DrumId } from '../domain/drums';
import {
  PPQ, slotsPerBeat, ticksPerSlot, uid, type DrumHit, type GridResolution, type Project,
} from '../domain/project';

export interface NoteHead {
  hitId: string;
  drum: DrumId;
  articulation: Articulation;
  velocity: number;
}

export interface Tickable {
  rest: boolean;
  /** slot index inside the bar */
  slot: number;
  /** number of grid slots this tickable spans */
  span: number;
  /** VexFlow duration without dots: '32' | '16' | '8' | 'q' | 'h' | 'w' */
  duration: string;
  dots: number;
  heads: NoteHead[];
}

export interface Beat {
  tickables: Tickable[];
  /** render these as a 3:2 tuplet */
  triplet: boolean;
}

export interface Voice {
  /** 'up' = hands (stems up), 'down' = feet (stems down) */
  stem: 'up' | 'down';
  beats: Beat[];
  /** true if the voice has no notes in this bar */
  empty: boolean;
}

export interface Measure {
  index: number;
  voices: Voice[];
}

export interface Score {
  resolution: GridResolution;
  beatsPerBar: number;
  slotsPerBeat: number;
  measures: Measure[];
}

/** Duration (in slots, within one beat) → [vexflow duration, dots]. */
function durationTable(res: GridResolution): Record<number, [string, number]> {
  switch (res) {
    case '8': return { 1: ['8', 0], 2: ['q', 0] };
    case '16': return { 1: ['16', 0], 2: ['8', 0], 3: ['8', 1], 4: ['q', 0] };
    case '32': return { 1: ['32', 0], 2: ['16', 0], 3: ['16', 1], 4: ['8', 0], 6: ['8', 1], 7: ['8', 2], 8: ['q', 0] };
    // inside a triplet bracket: 1 slot = triplet eighth, 2 slots = triplet quarter
    case '8t': return { 1: ['8', 0], 2: ['q', 0], 3: ['q', 0] };
  }
}

/** Split a span into representable pieces, largest first. */
function splitSpan(span: number, table: Record<number, [string, number]>): number[] {
  const sizes = Object.keys(table).map(Number).sort((a, b) => b - a);
  const out: number[] = [];
  let left = span;
  while (left > 0) {
    const s = sizes.find((x) => x <= left)!;
    out.push(s);
    left -= s;
  }
  return out;
}

export function slotOfTick(tick: number, res: GridResolution): number {
  return Math.round(tick / ticksPerSlot(res));
}

export function toNotation(project: Pick<Project, 'hits' | 'bars' | 'beatsPerBar' | 'resolution'>): Score {
  const res = project.resolution;
  const spb = slotsPerBeat(res);
  const slotsPerBar = spb * project.beatsPerBar;
  const table = durationTable(res);

  // bucket hits: bar → voice → slot → heads
  type Buckets = Map<number, NoteHead[]>;
  const bars: { up: Buckets; down: Buckets }[] = Array.from({ length: project.bars }, () => ({
    up: new Map(), down: new Map(),
  }));
  const totalSlots = slotsPerBar * project.bars;
  for (const h of project.hits) {
    const s = slotOfTick(h.tick, res);
    if (s < 0 || s >= totalSlots) continue;
    const bar = Math.floor(s / slotsPerBar);
    const voice = DRUMS[h.drum].foot ? 'down' : 'up';
    const slot = s % slotsPerBar;
    const bucket = bars[bar][voice];
    const list = bucket.get(slot) ?? [];
    // one head per drum per slot
    if (!list.some((x) => x.drum === h.drum)) {
      list.push({ hitId: h.id, drum: h.drum, articulation: h.articulation, velocity: h.velocity });
    }
    bucket.set(slot, list);
  }

  const measures: Measure[] = bars.map((bar, index) => ({
    index,
    voices: (['up', 'down'] as const).map((stem) => {
      const bucket = bar[stem];
      const beats: Beat[] = [];
      for (let beat = 0; beat < project.beatsPerBar; beat++) {
        const start = beat * spb;
        const onsets: number[] = [];
        for (let i = 0; i < spb; i++) if (bucket.has(start + i)) onsets.push(i);
        const tickables: Tickable[] = [];
        const pushRests = (from: number, span: number) => {
          let pos = from;
          for (const piece of splitSpan(span, table)) {
            const [duration, dots] = table[piece];
            tickables.push({ rest: true, slot: start + pos, span: piece, duration, dots, heads: [] });
            pos += piece;
          }
        };
        if (onsets.length === 0) {
          // a whole empty beat is one quarter rest (no tuplet needed)
          tickables.push({ rest: true, slot: start, span: spb, duration: 'q', dots: 0, heads: [] });
          beats.push({ tickables, triplet: false });
          continue;
        }
        if (onsets[0] > 0) pushRests(0, onsets[0]);
        onsets.forEach((o, i) => {
          const end = i + 1 < onsets.length ? onsets[i + 1] : spb;
          const pieces = splitSpan(end - o, table);
          const [duration, dots] = table[pieces[0]];
          tickables.push({
            rest: false, slot: start + o, span: pieces[0], duration, dots,
            heads: bucket.get(start + o)!,
          });
          if (pieces.length > 1) pushRests(o + pieces[0], end - o - pieces[0]);
        });
        let triplet = res === '8t';
        if (triplet && tickables.length === 1) {
          // single note on the beat with nothing else → plain quarter
          tickables[0].duration = 'q';
          triplet = false;
        }
        beats.push({ tickables, triplet });
      }
      const empty = !beats.some((b) => b.tickables.some((t) => !t.rest));
      return { stem, beats, empty };
    }),
  }));

  return { resolution: res, beatsPerBar: project.beatsPerBar, slotsPerBeat: spb, measures };
}

/** Score → hits (inverse of toNotation, used by tests and MusicXML-style import). */
export function fromNotation(score: Score): Omit<DrumHit, 'id'>[] {
  const step = PPQ / score.slotsPerBeat;
  const slotsPerBar = score.slotsPerBeat * score.beatsPerBar;
  const out: Omit<DrumHit, 'id'>[] = [];
  for (const m of score.measures) {
    for (const v of m.voices) {
      for (const b of v.beats) {
        for (const t of b.tickables) {
          if (t.rest) continue;
          for (const h of t.heads) {
            out.push({
              drum: h.drum, articulation: h.articulation, velocity: h.velocity,
              tick: (m.index * slotsPerBar + t.slot) * step,
            });
          }
        }
      }
    }
  }
  return out.sort((a, b) => a.tick - b.tick || a.drum.localeCompare(b.drum));
}

/** Staff pitch (e.g. 'c/5') ↔ staff step index; step 0 = bottom line (E4). */
const STEP_NAMES = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
export function pitchFromStep(step: number): string {
  const n = step + 2 + 4 * 7; // E4 = 2 + 28
  return `${STEP_NAMES[((n % 7) + 7) % 7]}/${Math.floor(n / 7)}`;
}

export interface StaffClick {
  /** absolute grid slot (0..totalSlots-1) */
  slot: number;
  /** staff pitch like 'c/5' */
  pitch: string;
}

/**
 * Notation → hits editing: clicking a staff position toggles the drum that
 * lives there. `forced` lets the toolbar pick a specific drum/articulation.
 */
export function applyStaffClick(
  hits: DrumHit[],
  click: StaffClick,
  res: GridResolution,
  forced: { drum: DrumId | 'auto'; articulation: Articulation; velocity: number },
): DrumHit[] {
  const drum = forced.drum === 'auto' ? PITCH_DEFAULT_DRUM[click.pitch] : forced.drum;
  if (!drum) return hits;
  const step = ticksPerSlot(res);
  const tick = click.slot * step;
  // remove any hit at this slot drawn at the same staff position
  const samePos = hits.filter(
    (h) => slotOfTick(h.tick, res) === click.slot && DRUMS[h.drum].pitch === DRUMS[drum].pitch,
  );
  if (samePos.some((h) => h.drum === drum)) {
    const ids = new Set(samePos.map((h) => h.id));
    return hits.filter((h) => !ids.has(h.id));
  }
  const ids = new Set(samePos.map((h) => h.id));
  return [
    ...hits.filter((h) => !ids.has(h.id)),
    { id: uid(), drum, tick, velocity: forced.articulation === 'ghost' ? 40 : forced.velocity, articulation: forced.articulation },
  ];
}
