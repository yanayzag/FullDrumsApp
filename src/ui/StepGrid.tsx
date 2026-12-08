/**
 * Timeline editor: one row per drum, one column per grid slot.
 *  click empty  → add hit (and audition it)
 *  click hit    → remove
 *  drag on hit  → velocity (up = louder)
 *  right-click  → articulation menu
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../audio/AudioEngine';
import { scheduler } from '../audio/Scheduler';
import { ARTICULATION_INFO, DRUMS, ROW_ORDER, articulationsFor, type DrumId } from '../domain/drums';
import { slotsPerBeat, ticksPerSlot, totalSlots, type DrumHit } from '../domain/project';
import { useT } from '../i18n/strings';
import { slotOfTick } from '../notation/model';
import { MAX_BARS, useProject } from '../state/projectStore';
import { BarTools, useBarMenu } from './BarTools';

const LABEL_W = 150;
const ADD_W = 56;
const BASIC_ROWS: DrumId[] = ['crash', 'hhOpen', 'hhClosed', 'ride', 'tom1', 'tom2', 'snare', 'tom3', 'tom4', 'kick', 'hhPedal'];

export function StepGrid() {
  const { t, drum: drumName, art } = useT();
  const project = useProject((s) => s.project);
  const { toggleCell, updateHit, setArticulation, checkpoint, appendBar } = useProject.getState();
  const barMenu = useBarMenu();
  const [showAll, setShowAll] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; drum: DrumId; slot: number } | null>(null);
  const playhead = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; y: number; vel: number; moved: boolean } | null>(null);

  const spb = slotsPerBeat(project.resolution);
  const slots = totalSlots(project);
  const cellW = project.resolution === '32' ? 18 : project.resolution === '8' ? 40 : 26;

  const byCell = useMemo(() => {
    const m = new Map<string, DrumHit>();
    for (const h of project.hits) m.set(`${h.drum}:${slotOfTick(h.tick, project.resolution)}`, h);
    return m;
  }, [project.hits, project.resolution]);

  const rows = useMemo(() => {
    if (showAll) return ROW_ORDER;
    const used = new Set(project.hits.map((h) => h.drum));
    return ROW_ORDER.filter((d) => BASIC_ROWS.includes(d) || used.has(d));
  }, [showAll, project.hits]);

  // playhead
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const pos = scheduler.position();
      const el = playhead.current;
      if (el) {
        if (pos === null) el.style.display = 'none';
        else {
          el.style.display = 'block';
          el.style.left = `${LABEL_W + (pos / ticksPerSlot(useProject.getState().project.resolution)) * cellW}px`;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [cellW]);

  // velocity drag
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dy = d.y - e.clientY;
      if (Math.abs(dy) > 3 && !d.moved) { d.moved = true; checkpoint(); }
      if (d.moved) updateHit(d.id, { velocity: Math.max(1, Math.min(127, Math.round(d.vel + dy))) }, false);
    };
    const up = () => {
      const d = drag.current;
      drag.current = null;
      if (d && !d.moved) {
        const h = useProject.getState().project.hits.find((x) => x.id === d.id);
        if (h) toggleCell(h.drum, slotOfTick(h.tick, useProject.getState().project.resolution));
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [checkpoint, toggleCell, updateHit]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  const cellClass = (s: number) => {
    const beat = Math.floor(s / spb);
    return `cell ${s % (spb * project.beatsPerBar) === 0 ? 'bar' : s % spb === 0 ? 'beat' : ''} ${beat % 2 ? 'alt' : ''}`;
  };

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <h3>{t('stepEditor')}</h3>
        <span className="hint">{t('gridHint')}</span>
        <label><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />{t('showAllRows')}</label>
      </div>
      <div className="grid-scroll">
        <div className="grid" style={{ width: LABEL_W + slots * cellW + ADD_W }} data-testid="step-grid">
          <div className="barrow">
            <div className="lbl">{t('bars')}</div>
            {Array.from({ length: project.bars }, (_, b) => (
              <div key={b} className="barhead" style={{ width: spb * project.beatsPerBar * cellW }}
                onContextMenu={(e) => barMenu.open(b, e)} data-testid={`bar-head-${b}`}>
                <span className="barnum">{t('bar')} {b + 1}</span>
                <BarTools bar={b} />
              </div>
            ))}
            <button className="add-bar" style={{ width: ADD_W - 8 }} onClick={appendBar}
              disabled={project.bars >= MAX_BARS} title={t('addBar')} data-testid="append-bar">＋</button>
          </div>
          <div className="hdr">
            <div className="lbl" />
            {Array.from({ length: slots }, (_, s) => {
              const isBar = s % (spb * project.beatsPerBar) === 0;
              const isBeat = s % spb === 0;
              return (
                <div key={s} className={`hcell ${isBar ? 'bar' : ''}`} style={{ width: cellW }}
                  onContextMenu={isBar ? (e) => barMenu.open(s / (spb * project.beatsPerBar), e) : undefined}>
                  {isBar ? s / (spb * project.beatsPerBar) + 1 : isBeat ? `·${(s / spb) % project.beatsPerBar + 1}` : ''}
                </div>
              );
            })}
          </div>
          {rows.map((drum) => (
            <div className="grow" key={drum}>
              <div className="lbl" title={drumName(drum)}>
                <span className="sw" style={{ background: DRUMS[drum].color }} />
                {drumName(drum)}
              </div>
              {Array.from({ length: slots }, (_, s) => {
                const h = byCell.get(`${drum}:${s}`);
                return (
                  <div
                    key={s}
                    className={cellClass(s)}
                    style={{ width: cellW }}
                    data-drum={drum}
                    data-slot={s}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.preventDefault();
                      if (h) {
                        drag.current = { id: h.id, y: e.clientY, vel: h.velocity, moved: false };
                      } else {
                        toggleCell(drum, s);
                        audio.play(drum, 100, 'normal');
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMenu({ x: e.clientX, y: e.clientY, drum, slot: s });
                    }}
                    title={h ? `${drumName(drum)} · ${art(h.articulation)} · ${t('velocity')} ${h.velocity}` : undefined}
                  >
                    {h && (
                      <div className="hit" style={{ background: DRUMS[drum].color, opacity: 0.35 + (h.velocity / 127) * 0.65 }}>
                        <div className="vel" style={{ height: `${(h.velocity / 127) * 100}%`, opacity: 0.35 }} />
                        <span>{ARTICULATION_INFO[h.articulation].short}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          <div className="playhead" ref={playhead} />
        </div>
      </div>
      {barMenu.element}
      {menu && (
        <div className="ctx-menu" style={{ left: menu.x, top: menu.y }} onPointerDown={(e) => e.stopPropagation()}>
          {articulationsFor(menu.drum).map((a) => (
            <button key={a} onClick={() => {
              setArticulation(menu.drum, menu.slot, a);
              audio.play(menu.drum, a === 'ghost' ? 40 : 100, a);
              setMenu(null);
            }}>
              {art(a)}
            </button>
          ))}
          {byCell.get(`${menu.drum}:${menu.slot}`) && (
            <button onClick={() => { toggleCell(menu.drum, menu.slot); setMenu(null); }}>✕ {t('delete')}</button>
          )}
        </div>
      )}
    </div>
  );
}
