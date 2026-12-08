/**
 * Drum catalog. Staff positions and noteheads follow the drum-notation legend
 * the app was designed from (5-line percussion staff, treble-style positions).
 */

export const DRUM_IDS = [
  'crash', 'crashChoke', 'china', 'splash', 'cowbell',
  'ride', 'rideBell', 'hhClosed', 'hhOpen',
  'tom1', 'tom2', 'tom3', 'snare', 'tom4', 'tom5',
  'kick', 'kick2', 'hhPedal', 'hhFootSplash',
] as const;
export type DrumId = (typeof DRUM_IDS)[number];

export const ARTICULATIONS = [
  'normal', 'accent', 'ghost', 'crossStick', 'rim', 'buzz', 'roll', 'flam',
] as const;
export type Articulation = (typeof ARTICULATIONS)[number];

/** Visual kit piece a drum is played on (several drums share one piece). */
export type PieceId =
  | 'crash' | 'china' | 'splash' | 'cowbell' | 'ride' | 'hihat'
  | 'tom1' | 'tom2' | 'tom3' | 'tom4' | 'tom5' | 'snare' | 'kick';

/** VexFlow notehead code suffix: '' = normal black head. */
export type HeadCode = '' | 'x2' | 'cx' | 'd2' | 't2';

export interface DrumInfo {
  id: DrumId;
  he: string;
  en: string;
  piece: PieceId;
  /** VexFlow pitch on percussion staff, e.g. 'c/5' */
  pitch: string;
  head: HeadCode;
  /** played by the feet → lower voice (stems down) */
  foot: boolean;
  /** extra symbol drawn above the note (open hi-hat circle, choke mark) */
  mark?: 'open' | 'choke';
  color: string;
}

export const DRUMS: Record<DrumId, DrumInfo> = {
  crash:        { id: 'crash',        he: 'קראש',            en: 'Crash',            piece: 'crash',   pitch: 'a/5', head: 'x2', foot: false, color: '#f2c14e' },
  crashChoke:   { id: 'crashChoke',   he: 'קראש חנוק',       en: 'Crash (Choke)',    piece: 'crash',   pitch: 'a/5', head: 'x2', foot: false, mark: 'choke', color: '#e0a93a' },
  china:        { id: 'china',        he: "צ'יינה",          en: 'China',            piece: 'china',   pitch: 'c/6', head: 'cx', foot: false, color: '#d98b3a' },
  splash:       { id: 'splash',       he: 'ספלש',            en: 'Splash',           piece: 'splash',  pitch: 'b/5', head: 'd2', foot: false, color: '#ffd37a' },
  cowbell:      { id: 'cowbell',      he: 'פעמון פרה',       en: 'Cowbell',          piece: 'cowbell', pitch: 'b/5', head: 't2', foot: false, color: '#b8b8c8' },
  ride:         { id: 'ride',         he: 'רייד',            en: 'Ride',             piece: 'ride',    pitch: 'f/5', head: 'x2', foot: false, color: '#e8b84a' },
  rideBell:     { id: 'rideBell',     he: 'פעמון רייד',      en: 'Ride Bell',        piece: 'ride',    pitch: 'f/5', head: 'd2', foot: false, color: '#f7d06b' },
  hhClosed:     { id: 'hhClosed',     he: 'היי-הט סגור',     en: 'Hi-Hat Closed',    piece: 'hihat',   pitch: 'g/5', head: 'x2', foot: false, color: '#c9e265' },
  hhOpen:       { id: 'hhOpen',       he: 'היי-הט פתוח',     en: 'Hi-Hat Open',      piece: 'hihat',   pitch: 'g/5', head: 'x2', foot: false, mark: 'open', color: '#9fd36a' },
  tom1:         { id: 'tom1',         he: 'טם ראשון (גבוה)', en: 'Tom 1 (High)',     piece: 'tom1',    pitch: 'e/5', head: '',   foot: false, color: '#ff8a5b' },
  tom2:         { id: 'tom2',         he: 'טם שני',          en: 'Tom 2',            piece: 'tom2',    pitch: 'd/5', head: '',   foot: false, color: '#ff7a4b' },
  tom3:         { id: 'tom3',         he: 'טם שלישי',        en: 'Tom 3',            piece: 'tom3',    pitch: 'b/4', head: '',   foot: false, color: '#f0693d' },
  snare:        { id: 'snare',        he: 'תוף סנר',         en: 'Snare',            piece: 'snare',   pitch: 'c/5', head: '',   foot: false, color: '#ff5d8f' },
  tom4:         { id: 'tom4',         he: 'טם רביעי (פלור)',  en: 'Tom 4 (Floor)',    piece: 'tom4',    pitch: 'a/4', head: '',   foot: false, color: '#d9582f' },
  tom5:         { id: 'tom5',         he: 'טם חמישי (פלור שני)', en: 'Tom 5 (Floor 2)', piece: 'tom5', pitch: 'g/4', head: '',  foot: false, color: '#c04a26' },
  kick:         { id: 'kick',         he: 'תוף בס',          en: 'Bass Drum',        piece: 'kick',    pitch: 'f/4', head: '',   foot: true,  color: '#c04cff' },
  kick2:        { id: 'kick2',        he: 'תוף בס שני',      en: 'Bass Drum 2',      piece: 'kick',    pitch: 'e/4', head: '',   foot: true,  color: '#9a3ad6' },
  hhPedal:      { id: 'hhPedal',      he: 'היי-הט (רגל)',    en: 'Hi-Hat (Foot)',    piece: 'hihat',   pitch: 'd/4', head: 'x2', foot: true,  color: '#8fbf4a' },
  hhFootSplash: { id: 'hhFootSplash', he: 'היי-הט ספלש (רגל)', en: 'Hi-Hat Splash (Foot)', piece: 'hihat', pitch: 'd/4', head: 'cx', foot: true, color: '#7aa83a' },
};

/** The drum chosen when the user clicks a staff position with "auto" selected. */
export const PITCH_DEFAULT_DRUM: Record<string, DrumId> = {
  'c/6': 'china', 'b/5': 'splash', 'a/5': 'crash', 'g/5': 'hhClosed', 'f/5': 'ride',
  'e/5': 'tom1', 'd/5': 'tom2', 'c/5': 'snare', 'b/4': 'tom3', 'a/4': 'tom4',
  'g/4': 'tom5', 'f/4': 'kick', 'e/4': 'kick2', 'd/4': 'hhPedal',
};

export const ARTICULATION_INFO: Record<Articulation, { he: string; en: string; short: string }> = {
  normal:     { he: 'רגיל',            en: 'Normal',      short: '' },
  accent:     { he: 'אקסנט',           en: 'Accent',      short: '>' },
  ghost:      { he: 'תו חלש (Ghost)',  en: 'Ghost note',  short: '( )' },
  crossStick: { he: 'Cross Stick',     en: 'Cross stick', short: 'XS' },
  rim:        { he: 'רים שוט',         en: 'Rim shot',    short: 'R' },
  buzz:       { he: 'רול על סנר (Buzz)', en: 'Buzz roll', short: 'z' },
  roll:       { he: 'רול פתוח',        en: 'Open roll',   short: '≡' },
  flam:       { he: 'פלאם',            en: 'Flam',        short: 'fl' },
};

/** Which articulations make sense on which drums (used by menus). */
export function articulationsFor(drum: DrumId): Articulation[] {
  if (drum === 'snare') return [...ARTICULATIONS];
  if (DRUMS[drum].piece.startsWith('tom')) return ['normal', 'accent', 'ghost', 'rim', 'roll', 'flam'];
  if (DRUMS[drum].foot) return ['normal', 'accent'];
  return ['normal', 'accent', 'ghost', 'roll'];
}

/** Order of rows in the step editor (top → bottom, like the staff). */
export const ROW_ORDER: DrumId[] = [
  'china', 'splash', 'cowbell', 'crash', 'crashChoke', 'hhOpen', 'hhClosed', 'ride', 'rideBell',
  'tom1', 'tom2', 'snare', 'tom3', 'tom4', 'tom5', 'kick', 'kick2', 'hhPedal', 'hhFootSplash',
];

/** General-MIDI drum note numbers (for MIDI export). */
export const GM_NOTE: Record<DrumId, number> = {
  kick: 36, kick2: 35, snare: 38, hhClosed: 42, hhOpen: 46, hhPedal: 44, hhFootSplash: 44,
  tom1: 50, tom2: 48, tom3: 47, tom4: 43, tom5: 41, crash: 49, crashChoke: 49,
  ride: 51, rideBell: 53, china: 52, splash: 55, cowbell: 56,
};
