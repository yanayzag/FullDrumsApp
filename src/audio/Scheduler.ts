/**
 * Lookahead sequencer ("A Tale of Two Clocks" pattern): a JS timer wakes every
 * 25 ms and schedules every hit/metronome click that falls in the next 120 ms
 * on the AudioContext clock, so timing is sample-accurate.
 *
 * Position is kept as an "absolute tick" (ticks since play started, never
 * wrapping) anchored to an AudioContext time, so BPM changes while playing are
 * seamless and the pattern simply loops (abs mod patternLength).
 */
import { PPQ, patternTicks, type DrumHit } from '../domain/project';
import { quantizeTick, secondsPerTick } from '../domain/timing';
import { useProject } from '../state/projectStore';
import { useTransport } from '../state/transportStore';
import { audio } from './AudioEngine';
import { beatBus } from './bus';

const LOOKAHEAD = 0.12;
const INTERVAL = 25;

class Scheduler {
  private timer: number | null = null;
  private anchorTime = 0;
  private anchorTick = 0;
  private spt = secondsPerTick(100);
  private cursor = 0;
  private hits: DrumHit[] = [];
  private builtVersion = -1;
  /** hit id → absolute tick before which it must not be sequenced (just recorded live) */
  private skip = new Map<string, number>();

  get playing() {
    return this.timer !== null;
  }

  start() {
    if (this.timer !== null) return;
    const ctx = audio.ensure();
    const { project } = useProject.getState();
    const { countIn, recording } = useTransport.getState();
    this.spt = secondsPerTick(project.bpm);
    const beatSec = PPQ * this.spt;
    const withCountIn = countIn && recording;
    this.anchorTime = ctx.currentTime + 0.08 + (withCountIn ? beatSec * project.beatsPerBar : 0);
    this.anchorTick = 0;
    this.cursor = 0;
    this.skip.clear();
    this.rebuild();

    if (withCountIn) {
      useTransport.getState().set({ countingIn: true });
      for (let b = 0; b < project.beatsPerBar; b++) {
        const t = this.anchorTime - (project.beatsPerBar - b) * beatSec;
        audio.click(b === 0, t);
        this.emitBeatAt(t, b - project.beatsPerBar, true);
      }
      setTimeout(() => useTransport.getState().set({ countingIn: false }),
        (this.anchorTime - ctx.currentTime) * 1000);
    }

    useTransport.getState().set({ playing: true });
    this.timer = window.setInterval(() => this.tick(), INTERVAL);
    this.tick();
  }

  stop() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    useTransport.getState().set({ playing: false, recording: false, countingIn: false });
  }

  /** Current absolute position in ticks (negative during count-in). */
  absTickAt(time: number): number {
    return this.anchorTick + (time - this.anchorTime) / this.spt;
  }

  /** Pattern position 0..len for the playhead, or null when stopped. */
  position(): number | null {
    if (!this.playing || !audio.ctx) return null;
    const abs = this.absTickAt(audio.ctx.currentTime);
    if (abs < 0) return null;
    const len = patternTicks(useProject.getState().project);
    return abs % len;
  }

  /**
   * Convert the AudioContext time of a live key press into a pattern tick for
   * recording. Returns null if not recording or outside the pattern.
   */
  recordTickAt(time: number): { tick: number; abs: number } | null {
    if (!this.playing) return null;
    const { project } = useProject.getState();
    const { quantize } = useTransport.getState();
    let abs = this.absTickAt(time);
    const halfSlot = PPQ / 8;
    if (abs < 0) {
      if (abs < -halfSlot) return null;
      abs = 0;
    }
    const len = patternTicks(project);
    let tick = quantizeTick(abs % len, project.resolution, quantize);
    tick = ((tick % len) + len) % len;
    return { tick, abs };
  }

  /** Don't sequence a just-recorded hit until the next pass (it was heard live). */
  skipUntilNextLoop(hitId: string, abs: number) {
    const len = patternTicks(useProject.getState().project);
    this.skip.set(hitId, abs + len * 0.5);
  }

  private rebuild() {
    const { project, version } = useProject.getState();
    this.hits = [...project.hits].sort((a, b) => a.tick - b.tick);
    this.builtVersion = version;
  }

  private emitBeatAt(t: number, beat: number, countIn: boolean) {
    const delay = Math.max(0, (t - (audio.ctx?.currentTime ?? 0)) * 1000);
    setTimeout(() => beatBus.emit({ beat, countIn }), delay);
  }

  private tick() {
    const ctx = audio.ctx!;
    const { project, version } = useProject.getState();
    if (version !== this.builtVersion) this.rebuild();

    // tempo change → re-anchor at "now" so the position stays continuous
    const spt = secondsPerTick(project.bpm);
    if (spt !== this.spt) {
      const now = ctx.currentTime;
      this.anchorTick = this.absTickAt(now);
      this.anchorTime = now;
      this.spt = spt;
    }

    const horizon = this.absTickAt(ctx.currentTime + LOOKAHEAD);
    if (horizon <= this.cursor) return;
    const len = patternTicks(project);
    const from = Math.max(0, this.cursor);
    const { metronomeSound } = useTransport.getState();

    for (let loopStart = Math.floor(from / len) * len; loopStart < horizon; loopStart += len) {
      const lo = from - loopStart;
      const hi = horizon - loopStart;
      for (const h of this.hits) {
        if (h.tick < lo) continue;
        if (h.tick >= hi) break;
        const abs = loopStart + h.tick;
        const skipBefore = this.skip.get(h.id);
        if (skipBefore !== undefined) {
          if (abs < skipBefore) continue;
          this.skip.delete(h.id);
        }
        audio.play(h.drum, h.velocity, h.articulation, this.timeOf(abs));
      }
      // metronome: every quarter
      for (let beatTick = Math.ceil(lo / PPQ) * PPQ; beatTick < Math.min(hi, len); beatTick += PPQ) {
        const t = this.timeOf(loopStart + beatTick);
        const beat = (beatTick / PPQ) % project.beatsPerBar;
        if (metronomeSound) audio.click(beat === 0, t);
        this.emitBeatAt(t, beat, false);
      }
    }
    this.cursor = horizon;
  }

  private timeOf(abs: number) {
    return this.anchorTime + (abs - this.anchorTick) * this.spt;
  }
}

export const scheduler = new Scheduler();

export function togglePlay() {
  if (scheduler.playing) scheduler.stop();
  else scheduler.start();
}

export function toggleRecord() {
  const t = useTransport.getState();
  if (t.recording) {
    scheduler.stop();
    return;
  }
  if (t.recordMode === 'replace') useProject.getState().clear();
  if (scheduler.playing) {
    // punch in while playing
    t.set({ recording: true });
  } else {
    t.set({ recording: true });
    scheduler.start();
  }
}
