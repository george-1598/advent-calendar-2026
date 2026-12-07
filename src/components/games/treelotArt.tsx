import { memo, type ReactElement } from 'react';

/** Drawing for "the perfect tree": a snowy tree lot at dusk. */

/** Dusk sky, moon, snowy hills, the fence, string lights and the snowy ground. */
export const LotBackdrop = memo(function LotBackdrop({ W, H, ground }: { W: number; H: number; ground: number }) {
  return (
    <g>
      <defs>
        <linearGradient id="tl-sky2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e1636" />
          <stop offset="0.55" stopColor="#2e3466" />
          <stop offset="0.85" stopColor="#7a5f86" />
          <stop offset="1" stopColor="#d79a86" />
        </linearGradient>
        <linearGradient id="tl-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f9fd" />
          <stop offset="1" stopColor="#d6e0ee" />
        </linearGradient>
        <radialGradient id="tl-moon">
          <stop offset="0.4" stopColor="#fff4d6" stopOpacity="0.45" />
          <stop offset="1" stopColor="#fff4d6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tl-glow">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tl-bulb">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffd34d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#tl-sky2)" />
      {[[20, 14], [64, 40], [110, 10], [150, 30], [196, 8], [236, 44], [262, 18], [336, 60], [90, 70], [180, 64], [312, 92]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 ? 0.8 : 1.3} fill="#fff" className="mk-star" style={{ animationDelay: `${i * 0.41}s` }} />
      ))}
      <circle cx="306" cy="34" r="26" fill="url(#tl-moon)" />
      <circle cx="306" cy="34" r="12" fill="#fdf1cf" />
      <circle cx="301" cy="30" r="2.2" fill="#efe0b6" />
      <circle cx="311" cy="39" r="1.6" fill="#efe0b6" />

      {/* Far hills with snowy tops and a pine forest */}
      <path d={`M0 196 Q60 160 120 186 T240 176 T360 184 V${ground} H0 Z`} fill="#55608f" />
      <path d="M0 196 Q60 160 120 186 T240 176 T360 184" fill="none" stroke="#c9d3ea" strokeWidth="2" opacity="0.7" />
      {Array.from({ length: 26 }, (_, i) => {
        const x = 4 + i * 14 + (i % 3) * 3;
        const y = 206 - (i % 4) * 3;
        const h = 14 + (i % 5) * 3;
        return <path key={i} d={`M${x} ${y - h} L${x + 5} ${y} H${x - 5} Z`} fill="#323b66" />;
      })}
      <path d={`M0 214 Q90 200 180 210 T360 206 V${ground} H0 Z`} fill="#8b96bf" />

      {/* String lights between two poles */}
      <rect x="95" y="112" width="3" height={ground - 112} fill="#3b2a1e" />
      <rect x="354" y="112" width="3" height={ground - 112} fill="#3b2a1e" />
      <path d="M96 114 Q226 150 356 114" fill="none" stroke="#1a1a22" strokeWidth="0.8" />
      {Array.from({ length: 13 }, (_, i) => {
        const f = (i + 0.5) / 13;
        const x = 96 + f * 260;
        const y = 114 + 72 * f * (1 - f) + 3;
        return (
          <g key={i} className="market-bulb" style={{ animationDelay: `${i * 0.13}s` }}>
            <circle cx={x} cy={y} r="6" fill="url(#tl-bulb)" />
            <circle cx={x} cy={y} r="2.2" fill={['#ffd34d', '#ff6b6b', '#6bc4ff', '#9ff08f'][i % 4]} />
          </g>
        );
      })}

      {/* Wooden fence behind the trees */}
      <rect x="100" y={ground - 22} width={W - 100} height="3" fill="#7a5233" />
      <rect x="100" y={ground - 11} width={W - 100} height="3" fill="#7a5233" />
      {Array.from({ length: 22 }, (_, i) => {
        const x = 104 + i * 12;
        return (
          <g key={i}>
            <path d={`M${x} ${ground} V${ground - 26} l2.5 -3 l2.5 3 V${ground} Z`} fill="#8a6040" />
            <path d={`M${x} ${ground - 26} l2.5 -3 l2.5 3 Z`} fill="#f4f7fc" />
          </g>
        );
      })}

      {/* Snowy ground with soft drifts and footprints */}
      <path d={`M0 ${ground} Q40 ${ground - 4} 90 ${ground} T190 ${ground - 1} T300 ${ground} T360 ${ground - 2} V${H} H0 Z`} fill="url(#tl-snow)" />
      {[[110, 6], [126, 12], [142, 7], [158, 14], [176, 8], [196, 15], [214, 9]].map(([x, dy], i) => (
        <ellipse key={i} cx={x} cy={ground + dy} rx="2.6" ry="1.2" fill="#c3cfe0" />
      ))}
    </g>
  );
});

/** The tree lot's hut, with its sign, the closing clock and a warm window. */
export function Hut({ clock, late }: { clock: string; late: boolean }) {
  return (
    <g>
      <defs>
        <pattern id="tl-planks" width="40" height="6" patternUnits="userSpaceOnUse">
          <rect width="40" height="6" fill="#7a4b2a" />
          <rect width="40" height="0.9" fill="#5a3218" />
        </pattern>
        <linearGradient id="tl-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe3a3" />
          <stop offset="1" stopColor="#f09a3c" />
        </linearGradient>
      </defs>
      <circle cx="31" cy="222" r="34" fill="url(#tl-glow)" />
      <rect x="4" y="158" width="54" height="88" fill="url(#tl-planks)" />
      <rect x="54" y="158" width="4" height="88" fill="#000" opacity="0.18" />
      {/* Roof with snow and icicles */}
      <path d="M-2 162 L31 134 L64 162 Z" fill="#5a3218" />
      <path d="M-4 161 L31 130 L66 161 q-7 4 -14 0 q-7 5 -14 0 q-7 4 -14 0 q-7 5 -14 0 q-7 4 -14 0 Z" fill="#f4f7fc" />
      {[8, 20, 34, 46, 56].map((x, k) => (
        <path key={x} d={`M${x} 163 l1.4 ${3 + (k % 2) * 3} l1.4 ${-3 - (k % 2) * 3} Z`} fill="#d7e6f7" />
      ))}
      {/* Sign and clock */}
      <rect x="8" y="167" width="46" height="17" rx="2.5" fill="#f3e3c0" stroke="#5a3218" strokeWidth="1" />
      <text x="31" y="179.5" textAnchor="middle" className="treelot-sign">BRAZI</text>
      <path d="M9 167 q4 -3 8 0 t8 0 t8 0 t8 0 t8 0" fill="none" stroke="#2b6b3f" strokeWidth="2.4" />
      <rect x="12" y="189" width="38" height="16" rx="3" fill="#160c08" stroke="#3a2a1e" strokeWidth="1" />
      <text x="31" y="201" textAnchor="middle" className={late ? 'treelot-clock is-late' : 'treelot-clock'}>{clock}</text>
      {/* Window with a little lit tree inside */}
      <rect x="12" y="212" width="38" height="22" rx="2" fill="url(#tl-window)" />
      <path d="M31 215 L37 230 H25 Z" fill="#2f6b3f" />
      <circle cx="31" cy="215" r="1.2" fill="#fff6c8" />
      <path d="M31 212 V234 M12 223 H50" stroke="#5a3218" strokeWidth="1.6" />
      <rect x="10" y="233" width="42" height="3" fill="#f4f7fc" />
      {/* Lantern */}
      <line x1="60" y1="190" x2="60" y2="196" stroke="#222" strokeWidth="0.8" />
      <rect x="57" y="196" width="6" height="9" rx="1.2" fill="#ffcf5a" stroke="#3a2a10" strokeWidth="0.7" className="market-bulb" />
    </g>
  );
}

/** The seller, exactly `height` px tall, standing at the origin. */
export function Seller({ height }: { height: number }) {
  const H = height;
  const head = -H + 24;
  return (
    <g>
      <ellipse cx="0" cy="1" rx="14" ry="2.8" fill="rgba(0,0,0,0.18)" />
      {/* Boots and trousers */}
      <rect x="-8" y="-28" width="7" height="24" fill="#2d2a33" />
      <rect x="1" y="-28" width="7" height="24" fill="#2d2a33" />
      <path d="M-9 -6 h8 v6 h-10 q0 -4 2 -6 Z M1 -6 h8 q2 2 2 6 h-10 Z" fill="#1c1410" />
      {/* Long sheepskin coat with fur trim */}
      <path d={`M-13 -26 Q-15 ${head + 22} -9 ${head + 13} H9 Q15 ${head + 22} 13 -26 Z`} fill="#8a5a33" />
      <path d={`M2 ${head + 13} H9 Q15 ${head + 22} 13 -26 H2 Z`} fill="#000" opacity="0.15" />
      <rect x="-13.5" y="-30" width="27" height="4.5" rx="2" fill="#f1e6d2" />
      <rect x="-1.6" y={head + 14} width="3.2" height={-30 - head - 14} fill="#f1e6d2" />
      {[0.3, 0.5, 0.7].map((f) => (
        <circle key={f} cx="3.6" cy={head + 14 + (-30 - head - 14) * f} r="1.1" fill="#3a2414" />
      ))}
      {/* Arms with red mittens */}
      <rect x="-18" y={head + 16} width="6.5" height="32" rx="3" fill="#7a4d2a" />
      <rect x="11.5" y={head + 16} width="6.5" height="32" rx="3" fill="#6a4122" />
      <circle cx="-14.7" cy={head + 49} r="3.6" fill="#c0392b" />
      <circle cx="14.7" cy={head + 49} r="3.6" fill="#c0392b" />
      {/* Scarf */}
      <rect x="-9" y={head + 9} width="18" height="5" rx="2" fill="#c0392b" />
      <rect x="3" y={head + 12} width="4.5" height="12" rx="1.5" fill="#a83024" />
      {/* Head: rosy cheeks, moustache, a tall fur hat (căciulă) */}
      <circle cx="0" cy={head} r="9" fill="#efc39b" />
      <circle cx="-5" cy={head + 2.5} r="2" fill="#ff8f8f" opacity="0.5" />
      <circle cx="5" cy={head + 2.5} r="2" fill="#ff8f8f" opacity="0.5" />
      <circle cx="-3" cy={head - 1} r="1" fill="#2d2a26" />
      <circle cx="3" cy={head - 1} r="1" fill="#2d2a26" />
      <path d={`M-5 ${head + 4} q2.5 -2 5 0 q2.5 -2 5 0 q-2.5 2 -5 0.4 q-2.5 1.6 -5 -0.4 Z`} fill="#4a3424" />
      <path d={`M-10 ${head - 6} Q-11 ${-H} 0 ${-H} Q11 ${-H} 10 ${head - 6} Z`} fill="#2b2420" />
      <path d={`M-10 ${head - 6} Q0 ${head - 9} 10 ${head - 6}`} fill="none" stroke="#3f342e" strokeWidth="2" />
      <path d={`M-6 ${-H + 4} q3 2 6 0 t6 0`} fill="none" stroke="#3f342e" strokeWidth="1" />
    </g>
  );
}

/** A fir tree whose top is exactly at `top` and whose foliage reaches `half` px each side. */
export function FirTree({ x, top, ground, half, tone, seed, tag = true, snow = true }: { x: number; top: number; ground: number; half: number; tone: string; seed: number; tag?: boolean; snow?: boolean }) {
  const tiers = 5;
  const base = ground - 12;
  const span = base - top;
  const out: ReactElement[] = [];
  for (let k = 0; k < tiers; k++) {
    const y0 = top + (span * k * 0.92) / tiers;
    const y1 = Math.min(base, top + (span * (k + 1.25)) / tiers);
    const w = half * ((k + 1.3) / (tiers + 0.3));
    const tips = 4 + Math.floor(k / 2);
    let bottom = '';
    for (let j = tips; j > 0; j--) {
      const xa = x - w + ((j - 0.5) * 2 * w) / tips;
      const xb = x - w + ((j - 1) * 2 * w) / tips;
      bottom += ` L${xa} ${y1 - 3.5} L${xb} ${y1 + (j === 1 ? 0 : 1)}`;
    }
    const left = `L${x - w * 0.55} ${(y0 + y1) / 2 + 1.5} L${x - w * 0.5} ${(y0 + y1) / 2 - 0.5}`;
    const right = `L${x + w * 0.5} ${(y0 + y1) / 2 - 0.5} L${x + w * 0.55} ${(y0 + y1) / 2 + 1.5}`;
    out.push(
      <g key={k}>
        <path d={`M${x} ${y0} ${right} L${x + w} ${y1} ${bottom} L${x - w} ${y1} ${left} Z`} fill={tone} />
        <path d={`M${x} ${y0} ${right} L${x + w} ${y1} L${x} ${y1 - 2} Z`} fill="#000" opacity="0.16" />
        {/* Snow on the left of each tier and on a few tips */}
        {snow && <path d={`M${x} ${y0 + 1} L${x - w * 0.62} ${y0 + (y1 - y0) * 0.62}`} stroke="#f4f7fc" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />}
        {Array.from({ length: tips }, (_, j) =>
          snow && (j + seed + k) % 2 === 0 ? <ellipse key={j} cx={x - w + ((j + 0.15) * 2 * w) / tips} cy={y1 - 0.5} rx="2.6" ry="1.3" fill="#f4f7fc" /> : null,
        )}
      </g>,
    );
  }
  return (
    <g>
      <ellipse cx={x} cy={ground + 1} rx={half + 4} ry="3" fill="rgba(40,50,80,0.18)" />
      <rect x={x - 3.2} y={base - 4} width="6.4" height={ground - base + 2} fill="#6b4423" />
      {/* Wooden cross stand */}
      <rect x={x - 12} y={ground - 3.5} width="24" height="3.5" rx="1" fill="#9a6a40" />
      <rect x={x - 2} y={ground - 5} width="4" height="5" fill="#7a5030" />
      {out}
      {/* Price tag */}
      {tag && <g transform={`translate(${x + half * 0.38} ${top + span * 0.58}) rotate(${seed % 2 ? 8 : -8})`}>
        <line x1="0" y1="-5" x2="0" y2="0" stroke="#d9cfc0" strokeWidth="0.6" />
        <rect x="-4" y="0" width="8" height="5.5" rx="1" fill="#fff4dc" stroke="#c0392b" strokeWidth="0.6" />
      </g>}
    </g>
  );
}
