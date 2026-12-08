/**
 * Renders a notation Score (see model.ts) with VexFlow and returns the
 * geometry needed to map clicks back to (slot, staff pitch) and to draw a
 * playhead over the score.
 */
import {
  Annotation, BarlineType, Articulation as VFArticulation, Beam, Dot, Formatter, GraceNote, GraceNoteGroup,
  Modifier, Parenthesis, Renderer, Stave, StaveNote, Tremolo, Tuplet, Voice,
  type RenderContext,
} from 'vexflow';
import { DRUMS, type DrumId } from '../domain/drums';
import type { NoteHead, Score, Tickable } from './model';

export interface StaveGeom {
  bar: number;
  x0: number;
  x1: number;
  /** y of top line and bottom line */
  yTop: number;
  yBottom: number;
  /** x for every slot in the bar (+ one past the end) */
  slotX: number[];
}

export interface ScoreGeom {
  staves: StaveGeom[];
  height: number;
  slotsPerBar: number;
}

export interface RenderOptions {
  width: number;
  barsPerLine: number;
  /** scale for print */
  scale?: number;
  lineHeight?: number;
  /** first-line top padding (room for crash ledger lines / annotations) */
  top?: number;
  highlight?: Set<string>;
}

const UP = 1;
const DOWN = -1;

function keyFor(h: NoteHead): string {
  const d = DRUMS[h.drum];
  if (h.drum === 'snare' && h.articulation === 'crossStick') return `${d.pitch}/cx`;
  return d.head ? `${d.pitch}/${d.head}` : d.pitch;
}

function sortHeads(heads: NoteHead[]): NoteHead[] {
  // VexFlow wants keys low→high
  const order = (p: string) => {
    const [n, o] = p.split('/');
    return Number(o) * 7 + 'cdefgab'.indexOf(n);
  };
  return [...heads].sort((a, b) => order(DRUMS[a.drum].pitch) - order(DRUMS[b.drum].pitch));
}

function buildNote(t: Tickable, stem: 'up' | 'down', highlight?: Set<string>): StaveNote {
  const dir = stem === 'up' ? UP : DOWN;
  const dur = t.duration + 'd'.repeat(t.dots);
  if (t.rest) {
    const n = new StaveNote({
      keys: [stem === 'up' ? 'c/5' : 'e/4'],
      duration: dur + 'r',
      stem_direction: dir,
    });
    if (t.dots) Dot.buildAndAttach([n], { all: true });
    return n;
  }
  const heads = sortHeads(t.heads);
  const n = new StaveNote({ keys: heads.map(keyFor), duration: dur, stem_direction: dir });
  if (t.dots) Dot.buildAndAttach([n], { all: true });

  const above = dir === UP ? Modifier.Position.ABOVE : Modifier.Position.BELOW;
  const annot = (text: string) => {
    const a = new Annotation(text).setFont('Arial', 11, 'bold');
    a.setVerticalJustification(dir === UP ? Annotation.VerticalJustify.TOP : Annotation.VerticalJustify.BOTTOM);
    return a;
  };
  let accent = false;
  let roll = false;
  heads.forEach((h, i) => {
    if (h.articulation === 'ghost') {
      n.addModifier(new Parenthesis(Modifier.Position.LEFT), i);
      n.addModifier(new Parenthesis(Modifier.Position.RIGHT), i);
    }
    if (h.articulation === 'accent') accent = true;
    if (h.articulation === 'roll') roll = true;
    if (h.articulation === 'buzz') n.addModifier(annot('z'), i);
    if (h.articulation === 'rim') n.addModifier(annot('R'), i);
    if (DRUMS[h.drum].mark === 'open') n.addModifier(annot('o'), i);
    if (DRUMS[h.drum].mark === 'choke') n.addModifier(annot('ˈ'), i);
    if (h.articulation === 'flam') {
      const g = new GraceNote({ keys: [keyFor(h)], duration: '8', slash: true, stem_direction: UP });
      n.addModifier(new GraceNoteGroup([g], false).beamNotes(), i);
    }
  });
  if (accent) n.addModifier(new VFArticulation('a>').setPosition(above), 0);
  if (roll) n.addModifier(new Tremolo(3), 0);
  if (heads.some((h) => highlight?.has(h.hitId))) n.setStyle({ fillStyle: '#c04cff', strokeStyle: '#c04cff' });
  return n;
}

export function renderScore(el: HTMLElement, score: Score, opts: RenderOptions): ScoreGeom {
  el.innerHTML = '';
  opts = { ...opts, barsPerLine: Math.max(1, Math.min(opts.barsPerLine, score.measures.length)) };
  const renderer = new Renderer(el as HTMLDivElement, Renderer.Backends.SVG);
  const scale = opts.scale ?? 1;
  const lineHeight = opts.lineHeight ?? 150;
  const top = opts.top ?? 30;
  const lines = Math.ceil(score.measures.length / opts.barsPerLine);
  const height = top + lines * lineHeight + 10;
  renderer.resize(opts.width, height * scale);
  const ctx = renderer.getContext();
  ctx.scale(scale, scale);
  const W = opts.width / scale - 20;

  const staves: StaveGeom[] = [];
  const slotsPerBar = score.slotsPerBeat * score.beatsPerBar;

  score.measures.forEach((m, i) => {
    const line = Math.floor(i / opts.barsPerLine);
    const col = i % opts.barsPerLine;
    const lead = line === 0 ? 70 : 40; // clef (+ time signature on the first line)
    const barW = (W - lead) / opts.barsPerLine;
    const x = col === 0 ? 10 : 10 + lead + barW * col;
    const w = col === 0 ? barW + lead : barW;
    const y = top + line * lineHeight;
    const stave = new Stave(x, y, w);
    if (col === 0) stave.addClef('percussion');
    if (i === 0) stave.addTimeSignature(`${score.beatsPerBar}/4`);
    if (col === 0 && i > 0) stave.setMeasure(i + 1);
    if (i === score.measures.length - 1) stave.setEndBarType(BarlineType.END);
    stave.setContext(ctx).draw();

    const voices: Voice[] = [];
    const beams: Beam[] = [];
    const tuplets: Tuplet[] = [];
    const placed: { slot: number; note: StaveNote }[] = [];
    const bothEmpty = m.voices.every((v) => v.empty);

    for (const v of m.voices) {
      if (v.empty && (v.stem === 'down' || !bothEmpty)) continue;
      const vf = new Voice({ num_beats: score.beatsPerBar, beat_value: 4 }).setMode(Voice.Mode.SOFT);
      if (v.empty) {
        // whole-bar rest
        const r = new StaveNote({ keys: ['c/5'], duration: 'wr', align_center: true });
        vf.addTickables([r]);
        voices.push(vf);
        continue;
      }
      const notes: StaveNote[] = [];
      for (const beat of v.beats) {
        const beatNotes = beat.tickables.map((t) => {
          const n = buildNote(t, v.stem, opts.highlight);
          placed.push({ slot: t.slot, note: n });
          return n;
        });
        notes.push(...beatNotes);
        if (beat.triplet) {
          tuplets.push(new Tuplet(beatNotes, { num_notes: 3, notes_occupied: 2, location: v.stem === 'up' ? 1 : -1 }));
        }
        const beamable = beatNotes.filter((n) => !n.isRest());
        if (beamable.length > 1) {
          beams.push(...Beam.generateBeams(beatNotes, {
            stem_direction: v.stem === 'up' ? UP : DOWN,
            maintain_stem_directions: true,
            beam_rests: true,
          }));
        }
      }
      vf.addTickables(notes);
      voices.push(vf);
    }

    new Formatter().joinVoices(voices).formatToStave(voices, stave);
    voices.forEach((vf) => vf.draw(ctx as RenderContext, stave));
    beams.forEach((b) => b.setContext(ctx).draw());
    tuplets.forEach((t) => t.setContext(ctx).draw());

    // slot → x map, interpolated between rendered tickables
    const known = new Map<number, number>();
    for (const p of placed) {
      const xNote = p.note.getAbsoluteX() + 6;
      known.set(p.slot, Math.min(known.get(p.slot) ?? Infinity, xNote));
    }
    const startX = stave.getNoteStartX() + 4;
    const endX = stave.getNoteEndX();
    if (!known.has(0)) known.set(0, startX);
    known.set(slotsPerBar, endX);
    const pts = [...known.entries()].sort((a, b) => a[0] - b[0]);
    const slotX: number[] = [];
    for (let s = 0; s <= slotsPerBar; s++) {
      const hiIdx = pts.findIndex(([ps]) => ps >= s);
      const [s1, x1] = pts[hiIdx];
      if (s1 === s || hiIdx === 0) { slotX.push(x1); continue; }
      const [s0, x0] = pts[hiIdx - 1];
      slotX.push(x0 + ((s - s0) / (s1 - s0)) * (x1 - x0));
    }
    staves.push({
      bar: i,
      x0: stave.getX(),
      x1: stave.getX() + stave.getWidth(),
      yTop: stave.getYForLine(0),
      yBottom: stave.getYForLine(4),
      slotX: slotX.map((sx) => sx * scale),
    });
  });

  staves.forEach((s) => {
    s.x0 *= scale; s.x1 *= scale; s.yTop *= scale; s.yBottom *= scale;
  });
  return { staves, height: height * scale, slotsPerBar };
}

/** Map a click (in SVG pixel coordinates) to a staff pitch + absolute slot. */
export function hitTest(geom: ScoreGeom, x: number, y: number): { slot: number; step: number } | null {
  const st = geom.staves.find((s) => x >= s.x0 && x <= s.x1 && y >= s.yTop - 45 && y <= s.yBottom + 40);
  if (!st) return null;
  const half = (st.yBottom - st.yTop) / 8;
  const step = Math.round((st.yBottom - y) / half); // 0 = bottom line (E4)
  if (step < -1 || step > 10) return null;
  let best = 0;
  let bestD = Infinity;
  for (let s = 0; s < geom.slotsPerBar; s++) {
    const d = Math.abs(st.slotX[s] - x);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { slot: st.bar * geom.slotsPerBar + best, step };
}

/** Legend staff (like a printed drum key): every drum as a quarter note with its name. */
export function renderLegend(el: HTMLElement, drums: DrumId[], label: (d: DrumId) => string, width: number) {
  el.innerHTML = '';
  const perLine = drums.length <= 10 ? drums.length : Math.ceil(drums.length / 2);
  const groups = perLine === drums.length ? [drums] : [drums.slice(0, perLine), drums.slice(perLine)];
  const LINE = 150;
  const renderer = new Renderer(el as HTMLDivElement, Renderer.Backends.SVG);
  renderer.resize(width, groups.length * LINE + 10);
  const ctx = renderer.getContext();
  groups.forEach((group, li) => {
    const y = 20 + li * LINE;
    const stave = new Stave(10, y, width - 20);
    if (li === 0) stave.addClef('percussion');
    stave.setContext(ctx).draw();
    const notes = group.map((d) => {
      const n = buildNote({
        rest: false, slot: 0, span: 1, duration: 'q', dots: 0,
        heads: [{ hitId: '', drum: d, articulation: 'normal', velocity: 100 }],
      }, DRUMS[d].foot ? 'down' : 'up');
      return n;
    });
    const voice = new Voice({ num_beats: notes.length, beat_value: 4 }).setMode(Voice.Mode.SOFT);
    voice.addTickables(notes);
    new Formatter().joinVoices([voice]).formatToStave([voice], stave);
    voice.draw(ctx as RenderContext, stave);
    ctx.save();
    ctx.setFont('Arial', 10);
    notes.forEach((n, i) => {
      const parts = label(group[i]).split(' (');
      const cx = n.getAbsoluteX() + 6;
      parts.forEach((p, k) => {
        const txt = k > 0 ? '(' + p : p;
        const w = ctx.measureText(txt).width;
        ctx.fillText(txt, cx - w / 2, stave.getYForLine(4) + 38 + k * 12);
      });
    });
    ctx.restore();
  });
}
