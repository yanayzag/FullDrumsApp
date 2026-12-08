import { create } from 'zustand';
import type { Articulation, DrumId } from '../domain/drums';
import {
  createProject, demoHits, ticksPerSlot, uid, type DrumHit, type GridResolution, type Project,
} from '../domain/project';
import { slotOfTick } from '../notation/model';

const HISTORY = 100;

interface ProjectState {
  project: Project;
  past: DrumHit[][];
  future: DrumHit[][];
  /** increments on every change → autosave & scheduler refresh */
  version: number;

  load(p: Project): void;
  rename(name: string): void;
  setHits(update: (hits: DrumHit[]) => DrumHit[], recordHistory?: boolean): void;
  addHit(h: Omit<DrumHit, 'id'>): void;
  toggleCell(drum: DrumId, slot: number): void;
  updateHit(id: string, patch: Partial<Omit<DrumHit, 'id'>>, recordHistory?: boolean): void;
  setArticulation(drum: DrumId, slot: number, a: Articulation): void;
  clear(): void;
  setBpm(bpm: number): void;
  setBars(bars: number): void;
  setBeatsPerBar(n: number): void;
  setResolution(r: GridResolution): void;
  undo(): void;
  redo(): void;
  /** snapshot hits into history (e.g. before a velocity drag) */
  checkpoint(): void;
}

export const useProject = create<ProjectState>((set, get) => {
  const touch = (p: Partial<Project>) => {
    set((s) => ({ project: { ...s.project, ...p, updatedAt: Date.now() }, version: s.version + 1 }));
  };
  const pushHistory = () => {
    const s = get();
    set({ past: [...s.past.slice(-HISTORY + 1), s.project.hits], future: [] });
  };
  const findAt = (drum: DrumId, slot: number) => {
    const { hits, resolution } = get().project;
    return hits.find((h) => h.drum === drum && slotOfTick(h.tick, resolution) === slot);
  };

  return {
    project: createProject('פרויקט חדש', { hits: demoHits() }),
    past: [],
    future: [],
    version: 0,

    load: (p) => set((s) => ({ project: p, past: [], future: [], version: s.version + 1 })),
    rename: (name) => touch({ name }),
    setHits: (update, recordHistory = true) => {
      if (recordHistory) pushHistory();
      touch({ hits: update(get().project.hits) });
    },
    addHit: (h) => get().setHits((hits) => [...hits, { ...h, id: uid() }]),
    toggleCell: (drum, slot) => {
      const existing = findAt(drum, slot);
      const tick = slot * ticksPerSlot(get().project.resolution);
      get().setHits((hits) =>
        existing
          ? hits.filter((h) => h.id !== existing.id)
          : [...hits, { id: uid(), drum, tick, velocity: 100, articulation: 'normal' }],
      );
    },
    updateHit: (id, patch, recordHistory = true) =>
      get().setHits((hits) => hits.map((h) => (h.id === id ? { ...h, ...patch } : h)), recordHistory),
    setArticulation: (drum, slot, a) => {
      const existing = findAt(drum, slot);
      const tick = slot * ticksPerSlot(get().project.resolution);
      get().setHits((hits) =>
        existing
          ? hits.map((h) => (h.id === existing.id ? { ...h, articulation: a, velocity: a === 'ghost' ? 40 : h.velocity } : h))
          : [...hits, { id: uid(), drum, tick, velocity: a === 'ghost' ? 40 : 100, articulation: a }],
      );
    },
    clear: () => get().setHits(() => []),
    setBpm: (bpm) => touch({ bpm: Math.max(40, Math.min(240, Math.round(bpm))) }),
    setBars: (bars) => touch({ bars: Math.max(1, Math.min(32, bars)) }),
    setBeatsPerBar: (n) => touch({ beatsPerBar: Math.max(2, Math.min(7, n)) }),
    setResolution: (resolution) => touch({ resolution }),
    checkpoint: () => pushHistory(),
    undo: () => {
      const { past, future, project } = get();
      if (!past.length) return;
      set({ past: past.slice(0, -1), future: [project.hits, ...future] });
      touch({ hits: past[past.length - 1] });
    },
    redo: () => {
      const { past, future, project } = get();
      if (!future.length) return;
      set({ past: [...past, project.hits], future: future.slice(1) });
      touch({ hits: future[0] });
    },
  };
});
