/**
 * Computer-keyboard drumming.
 *
 * Velocity = how long the key is held: the hit sounds on key-up with a
 * velocity from the hold time (log curve, see velocityFromHold). If the key is
 * held past curve.maxMs the hit fires automatically at full velocity, so you
 * never wait long. For recording, the hit is timed at the key-DOWN moment so the
 * rhythm stays tight even though the sound comes on release.
 *
 * Modifiers at key-down: Shift = accent, Alt = ghost note.
 * App shortcuts: Enter = play/stop, Esc = stop, Ctrl/Cmd+Z / Ctrl+Y / Ctrl+Shift+Z = undo/redo.
 */
import { useEffect } from 'react';
import type { Articulation } from '../domain/drums';
import type { KeyBinding } from '../domain/keymap';
import { velocityFromHold } from '../domain/timing';
import { audio } from '../audio/AudioEngine';
import { chargeBus } from '../audio/bus';
import { scheduler, togglePlay } from '../audio/Scheduler';
import { useProject } from '../state/projectStore';
import { useSettings } from '../state/settingsStore';
import { useTransport } from '../state/transportStore';

interface Pending {
  binding: KeyBinding;
  articulation: Articulation;
  downAt: number;
  audioDownAt: number;
  timer: number;
}

/** Set by the key-mapping dialog while it is waiting for a key. */
export const inputGate = { capturing: false };

function isTyping(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export function useKeyboardDrums() {
  useEffect(() => {
    const pending = new Map<string, Pending>();

    const fire = (code: string, velocity: number) => {
      const p = pending.get(code);
      if (!p) return;
      clearTimeout(p.timer);
      pending.delete(code);
      chargeBus.emit({ drum: p.binding.drum, active: false });
      audio.play(p.binding.drum, velocity, p.articulation);

      const t = useTransport.getState();
      if (t.recording) {
        const pos = scheduler.recordTickAt(p.audioDownAt);
        if (pos) {
          const proj = useProject.getState();
          proj.addHit({ drum: p.binding.drum, tick: pos.tick, velocity, articulation: p.articulation });
          const hits = useProject.getState().project.hits;
          scheduler.skipUntilNextLoop(hits[hits.length - 1].id, pos.abs);
        }
      }
    };

    const onDown = (e: KeyboardEvent) => {
      if (inputGate.capturing || isTyping(e)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod) {
        const k = e.key.toLowerCase();
        if (e.code === 'KeyZ' || k === 'z') {
          e.preventDefault();
          if (e.shiftKey) useProject.getState().redo();
          else useProject.getState().undo();
        } else if (e.code === 'KeyY' || k === 'y') {
          e.preventDefault();
          useProject.getState().redo();
        }
        return;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        if (!e.repeat) togglePlay();
        return;
      }
      if (e.code === 'Escape') {
        scheduler.stop();
        return;
      }
      const binding = useSettings.getState().keymap[e.code];
      if (!binding) return;
      e.preventDefault();
      if (e.repeat || pending.has(e.code)) return;

      let articulation = binding.articulation;
      if (articulation === 'normal' && e.shiftKey) articulation = 'accent';
      if (articulation === 'normal' && e.altKey) articulation = 'ghost';

      const { curve } = useSettings.getState();
      const code = e.code;
      pending.set(code, {
        binding,
        articulation,
        downAt: performance.now(),
        audioDownAt: audio.now(),
        timer: window.setTimeout(() => fire(code, 127), curve.maxMs),
      });
      chargeBus.emit({ drum: binding.drum, active: true });
    };

    const onUp = (e: KeyboardEvent) => {
      const p = pending.get(e.code);
      if (!p) return;
      e.preventDefault();
      fire(e.code, velocityFromHold(performance.now() - p.downAt, useSettings.getState().curve));
    };

    const onBlur = () => {
      pending.forEach((p) => {
        clearTimeout(p.timer);
        chargeBus.emit({ drum: p.binding.drum, active: false });
      });
      pending.clear();
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);
}
