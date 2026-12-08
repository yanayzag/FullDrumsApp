/**
 * Printable A4 drum sheet: title, tempo/time signature, optional drum legend
 * (like a printed drum key) and the full score, 4 bars per line.
 * Built synchronously into #print-root, then window.print() (also "Save as PDF").
 */
import { DRUMS, ROW_ORDER } from '../domain/drums';
import type { Project } from '../domain/project';
import { toNotation } from './model';
import { renderLegend, renderScore } from './renderScore';

const PAGE_W = 720; // CSS px ≈ A4 width minus margins

let last: { project: Project; lang: 'he' | 'en'; legend: boolean } | null = null;

export function buildPrintSheet(project: Project, opts: { lang: 'he' | 'en'; legend: boolean }) {
  last = { project, ...opts };
  const root = document.getElementById('print-root');
  if (!root) return;
  root.innerHTML = '';
  const he = opts.lang === 'he';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.dir = he ? 'rtl' : 'ltr';

  const h1 = document.createElement('h1');
  h1.textContent = project.name;
  const sub = document.createElement('div');
  sub.className = 'sub';
  sub.textContent = `♩ = ${project.bpm}  ·  ${project.beatsPerBar}/4  ·  ${project.bars} ${he ? 'תיבות' : 'bars'}`;
  sheet.append(h1, sub);

  if (opts.legend) {
    const used = new Set(project.hits.map((h) => h.drum));
    const drums = ROW_ORDER.filter((d) => used.has(d));
    const list = drums.length >= 4 ? drums : ROW_ORDER;
    const title = document.createElement('div');
    title.className = 'legend-title';
    title.textContent = he ? 'מקרא תופים' : 'Drum key';
    const lg = document.createElement('div');
    lg.className = 'legend';
    lg.dir = 'ltr';
    sheet.append(title, lg);
    renderLegend(lg, list, (d) => (he ? DRUMS[d].he : DRUMS[d].en), PAGE_W);
  }

  const sc = document.createElement('div');
  sc.dir = 'ltr';
  sheet.append(sc);
  renderScore(sc, toNotation(project), {
    width: PAGE_W, barsPerLine: project.resolution === '32' ? 2 : 4, lineHeight: 140,
  });

  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.textContent = `FullDrums · ${new Date().toLocaleDateString(he ? 'he-IL' : 'en-US')}`;
  sheet.append(foot);
  root.append(sheet);
}

export function printScore(project: Project, opts: { lang: 'he' | 'en'; legend: boolean }) {
  buildPrintSheet(project, opts);
  window.print();
}

/** Ctrl+P from the browser menu prints the most recent project too. */
export function registerPrintHook(get: () => { project: Project; lang: 'he' | 'en'; legend: boolean }) {
  window.addEventListener('beforeprint', () => {
    const cur = get();
    if (!last || last.project !== cur.project || last.lang !== cur.lang || last.legend !== cur.legend) {
      buildPrintSheet(cur.project, cur);
    }
  });
}
