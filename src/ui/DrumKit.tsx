/**
 * Acoustic drum kit in a neon studio (SVG), modeled on the reference image:
 * purple neon wall, burnt-orange lacquer shells, gold cymbals, chrome hardware.
 * Each piece shows the keyboard keys mapped to it and lights up when hit.
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { audio } from '../audio/AudioEngine';
import { chargeBus, hitBus } from '../audio/bus';
import { ARTICULATION_INFO, DRUMS, type DrumId, type PieceId } from '../domain/drums';
import { keyLabel } from '../domain/keymap';
import { useSettings } from '../state/settingsStore';
import { useT } from '../i18n/strings';

const PIECE_MAIN: Record<PieceId, DrumId> = {
  crash: 'crash', china: 'china', splash: 'splash', cowbell: 'cowbell', ride: 'ride', hihat: 'hhClosed',
  tom1: 'tom1', tom2: 'tom2', tom3: 'tom3', tom4: 'tom4', tom5: 'tom5', snare: 'snare', kick: 'kick',
};

/** where the key badges of each piece are drawn */
const BADGE_AT: Record<PieceId, [number, number]> = {
  crash: [215, 40], china: [800, 40], splash: [500, 112], cowbell: [612, 300], ride: [835, 200],
  hihat: [205, 238], tom1: [380, 196], tom2: [512, 192], tom3: [645, 196], snare: [262, 380],
  kick: [500, 520], tom4: [735, 372], tom5: [905, 422],
};

function Defs() {
  return (
    <defs>
      <linearGradient id="wood" x1="0" x2="1">
        <stop offset="0" stopColor="#3d1207" />
        <stop offset="0.18" stopColor="#8a3112" />
        <stop offset="0.45" stopColor="#d9762f" />
        <stop offset="0.62" stopColor="#b5541c" />
        <stop offset="1" stopColor="#3a1006" />
      </linearGradient>
      <linearGradient id="woodGrain" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffb070" stopOpacity="0.25" />
        <stop offset="0.5" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.45" />
      </linearGradient>
      <radialGradient id="head" cx="0.45" cy="0.4" r="0.7">
        <stop offset="0" stopColor="#ffe6cf" />
        <stop offset="0.7" stopColor="#e9b48d" />
        <stop offset="1" stopColor="#b9774d" />
      </radialGradient>
      <radialGradient id="snareHead" cx="0.45" cy="0.4" r="0.7">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.8" stopColor="#ece6e0" />
        <stop offset="1" stopColor="#b9aea6" />
      </radialGradient>
      <radialGradient id="gold" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#fff1b8" />
        <stop offset="0.12" stopColor="#c58a2a" />
        <stop offset="0.3" stopColor="#f3c463" />
        <stop offset="0.6" stopColor="#d49a38" />
        <stop offset="0.85" stopColor="#f7d27a" />
        <stop offset="1" stopColor="#9c6a1c" />
      </radialGradient>
      <linearGradient id="chrome" x1="0" x2="1">
        <stop offset="0" stopColor="#7d8290" />
        <stop offset="0.4" stopColor="#ffffff" />
        <stop offset="0.6" stopColor="#c9ced8" />
        <stop offset="1" stopColor="#5d6270" />
      </linearGradient>
      <radialGradient id="kickHead" cx="0.5" cy="0.45" r="0.55">
        <stop offset="0" stopColor="#f7c79c" />
        <stop offset="0.6" stopColor="#d18a55" />
        <stop offset="0.85" stopColor="#9a4f2a" />
        <stop offset="1" stopColor="#4a1a0a" />
      </radialGradient>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a1240" />
        <stop offset="0.65" stopColor="#1a0b28" />
        <stop offset="1" stopColor="#120818" />
      </linearGradient>
      <radialGradient id="rug" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#6b2a3a" />
        <stop offset="0.7" stopColor="#4a1a35" />
        <stop offset="1" stopColor="#2a0f22" />
      </radialGradient>
      <pattern id="rugPattern" width="18" height="10" patternUnits="userSpaceOnUse">
        <path d="M0 5 L9 0 L18 5 L9 10 Z" fill="none" stroke="#c2604a" strokeOpacity="0.25" />
      </pattern>
      <filter id="neonGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="6" result="b" />
        <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
    </defs>
  );
}

function Backdrop() {
  return (
    <g pointerEvents="none">
      <rect width="1000" height="580" fill="url(#wall)" />
      {/* acoustic slat panels */}
      {Array.from({ length: 22 }, (_, i) => (
        <rect key={i} x={i < 11 ? 20 + i * 14 : 700 + (i - 11) * 14} y="0" width="8" height="330"
          fill={i % 3 === 0 ? '#3b1c22' : '#2f161d'} opacity="0.75" />
      ))}
      {/* neon side strips */}
      <rect x="6" y="0" width="5" height="340" fill="#c04cff" filter="url(#neonGlow)" opacity="0.8" />
      <rect x="989" y="0" width="5" height="340" fill="#3fa0ff" filter="url(#neonGlow)" opacity="0.6" />
      {/* desk, monitors, screen */}
      <rect x="330" y="205" width="340" height="12" fill="#2b1a24" />
      <rect x="350" y="105" width="48" height="74" rx="4" fill="#15121a" stroke="#2c2733" />
      <circle cx="374" cy="128" r="9" fill="#222" stroke="#444" />
      <circle cx="374" cy="157" r="14" fill="#1a1a1a" stroke="#444" />
      <rect x="602" y="105" width="48" height="74" rx="4" fill="#15121a" stroke="#2c2733" />
      <circle cx="626" cy="128" r="9" fill="#222" stroke="#444" />
      <circle cx="626" cy="157" r="14" fill="#1a1a1a" stroke="#444" />
      <rect x="440" y="118" width="120" height="74" rx="4" fill="#0b0f1e" stroke="#444" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={448} y={126 + i * 10} width={40 + ((i * 37) % 60)} height="6"
          fill={['#4fc3f7', '#ba68c8', '#81c784', '#ffb74d', '#f06292', '#64b5f6'][i]} opacity="0.75" />
      ))}
      {/* floor + rug */}
      <rect x="0" y="330" width="1000" height="250" fill="#2a1410" />
      <ellipse cx="500" cy="500" rx="520" ry="150" fill="url(#rug)" />
      <ellipse cx="500" cy="500" rx="520" ry="150" fill="url(#rugPattern)" />
      {/* plant + guitar silhouettes */}
      <path d="M40 330 q20 -120 -10 -230 M60 330 q-10 -90 30 -190" stroke="#3e6b2e" strokeWidth="5" fill="none" opacity="0.7" />
      <path d="M22 330 l18 -150 l10 0 l-4 150 z" fill="#6b3416" opacity="0.6" />
    </g>
  );
}

function Stand({ x, y1, y2 }: { x: number; y1: number; y2: number }) {
  return (
    <g pointerEvents="none">
      <rect x={x - 3} y={y1} width="6" height={y2 - y1} fill="url(#chrome)" />
      <path d={`M${x} ${y2} l-34 26 M${x} ${y2} l34 26 M${x} ${y2} l0 28`} stroke="#c9ced8" strokeWidth="3" />
    </g>
  );
}

function Cymbal({ cx, cy, rx, ry, tilt = 0 }: { cx: number; cy: number; rx: number; ry: number; tilt?: number }) {
  return (
    <g transform={`rotate(${tilt} ${cx} ${cy})`}>
      <ellipse cx={cx} cy={cy + 3} rx={rx} ry={ry} fill="#5a3a10" />
      <ellipse className="head-fill" cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#gold)" />
      {[0.35, 0.55, 0.75, 0.92].map((k) => (
        <ellipse key={k} cx={cx} cy={cy} rx={rx * k} ry={ry * k} fill="none" stroke="#7a5216" strokeOpacity="0.25" />
      ))}
      <ellipse cx={cx} cy={cy - 2} rx={rx * 0.18} ry={ry * 0.35} fill="#f7d98a" stroke="#9c6a1c" />
      <rect x={cx - 4} y={cy - 14} width="8" height="12" fill="url(#chrome)" />
      <ellipse className="charge-ring" cx={cx} cy={cy} rx={rx + 6} ry={ry + 6} />
    </g>
  );
}

function Drum({ cx, cy, rx, ry, h, head = 'url(#head)' }: { cx: number; cy: number; rx: number; ry: number; h: number; head?: string }) {
  const lugs = 6;
  return (
    <g>
      <path d={`M${cx - rx} ${cy} L${cx - rx} ${cy + h} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy + h} L${cx + rx} ${cy} Z`} fill="url(#wood)" />
      <path d={`M${cx - rx} ${cy} L${cx - rx} ${cy + h} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy + h} L${cx + rx} ${cy} Z`} fill="url(#woodGrain)" />
      {Array.from({ length: lugs }, (_, i) => {
        const a = Math.PI * (0.12 + (0.76 * i) / (lugs - 1));
        const lx = cx - Math.cos(a) * rx * 0.97;
        return (
          <g key={i}>
            <rect x={lx - 4} y={cy + 6} width="8" height={Math.min(22, h * 0.3)} rx="3" fill="url(#chrome)" />
            <rect x={lx - 4} y={cy + h - Math.min(22, h * 0.3) + Math.sin(a) * ry - 6} width="8" height={Math.min(22, h * 0.3)} rx="3" fill="url(#chrome)" />
          </g>
        );
      })}
      <path d={`M${cx - rx} ${cy + h} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy + h}`} fill="none" stroke="url(#chrome)" strokeWidth="5" />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="url(#chrome)" strokeWidth="7" />
      <ellipse className="head-fill" cx={cx} cy={cy} rx={rx - 4} ry={ry - 3} fill={head} />
      <ellipse className="charge-ring" cx={cx} cy={cy} rx={rx + 5} ry={ry + 5} />
    </g>
  );
}

function Badge({ x, y, items }: { x: number; y: number; items: { key: string; sub: string }[] }) {
  if (!items.length) return null;
  const w = (it: { key: string; sub: string }) => Math.max(24, it.key.length * 9 + (it.sub ? it.sub.length * 5.5 + 6 : 0) + 10);
  const total = items.reduce((a, it) => a + w(it) + 4, -4);
  let cursor = x - total / 2;
  return (
    <g className="key-badge" pointerEvents="none">
      {items.map((it, i) => {
        const bw = w(it);
        const bx = cursor;
        cursor += bw + 4;
        return (
          <g key={i}>
            <rect x={bx} y={y - 11} width={bw} height="22" rx="5" />
            <text x={bx + (it.sub ? 12 : bw / 2)} y={y}>{it.key}</text>
            {it.sub && <text className="sub" x={bx + 14 + (bw - 14) / 2} y={y + 1}>{it.sub}</text>}
          </g>
        );
      })}
    </g>
  );
}

export function DrumKit({ compact = false }: { compact?: boolean }) {
  const keymap = useSettings((s) => s.keymap);
  const maxMs = useSettings((s) => s.curve.maxMs);
  const { drum: drumName } = useT();
  const refs = useRef<Partial<Record<PieceId, SVGGElement | null>>>({});

  // keys per piece
  const badges = useMemo(() => {
    const out: Partial<Record<PieceId, { key: string; sub: string; title: string }[]>> = {};
    for (const [code, b] of Object.entries(keymap)) {
      const d = DRUMS[b.drum];
      let sub = '';
      if (b.drum !== PIECE_MAIN[d.piece]) {
        sub = { hhOpen: 'open', hhPedal: 'foot', hhFootSplash: 'spl', rideBell: 'bell', crashChoke: 'choke', kick2: '2' }[b.drum as string] ?? '';
      }
      if (b.articulation !== 'normal') sub = ARTICULATION_INFO[b.articulation].short;
      (out[d.piece] ??= []).push({ key: keyLabel(code), sub, title: drumName(b.drum) });
    }
    return out;
  }, [keymap, drumName]);

  useEffect(() => {
    const offHit = hitBus.on(({ drum, velocity }) => {
      const piece = DRUMS[drum].piece;
      const el = refs.current[piece];
      if (!el) return;
      el.classList.remove('charging');
      const v = velocity / 127;
      const cymbal = ['crash', 'china', 'splash', 'ride', 'hihat'].includes(piece);
      el.animate(
        [
          {
            filter: `drop-shadow(0 0 ${6 + 18 * v}px rgba(220,120,255,${0.5 + 0.5 * v})) brightness(${1 + 0.5 * v})`,
            transform: cymbal ? `rotate(${(Math.random() > 0.5 ? 1 : -1) * 3 * v}deg)` : `scale(${1 + 0.025 * v})`,
          },
          { filter: 'drop-shadow(0 0 0 rgba(0,0,0,0)) brightness(1)', transform: 'none' },
        ],
        { duration: cymbal ? 420 : 220, easing: 'ease-out' },
      );
    });
    const offCharge = chargeBus.on(({ drum, active }) => {
      const el = refs.current[DRUMS[drum].piece];
      if (!el) return;
      el.classList.remove('charging');
      if (active) {
        void el.getBoundingClientRect(); // restart CSS animation
        el.classList.add('charging');
      }
    });
    return () => { offHit(); offCharge(); };
  }, []);

  const piece = (id: PieceId, children: ReactNode) => (
    <g
      ref={(el) => { refs.current[id] = el; }}
      className="piece"
      data-piece={id}
      style={{ ['--charge-ms' as string]: `${maxMs}ms` }}
      onPointerDown={(e) => {
        e.preventDefault();
        audio.play(PIECE_MAIN[id], e.shiftKey ? 127 : 100, 'normal');
      }}
    >
      <title>{drumName(PIECE_MAIN[id])}</title>
      {children}
    </g>
  );

  const b = (id: PieceId) => <Badge x={BADGE_AT[id][0]} y={BADGE_AT[id][1]} items={badges[id] ?? []} />;

  return (
    <div className="kit-wrap" style={compact ? { width: '100%', maxWidth: 760, alignSelf: 'center' } : undefined}>
      <svg viewBox="0 0 1000 580" role="img" aria-label="Acoustic drum kit">
        <Defs />
        <Backdrop />
        {/* stands (behind everything) */}
        <Stand x={215} y1={95} y2={470} />
        <Stand x={800} y1={92} y2={300} />
        <Stand x={500} y1={150} y2={215} />
        <Stand x={130} y1={300} y2={500} />
        <Stand x={835} y1={262} y2={330} />

        {piece('china', <Cymbal cx={800} cy={88} rx={130} ry={26} tilt={-4} />)}
        {piece('crash', <Cymbal cx={215} cy={92} rx={150} ry={32} tilt={5} />)}
        {piece('splash', <Cymbal cx={500} cy={150} rx={62} ry={13} />)}

        {piece('tom1', <Drum cx={392} cy={245} rx={70} ry={28} h={80} />)}
        {piece('tom2', <Drum cx={514} cy={240} rx={68} ry={27} h={78} />)}
        {piece('tom3', <Drum cx={640} cy={245} rx={72} ry={28} h={84} />)}

        {piece('kick', (
          <g>
            <circle cx={500} cy={445} r={128} fill="#3a1006" />
            <circle cx={500} cy={445} r={124} fill="none" stroke="url(#chrome)" strokeWidth="8" />
            <circle className="head-fill" cx={500} cy={445} r={116} fill="url(#kickHead)" />
            <circle cx={500} cy={445} r={116} fill="none" stroke="#c04cff" strokeOpacity="0.5" strokeWidth="3" />
            <circle cx={500} cy={445} r={40} fill="none" stroke="#000" strokeOpacity="0.2" strokeWidth="2" />
            {/* pedal + beater */}
            <rect x={496} y={470} width="8" height="70" fill="url(#chrome)" />
            <circle cx={500} cy={470} r={14} fill="#f5e7d6" stroke="#333" strokeWidth="2" />
            <rect x={478} y={540} width="44" height="22" rx="4" fill="#222" stroke="#666" />
            <circle className="charge-ring" cx={500} cy={445} r={132} />
          </g>
        ))}

        {piece('cowbell', (
          <g>
            <path d="M592 318 l40 -6 l8 34 l-56 8 z" fill="url(#chrome)" stroke="#555" />
            <path d="M592 318 l40 -6" stroke="#fff" strokeWidth="2" />
            <ellipse className="charge-ring" cx={612} cy={332} rx={34} ry={26} />
          </g>
        ))}

        {piece('ride', <Cymbal cx={835} cy={262} rx={160} ry={38} tilt={-6} />)}

        {piece('hihat', (
          <g>
            <Cymbal cx={130} cy={312} rx={122} ry={26} />
            <Cymbal cx={130} cy={298} rx={122} ry={26} />
          </g>
        ))}

        {piece('tom4', <Drum cx={735} cy={418} rx={105} ry={36} h={130} />)}
        {piece('tom5', <Drum cx={905} cy={470} rx={118} ry={40} h={140} />)}
        {piece('snare', <Drum cx={285} cy={425} rx={118} ry={40} h={92} head="url(#snareHead)" />)}

        {(Object.keys(BADGE_AT) as PieceId[]).map((id) => <g key={id}>{b(id)}</g>)}
      </svg>
    </div>
  );
}
