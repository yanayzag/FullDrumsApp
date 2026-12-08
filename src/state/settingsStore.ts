import { create } from 'zustand';
import { DEFAULT_KEYMAP, type KeyBinding, type KeyMap } from '../domain/keymap';
import { DEFAULT_CURVE, type VelocityCurve } from '../domain/timing';

export type Lang = 'he' | 'en';

interface Settings {
  keymap: KeyMap;
  curve: VelocityCurve;
  lang: Lang;
  volume: number;
  showLegendInPrint: boolean;
  bind(code: string, b: KeyBinding): void;
  unbind(code: string): void;
  resetKeymap(): void;
  setCurve(c: Partial<VelocityCurve>): void;
  setLang(l: Lang): void;
  setVolume(v: number): void;
  setShowLegend(v: boolean): void;
}

const KEY = 'fulldrums.settings.v1';

function loadSaved(): Partial<Settings> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

export const useSettings = create<Settings>((set) => {
  const saved = loadSaved();
  return {
    keymap: saved.keymap ?? { ...DEFAULT_KEYMAP },
    curve: { ...DEFAULT_CURVE, ...saved.curve },
    lang: saved.lang ?? 'he',
    volume: saved.volume ?? 0.9,
    showLegendInPrint: saved.showLegendInPrint ?? true,
    bind: (code, b) => set((s) => ({ keymap: { ...s.keymap, [code]: b } })),
    unbind: (code) => set((s) => {
      const k = { ...s.keymap };
      delete k[code];
      return { keymap: k };
    }),
    resetKeymap: () => set({ keymap: { ...DEFAULT_KEYMAP } }),
    setCurve: (c) => set((s) => ({ curve: { ...s.curve, ...c } })),
    setLang: (lang) => set({ lang }),
    setVolume: (volume) => set({ volume }),
    setShowLegend: (showLegendInPrint) => set({ showLegendInPrint }),
  };
});

useSettings.subscribe((s) => {
  const { keymap, curve, lang, volume, showLegendInPrint } = s;
  localStorage.setItem(KEY, JSON.stringify({ keymap, curve, lang, volume, showLegendInPrint }));
});
