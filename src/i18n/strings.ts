import { useSettings } from '../state/settingsStore';
import { ARTICULATION_INFO, DRUMS, type Articulation, type DrumId } from '../domain/drums';

const he = {
  appTitle: 'Drum Machines',
  play: 'נגן', stop: 'עצור', rec: 'הקלט', recording: 'מקליט…', countIn: 'ספירה…',
  modePlay: 'מצב נגינה', modeEdit: 'מצב עריכה',
  bpm: 'BPM', tap: 'Tap', metronome: 'מטרונום', countInLabel: 'ספירה לפני הקלטה',
  overdub: 'הוספה (Overdub)', replace: 'החלפה (Replace)', quantize: 'קוונטיזציה',
  bars: 'תיבות', timeSig: 'משקל', grid: 'רזולוציה',
  bar: 'תיבה', addBar: 'הוסף תיבה', addBarBefore: 'הוסף תיבה ריקה לפני', addBarAfter: 'הוסף תיבה ריקה אחרי',
  duplicateBar: 'שכפל תיבה', deleteBar: 'מחק תיבה', removeLastBar: 'הסר את התיבה האחרונה',
  maxBars: 'מקסימום 32 תיבות',
  undo: 'בטל', redo: 'בצע שוב', clear: 'נקה מקצב', clearConfirm: 'למחוק את כל ההקשות בפרויקט?',
  stepEditor: 'עורך ציר זמן', score: 'גיליון תווים', print: 'הדפס תווים',
  keyMapping: 'מיפוי מקשים', projects: 'פרויקטים', save: 'שמור', saved: 'נשמר',
  projectName: 'שם הפרויקט', newProject: 'פרויקט חדש', active: 'פעילים', archive: 'ארכיון',
  open: 'פתח', duplicate: 'שכפל', toArchive: 'לארכיון', restore: 'שחזר', delete: 'מחק',
  deleteConfirm: 'למחוק לצמיתות את הפרויקט', exportAll: 'ייצוא לקובץ', import: 'ייבוא מקובץ',
  exportOne: 'ייצוא', close: 'סגור', updated: 'עודכן', empty: 'אין פרויקטים כאן עדיין',
  pressKey: 'לחץ על מקש…', addKey: 'הוסף מקש', resetDefaults: 'איפוס לברירת מחדל',
  keyTakenFrom: 'המקש הועבר מ', velocityCurve: 'רגישות עוצמה (משך לחיצה)',
  minMs: 'לחיצה קצרה (מ״ש)', maxMs: 'עוצמה מלאה אחרי (מ״ש)', minVel: 'עוצמה מינימלית',
  hint: 'Enter = נגן/עצור · Shift = אקסנט · Alt = Ghost · Ctrl+Z = בטל · משך הלחיצה = עוצמת ההקשה',
  scoreHint: 'לחץ על החמשה כדי להוסיף/למחוק תו. בחר תוף וסוג הקשה בסרגל:',
  auto: 'אוטומטי (לפי מיקום)', drum: 'תוף', articulation: 'סוג הקשה', velocity: 'עוצמה',
  gridHint: 'לחיצה = הוסף/מחק · גרירה למעלה/למטה = עוצמה · קליק ימני = סוג הקשה',
  showAllRows: 'הצג את כל התופים', legend: 'מקרא תופים', includeLegend: 'כלול מקרא בהדפסה',
  volume: 'עוצמה כללית', language: 'English', exportMidi: 'ייצוא MIDI',
  tempo: 'טמפו', page: 'עמוד',
};

const en: typeof he = {
  appTitle: 'Drum Machines',
  play: 'Play', stop: 'Stop', rec: 'Rec', recording: 'Recording…', countIn: 'Count-in…',
  modePlay: 'Play mode', modeEdit: 'Edit mode',
  bpm: 'BPM', tap: 'Tap', metronome: 'Metronome', countInLabel: 'Count-in before recording',
  overdub: 'Overdub', replace: 'Replace', quantize: 'Quantize',
  bars: 'Bars', timeSig: 'Time sig.', grid: 'Grid',
  bar: 'Bar', addBar: 'Add bar', addBarBefore: 'Insert empty bar before', addBarAfter: 'Insert empty bar after',
  duplicateBar: 'Duplicate bar', deleteBar: 'Delete bar', removeLastBar: 'Remove last bar',
  maxBars: 'Maximum 32 bars',
  undo: 'Undo', redo: 'Redo', clear: 'Clear', clearConfirm: 'Delete all hits in this project?',
  stepEditor: 'Step editor', score: 'Score', print: 'Print score',
  keyMapping: 'Key mapping', projects: 'Projects', save: 'Save', saved: 'Saved',
  projectName: 'Project name', newProject: 'New project', active: 'Active', archive: 'Archive',
  open: 'Open', duplicate: 'Duplicate', toArchive: 'Archive', restore: 'Restore', delete: 'Delete',
  deleteConfirm: 'Permanently delete project', exportAll: 'Export to file', import: 'Import file',
  exportOne: 'Export', close: 'Close', updated: 'Updated', empty: 'No projects here yet',
  pressKey: 'Press a key…', addKey: 'Add key', resetDefaults: 'Reset to defaults',
  keyTakenFrom: 'Key moved from', velocityCurve: 'Velocity sensitivity (hold time)',
  minMs: 'Short tap (ms)', maxMs: 'Full velocity after (ms)', minVel: 'Minimum velocity',
  hint: 'Enter = play/stop · Shift = accent · Alt = ghost · Ctrl+Z = undo · hold time = hit strength',
  scoreHint: 'Click the staff to add/remove a note. Pick drum and articulation here:',
  auto: 'Auto (by position)', drum: 'Drum', articulation: 'Articulation', velocity: 'Velocity',
  gridHint: 'Click = add/remove · drag up/down = velocity · right-click = articulation',
  showAllRows: 'Show all drums', legend: 'Drum legend', includeLegend: 'Include legend when printing',
  volume: 'Master volume', language: 'עברית', exportMidi: 'Export MIDI',
  tempo: 'Tempo', page: 'Page',
};

export type StringKey = keyof typeof he;

export function useT() {
  const lang = useSettings((s) => s.lang);
  const dict = lang === 'he' ? he : en;
  return {
    lang,
    t: (k: StringKey) => dict[k],
    drum: (id: DrumId) => (lang === 'he' ? DRUMS[id].he : DRUMS[id].en),
    art: (a: Articulation) => (lang === 'he' ? ARTICULATION_INFO[a].he : ARTICULATION_INFO[a].en),
  };
}
