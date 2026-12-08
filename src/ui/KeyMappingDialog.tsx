import { useEffect, useState } from 'react';
import { audio } from '../audio/AudioEngine';
import { ARTICULATION_INFO, ROW_ORDER, articulationsFor, type Articulation, type DrumId } from '../domain/drums';
import { RESERVED_CODES, keyLabel } from '../domain/keymap';
import { velocityFromHold } from '../domain/timing';
import { useT } from '../i18n/strings';
import { inputGate } from '../input/useKeyboardDrums';
import { useSettings } from '../state/settingsStore';

export function KeyMappingDialog({ onClose }: { onClose: () => void }) {
  const { t, drum: drumName, art } = useT();
  const { keymap, bind, unbind, resetKeymap, curve, setCurve } = useSettings();
  const [capture, setCapture] = useState<{ drum: DrumId; articulation: Articulation } | null>(null);
  const [arts, setArts] = useState<Partial<Record<DrumId, Articulation>>>({});
  const [msg, setMsg] = useState('');

  useEffect(() => {
    inputGate.capturing = !!capture;
    if (!capture) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') { setCapture(null); return; }
      if (RESERVED_CODES.has(e.code)) return;
      const prev = keymap[e.code];
      if (prev && (prev.drum !== capture.drum || prev.articulation !== capture.articulation)) {
        setMsg(`${t('keyTakenFrom')} ${drumName(prev.drum)} → ${drumName(capture.drum)} (${keyLabel(e.code)})`);
      } else setMsg('');
      bind(e.code, capture);
      audio.play(capture.drum, 100, capture.articulation);
      setCapture(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); inputGate.capturing = false; };
  }, [capture, keymap, bind, t, drumName]);

  const entries = Object.entries(keymap);

  return (
    <div className="modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-label={t('keyMapping')}>
        <header>
          <h2>⌨ {t('keyMapping')}</h2>
          <div className="row">
            <button onClick={() => { resetKeymap(); setMsg(''); }}>{t('resetDefaults')}</button>
            <button onClick={onClose}>{t('close')}</button>
          </div>
        </header>

        <div className="panel" style={{ marginBottom: 12 }}>
          <h3>{t('velocityCurve')}</h3>
          <div className="row">
            <label>{t('minMs')} <input type="number" min={5} max={200} value={curve.minMs} onChange={(e) => setCurve({ minMs: Number(e.target.value) || 25 })} /></label>
            <label>{t('maxMs')} <input type="number" min={60} max={1000} value={curve.maxMs} onChange={(e) => setCurve({ maxMs: Math.max(curve.minMs + 20, Number(e.target.value) || 300) })} /></label>
            <label>{t('minVel')} <input type="number" min={1} max={120} value={curve.minVelocity} onChange={(e) => setCurve({ minVelocity: Number(e.target.value) || 30 })} /></label>
            <span className="hint" style={{ direction: 'ltr' }}>
              {[30, 60, 100, 150, 250].map((ms) => `${ms}ms→${velocityFromHold(ms, curve)}`).join('  ·  ')}
            </span>
          </div>
        </div>

        {msg && <div className="hint" style={{ color: 'var(--neon-soft)', marginBottom: 8 }}>{msg}</div>}

        {ROW_ORDER.map((drum) => {
          const mine = entries.filter(([, b]) => b.drum === drum);
          const a = arts[drum] ?? 'normal';
          const capturing = capture?.drum === drum;
          return (
            <div className="map-row" key={drum}>
              <strong>{drumName(drum)}</strong>
              <div>
                {mine.map(([code, b]) => (
                  <span className="chip" key={code}>
                    {keyLabel(code)}
                    {b.articulation !== 'normal' && <small>{ARTICULATION_INFO[b.articulation].short || art(b.articulation)}</small>}
                    <button onClick={() => unbind(code)} aria-label="remove">×</button>
                  </span>
                ))}
              </div>
              <div className="row">
                <select value={a} onChange={(e) => setArts({ ...arts, [drum]: e.target.value as Articulation })}>
                  {articulationsFor(drum).map((x) => <option key={x} value={x}>{art(x)}</option>)}
                </select>
                <button className={capturing ? 'capture' : ''} onClick={() => setCapture(capturing ? null : { drum, articulation: a })}>
                  {capturing ? t('pressKey') : '+ ' + t('addKey')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
