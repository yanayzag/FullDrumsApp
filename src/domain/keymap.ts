import type { Articulation, DrumId } from './drums';

export interface KeyBinding {
  drum: DrumId;
  articulation: Articulation;
}

/** Keys are KeyboardEvent.code, so the mapping works with Hebrew and English layouts alike. */
export type KeyMap = Record<string, KeyBinding>;

const b = (drum: DrumId, articulation: Articulation = 'normal'): KeyBinding => ({ drum, articulation });

export const DEFAULT_KEYMAP: KeyMap = {
  Space: b('kick'),
  KeyN: b('kick2'),
  KeyC: b('hhPedal'),
  KeyX: b('hhFootSplash'),
  KeyF: b('snare'),
  KeyJ: b('snare'),
  KeyD: b('snare', 'crossStick'),
  KeyK: b('snare', 'rim'),
  KeyS: b('snare', 'ghost'),
  KeyA: b('snare', 'buzz'),
  KeyG: b('hhClosed'),
  KeyH: b('hhClosed'),
  KeyT: b('hhOpen'),
  KeyY: b('hhOpen'),
  KeyU: b('tom1'),
  KeyI: b('tom2'),
  KeyO: b('tom3'),
  KeyL: b('tom4'),
  Semicolon: b('tom5'),
  KeyP: b('ride'),
  BracketLeft: b('rideBell'),
  KeyE: b('crash'),
  KeyW: b('crashChoke'),
  KeyQ: b('china'),
  KeyR: b('splash'),
  BracketRight: b('cowbell'),
};

/** Human label for a KeyboardEvent.code. */
export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
  const special: Record<string, string> = {
    Space: '␣', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Comma: ',',
    Period: '.', Slash: '/', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`',
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Tab: 'Tab',
  };
  return special[code] ?? code;
}

/** Codes reserved for app shortcuts — not assignable to drums. */
export const RESERVED_CODES = new Set(['Enter', 'Escape', 'NumpadEnter']);
