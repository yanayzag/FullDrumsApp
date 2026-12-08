/** Standard MIDI File export (format 0, GM drums on channel 10). */
import { GM_NOTE } from '../domain/drums';
import { PPQ, patternTicks, type Project } from '../domain/project';
import { safeFilename } from '../storage/db';

function vlq(n: number): number[] {
  const bytes = [n & 0x7f];
  while ((n >>= 7)) bytes.unshift((n & 0x7f) | 0x80);
  return bytes;
}

export function buildMidi(p: Project): Uint8Array<ArrayBuffer> {
  type Ev = { tick: number; data: number[] };
  const evs: Ev[] = [];
  for (const h of p.hits) {
    const note = GM_NOTE[h.drum];
    evs.push({ tick: h.tick, data: [0x99, note, Math.max(1, Math.min(127, h.velocity))] });
    evs.push({ tick: h.tick + PPQ / 8, data: [0x89, note, 0] });
  }
  evs.sort((a, b) => a.tick - b.tick || (a.data[0] === 0x89 ? -1 : 1));
  const usPerQ = Math.round(60_000_000 / p.bpm);
  const track: number[] = [
    0, 0xff, 0x51, 3, (usPerQ >> 16) & 0xff, (usPerQ >> 8) & 0xff, usPerQ & 0xff,
    0, 0xff, 0x58, 4, p.beatsPerBar, 2, 24, 8,
  ];
  let last = 0;
  for (const e of evs) {
    track.push(...vlq(e.tick - last), ...e.data);
    last = e.tick;
  }
  track.push(...vlq(Math.max(0, patternTicks(p) - last)), 0xff, 0x2f, 0);
  const len = track.length;
  return new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (PPQ >> 8) & 0xff, PPQ & 0xff,
    0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff,
    ...track,
  ]);
}

export function exportMidi(p: Project) {
  const blob = new Blob([buildMidi(p)], { type: 'audio/midi' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${safeFilename(p.name)}.mid`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
