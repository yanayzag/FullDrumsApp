import { useEffect, useState } from 'react';
import { audio } from './audio/AudioEngine';
import { useT } from './i18n/strings';
import { useKeyboardDrums } from './input/useKeyboardDrums';
import { registerPrintHook } from './notation/print';
import { useProject } from './state/projectStore';
import { useSettings } from './state/settingsStore';
import { useTransport } from './state/transportStore';
import { initProjects, saveNow, saveStatus } from './storage/autosave';
import { DrumKit } from './ui/DrumKit';
import { KeyMappingDialog } from './ui/KeyMappingDialog';
import { ProjectsDialog } from './ui/ProjectsDialog';
import { ScoreView } from './ui/ScoreView';
import { StepGrid } from './ui/StepGrid';
import { Transport } from './ui/Transport';

export function App() {
  const { t, lang } = useT();
  const mode = useTransport((s) => s.mode);
  const project = useProject((s) => s.project);
  const { volume, setVolume, setLang } = useSettings();
  const [dialog, setDialog] = useState<'keys' | 'projects' | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);

  useKeyboardDrums();

  useEffect(() => {
    void initProjects().then(() => setReady(true));
    saveStatus.listeners.add(setPending);
    registerPrintHook(() => ({
      project: useProject.getState().project,
      lang: useSettings.getState().lang,
      legend: useSettings.getState().showLegendInPrint,
    }));
    // unlock audio on first gesture (browser autoplay policy)
    const unlock = () => audio.ensure();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => { saveStatus.listeners.delete(setPending); };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => { audio.setVolume(volume); }, [volume]);

  if (!ready) return null;

  return (
    <div className="app">
      <div className="topbar">
        <div className="side">
          <button onClick={() => setDialog('projects')} data-testid="open-projects">📁 {t('projects')}</button>
          <input
            value={project.name}
            onChange={(e) => useProject.getState().rename(e.target.value)}
            aria-label={t('projectName')}
            style={{ width: 200, fontWeight: 700 }}
            data-testid="project-name"
          />
          {project.archived && <span className="hint">🗄 {t('archive')}</span>}
          <button onClick={() => void saveNow()} title={t('save')}>
            💾 {pending ? t('save') : `${t('saved')} ✓`}
          </button>
        </div>
        <div className="neon-title">{t('appTitle')}</div>
        <div className="side end">
          <button onClick={() => setDialog('keys')} data-testid="open-keys">⌨ {t('keyMapping')}</button>
          <label title={t('volume')}>
            🔊
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} style={{ width: 80 }} />
          </label>
          <button onClick={() => setLang(lang === 'he' ? 'en' : 'he')}>{t('language')}</button>
        </div>
      </div>

      <Transport />

      {mode === 'play' ? (
        <>
          <DrumKit />
          <div className="hint" style={{ textAlign: 'center' }}>{t('hint')}</div>
          <ScoreView editable={false} />
        </>
      ) : (
        <>
          <StepGrid />
          <ScoreView editable />
          <DrumKit compact />
          <div className="hint" style={{ textAlign: 'center' }}>{t('hint')}</div>
        </>
      )}

      {dialog === 'keys' && <KeyMappingDialog onClose={() => setDialog(null)} />}
      {dialog === 'projects' && <ProjectsDialog onClose={() => setDialog(null)} />}
    </div>
  );
}
