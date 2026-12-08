import type { Articulation, DrumId } from '../domain/drums';

export interface HitEvent {
  drum: DrumId;
  velocity: number;
  articulation: Articulation;
}

type Listener<T> = (e: T) => void;

function emitter<T>() {
  const ls = new Set<Listener<T>>();
  return {
    on(l: Listener<T>) { ls.add(l); return () => { ls.delete(l); }; },
    emit(e: T) { ls.forEach((l) => l(e)); },
  };
}

/** Fired at the moment a hit becomes audible (live or sequenced) → kit animation. */
export const hitBus = emitter<HitEvent>();
/** Fired on keydown while velocity is being measured → "charging" ring on the kit. */
export const chargeBus = emitter<{ drum: DrumId; active: boolean }>();
/** Fired on each metronome beat (beat index inside bar, -1..-n for count-in). */
export const beatBus = emitter<{ beat: number; countIn: boolean }>();
