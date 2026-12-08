import { useEffect, useRef, useState } from 'react';
import { createProject, uid, type Project } from '../domain/project';
import { useT } from '../i18n/strings';
import { useProject } from '../state/projectStore';
import { deleteProject, downloadJson, listProjects, parseImport, safeFilename, saveProject } from '../storage/db';
import { openProject } from '../storage/autosave';

export function ProjectsDialog({ onClose }: { onClose: () => void }) {
  const { t, lang } = useT();
  const current = useProject((s) => s.project);
  const [list, setList] = useState<Project[]>([]);
  const [tab, setTab] = useState<'active' | 'archive'>('active');
  const [editing, setEditing] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const refresh = async () => setList(await listProjects());
  useEffect(() => { void refresh(); }, [current.id, current.archived, current.name]);

  const shown = list.filter((p) => (tab === 'archive' ? p.archived : !p.archived));
  const fmt = (ms: number) => new Date(ms).toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', { dateStyle: 'short', timeStyle: 'short' });

  const update = async (p: Project, patch: Partial<Project>) => {
    const next = { ...p, ...patch, updatedAt: Date.now() };
    if (p.id === current.id) {
      useProject.setState((s) => ({ project: { ...s.project, ...patch, updatedAt: next.updatedAt }, version: s.version + 1 }));
    }
    await saveProject(p.id === current.id ? { ...useProject.getState().project } : next);
    await refresh();
  };

  const newProject = async () => {
    const p = createProject(`${t('newProject')} ${list.length + 1}`);
    await saveProject(p);
    openProject(p);
    onClose();
  };

  return (
    <div className="modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-label={t('projects')}>
        <header>
          <h2>📁 {t('projects')}</h2>
          <div className="row">
            <button className="primary" onClick={newProject} data-testid="new-project">+ {t('newProject')}</button>
            <button onClick={() => downloadJson(list, 'fulldrums-projects.json')}>⬇ {t('exportAll')}</button>
            <button onClick={() => file.current?.click()}>⬆ {t('import')}</button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const imported = parseImport(await f.text());
              const existing = new Set(list.map((p) => p.id));
              for (const p of imported) await saveProject(existing.has(p.id) ? { ...p, id: uid('p') } : p);
              e.target.value = '';
              await refresh();
            }} />
            <button onClick={onClose}>{t('close')}</button>
          </div>
        </header>

        <div className="tabs">
          <button className={tab === 'active' ? 'on' : ''} onClick={() => setTab('active')}>
            {t('active')} ({list.filter((p) => !p.archived).length})
          </button>
          <button className={tab === 'archive' ? 'on' : ''} onClick={() => setTab('archive')} data-testid="archive-tab">
            🗄 {t('archive')} ({list.filter((p) => p.archived).length})
          </button>
        </div>

        <div className="proj-list">
          {shown.length === 0 && <div className="hint">{t('empty')}</div>}
          {shown.map((p) => (
            <div key={p.id} className={`proj ${p.id === current.id ? 'current' : ''}`} data-testid="project-item">
              <div>
                {editing === p.id ? (
                  <input autoFocus defaultValue={p.name}
                    onBlur={(e) => { setEditing(null); void update(p, { name: e.target.value.trim() || p.name }); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(null); }} />
                ) : (
                  <strong onDoubleClick={() => setEditing(p.id)} style={{ cursor: 'text' }}>{p.name}</strong>
                )}
                <div className="meta">
                  {t('updated')} {fmt(p.updatedAt)} · {p.bpm} BPM · {p.beatsPerBar}/4 · {p.bars} {t('bars')} · {p.hits.length} ♪
                </div>
              </div>
              <div className="actions">
                {p.id !== current.id && <button onClick={() => { openProject(p); onClose(); }}>{t('open')}</button>}
                <button onClick={() => setEditing(p.id)}>✎</button>
                <button onClick={async () => {
                  const src = p.id === current.id ? useProject.getState().project : p;
                  await saveProject({ ...src, id: uid('p'), name: `${src.name} (2)`, createdAt: Date.now(), updatedAt: Date.now(), archived: false });
                  await refresh();
                }}>{t('duplicate')}</button>
                <button onClick={() => downloadJson([p.id === current.id ? useProject.getState().project : p], `${safeFilename(p.name)}.fulldrums.json`)}>{t('exportOne')}</button>
                {p.archived
                  ? <button onClick={() => update(p, { archived: false })}>{t('restore')}</button>
                  : <button onClick={() => update(p, { archived: true })} data-testid="to-archive">🗄 {t('toArchive')}</button>}
                {p.id !== current.id && (
                  <button className="danger" onClick={async () => {
                    if (!confirm(`${t('deleteConfirm')} "${p.name}"?`)) return;
                    await deleteProject(p.id);
                    await refresh();
                  }}>{t('delete')}</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
