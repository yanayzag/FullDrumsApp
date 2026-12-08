import { useEffect, useRef, useState } from 'react';
import { beatBus } from '../audio/bus';
import { scheduler } from '../audio/Scheduler';
import { PPQ } from '../domain/project';
import { useProject } from '../state/projectStore';

/** Visual metronome: one light per beat (downbeat larger) + a swinging pendulum. */
export function Metronome() {
  const beats = useProject((s) => s.project.beatsPerBar);
  const [lit, setLit] = useState<{ beat: number; countIn: boolean } | null>(null);
  const arm = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let off: number | undefined;
    const un = beatBus.on((e) => {
      setLit(e);
      clearTimeout(off);
      off = window.setTimeout(() => setLit(null), 120);
    });
    let raf = 0;
    const loop = () => {
      const pos = scheduler.position();
      if (arm.current) {
        const angle = pos === null ? 0 : 28 * Math.cos(Math.PI * (pos / PPQ));
        arm.current.style.transform = `rotate(${angle}deg)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { un(); cancelAnimationFrame(raf); };
  }, []);

  const litIndex = lit ? (lit.countIn ? lit.beat + beats : lit.beat) : -1;
  return (
    <div className="metro" title="Metronome">
      <div className="pendulum"><div className="base" /><div className="arm" ref={arm} /></div>
      <div className="lights" style={{ direction: 'ltr' }}>
        {Array.from({ length: beats }, (_, i) => (
          <div key={i} className={`light ${i === 0 ? 'first' : ''} ${litIndex === i ? 'lit' : ''} ${lit?.countIn ? 'count' : ''}`} />
        ))}
      </div>
    </div>
  );
}
