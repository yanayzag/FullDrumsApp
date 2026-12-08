import { useEffect, useState } from 'react';
import { useT } from '../i18n/strings';
import { MAX_BARS, useProject } from '../state/projectStore';
import { confirmDeleteBar } from './barActions';

/** ＋ / ⧉ / 🗑 buttons for one bar. */
export function BarTools({ bar }: { bar: number }) {
  const { t } = useT();
  const bars = useProject((s) => s.project.bars);
  const { insertBar } = useProject.getState();
  const full = bars >= MAX_BARS;
  return (
    <span className="bar-tools" onPointerDown={(e) => e.stopPropagation()}>
      <button onClick={() => insertBar(bar + 1)} disabled={full} title={full ? t('maxBars') : t('addBarAfter')} data-testid={`bar-add-${bar}`}>＋</button>
      <button onClick={() => insertBar(bar + 1, bar)} disabled={full} title={full ? t('maxBars') : t('duplicateBar')} data-testid={`bar-dup-${bar}`}>⧉</button>
      <button onClick={() => confirmDeleteBar(bar)} title={t('deleteBar')} data-testid={`bar-del-${bar}`}>🗑</button>
    </span>
  );
}

/** Right-click menu for a bar. */
export function BarMenu({ bar, x, y, onClose }: { bar: number; x: number; y: number; onClose: () => void }) {
  const { t } = useT();
  const full = useProject((s) => s.project.bars >= MAX_BARS);
  const { insertBar } = useProject.getState();
  useEffect(() => {
    window.addEventListener('pointerdown', onClose);
    return () => window.removeEventListener('pointerdown', onClose);
  }, [onClose]);
  const act = (f: () => void) => () => { f(); onClose(); };
  return (
    <div className="ctx-menu" style={{ left: x, top: y }} onPointerDown={(e) => e.stopPropagation()}>
      <div className="hint" style={{ padding: '2px 8px' }}>{t('bar')} {bar + 1}</div>
      <button disabled={full} onClick={act(() => insertBar(bar))}>{t('addBarBefore')}</button>
      <button disabled={full} onClick={act(() => insertBar(bar + 1))}>{t('addBarAfter')}</button>
      <button disabled={full} onClick={act(() => insertBar(bar + 1, bar))}>⧉ {t('duplicateBar')}</button>
      <button onClick={act(() => confirmDeleteBar(bar))}>🗑 {t('deleteBar')}</button>
    </div>
  );
}

export function useBarMenu() {
  const [menu, setMenu] = useState<{ bar: number; x: number; y: number } | null>(null);
  return {
    open: (bar: number, e: React.MouseEvent) => { e.preventDefault(); setMenu({ bar, x: e.clientX, y: e.clientY }); },
    element: menu ? <BarMenu {...menu} onClose={() => setMenu(null)} /> : null,
  };
}
