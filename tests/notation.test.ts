import { describe, expect, it } from 'vitest';
import { DRUMS, type Articulation, type DrumId } from '../src/domain/drums';
import { PPQ, demoHits, uid, type DrumHit, type GridResolution } from '../src/domain/project';
import { bpmFromTaps, quantizeTick, velocityFromHold } from '../src/domain/timing';
import { applyStaffClick, fromNotation, pitchFromStep, toNotation } from '../src/notation/model';
import { buildMidi } from '../src/notation/midi';

const hit = (drum: DrumId, tick: number, velocity = 100, articulation: Articulation = 'normal'): DrumHit =>
  ({ id: uid(), drum, tick, velocity, articulation });

const strip = (hs: Omit<DrumHit, 'id'>[]) =>
  hs.map(({ drum, tick, velocity, articulation }) => ({ drum, tick, velocity, articulation }))
    .sort((a, b) => a.tick - b.tick || a.drum.localeCompare(b.drum));

function roundTrip(hits: DrumHit[], resolution: GridResolution, bars = 2, beatsPerBar = 4) {
  const score = toNotation({ hits, bars, beatsPerBar, resolution });
  return { score, back: fromNotation(score) };
}

/** every voice of every beat must add up to exactly one beat */
function assertBeatsFull(score: ReturnType<typeof toNotation>) {
  const val: Record<string, number> = { w: 4, h: 2, q: 1, '8': 0.5, '16': 0.25, '32': 0.125 };
  for (const m of score.measures) for (const v of m.voices) for (const b of v.beats) {
    let sum = 0;
    for (const t of b.tickables) {
      let d = val[t.duration];
      let add = d;
      for (let i = 0; i < t.dots; i++) { d /= 2; add += d; }
      sum += add;
    }
    if (b.triplet) sum *= 2 / 3;
    expect(sum).toBeCloseTo(1, 6);
  }
}

describe('hits ⇄ notation translator', () => {
  it('round-trips the demo rock beat (16ths, ghost notes, crash)', () => {
    const hits = demoHits();
    const { score, back } = roundTrip(hits, '16');
    expect(strip(back)).toEqual(strip(hits));
    assertBeatsFull(score);
  });

  it('round-trips a triplet shuffle', () => {
    const hits: DrumHit[] = [];
    for (let beat = 0; beat < 8; beat++) {
      hits.push(hit('ride', beat * PPQ), hit('ride', beat * PPQ + 320, 70));
      if (beat % 2 === 0) hits.push(hit('kick', beat * PPQ));
      else hits.push(hit('snare', beat * PPQ, 110, 'accent'), hit('snare', beat * PPQ + 160, 35, 'ghost'));
    }
    const { score, back } = roundTrip(hits, '8t');
    expect(strip(back)).toEqual(strip(hits));
    expect(score.measures[0].voices[0].beats[0].triplet).toBe(true);
    assertBeatsFull(score);
  });

  it('round-trips 32nd-note fills with all articulations', () => {
    const arts: Articulation[] = ['normal', 'accent', 'ghost', 'crossStick', 'rim', 'buzz', 'roll', 'flam'];
    const hits = arts.map((a, i) => hit('snare', i * 60 + (i > 4 ? 60 : 0), 90, a));
    hits.push(hit('tom1', 3 * PPQ + 60), hit('kick', 5 * PPQ + 300), hit('hhPedal', 7 * PPQ));
    const { score, back } = roundTrip(hits, '32');
    expect(strip(back)).toEqual(strip(hits));
    assertBeatsFull(score);
  });

  it('splits hands (stems up) and feet (stems down)', () => {
    const { score } = roundTrip([hit('kick', 0), hit('hhClosed', 0), hit('hhPedal', PPQ)], '8', 1);
    const [up, down] = score.measures[0].voices;
    expect(up.stem).toBe('up');
    expect(up.beats[0].tickables[0].heads.map((h) => h.drum)).toEqual(['hhClosed']);
    expect(down.beats[0].tickables[0].heads.map((h) => h.drum)).toEqual(['kick']);
    expect(down.beats[1].tickables[0].heads[0].drum).toBe('hhPedal');
  });

  it('works in 3/4 and marks empty voices', () => {
    const { score } = roundTrip([hit('snare', PPQ)], '16', 2, 3);
    expect(score.measures[0].voices[0].beats).toHaveLength(3);
    expect(score.measures[0].voices[1].empty).toBe(true);
    expect(score.measures[1].voices[0].empty).toBe(true);
    assertBeatsFull(score);
  });

  it('staff click adds then removes a note (notation → hits)', () => {
    expect(pitchFromStep(0)).toBe('e/4');
    expect(pitchFromStep(5)).toBe('c/5');
    expect(pitchFromStep(9)).toBe('g/5');
    expect(pitchFromStep(-1)).toBe('d/4');
    const forced = { drum: 'auto' as const, articulation: 'normal' as Articulation, velocity: 100 };
    let hits: DrumHit[] = [];
    hits = applyStaffClick(hits, { slot: 4, pitch: 'c/5' }, '16', forced);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ drum: 'snare', tick: PPQ });
    hits = applyStaffClick(hits, { slot: 4, pitch: 'c/5' }, '16', forced);
    expect(hits).toHaveLength(0);
  });

  it('staff click with a forced drum replaces a different drum at the same position', () => {
    let hits = [hit('hhClosed', 0)];
    hits = applyStaffClick(hits, { slot: 0, pitch: 'g/5' }, '16', { drum: 'hhOpen', articulation: 'normal', velocity: 100 });
    expect(hits.map((h) => h.drum)).toEqual(['hhOpen']);
  });

  it('every drum has a legal staff pitch', () => {
    for (const d of Object.values(DRUMS)) expect(d.pitch).toMatch(/^[a-g]\/[4-6]$/);
  });
});

describe('timing', () => {
  it('quantizes with strength', () => {
    expect(quantizeTick(130, '16')).toBe(120);
    expect(quantizeTick(170, '16')).toBe(120);
    expect(quantizeTick(190, '16')).toBe(240);
    expect(quantizeTick(160, '16', 0.5)).toBe(140);
    expect(quantizeTick(150, '8t')).toBe(160);
  });

  it('maps hold time to velocity monotonically', () => {
    expect(velocityFromHold(5)).toBe(30);
    expect(velocityFromHold(1000)).toBe(127);
    let prev = 0;
    for (let ms = 10; ms <= 320; ms += 10) {
      const v = velocityFromHold(ms);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it('tap tempo', () => {
    expect(bpmFromTaps([0, 500, 1000, 1500])).toBe(120);
    expect(bpmFromTaps([0])).toBeNull();
  });
});

describe('MIDI export', () => {
  it('writes a valid SMF header and channel-10 notes', () => {
    const bytes = buildMidi({
      id: 'x', name: 'x', createdAt: 0, updatedAt: 0, archived: false, bpm: 120, beatsPerBar: 4, bars: 1,
      resolution: '16', hits: [hit('kick', 0), hit('snare', PPQ)],
    });
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('MThd');
    expect(String.fromCharCode(...bytes.slice(14, 18))).toBe('MTrk');
    expect([...bytes].filter((b) => b === 0x99)).toHaveLength(2);
  });
});
