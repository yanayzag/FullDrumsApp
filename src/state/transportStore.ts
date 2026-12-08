import { create } from 'zustand';

export type Mode = 'play' | 'edit';

interface Transport {
  playing: boolean;
  recording: boolean;
  countingIn: boolean;
  mode: Mode;
  metronomeSound: boolean;
  countIn: boolean;
  recordMode: 'overdub' | 'replace';
  /** 0..1, how hard recorded hits snap to the grid */
  quantize: number;
  set(p: Partial<Omit<Transport, 'set'>>): void;
}

export const useTransport = create<Transport>((set) => ({
  playing: false,
  recording: false,
  countingIn: false,
  mode: 'play',
  metronomeSound: true,
  countIn: true,
  recordMode: 'overdub',
  quantize: 1,
  set: (p) => set(p),
}));
