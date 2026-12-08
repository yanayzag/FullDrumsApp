import { useRef } from 'react';
import { toggleRecord, togglePlay } from '../audio/Scheduler';
import { RESOLUTIONS, type GridResolution } from '../domain/project';
import { bpmFromTaps } from '../domain/timing';
import { useT } from '../i18n/strings';
import { MAX_BARS, useProject } from '../state/projectStore';
import { confirmDeleteBar } from './barActions';
import { useTransport } from '../state/transportStore';
import { Metronome } from './Metronome';

export function Transport() {
  const { t } = useT();
  const tr = useTransport();
  const project = useProject((s) => s.project);
  const { setBpm, appendBar, setBeatsPerBar, setResolution, undo, redo, clear } = useProject.getState();
  const canUndo = useProject((s) => s.past.length > 0);
  const canRedo = useProject((s) => s.future.length > 0);
  const taps = useRef<number[]>([]);

  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((x) => now - x < 3000), now];
    const bpm = bpmFromTaps(taps.current);
    if (bpm) setBpm(bpm);
  };

  return (
    <div className="panel transport">
      <div className="row">
        <div className="group">
          <button className={`big-btn ${tr.playing && !tr.recording ? 'on' : ''}`} onClick={togglePlay} title="Enter">
            {tr.playing ? '■ ' + t('stop') : '▶ ' + t('play')}
          </button>
          <button className={`big-btn rec-btn ${tr.recording ? 'on' : ''}`} onClick={toggleRecord} data-testid="rec">
            <span className="dot" />
            {tr.countingIn ? t('countIn') : tr.recording ? t('recording') : t('rec')}
          </button>
          <div className="mode-toggle" role="group">
            <button className={tr.mode === 'play' ? 'on' : ''} onClick={() => tr.set({ mode: 'play' })} data-testid="mode-play">
              🥁 {t('modePlay')}
            </button>
            <button className={tr.mode === 'edit' ? 'on' : ''} onClick={() => tr.set({ mode: 'edit' })} data-testid="mode-edit">
              ✎ {t('modeEdit')}
            </button>
          </div>
        </div>

        <div className="group">
          <label>
            {t('bpm')}
            <input type="number" min={40} max={240} value={project.bpm} data-testid="bpm"
              onChange={(e) => setBpm(Number(e.target.value) || 100)} />
          </label>
          <input type="range" min={40} max={240} value={project.bpm} onChange={(e) => setBpm(Number(e.target.value))} style={{ width: 110 }} />
          <button onClick={tap}>{t('tap')}</button>
          <Metronome />
          <button className={tr.metronomeSound ? 'on' : ''} onClick={() => tr.set({ metronomeSound: !tr.metronomeSound })} title={t('metronome')}>
            {tr.metronomeSound ? '🔔' : '🔕'}
          </button>
        </div>

        <div className="group">
          <label>
            {t('timeSig')}
            <select value={project.beatsPerBar} onChange={(e) => setBeatsPerBar(Number(e.target.value))}>
              {[2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}/4</option>)}
            </select>
          </label>
          <label>
            {t('bars')}
            <button onClick={() => confirmDeleteBar(project.bars - 1)} disabled={project.bars <= 1} title={t('removeLastBar')} data-testid="bars-minus">−</button>
            <strong data-testid="bars-count" style={{ minWidth: 20, textAlign: 'center', color: 'var(--text)' }}>{project.bars}</strong>
            <button onClick={appendBar} disabled={project.bars >= MAX_BARS} title={project.bars >= MAX_BARS ? t('maxBars') : t('addBar')} data-testid="bars-plus">+</button>
          </label>
          <label>
            {t('grid')}
            <select value={project.resolution} onChange={(e) => setResolution(e.target.value as GridResolution)}>
              {RESOLUTIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="row">
        <div className="group">
          <label>
            <input type="checkbox" checked={tr.countIn} onChange={(e) => tr.set({ countIn: e.target.checked })} />
            {t('countInLabel')}
          </label>
          <select value={tr.recordMode} onChange={(e) => tr.set({ recordMode: e.target.value as 'overdub' | 'replace' })}>
            <option value="overdub">{t('overdub')}</option>
            <option value="replace">{t('replace')}</option>
          </select>
          <label title={t('quantize')}>
            {t('quantize')} {Math.round(tr.quantize * 100)}%
            <input type="range" min={0} max={1} step={0.05} value={tr.quantize} onChange={(e) => tr.set({ quantize: Number(e.target.value) })} style={{ width: 80 }} />
          </label>
        </div>
        <div className="group">
          <button onClick={undo} disabled={!canUndo} title="Ctrl+Z">↶ {t('undo')}</button>
          <button onClick={redo} disabled={!canRedo} title="Ctrl+Y">↷ {t('redo')}</button>
          <button className="danger" onClick={() => { if (confirm(t('clearConfirm'))) clear(); }}>🗑 {t('clear')}</button>
        </div>
      </div>
    </div>
  );
}
