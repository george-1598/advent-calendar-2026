import { memo } from 'react';

/** Shared drawing for the Christmas market game (Craiova). Static parts are memoised:
 *  the game re-renders every frame. */

export interface ArtGeom {
  W: number;
  H: number;
  TOP: number;
  CELL: number;
  COLS: number;
  ROWS: number;
}

/** Night sky, moon, Craiova's skyline (the Administrative Palace and a church). */
export const MarketSky = memo(function MarketSky({ g }: { g: ArtGeom }) {
  const { W, TOP, CELL } = g;
  const base = TOP + 4;
  return (
    <g>
      <defs>
        <linearGradient id="mk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#070c22" />
          <stop offset="0.6" stopColor="#18234d" />
          <stop offset="1" stopColor="#3b3466" />
        </linearGradient>
        <radialGradient id="mk-moon">
          <stop offset="0.45" stopColor="#fff6dc" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff6dc" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mk-bulb">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffd34d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={TOP + CELL} fill="url(#mk-sky)" />
      {[[14, 12], [62, 30], [98, 8], [150, 20], [178, 6], [214, 34], [236, 14], [120, 40], [84, 52], [292, 8], [26, 48]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 ? 0.8 : 1.3} fill="#fff" className="mk-star" style={{ animationDelay: `${i * 0.37}s` }} />
      ))}
      <circle cx="36" cy="24" r="22" fill="url(#mk-moon)" />
      <circle cx="36" cy="24" r="10" fill="#fdf1cf" />
      <circle cx="32" cy="21" r="2" fill="#efe0b6" />
      <circle cx="39" cy="28" r="1.4" fill="#efe0b6" />

      {/* Skyline: the Administrative Palace with its tall central tower… */}
      <g fill="#121a3c">
        <rect x="64" y={base - 30} width="128" height="34" />
        <path d={`M64 ${base - 30} l8 -6 h112 l8 6 Z`} />
        <rect x="116" y={base - 52} width="24" height="24" />
        <path d={`M112 ${base - 52} h32 l-4 -6 h-24 Z`} />
        <path d={`M120 ${base - 58} Q128 ${base - 76} 136 ${base - 58} Z`} />
        <rect x="127" y={base - 82} width="2" height="10" />
        <rect x="66" y={base - 42} width="14" height="14" />
        <path d={`M64 ${base - 42} L73 ${base - 52} L82 ${base - 42} Z`} />
        <rect x="176" y={base - 42} width="14" height="14" />
        <path d={`M174 ${base - 42} L183 ${base - 52} L192 ${base - 42} Z`} />
        {/* …and a church with onion domes */}
        <rect x="6" y={base - 26} width="44" height="30" />
        <rect x="20" y={base - 44} width="16" height="20" />
        <path d={`M18 ${base - 44} Q28 ${base - 64} 38 ${base - 44} Z`} />
        <rect x="27" y={base - 70} width="2" height="10" />
        <rect x="24" y={base - 66} width="8" height="1.6" />
        <path d={`M4 ${base - 26} Q11 ${base - 38} 18 ${base - 26} Z`} />
        <path d={`M38 ${base - 26} Q45 ${base - 38} 52 ${base - 26} Z`} />
        {/* Blocks of flats */}
        <rect x="196" y={base - 24} width="26" height="28" />
        <rect x="226" y={base - 18} width="20" height="22" />
      </g>
      {/* Lit windows */}
      <g fill="#ffd77a">
        {[70, 86, 102, 150, 166, 182].map((x) => (
          <rect key={x} x={x} y={base - 22} width="4" height="6" rx="1" opacity="0.85" />
        ))}
        {[122, 132].map((x) => (
          <rect key={x} x={x} y={base - 46} width="3" height="6" rx="1.5" opacity="0.9" />
        ))}
        {[200, 210, 230, 238].map((x, i) => (
          <rect key={x} x={x} y={base - 16 + (i % 2) * 7} width="4" height="4" opacity="0.7" />
        ))}
        <rect x="26" y={base - 38} width="4" height="7" rx="2" opacity="0.8" />
      </g>
      {/* Snow on the rooftops */}
      <path d={`M64 ${base - 30} l8 -6 h112 l8 6`} fill="none" stroke="#dfe7f5" strokeWidth="1.4" opacity="0.8" />
      <path d={`M120 ${base - 58} Q128 ${base - 76} 136 ${base - 58}`} fill="none" stroke="#dfe7f5" strokeWidth="1.2" opacity="0.8" />
    </g>
  );
});

/** The Ferris wheel (turns slowly). */
export function FerrisWheel({ t }: { t: number }) {
  const R = 50;
  const a0 = (t * 0.1) % (Math.PI * 2);
  return (
    <g transform="translate(262 72)">
      <path d={`M-26 ${R + 12} L0 0 L26 ${R + 12}`} fill="none" stroke="#7f8bb0" strokeWidth="3" />
      <circle r={R} fill="none" stroke="#b9c6ea" strokeWidth="1.6" opacity="0.85" />
      <circle r={R - 6} fill="none" stroke="#b9c6ea" strokeWidth="0.8" opacity="0.5" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = a0 + (i / 12) * Math.PI * 2;
        const cx = Math.cos(a) * R;
        const cy = Math.sin(a) * R;
        const c = ['#ff6b6b', '#ffd34d', '#6bc4ff', '#7be07b'][i % 4];
        return (
          <g key={i}>
            <line x1="0" y1="0" x2={cx} y2={cy} stroke="#b9c6ea" strokeWidth="0.6" opacity="0.5" />
            <circle cx={cx} cy={cy} r="1.6" fill="#fff6c8" />
            {/* Gondolas hang straight down */}
            <line x1={cx} y1={cy} x2={cx} y2={cy + 4} stroke="#b9c6ea" strokeWidth="0.6" />
            <rect x={cx - 4} y={cy + 4} width="8" height="6" rx="2" fill={c} />
            <rect x={cx - 2.6} y={cy + 5.2} width="5.2" height="2.2" rx="0.6" fill="#fff3c4" opacity="0.8" />
          </g>
        );
      })}
      <circle r="4" fill="#b9c6ea" />
    </g>
  );
}

const STALL_SIGNS = ['🍪', '🧣', '🕯️', '', '🎁', '🍯', '🧸'];
const GOODS = [
  ['#c9853a', '#a8641f', '#d99a4a'],
  ['#c0392b', '#2e86c1', '#f4d03f'],
  ['#fbeee0', '#f6c977', '#e8584f'],
  [],
  ['#c0392b', '#27ae60', '#f1c40f'],
  ['#e1a12c', '#c47b14', '#f0bd4e'],
  ['#a0522d', '#d2a679', '#8b5a2b'],
];

/** Wooden chalets with snowy roofs, the string lights, the cobbled street and the start square. */
export const MarketGround = memo(function MarketGround({ g, wine }: { g: ArtGeom; wine: number }) {
  const { W, TOP, CELL, COLS, ROWS } = g;
  const streetTop = TOP + CELL;
  const startTop = TOP + (ROWS - 1) * CELL;
  return (
    <g>
      <defs>
        <linearGradient id="mk-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe3a3" />
          <stop offset="1" stopColor="#f09a3c" />
        </linearGradient>
        <pattern id="mk-planks" width="5" height="40" patternUnits="userSpaceOnUse">
          <rect width="5" height="40" fill="#7b4a29" />
          <rect width="0.8" height="40" fill="#5c3519" />
        </pattern>
        <pattern id="mk-cobbles" width="22" height="16" patternUnits="userSpaceOnUse">
          <rect width="22" height="16" fill="#47444c" />
          <rect x="1" y="1" width="9" height="6" rx="2.4" fill="#5c5963" />
          <rect x="12" y="1" width="9" height="6" rx="2.4" fill="#57545e" />
          <rect x="-5" y="9" width="9" height="6" rx="2.4" fill="#58555f" />
          <rect x="6" y="9" width="9" height="6" rx="2.4" fill="#615e68" />
          <rect x="17" y="9" width="9" height="6" rx="2.4" fill="#58555f" />
        </pattern>
        <radialGradient id="mk-pool">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.32" />
          <stop offset="1" stopColor="#ffcf7a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* String lights over the square */}
      <path d={`M0 ${TOP - 20} Q${W / 4} ${TOP - 4} ${W / 2} ${TOP - 20} T${W} ${TOP - 20}`} fill="none" stroke="#1a1a22" strokeWidth="0.8" />
      {Array.from({ length: 16 }, (_, i) => {
        const x = 8 + i * 19.5;
        const y = TOP - 16 + Math.sin(((x / W) * 2) * Math.PI - Math.PI / 2) * -6 - 2;
        return (
          <g key={i} className="market-bulb" style={{ animationDelay: `${i * 0.15}s` }}>
            <circle cx={x} cy={y} r="6" fill="url(#mk-bulb)" />
            <circle cx={x} cy={y} r="2.2" fill={['#ffd34d', '#ff6b6b', '#6bc4ff', '#9ff08f'][i % 4]} />
          </g>
        );
      })}

      {/* The street: cobbles, light pools from the stalls, lane markings */}
      <rect y={streetTop} width={W} height={startTop - streetTop} fill="url(#mk-cobbles)" />
      {Array.from({ length: COLS }, (_, c) => (
        <ellipse key={c} cx={(c + 0.5) * CELL} cy={streetTop + 6} rx={CELL * 0.7} ry="18" fill="url(#mk-pool)" />
      ))}
      <rect y={streetTop} width={W} height={startTop - streetTop} fill="#0b1030" opacity="0.18" />
      {Array.from({ length: ROWS - 3 }, (_, i) => (
        <line key={i} x1="0" x2={W} y1={streetTop + (i + 1) * CELL} y2={streetTop + (i + 1) * CELL} stroke="#8d8a96" strokeWidth="0.6" strokeDasharray="2 7" opacity="0.6" />
      ))}
      {/* Snow along the edges of the street */}
      <path d={`M0 ${streetTop} ${Array.from({ length: 14 }, (_, i) => `Q${i * 22 + 11} ${streetTop + (i % 2 ? 6 : 3)} ${(i + 1) * 22} ${streetTop}`).join(' ')} Z`} fill="#dfe6f2" opacity="0.85" />

      {/* Stalls */}
      {Array.from({ length: COLS }, (_, c) => {
        const x = c * CELL;
        const isWine = c === wine;
        const roofY = TOP + 8;
        const snow = `M${x - 3} ${roofY + 1} L${x + CELL / 2} ${TOP - 12} L${x + CELL + 3} ${roofY + 1} ${[0, 1, 2, 3, 4].map((k) => `q${-(CELL + 6) / 10} ${k % 2 ? 4 : 2.5} ${-(CELL + 6) / 5} 0`).join(' ')} Z`;
        return (
          <g key={c}>
            <rect x={x + 3} y={roofY} width={CELL - 6} height={CELL - 8} fill="url(#mk-planks)" />
            <rect x={x + 7} y={TOP + 14} width={CELL - 14} height="16" rx="1.5" fill="url(#mk-window)" opacity={isWine ? 1 : 0.85} />
            {/* Goods on the counter */}
            {!isWine &&
              GOODS[c].map((col, k) => (
                <rect key={k} x={x + 10 + k * 8} y={TOP + 23} width="6" height="6" rx={c === 2 ? 1 : 3} fill={col} />
              ))}
            {!isWine && c === 2 && [0, 1, 2].map((k) => <circle key={k} cx={x + 13 + k * 8} cy={TOP + 21.5} r="1.1" fill="#ffb53d" />)}
            <rect x={x + 5} y={TOP + 29} width={CELL - 10} height="3.5" rx="1" fill="#4d2c14" />
            {/* Pine garland and lights over the window */}
            <path d={`M${x + 6} ${TOP + 14} q${(CELL - 12) / 4} 4 ${(CELL - 12) / 2} 0 t${(CELL - 12) / 2} 0`} fill="none" stroke="#2b6b3f" strokeWidth="2.4" />
            {[0.2, 0.5, 0.8].map((f, k) => (
              <circle key={k} cx={x + 6 + (CELL - 12) * f} cy={TOP + 15.5 + (k === 1 ? 1.5 : 0)} r="1.1" fill={['#ff6b6b', '#ffd34d', '#6bc4ff'][(c + k) % 3]} className="market-bulb" style={{ animationDelay: `${(c + k) * 0.2}s` }} />
            ))}
            {/* Roof with a thick layer of snow and icicles */}
            <path d={`M${x - 1} ${roofY + 2} L${x + CELL / 2} ${TOP - 8} L${x + CELL + 1} ${roofY + 2} Z`} fill="#5a3218" />
            <path d={snow} fill="#f4f7fc" />
            {[0.18, 0.4, 0.62, 0.84].map((f, k) => (
              <path key={k} d={`M${x + CELL * f - 1.2} ${roofY + 2.5} l1.2 ${3 + (k % 2) * 2} l1.2 ${-3 - (k % 2) * 2} Z`} fill="#d7e6f7" />
            ))}
            {/* A little sign under the roof peak */}
            {!isWine && STALL_SIGNS[c] && (
              <text x={x + CELL / 2} y={TOP + 3} textAnchor="middle" className="mk-stall-icon">{STALL_SIGNS[c]}</text>
            )}
            {isWine && (
              <>
                <circle cx={x + CELL / 2} cy={TOP + 20} r="24" fill="url(#mk-pool)" />
                <g transform={`translate(${x + CELL - 6} ${TOP + 12})`}>
                  <line x1="0" y1="-4" x2="0" y2="0" stroke="#222" strokeWidth="0.6" />
                  <rect x="-2.5" y="0" width="5" height="7" rx="1" fill="#ffcf5a" stroke="#3a2a10" strokeWidth="0.6" className="market-bulb" />
                </g>
              </>
            )}
          </g>
        );
      })}

      {/* The start: a snowy square with the big Christmas tree, presents and a lamp post */}
      <rect y={startTop} width={W} height={CELL} fill="#e8eef7" />
      <path d={`M0 ${startTop} ${Array.from({ length: 14 }, (_, i) => `Q${i * 22 + 11} ${startTop - (i % 2 ? 4 : 2)} ${(i + 1) * 22} ${startTop}`).join(' ')} Z`} fill="#e8eef7" />
      {[[30, 18], [90, 30], [150, 14], [210, 28]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={startTop + y} rx="10" ry="2" fill="#cfd8e8" />
      ))}
      <g transform={`translate(20 ${startTop + 4})`}>
        <rect x="-1.2" y="-2" width="2.4" height="38" fill="#2b2b33" />
        <rect x="-4" y="-8" width="8" height="8" rx="1.5" fill="#ffe7a8" stroke="#2b2b33" strokeWidth="1.2" />
        <circle cx="0" cy="-4" r="12" fill="url(#mk-pool)" />
      </g>
      <g transform={`translate(${W - 26} ${startTop - 22})`}>
        {[0, 1, 2, 3].map((k) => (
          <path key={k} d={`M0 ${k * 12} L${12 + k * 4.5} ${k * 12 + 18} H${-12 - k * 4.5} Z`} fill={k % 2 ? '#2a6e42' : '#2f7a4a'} />
        ))}
        <path d="M0 0 L8 13 L-4 10 Z M2 24 L18 34 L-10 30 Z" fill="#fff" opacity="0.6" />
        {[[-6, 14, '#e74c3c'], [7, 24, '#f1c40f'], [-11, 34, '#3498db'], [12, 44, '#e74c3c'], [-2, 48, '#f1c40f'], [-16, 52, '#9b59b6']].map(([cx, cy, f], i) => (
          <circle key={i} cx={cx as number} cy={cy as number} r="2.2" fill={f as string} />
        ))}
        <rect x="-3" y="54" width="6" height="8" fill="#6b4423" />
        <path d="M0 -8 l2.2 5 5.4 0.4 -4.1 3.5 1.3 5.2 -4.8 -2.9 -4.8 2.9 1.3 -5.2 -4.1 -3.5 5.4 -0.4 Z" fill="#ffd34d" className="market-bulb" />
        <rect x="-26" y="50" width="10" height="10" fill="#c0392b" />
        <rect x="-21.6" y="50" width="1.4" height="10" fill="#f1c40f" />
        <rect x="12" y="52" width="9" height="8" fill="#2e86c1" />
        <rect x="16" y="52" width="1.2" height="8" fill="#fff" />
      </g>
    </g>
  );
});

/** Snow falling over the whole scene. */
export const Snowfall = memo(function Snowfall({ W, H }: { W: number; H: number }) {
  return (
    <g className="mk-snow" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 53) % W}
          cy={-6}
          r={0.8 + (i % 3) * 0.5}
          fill="#fff"
          opacity={0.5 + (i % 4) * 0.12}
          style={{ animationDuration: `${6 + (i % 5) * 1.3}s`, animationDelay: `${-((i * 0.77) % 8)}s`, ['--fall' as string]: `${H + 12}px` }}
        />
      ))}
    </g>
  );
});

/** One shopper (drawn around their feet-ish centre). */
export function Shopper({
  coat,
  hat,
  skin,
  serbian,
  lookingUp,
  dir,
  step,
}: {
  coat: string;
  hat: string;
  skin: string;
  serbian: boolean;
  lookingUp: boolean;
  dir: number;
  step: number;
}) {
  const sw = Math.sin(step) * 1.6;
  const look = lookingUp ? 0 : dir * 1.4;
  return (
    <g>
      <ellipse cx="0" cy="17.5" rx="10" ry="2.8" fill="rgba(0,0,0,0.3)" />
      {/* Legs and boots */}
      <rect x="-5" y="9" width="4" height={8 + sw * 0.5} rx="1.5" fill="#24232a" />
      <rect x="1" y="9" width="4" height={8 - sw * 0.5} rx="1.5" fill="#24232a" />
      {/* Coat, with a darker side for shading */}
      <path d="M-9 12 Q-10 -3 -6 -6 H6 Q10 -3 9 12 Q0 14 -9 12 Z" fill={coat} />
      <path d="M1 -6 H6 Q10 -3 9 12 Q5 13.2 1 13.4 Z" fill="#000" opacity="0.16" />
      <path d="M0 -4 V12" stroke="#000" strokeWidth="0.6" opacity="0.25" />
      {/* Arms */}
      <rect x="-11.5" y={-4 + sw * 0.4} width="4" height="12" rx="2" fill={coat} />
      <rect x="7.5" y={-4 - sw * 0.4} width="4" height="12" rx="2" fill={coat} />
      <rect x="7.5" y={-4 - sw * 0.4} width="4" height="12" rx="2" fill="#000" opacity="0.16" />
      {/* Scarf: Serbian visitors wear the flag colours */}
      {serbian ? (
        <g>
          <rect x="-6.5" y="-7.4" width="13" height="1.4" fill="#c6363c" />
          <rect x="-6.5" y="-6" width="13" height="1.4" fill="#0c4076" />
          <rect x="-6.5" y="-4.6" width="13" height="1.4" fill="#ffffff" />
        </g>
      ) : (
        <rect x="-6.5" y="-7.4" width="13" height="3.6" rx="1.5" fill={hat === '#ffffff' ? '#c0392b' : hat} opacity="0.95" />
      )}
      {/* Head, face and a knitted hat with a pompom */}
      <circle cx={look * 0.4} cy="-12" r="6.3" fill={skin} />
      {lookingUp ? (
        <>
          <circle cx="-2.2" cy="-14" r="0.9" fill="#222" />
          <circle cx="2.2" cy="-14" r="0.9" fill="#222" />
          <ellipse cx="0" cy="-10" rx="1" ry="1.3" fill="#7a2a20" />
        </>
      ) : (
        <>
          <circle cx={look - 2} cy="-12" r="0.8" fill="#222" />
          <circle cx={look + 2} cy="-12" r="0.8" fill="#222" />
          <circle cx={look - 3.4} cy="-10" r="1.1" fill="#ff8f8f" opacity="0.5" />
          <circle cx={look + 3.4} cy="-10" r="1.1" fill="#ff8f8f" opacity="0.5" />
        </>
      )}
      <path d="M-6.6 -13.5 Q0 -23 6.6 -13.5 Z" fill={serbian ? '#c6363c' : hat} />
      <rect x="-6.8" y="-14.6" width="13.6" height="2.6" rx="1.2" fill={serbian ? '#0c4076' : '#f4f4f4'} opacity="0.95" />
      <circle cx="0" cy="-21" r="2" fill="#f4f4f4" />
      {serbian && (
        <g transform="translate(10 -6)">
          <line x1="0" y1="0" x2="0" y2="-12" stroke="#6b4423" strokeWidth="0.8" />
          <rect x="0" y="-12" width="8" height="1.8" fill="#c6363c" />
          <rect x="0" y="-10.2" width="8" height="1.8" fill="#0c4076" />
          <rect x="0" y="-8.4" width="8" height="1.8" fill="#fff" />
        </g>
      )}
    </g>
  );
}
