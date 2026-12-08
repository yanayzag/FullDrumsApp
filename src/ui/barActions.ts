import { hitsInBar } from '../domain/bars';
import { useProject } from '../state/projectStore';
import { useSettings } from '../state/settingsStore';

/** Delete a bar, asking first if it contains hits. */
export function confirmDeleteBar(index: number) {
  const { project, deleteBar } = useProject.getState();
  if (hitsInBar(project.hits, project, index) > 0) {
    const he = useSettings.getState().lang === 'he';
    const q = he ? `למחוק את תיבה ${index + 1} ואת ההקשות שבה?` : `Delete bar ${index + 1} and its hits?`;
    if (!confirm(q)) return;
  }
  deleteBar(index);
}
