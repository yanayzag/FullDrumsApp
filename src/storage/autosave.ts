import { scheduler } from '../audio/Scheduler';
import { createProject, demoHits, type Project } from '../domain/project';
import { useProject } from '../state/projectStore';
import { getProject, listProjects, saveProject } from './db';

const LAST = 'fulldrums.lastProject';
let timer: number | undefined;
export const saveStatus = { pending: false, listeners: new Set<(p: boolean) => void>() };

function setPending(p: boolean) {
  saveStatus.pending = p;
  saveStatus.listeners.forEach((l) => l(p));
}

export async function saveNow() {
  clearTimeout(timer);
  const p = useProject.getState().project;
  await saveProject(p);
  localStorage.setItem(LAST, p.id);
  setPending(false);
}

export function openProject(p: Project) {
  scheduler.stop();
  useProject.getState().load(p);
  localStorage.setItem(LAST, p.id);
}

/** Restore last project (or create a demo one) and autosave every change. */
let initialized: Promise<void> | null = null;
export function initProjects() {
  initialized ??= init();
  return initialized;
}

async function init() {
  const lastId = localStorage.getItem(LAST);
  let p = lastId ? await getProject(lastId) : undefined;
  if (!p) p = (await listProjects()).find((x) => !x.archived);
  if (!p) {
    p = createProject('Rock Beat', { hits: demoHits() });
    await saveProject(p);
  }
  openProject(p);

  let lastVersion = useProject.getState().version;
  useProject.subscribe((s) => {
    if (s.version === lastVersion) return;
    lastVersion = s.version;
    setPending(true);
    clearTimeout(timer);
    timer = window.setTimeout(() => void saveNow(), 600);
  });
  window.addEventListener('beforeunload', () => { if (saveStatus.pending) void saveNow(); });
}
