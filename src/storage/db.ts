import { openDB, type IDBPDatabase } from 'idb';
import type { Project } from '../domain/project';

const DB_NAME = 'fulldrums';
let dbp: Promise<IDBPDatabase> | null = null;

function db() {
  dbp ??= openDB(DB_NAME, 1, {
    upgrade(d) {
      if (!d.objectStoreNames.contains('projects')) d.createObjectStore('projects', { keyPath: 'id' });
    },
  });
  return dbp;
}

export async function listProjects(): Promise<Project[]> {
  const all = (await (await db()).getAll('projects')) as Project[];
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<Project | undefined> {
  return (await (await db()).get('projects', id)) as Project | undefined;
}

export async function saveProject(p: Project): Promise<void> {
  await (await db()).put('projects', p);
}

export async function deleteProject(id: string): Promise<void> {
  await (await db()).delete('projects', id);
}

// ------------------------------------------------------------ file export / import
const FORMAT = 'fulldrums-project';

export function downloadJson(projects: Project[], filename: string) {
  const blob = new Blob([JSON.stringify({ format: FORMAT, version: 1, projects }, null, 2)], {
    type: 'application/json',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function parseImport(text: string): Project[] {
  const data = JSON.parse(text);
  const list: unknown[] = data?.format === FORMAT ? data.projects : Array.isArray(data) ? data : [data];
  return list.filter(isProject);
}

function isProject(x: unknown): x is Project {
  const p = x as Project;
  return !!p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.hits)
    && typeof p.bpm === 'number' && typeof p.bars === 'number';
}

export function safeFilename(name: string) {
  return (name.trim() || 'project').replace(/[\\/:*?"<>|]+/g, '_');
}
