import { beforeEach, describe, expect, it } from 'vitest';
import { deleteBarHits, hitsInBar, insertBarHits, trimHits } from '../src/domain/bars';
import { PPQ, createProject, uid, type DrumHit } from '../src/domain/project';
import { fromNotation, toNotation } from '../src/notation/model';
import { useProject } from '../src/state/projectStore';

const BAR = 4 * PPQ;
const shape = { beatsPerBar: 4 };
const hit = (drum: DrumHit['drum'], tick: number): DrumHit => ({ id: uid(), drum, tick, velocity: 100, articulation: 'normal' });
const ticks = (hs: DrumHit[]) => hs.map((h) => `${h.drum}@${h.tick}`).sort();

// bar 0: kick, bar 1: snare, bar 2: crash
const base = () => [hit('kick', 0), hit('snare', BAR + PPQ), hit('crash', 2 * BAR)];

describe('bar operations (pure)', () => {
  it('inserts an empty bar in the middle and shifts only later hits', () => {
    expect(ticks(insertBarHits(base(), shape, 1))).toEqual(ticks([
      hit('kick', 0), hit('snare', 2 * BAR + PPQ), hit('crash', 3 * BAR),
    ]));
  });

  it('inserts before the first bar and after the last bar', () => {
    expect(ticks(insertBarHits(base(), shape, 0))).toEqual(ticks([
      hit('kick', BAR), hit('snare', 2 * BAR + PPQ), hit('crash', 3 * BAR),
    ]));
    expect(ticks(insertBarHits(base(), shape, 3))).toEqual(ticks(base()));
  });

  it('duplicates a bar right after itself with fresh ids', () => {
    const src = base();
    const out = insertBarHits(src, shape, 2, 1);
    expect(ticks(out)).toEqual(ticks([
      hit('kick', 0), hit('snare', BAR + PPQ), hit('snare', 2 * BAR + PPQ), hit('crash', 3 * BAR),
    ]));
    expect(new Set(out.map((h) => h.id)).size).toBe(out.length);
  });

  it('deletes a bar with its hits and pulls later bars back', () => {
    expect(ticks(deleteBarHits(base(), shape, 1))).toEqual(ticks([hit('kick', 0), hit('crash', BAR)]));
    expect(ticks(deleteBarHits(base(), shape, 0))).toEqual(ticks([hit('snare', PPQ), hit('crash', BAR)]));
  });

  it('trims hits past the end and counts hits per bar', () => {
    expect(ticks(trimHits(base(), shape, 2))).toEqual(ticks([hit('kick', 0), hit('snare', BAR + PPQ)]));
    expect(hitsInBar(base(), shape, 1)).toBe(1);
    expect(hitsInBar(base(), shape, 3)).toBe(0);
  });

  it('works in 3/4', () => {
    const b3 = 3 * PPQ;
    const hs = [hit('kick', 0), hit('snare', b3)];
    expect(ticks(insertBarHits(hs, { beatsPerBar: 3 }, 1))).toEqual(ticks([hit('kick', 0), hit('snare', 2 * b3)]));
  });
});

describe('bar operations (store + undo)', () => {
  beforeEach(() => {
    useProject.getState().load(createProject('t', { bars: 3, hits: base() }));
  });
  const st = () => useProject.getState();

  it('duplicate → delete → undo/redo restores bars and hits together', () => {
    st().insertBar(1, 0); // duplicate bar 0
    expect(st().project.bars).toBe(4);
    expect(hitsInBar(st().project.hits, shape, 1)).toBe(1);

    st().deleteBar(2); // the old bar 1 (snare)
    expect(st().project.bars).toBe(3);
    expect(st().project.hits.some((h) => h.drum === 'snare')).toBe(false);

    st().undo();
    expect(st().project.bars).toBe(4);
    expect(st().project.hits.some((h) => h.drum === 'snare')).toBe(true);
    st().undo();
    expect(st().project.bars).toBe(3);
    expect(ticks(st().project.hits)).toEqual(ticks(base()));
    st().redo();
    expect(st().project.bars).toBe(4);
  });

  it('deleting the only bar just clears it', () => {
    useProject.getState().load(createProject('t', { bars: 1, hits: [hit('kick', 0)] }));
    st().deleteBar(0);
    expect(st().project.bars).toBe(1);
    expect(st().project.hits).toHaveLength(0);
  });

  it('setBars shrinking removes hidden hits; append adds an empty bar; max 32', () => {
    st().setBars(2);
    expect(st().project.hits.some((h) => h.drum === 'crash')).toBe(false);
    st().appendBar();
    expect(st().project.bars).toBe(3);
    expect(hitsInBar(st().project.hits, shape, 2)).toBe(0);
    st().setBars(32);
    st().appendBar();
    expect(st().project.bars).toBe(32);
  });

  it('score stays consistent after bar edits', () => {
    st().insertBar(0);
    st().insertBar(2, 2);
    const p = st().project;
    const score = toNotation(p);
    expect(score.measures).toHaveLength(p.bars);
    expect(fromNotation(score).map((h) => `${h.drum}@${h.tick}`).sort()).toEqual(ticks(p.hits));
  });
});
