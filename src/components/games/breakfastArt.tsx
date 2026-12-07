import { memo, useEffect, useState } from 'react';

/**
 * The breakfast scene: a cosy kitchen on a winter morning, the family chatting around the
 * Christmas table. Speech bubbles cycle through emojis from all the topics (talked about
 * or not), so they never give the answer away.
 */
export default function BreakfastTable({ won, emojis }: { won: boolean; emojis: string[] }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1700);
    return () => window.clearInterval(id);
  }, []);
  const pool = emojis.length ? emojis : ['💬'];
  // Two people talk at a time, taking turns.
  const talking = [tick % 3, (tick + 1) % 3];
  const say = (i: number) => (won ? ['👏', '🎉', '❤️'][i] : pool[(tick * 2 + i * 5) % pool.length]);
  return (
    <svg viewBox="0 0 360 170" className="breakfast-table" aria-hidden="true">
      <Kitchen />
      {/* The family, behind the table */}
      <Person x={78} kind="grandma" talking={talking.includes(0)} />
      <Person x={180} kind="dad" talking={talking.includes(1)} />
      <Person x={282} kind="mum" talking={talking.includes(2)} />
      <Table />
      {/* Speech bubbles */}
      {[78, 180, 282].map((x, i) =>
        won || talking.includes(i) ? (
          <g key={`${i}-${won ? 'won' : tick}`} transform={`translate(${x} 22)`}>
            <g className="breakfast-bubble">
              <path
                d="M-22 -14 h44 a8 8 0 0 1 8 8 v11 a8 8 0 0 1 -8 8 h-17 l-5 8 -5 -8 h-17 a8 8 0 0 1 -8 -8 v-11 a8 8 0 0 1 8 -8 z"
                fill="#fff"
                stroke="#e0d3bd"
              />
              <text x="0" y="6" textAnchor="middle" className="breakfast-bubble-emoji">
                {say(i)}
                {won ? '' : ' …'}
              </text>
            </g>
          </g>
        ) : null,
      )}
    </svg>
  );
}

/** Wall, window with a snowy morning, garland and a hanging lamp. */
const Kitchen = memo(function Kitchen() {
  return (
    <g>
      <defs>
        <linearGradient id="bk-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e9d2" />
          <stop offset="1" stopColor="#ecd9b8" />
        </linearGradient>
        <linearGradient id="bk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9d4f0" />
          <stop offset="1" stopColor="#fbe6c8" />
        </linearGradient>
        <radialGradient id="bk-lamp" cx="0.5" cy="0.2" r="0.7">
          <stop offset="0" stopColor="#fff4d0" stopOpacity="0.7" />
          <stop offset="1" stopColor="#fff4d0" stopOpacity="0" />
        </radialGradient>
        <pattern id="bk-tiles" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#f1e3c8" />
          <path d="M7 2 l2 5 -2 5 -2 -5 Z" fill="#e2cda6" />
        </pattern>
      </defs>
      <rect width="360" height="170" fill="url(#bk-wall)" />
      <rect width="360" height="170" fill="url(#bk-tiles)" opacity="0.6" />
      {/* Window behind grandma & dad */}
      <g transform="translate(112 6)">
        <rect width="72" height="62" rx="3" fill="url(#bk-sky)" />
        <circle cx="54" cy="16" r="7" fill="#ffd95a" />
        <path d="M0 48 Q20 40 40 46 T72 42 V62 H0 Z" fill="#fff" />
        <path d="M10 46 L16 30 L22 46 Z M50 44 L55 32 L60 44 Z" fill="#2f6b3f" />
        <rect x="-4" y="-4" width="80" height="70" rx="4" fill="none" stroke="#fffaf0" strokeWidth="4" />
        <path d="M36 -2 V64 M-2 30 H74" stroke="#fffaf0" strokeWidth="2.6" />
        {/* Curtains */}
        <path d="M-10 -6 Q-2 30 -12 70 L-18 70 L-18 -6 Z" fill="#b3202a" />
        <path d="M82 -6 Q74 30 84 70 L90 70 L90 -6 Z" fill="#b3202a" />
      </g>
      {/* Garland with baubles along the top */}
      <path d="M0 4 Q45 18 90 6 T180 6 T270 6 T360 6" fill="none" stroke="#2b6b3f" strokeWidth="6" strokeLinecap="round" />
      <path d="M0 4 Q45 18 90 6 T180 6 T270 6 T360 6" fill="none" stroke="#3f8a55" strokeWidth="2" strokeDasharray="2 3" />
      {[[44, 13, '#c0392b'], [134, 11, '#d9b24c'], [226, 12, '#c0392b'], [316, 11, '#d9b24c']].map(([x, y, c]) => (
        <g key={x as number}>
          <line x1={x as number} y1={(y as number) - 2} x2={x as number} y2={(y as number) + 4} stroke="#8a6a1c" strokeWidth="0.6" />
          <circle cx={x as number} cy={(y as number) + 8} r="4.5" fill={c as string} />
          <circle cx={(x as number) - 1.5} cy={(y as number) + 6.5} r="1.3" fill="#fff" opacity="0.7" />
        </g>
      ))}
      {/* Hanging lamp */}
      <line x1="232" y1="0" x2="232" y2="26" stroke="#5a4a3a" strokeWidth="1" />
      <path d="M220 34 Q232 20 244 34 Z" fill="#c0392b" />
      <ellipse cx="232" cy="34" rx="12" ry="2.4" fill="#ffe7a8" />
      <ellipse cx="232" cy="80" rx="90" ry="60" fill="url(#bk-lamp)" />
    </g>
  );
});

/** A family member seen from the front, behind the table. */
function Person({ x, kind, talking }: { x: number; kind: 'grandma' | 'dad' | 'mum'; talking: boolean }) {
  const c = {
    grandma: { top: '#6b4a8a', skin: '#f1c9a5', hair: '#d9d6d2' },
    dad: { top: '#2f5d8c', skin: '#e9b98f', hair: '#4a3424' },
    mum: { top: '#b3202a', skin: '#f3cdb0', hair: '#8a4a22' },
  }[kind];
  const head = 68;
  return (
    <g transform={`translate(${x} 0)`}>
      {/* Shoulders / jumper with a Christmas pattern */}
      <path d={`M-30 112 Q-30 ${head + 22} -12 ${head + 18} H12 Q30 ${head + 22} 30 112 Z`} fill={c.top} />
      <path d={`M-26 ${head + 34} H26`} stroke="#fff" strokeWidth="2" strokeDasharray="3 3" opacity="0.7" />
      {kind === 'dad' && <path d={`M-4 ${head + 18} L0 ${head + 30} L4 ${head + 18} Z`} fill="#f4f4f4" />}
      {/* Head */}
      {kind === 'mum' && <circle cx="0" cy={head - 16} r="8" fill={c.hair} />}
      <circle cx="0" cy={head} r="15" fill={c.skin} />
      {kind === 'grandma' ? (
        <>
          {/* Headscarf (basma) */}
          <path d={`M-17 ${head + 2} Q-18 ${head - 22} 0 ${head - 20} Q18 ${head - 22} 17 ${head + 2} Q12 ${head - 10} 0 ${head - 11} Q-12 ${head - 10} -17 ${head + 2} Z`} fill="#c0392b" />
          <circle cx="-8" cy={head - 14} r="1.4" fill="#fff" />
          <circle cx="4" cy={head - 16} r="1.4" fill="#fff" />
          <circle cx="10" cy={head - 9} r="1.4" fill="#fff" />
          <path d={`M-14 ${head + 4} L-20 ${head + 18} M14 ${head + 4} L20 ${head + 18}`} stroke="#c0392b" strokeWidth="3" strokeLinecap="round" />
          {/* Glasses */}
          <circle cx="-5.5" cy={head} r="4" fill="none" stroke="#5a4a3a" strokeWidth="1.2" />
          <circle cx="5.5" cy={head} r="4" fill="none" stroke="#5a4a3a" strokeWidth="1.2" />
          <path d={`M-1.5 ${head} h3`} stroke="#5a4a3a" strokeWidth="1.2" />
        </>
      ) : (
        <path d={`M-15 ${head - 2} Q-14 ${head - 18} 0 ${head - 17} Q14 ${head - 18} 15 ${head - 2} Q8 ${head - 12} 0 ${head - 11} Q-8 ${head - 12} -15 ${head - 2} Z`} fill={c.hair} />
      )}
      {/* Eyes, cheeks, mouth */}
      <circle cx="-5.5" cy={head} r="1.5" fill="#2d2a26" />
      <circle cx="5.5" cy={head} r="1.5" fill="#2d2a26" />
      <circle cx="-9" cy={head + 5} r="2.4" fill="#ff8f8f" opacity="0.45" />
      <circle cx="9" cy={head + 5} r="2.4" fill="#ff8f8f" opacity="0.45" />
      {kind === 'dad' && <path d={`M-6 ${head + 6} q3 -2 6 0 q3 -2 6 0 q-3 2.5 -6 0.6 q-3 1.9 -6 -0.6 Z`} fill="#4a3424" />}
      {talking ? (
        <ellipse cx="0" cy={head + 9} rx="3" ry="2.4" fill="#8a2a20" className="breakfast-talk" />
      ) : (
        <path d={`M-3.5 ${head + 9} q3.5 2.5 7 0`} fill="none" stroke="#8a2a20" strokeWidth="1.3" strokeLinecap="round" />
      )}
      {/* A hand with a mug or a fork on the table */}
      <circle cx={kind === 'mum' ? -22 : 22} cy="114" r="5" fill={c.skin} />
    </g>
  );
}

/** The table: tartan cloth, lace runner, eggs, cozonac, cheese and tomatoes, zacuscă, mugs, a candle. */
const Table = memo(function Table() {
  return (
    <g>
      <defs>
        <pattern id="bf-cloth" width="24" height="24" patternUnits="userSpaceOnUse">
          <rect width="24" height="24" fill="#b3202a" />
          <rect x="0" y="8" width="24" height="8" fill="#1f5d3a" opacity="0.55" />
          <rect x="8" y="0" width="8" height="24" fill="#1f5d3a" opacity="0.55" />
          <rect x="0" y="11" width="24" height="1.5" fill="#fff" opacity="0.5" />
          <rect x="11" y="0" width="1.5" height="24" fill="#fff" opacity="0.5" />
          <rect x="0" y="20" width="24" height="1" fill="#f2c14e" opacity="0.5" />
          <rect x="20" y="0" width="1" height="24" fill="#f2c14e" opacity="0.5" />
        </pattern>
      </defs>
      {/* Table top in perspective, with the cloth hanging over the front */}
      <path d="M20 108 H340 L360 130 V170 H0 V130 Z" fill="url(#bf-cloth)" />
      <path d="M20 108 H340 L360 130 H0 Z" fill="#fff" opacity="0.1" />
      <path d={`M0 160 ${Array.from({ length: 18 }, () => 'q10 6 20 0').join(' ')}`} fill="none" stroke="#f2c14e" strokeWidth="1.2" opacity="0.6" />
      {/* Lace runner */}
      <path d="M70 108 H290 L300 130 H60 Z" fill="#fff8ef" opacity="0.92" />
      {[90, 140, 190, 240, 278].map((x) => (
        <text key={x} x={x} y="126" textAnchor="middle" className="breakfast-flake">❄</text>
      ))}
      {/* Plate with fried eggs */}
      <ellipse cx="74" cy="120" rx="26" ry="8" fill="#fff" stroke="#d9d1c4" />
      <ellipse cx="68" cy="119" rx="8" ry="3.6" fill="#fffdf5" />
      <circle cx="68" cy="118.6" r="2.8" fill="#f6b400" />
      <ellipse cx="81" cy="121" rx="7" ry="3.2" fill="#fffdf5" />
      <circle cx="81" cy="120.6" r="2.6" fill="#f6b400" />
      {/* Cozonac on a board */}
      <rect x="112" y="114" width="44" height="10" rx="3" fill="#b98352" />
      <path d="M116 116 Q118 102 134 102 Q150 102 152 116 Z" fill="#c98a3d" />
      <path d="M120 110 q14 -6 28 0" stroke="#e3b46b" strokeWidth="2" fill="none" />
      <g transform="translate(158 113)">
        <rect width="12" height="10" rx="1" fill="#e7c48a" />
        <path d="M2 2 q3 3 0 6 M6 1 q3 4 0 8 M9 2 q2 3 0 6" stroke="#6b3a17" strokeWidth="1.2" fill="none" />
      </g>
      {/* Cheese and tomatoes */}
      <ellipse cx="204" cy="121" rx="18" ry="6" fill="#fff" stroke="#d9d1c4" />
      <path d="M192 120 l8 -6 8 6 Z" fill="#f6dc7a" />
      <circle cx="210" cy="119" r="3.4" fill="#d9332a" />
      <circle cx="216" cy="121" r="3" fill="#e2412f" />
      {/* Zacuscă jar */}
      <rect x="230" y="104" width="16" height="20" rx="3" fill="#c0502a" />
      <rect x="229" y="101" width="18" height="5" rx="1.5" fill="#f2f2f2" />
      <rect x="232" y="111" width="12" height="7" rx="1" fill="#fff8ef" />
      {/* Candle */}
      <g transform="translate(262 96)">
        <rect x="-3.5" y="0" width="7" height="20" rx="1.5" fill="#f6efe0" />
        <path d="M0 -8 q3.6 4.5 0 8 q-3.6 -3.5 0 -8 z" fill="#ffb53d" className="breakfast-flame" />
        <ellipse cx="0" cy="21" rx="7" ry="2.2" fill="#d9b24c" />
        <path d="M-10 21 q4 -5 8 0 M2 21 q4 -5 8 0" fill="#2b6b3f" />
        <circle cx="-6" cy="19" r="1.4" fill="#d42a2a" />
        <circle cx="7" cy="19" r="1.4" fill="#d42a2a" />
      </g>
      {/* Mugs with steam */}
      {[
        { x: 102, c: '#3d6fa8' },
        { x: 300, c: '#e0a133' },
      ].map((m, i) => (
        <g key={i}>
          <rect x={m.x - 9} y="106" width="18" height="18" rx="4" fill={m.c} />
          <path d={`M${m.x + 9} 110 q7 0 7 6 t-7 6`} fill="none" stroke={m.c} strokeWidth="3" />
          <ellipse cx={m.x} cy="107" rx="8" ry="2.2" fill="#5b3a22" />
          <g className="breakfast-steam" style={{ animationDelay: `${i * 0.7}s` }}>
            <path d={`M${m.x - 3} 101 q-3 -5 0 -10 t0 -10`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
            <path d={`M${m.x + 3} 100 q3 -5 0 -10`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          </g>
        </g>
      ))}
    </g>
  );
});
