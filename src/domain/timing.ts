import { patternTicks, ticksPerSlot, type GridResolution, type Project } from './project';

/** Snap a tick toward the grid. strength 1 = hard quantize, 0 = untouched. */
export function quantizeTick(tick: number, res: GridResolution, strength = 1): number {
  const step = ticksPerSlot(res);
  const snapped = Math.round(tick / step) * step;
  return Math.round(tick + (snapped - tick) * strength);
}

/** Wrap a tick into the pattern length. */
export function wrapTick(tick: number, p: Pick<Project, 'beatsPerBar' | 'bars'>): number {
  const len = patternTicks(p);
  return ((tick % len) + len) % len;
}

export function secondsPerTick(bpm: number, ppq = 480): number {
  return 60 / (bpm * ppq);
}

export interface VelocityCurve {
  /** press shorter than this → minimum velocity */
  minMs: number;
  /** press of this length (or longer) → full velocity; also the auto-fire time */
  maxMs: number;
  minVelocity: number;
}

export const DEFAULT_CURVE: VelocityCurve = { minMs: 25, maxMs: 300, minVelocity: 30 };

/**
 * Hold duration → velocity. Logarithmic so the useful range of quick taps
 * (≈30–150 ms) is spread over most of the dynamic range.
 */
export function velocityFromHold(ms: number, c: VelocityCurve = DEFAULT_CURVE): number {
  if (ms <= c.minMs) return c.minVelocity;
  if (ms >= c.maxMs) return 127;
  const t = Math.log(ms / c.minMs) / Math.log(c.maxMs / c.minMs);
  return Math.round(c.minVelocity + t * (127 - c.minVelocity));
}

/** Tap-tempo: average interval of the most recent taps → BPM. */
export function bpmFromTaps(times: number[]): number | null {
  if (times.length < 2) return null;
  const recent = times.slice(-6);
  const intervals = recent.slice(1).map((t, i) => t - recent[i]);
  const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  if (avg <= 0) return null;
  return Math.max(40, Math.min(240, Math.round(60000 / avg)));
}
