/**
 * Live drum score. Rendered from the hit list on every change, and editable:
 * clicking a staff position adds/removes a note → written back to the hits, so
 * the kit, the step grid and the score always show the same rhythm.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../audio/AudioEngine';
import { scheduler } from '../audio/Scheduler';
import { DRUMS, PITCH_DEFAULT_DRUM, ROW_ORDER, articulationsFor, type Articulation, type DrumId } from '../domain/drums';
import { ticksPerSlot } from '../domain/project';
import { useT } from '../i18n/strings';
import { applyStaffClick, pitchFromStep, toNotation } from '../notation/model';
import { hitTest, renderScore, type ScoreGeom } from '../notation/renderScore';
import { printScore } from '../notation/print';
import { exportMidi } from '../notation/midi';
import { MAX_BARS, useProject } from '../state/projectStore';
import { BarTools, useBarMenu } from './BarTools';
import { useSettings } from '../state/settingsStore';

export function ScoreView({ editable }: { editable: boolean }) {
  const { t, drum: drumName, art } = useT();
  const project = useProject((s) => s.project);
  const lang = useSettings((s) => s.lang);
  const showLegend = useSettings((s) => s.showLegendInPrint);
  const setShowLegend = useSettings((s) => s.setShowLegend);
  const host = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const playhead = useRef<HTMLDivElement>(null);
  const hover = useRef<HTMLDivElement>(null);
  const hoverLabel = useRef<HTMLDivElement>(null);
  const geom = useRef<ScoreGeom | null>(null);
  const [width, setWidth] = useState(1000);
  const [hoverBar, setHoverBar] = useState<number | null>(null);
  const barMenu = useBarMenu();
  const barAt = (e: React.MouseEvent) => {
    const g = geom.current;
    if (!g || !host.current) return null;
    const r = host.current.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const st = g.staves.find((st) => x >= st.x0 && x <= st.x1 && y >= st.yTop - 70 && y <= st.yBottom + 50);
    return st ? st.bar : null;
  };
  const [tool, setTool] = useState<{ drum: DrumId | 'auto'; articulation: Articulation }>({ drum: 'auto', articulation: 'normal' });

  const score = useMemo(() => toNotation(project), [project]);
  const barsPerLine = Math.max(1, Math.min(4, Math.floor(width / (project.resolution === '32' ? 380 : 270))));

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    if (paper.current) ro.observe(paper.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!host.current) return;
    geom.current = renderScore(host.current, score, { width, barsPerLine });
  }, [score, width, barsPerLine]);

  // playhead over the score
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const el = playhead.current;
      const g = geom.current;
      const pos = scheduler.position();
      if (el && g) {
        if (pos === null) el.style.display = 'none';
        else {
          const slotF = pos / ticksPerSlot(useProject.getState().project.resolution);
          const bar = Math.floor(slotF / g.slotsPerBar);
          const st = g.staves[bar];
          if (st) {
            const s = slotF - bar * g.slotsPerBar;
            const i = Math.floor(s);
            const x = st.slotX[i] + (st.slotX[i + 1] - st.slotX[i]) * (s - i);
            Object.assign(el.style, { display: 'block', left: `${x}px`, top: `${st.yTop - 30}px`, height: `${st.yBottom - st.yTop + 60}px`, bottom: 'auto' });
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const locate = (e: React.PointerEvent) => {
    const g = geom.current;
    if (!g || !host.current) return null;
    const r = host.current.getBoundingClientRect();
    const hit = hitTest(g, e.clientX - r.left, e.clientY - r.top);
    if (!hit) return null;
    const pitch = pitchFromStep(hit.step);
    const drum = tool.drum === 'auto' ? PITCH_DEFAULT_DRUM[pitch] : tool.drum;
    if (!drum) return null;
    const st = g.staves[Math.floor(hit.slot / g.slotsPerBar)];
    const x = st.slotX[hit.slot % g.slotsPerBar];
    const y = tool.drum === 'auto'
      ? st.yBottom - (hit.step * (st.yBottom - st.yTop)) / 8
      : st.yBottom - (stepOf(DRUMS[drum].pitch) * (st.yBottom - st.yTop)) / 8;
    return { ...hit, pitch, drum, x, y };
  };

  const onMove = (e: React.PointerEvent) => {
    if (!editable) return;
    const b = barAt(e);
    if (b !== hoverBar) setHoverBar(b);
    const l = locate(e);
    const h = hover.current;
    const hl = hoverLabel.current;
    if (!h || !hl) return;
    if (!l) { h.style.display = 'none'; hl.style.display = 'none'; return; }
    Object.assign(h.style, { display: 'block', left: `${l.x + 4}px`, top: `${l.y}px` });
    Object.assign(hl.style, { display: 'block', left: `${l.x + 14}px`, top: `${l.y - 22}px` });
    hl.textContent = drumName(l.drum) + (tool.articulation !== 'normal' ? ` · ${art(tool.articulation)}` : '');
  };

  const onDown = (e: React.PointerEvent) => {
    if (!editable) return;
    const l = locate(e);
    if (!l) return;
    const before = useProject.getState().project.hits.length;
    useProject.getState().setHits((hits) =>
      applyStaffClick(hits, { slot: l.slot, pitch: l.pitch }, project.resolution, {
        drum: tool.drum === 'auto' ? 'auto' : tool.drum,
        articulation: tool.articulation,
        velocity: 100,
      }));
    if (useProject.getState().project.hits.length >= before) audio.play(l.drum, 100, tool.articulation);
  };

  const toolDrumForArts: DrumId = tool.drum === 'auto' ? 'snare' : tool.drum;

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <h3>{t('score')}</h3>
        {editable && (
          <div className="row">
            <span className="hint">{t('scoreHint')}</span>
            <select value={tool.drum} onChange={(e) => setTool({ ...tool, drum: e.target.value as DrumId | 'auto' })} aria-label={t('drum')}>
              <option value="auto">{t('auto')}</option>
              {ROW_ORDER.map((d) => <option key={d} value={d}>{drumName(d)}</option>)}
            </select>
            <select value={tool.articulation} onChange={(e) => setTool({ ...tool, articulation: e.target.value as Articulation })} aria-label={t('articulation')}>
              {articulationsFor(toolDrumForArts).map((a) => <option key={a} value={a}>{art(a)}</option>)}
            </select>
          </div>
        )}
        <div className="row">
          <label><input type="checkbox" checked={showLegend} onChange={(e) => setShowLegend(e.target.checked)} />{t('includeLegend')}</label>
          {editable && (
            <button onClick={() => useProject.getState().appendBar()} disabled={project.bars >= MAX_BARS} data-testid="score-append-bar">＋ {t('addBar')}</button>
          )}
          <button onClick={() => exportMidi(project)}>🎹 {t('exportMidi')}</button>
          <button className="primary" onClick={() => printScore(project, { lang, legend: showLegend })} data-testid="print">🖨 {t('print')}</button>
        </div>
      </div>
      <div
        className="score-paper"
        ref={paper}
        onPointerMove={onMove}
        onContextMenu={(e) => { if (!editable) return; const b = barAt(e); if (b !== null) barMenu.open(b, e); }}
        onPointerLeave={() => { setHoverBar(null); if (hover.current) hover.current.style.display = 'none'; if (hoverLabel.current) hoverLabel.current.style.display = 'none'; }}
        onPointerDown={onDown}
        style={{ cursor: editable ? 'crosshair' : 'default' }}
        data-testid="score"
      >
        <div ref={host} />
        <div className="playhead" ref={playhead} />
        <div className="score-hover" ref={hover} />
        <div className="score-hover-label" ref={hoverLabel} />
        {editable && hoverBar !== null && hoverBar < project.bars && geom.current?.staves[hoverBar] && (() => {
          const st = geom.current!.staves[hoverBar];
          return (
            <div className="score-bar-tools" style={{ left: (st.x0 + st.x1) / 2, top: Math.max(2, st.yTop - 62) }}
              onPointerDown={(e) => e.stopPropagation()} onPointerMove={(e) => e.stopPropagation()}>
              {t('bar')} {hoverBar + 1}
              <BarTools bar={hoverBar} />
            </div>
          );
        })()}
      </div>
      {barMenu.element}
    </div>
  );
}

function stepOf(pitch: string): number {
  const [n, o] = pitch.split('/');
  return Number(o) * 7 + 'cdefgab'.indexOf(n) - (4 * 7 + 2);
}
