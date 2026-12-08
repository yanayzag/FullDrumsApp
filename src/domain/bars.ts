/** Pure bar operations on the hit list (insert / duplicate / delete / trim). */
import { ticksPerBar, uid, type DrumHit, type Project } from './project';

type Shape = Pick<Project, 'beatsPerBar'>;

/**
 * Insert a bar at position `index` (0 = before the first bar).
 * Hits at or after that bar move one bar later. With `copyFrom`, that bar's
 * hits (measured before the shift) are copied into the new bar.
 */
export function insertBarHits(hits: DrumHit[], p: Shape, index: number, copyFrom?: number): DrumHit[] {
  const len = ticksPerBar(p);
  const at = index * len;
  const shifted = hits.map((h) => (h.tick >= at ? { ...h, tick: h.tick + len } : h));
  if (copyFrom === undefined) return shifted;
  const src = hits.filter((h) => h.tick >= copyFrom * len && h.tick < (copyFrom + 1) * len);
  const copies = src.map((h) => ({ ...h, id: uid(), tick: at + (h.tick - copyFrom * len) }));
  return [...shifted, ...copies];
}

/** Remove bar `index` and its hits; later hits move one bar earlier. */
export function deleteBarHits(hits: DrumHit[], p: Shape, index: number): DrumHit[] {
  const len = ticksPerBar(p);
  const start = index * len;
  const end = start + len;
  return hits
    .filter((h) => h.tick < start || h.tick >= end)
    .map((h) => (h.tick >= end ? { ...h, tick: h.tick - len } : h));
}

/** Drop hits that fall outside a pattern of `bars` bars. */
export function trimHits(hits: DrumHit[], p: Shape, bars: number): DrumHit[] {
  const total = bars * ticksPerBar(p);
  return hits.filter((h) => h.tick < total);
}

export function hitsInBar(hits: DrumHit[], p: Shape, index: number): number {
  const len = ticksPerBar(p);
  return hits.filter((h) => h.tick >= index * len && h.tick < (index + 1) * len).length;
}
