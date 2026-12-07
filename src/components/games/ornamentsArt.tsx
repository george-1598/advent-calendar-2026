import { memo } from 'react';

/** Drawing for "decorate the tree": a natural fir by sheer curtains, warm fairy lights. */

export type OrnamentKind = 'ball' | 'bow' | 'berries' | 'star' | 'bells';
export const ORNAMENT_KINDS: { id: OrnamentKind; label: string }[] = [
  { id: 'ball', label: 'Bauble' },
  { id: 'bow', label: 'Jute bow' },
  { id: 'berries', label: 'Red berries' },
  { id: 'star', label: 'Straw star' },
  { id: 'bells', label: 'Bell ring' },
];

/** Where ornaments can hang (viewBox 300 × 300). */
export const HOOKS: [number, number][] = [
  [150, 64], [126, 96], [178, 104], [150, 134], [108, 152], [196, 156],
  [138, 186], [178, 200], [92, 214], [212, 220], [124, 246], [184, 256],
];
/** Which hooks are used, by difficulty (spread over the tree). */
export const HOOK_SETS: Record<number, number[]> = {
  1: [0, 2, 4, 7, 8, 11],
  2: [0, 1, 2, 4, 5, 6, 8, 9, 11],
  3: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

export function OrnamentDefs({ id = '' }: { id?: string }) {
  return (
    <defs>
      <radialGradient id={`or-gold${id}`} cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#ffe9b8" />
        <stop offset="0.3" stopColor="#f3b552" />
        <stop offset="0.75" stopColor="#cf7d1e" />
        <stop offset="1" stopColor="#7e420c" />
      </radialGradient>
      <radialGradient id={`or-bell${id}`} cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#ffe3a0" />
        <stop offset="0.5" stopColor="#e39a2c" />
        <stop offset="1" stopColor="#8a4a0e" />
      </radialGradient>
      <radialGradient id={`or-glow${id}`}>
        <stop offset="0" stopColor="#fff8d6" stopOpacity="1" />
        <stop offset="0.35" stopColor="#ffe28e" stopOpacity="0.5" />
        <stop offset="1" stopColor="#ffd060" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`or-wall${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#efe3cc" />
        <stop offset="1" stopColor="#e0cba6" />
      </linearGradient>
      <linearGradient id={`or-fold${id}`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.75" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`or-window${id}`} cx="0.15" cy="0.35" r="0.6">
        <stop offset="0" stopColor="#fffdf6" stopOpacity="0.95" />
        <stop offset="1" stopColor="#fffdf6" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`or-treeglow${id}`} cx="0.5" cy="0.6" r="0.55">
        <stop offset="0" stopColor="#ffd98a" stopOpacity="0.65" />
        <stop offset="0.6" stopColor="#ffd98a" stopOpacity="0.2" />
        <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`or-floor${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#9a7552" />
        <stop offset="1" stopColor="#6d4f34" />
      </linearGradient>
      <radialGradient id={`or-vignette${id}`} cx="0.5" cy="0.45" r="0.75">
        <stop offset="0.6" stopColor="#3a2614" stopOpacity="0" />
        <stop offset="1" stopColor="#3a2614" stopOpacity="0.3" />
      </radialGradient>
      <pattern id={`or-burlap${id}`} width="3" height="3" patternUnits="userSpaceOnUse">
        <rect width="3" height="3" fill="#d9c8a2" />
        <rect width="3" height="1" fill="#c4ad84" />
        <rect width="1" height="3" fill="#e8dbbd" />
      </pattern>
    </defs>
  );
}

/** Deterministic pseudo-random 0..1. */
function rnd(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const f1 = (n: number) => n.toFixed(1);

interface Branch {
  stem: string;
  needles: string;
  tips: string;
  layer: number;
  bulbs: [number, number][];
}

/**
 * A fir branch: a gently drooping stem with an upturned tip, needles on both sides, little
 * side shoots, light-green new growth at the tips, and spots where fairy lights sit.
 */
function branch(x0: number, y0: number, len: number, s: number, droop: number, seed: number, layer: number): Branch {
  const c1x = x0 + s * len * 0.35;
  const c1y = y0 - len * 0.06;
  const c2x = x0 + s * len * 0.75;
  const c2y = y0 + droop * 1.25;
  const ex = x0 + s * len;
  const ey = y0 + droop * 0.8;
  const at = (t: number) => {
    const u = 1 - t;
    return [
      u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex,
      u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey,
    ];
  };
  const dir = (t: number) => {
    const u = 1 - t;
    const dx = 3 * u * u * (c1x - x0) + 6 * u * t * (c2x - c1x) + 3 * t * t * (ex - c2x);
    const dy = 3 * u * u * (c1y - y0) + 6 * u * t * (c2y - c1y) + 3 * t * t * (ey - c2y);
    return Math.atan2(dy, dx);
  };
  let stem = `M${f1(x0)} ${f1(y0)}C${f1(c1x)} ${f1(c1y)} ${f1(c2x)} ${f1(c2y)} ${f1(ex)} ${f1(ey)}`;
  let needles = '';
  let tips = '';
  const bulbs: [number, number][] = [];
  const twig = (px: number, py: number, a: number, L: number, t: number, sd: number) => {
    for (const side of [-1, 1]) {
      const b = a + side * (1.0 + rnd(sd + side) * 0.3);
      const seg = `M${f1(px)} ${f1(py)}l${f1(Math.cos(b) * L)} ${f1(Math.sin(b) * L + 1)}`;
      if (t > 0.72) tips += seg;
      else needles += seg;
    }
  };
  const n = Math.max(7, Math.round(len / 2.2));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (t < 0.14) continue; // bare near the trunk, like a real fir
    const [px, py] = at(t);
    twig(px, py, dir(t), (8 - t * 4) * (0.85 + rnd(seed + i) * 0.3), t, seed + i * 3);
  }
  // Side shoots, growing forwards and back from the main stem
  if (len > 34) {
    const shoots = len > 80 ? [0.3, 0.5, 0.68, 0.84] : [0.42, 0.72];
    shoots.forEach((f, j) => {
      const [px, py] = at(f);
      const a = dir(f) + (j % 2 ? 0.55 : -0.6) * (s > 0 ? 1 : -1);
      const sl = len * (0.26 - f * 0.08);
      const sx = px + Math.cos(a) * sl;
      const sy = py + Math.sin(a) * sl;
      stem += `M${f1(px)} ${f1(py)}L${f1(sx)} ${f1(sy)}`;
      const m = Math.max(3, Math.round(sl / 2.4));
      for (let i = 1; i <= m; i++) {
        const t = i / m;
        twig(px + (sx - px) * t, py + (sy - py) * t, a, 5.5 - t * 2, t > 0.6 ? 0.9 : 0.3, seed + 50 + j * 9 + i);
      }
    });
  }
  // Fairy lights sit along the front branches
  if (layer > 0) {
    for (const t of [0.28, 0.55, 0.82]) {
      if (rnd(seed * 7 + t * 10) < 0.72) {
        const [px, py] = at(t);
        bulbs.push([px + (rnd(seed + t) - 0.5) * 6, py + 2 + rnd(seed - t) * 4]);
      }
    }
  }
  return { stem, needles, tips, layer, bulbs };
}

/** All the branches, back to front, computed once. */
const BRANCHES: Branch[] = (() => {
  const back: Branch[] = [];
  const front: Branch[] = [];
  for (let k = 0; k < 11; k++) {
    const y = 30 + k * 24;
    const w = 16 + k * 12.6;
    for (const s of [-1, 1]) {
      // Uneven lengths and droops so the silhouette isn't a perfect triangle
      const vary = 0.78 + rnd(k * 5 + s) * 0.34;
      back.push(branch(150 + s * 2.5, y - 8, w * (0.7 + rnd(k * 3 - s) * 0.2), s, 2 + k * 0.5, k * 31 + s * 7, 0));
      front.push(branch(150 + s * 2.5, y + (s > 0 ? 3 : 0), w * vary, s, 6 + k * 0.9 + rnd(k + s * 2) * 6, k * 17 + s * 3, 1));
      // A few branches reaching towards us, so the middle isn't bare
      if (k > 1 && (k + (s > 0 ? 1 : 0)) % 2 === 0) front.push(branch(150 + s * 2, y + 11, w * (0.35 + rnd(k + s) * 0.15), s, 4 + k * 0.4, k * 13 + s, 2));
    }
  }
  return [...back, ...front];
})();

const BULBS = BRANCHES.flatMap((b) => b.bulbs);
/** A few strands of lights hanging loose between branches, like in the photo. */
const STRANDS = [
  [118, 70, 22], [182, 92, 26], [104, 140, 30], [200, 150, 24], [140, 176, 28], [76, 200, 26], [226, 206, 28], [166, 226, 30],
].map(([x, y, h], i) => ({ x, y, h, sway: (i % 2 ? 1 : -1) * 3 }));

/** The room: wall, window light through sheer curtains, a plant, the floor. */
const Room = memo(function Room({ id }: { id: string }) {
  return (
    <g>
      <rect width="300" height="300" fill={`url(#or-wall${id})`} />
      {/* Daylight from the window on the left, through sheer curtains */}
      <rect width="170" height="282" fill={`url(#or-window${id})`} />
      <rect x="0" y="4" width="160" height="3" rx="1.5" fill="#cdbfa5" />
      {Array.from({ length: 9 }, (_, i) => {
        const x = -6 + i * 18 + rnd(i) * 6;
        const w = 14 + rnd(i + 9) * 10;
        const sway = (rnd(i + 3) - 0.5) * 10;
        return (
          <path
            key={i}
            d={`M${x} 6 C${x + sway} 90 ${x - sway} 190 ${x + sway * 0.5} 282 H${x + w + sway * 0.5} C${x + w - sway} 190 ${x + w + sway} 90 ${x + w} 6 Z`}
            fill={`url(#or-fold${id})`}
            opacity={0.55 + rnd(i + 20) * 0.35}
          />
        );
      })}
      <path d="M158 6 C150 100 166 200 156 282" stroke="#ffffff" strokeWidth="1.2" opacity="0.6" fill="none" />
      {/* A canvas on the wall, right */}
      <rect x="262" y="62" width="44" height="70" fill="#f7f2e8" />
      <rect x="262" y="62" width="44" height="70" fill="none" stroke="#d8ccb6" strokeWidth="1" />
      {/* The plant's long leaves on the right */}
      {Array.from({ length: 9 }, (_, k) => {
        const bx = 262 + k * 4;
        const top = 120 + rnd(k + 40) * 70;
        const lean = (rnd(k + 60) - 0.4) * 30;
        return (
          <path
            key={k}
            d={`M${bx} 284 Q${bx + lean * 0.3} ${(284 + top) / 2} ${bx + lean} ${top} Q${bx + lean * 0.3 + 3} ${(284 + top) / 2} ${bx + 4} 284 Z`}
            fill={k % 3 === 0 ? '#7f8f4c' : k % 3 === 1 ? '#95a35d' : '#6c7d40'}
            opacity="0.9"
          />
        );
      })}
      {/* Floor */}
      <rect y="282" width="300" height="18" fill={`url(#or-floor${id})`} />
      <rect y="282" width="300" height="1.5" fill="#c9ab84" />
    </g>
  );
});

/** The room and the lit tree. */
export const TreeScene = memo(function TreeScene({ id = '', lit = true }: { id?: string; lit?: boolean }) {
  return (
    <g>
      <Room id={id} />
      {lit && <ellipse cx="150" cy="170" rx="150" ry="140" fill={`url(#or-treeglow${id})`} />}
      {/* Depth behind the branches */}
      <path d="M150 26 C162 90 214 200 240 290 H60 C86 200 138 90 150 26 Z" fill="#1c3324" opacity="0.22" />
      {/* Trunk */}
      <path d="M148 22 L152 22 L154 290 L146 290 Z" fill="#d6c4a2" />
      {BRANCHES.map((b, i) => (
        <g key={i}>
          <path d={b.stem} stroke={b.layer === 0 ? '#5e5440' : '#8a7a5c'} strokeWidth={b.layer === 0 ? 0.9 : 1.1} fill="none" />
          <path
            d={b.needles}
            stroke={b.layer === 0 ? '#1d3829' : b.layer === 1 ? '#2c5137' : '#365f40'}
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />
          <path d={b.tips} stroke={b.layer === 0 ? '#2f5538' : '#6f9660'} strokeWidth="1.3" strokeLinecap="round" fill="none" />
          {b.layer > 0 && <path d={b.needles} stroke="#8fb07a" strokeWidth="0.45" strokeLinecap="round" fill="none" opacity="0.45" transform="translate(0 -0.7)" />}
        </g>
      ))}
      {/* Top shoot */}
      <path d="M150 6 L150 34" stroke="#2c5137" strokeWidth="2.6" strokeLinecap="round" />
      <path d={branch(150, 16, 9, -1, 2, 1, 0).tips + branch(150, 16, 9, 1, 2, 2, 0).tips + branch(150, 26, 12, -1, 3, 3, 0).needles + branch(150, 26, 12, 1, 3, 4, 0).needles} stroke="#3e6a45" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      {/* Fairy lights: on the branches and in loose hanging strands */}
      {STRANDS.map((st, i) => (
        <path key={i} d={`M${st.x} ${st.y} q${st.sway} ${st.h / 2} 0 ${st.h}`} stroke="#e8dcb8" strokeWidth="0.5" fill="none" opacity={lit ? 0.8 : 0.4} />
      ))}
      {[...BULBS, ...STRANDS.flatMap((st) => [[st.x + st.sway * 0.6, st.y + st.h * 0.5], [st.x, st.y + st.h]] as [number, number][])].map(([x, y], i) => (
        <g key={i} className={lit && i % 3 === 0 ? 'market-bulb' : undefined} style={lit && i % 3 === 0 ? { animationDelay: `${(i % 11) * 0.17}s` } : undefined}>
          {lit && <circle cx={x} cy={y} r="5.5" fill={`url(#or-glow${id})`} />}
          <circle cx={x} cy={y} r="1.3" fill={lit ? '#fffbe6' : '#d8d2c0'} />
        </g>
      ))}
      <rect width="300" height="300" fill={`url(#or-vignette${id})`} pointerEvents="none" />
    </g>
  );
});

/** One ornament hanging at (x, y). */
export function Ornament({ kind, x, y, id = '' }: { kind: OrnamentKind; x: number; y: number; id?: string }) {
  switch (kind) {
    case 'ball':
      return (
        <g transform={`translate(${x} ${y}) scale(1.25)`}>
          <line x1="0" y1="-10" x2="0" y2="-3" stroke="#bba06a" strokeWidth="0.6" />
          <circle cx="0" cy="7" r="10" fill={`url(#or-gold${id})`} />
          <ellipse cx="-3.5" cy="3" rx="3" ry="2" fill="#fff6dc" opacity="0.55" />
          <rect x="-2.6" y="-4" width="5.2" height="3.4" rx="1" fill="#c98f2e" />
        </g>
      );
    case 'bow':
      return (
        <g transform={`translate(${x} ${y}) scale(1.25)`}>
          <path d="M0 2 l-5 14 l3 -1 l2 3 Z M0 2 l5 14 l-3 -1 l-2 3 Z" fill={`url(#or-burlap${id})`} stroke="#a8946a" strokeWidth="0.5" />
          <path d="M0 2 C-6 -8 -16 -6 -14 1 C-13 7 -5 6 0 2 Z" fill={`url(#or-burlap${id})`} stroke="#a8946a" strokeWidth="0.6" />
          <path d="M0 2 C6 -8 16 -6 14 1 C13 7 5 6 0 2 Z" fill={`url(#or-burlap${id})`} stroke="#a8946a" strokeWidth="0.6" />
          <path d="M-2 2 C-6 -3 -11 -3 -11 0 M2 2 C6 -3 11 -3 11 0" stroke="#b39e74" strokeWidth="0.5" fill="none" />
          <rect x="-2.4" y="-1" width="4.8" height="6" rx="1.6" fill="#c3ae86" stroke="#a8946a" strokeWidth="0.5" />
        </g>
      );
    case 'berries':
      return (
        <g transform={`translate(${x} ${y}) scale(1.25)`}>
          <path d="M0 -4 l-5 8 M0 -4 l5 7 M0 -4 v10" stroke="#5a3a22" strokeWidth="0.7" />
          {[[-5, 5], [0, 8], [5, 6], [-2, 2], [3, 1], [-7, 9], [7, 10], [1, 12], [-4, 12], [4, 14]].map(([bx, by], i) => (
            <g key={i}>
              <circle cx={bx} cy={by} r="2.6" fill="#b3202a" />
              <circle cx={bx - 0.8} cy={by - 0.8} r="0.8" fill="#ff9b9b" opacity="0.8" />
            </g>
          ))}
        </g>
      );
    case 'star':
      return (
        <g transform={`translate(${x} ${y + 7}) scale(1.25)`}>
          <line x1="0" y1="-16" x2="0" y2="-11" stroke="#bba06a" strokeWidth="0.6" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            const r = i % 2 ? 7 : 11;
            return <line key={i} x1="0" y1="0" x2={Math.cos(a) * r} y2={Math.sin(a) * r} stroke="#f3e2b0" strokeWidth="1.3" strokeLinecap="round" />;
          })}
          <circle r="2.2" fill="#e8d394" />
        </g>
      );
    case 'bells':
      // Little golden bells strung in a ring
      return (
        <g transform={`translate(${x} ${y}) scale(1.25)`}>
          <line x1="0" y1="-6" x2="0" y2="-1" stroke="#a86a1a" strokeWidth="0.6" />
          <circle cx="0" cy="8" r="8" fill="none" stroke="#a86a1a" strokeWidth="0.7" />
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
            const bx = Math.cos(a) * 8;
            const by = 8 + Math.sin(a) * 8;
            const rot = (a * 180) / Math.PI + 90;
            return (
              <g key={i} transform={`translate(${f1(bx)} ${f1(by)}) rotate(${f1(rot)})`}>
                <path d="M-2.6 2.6 C-2.6 -1 -1.6 -3 0 -3 C1.6 -3 2.6 -1 2.6 2.6 Z" fill={`url(#or-bell${id})`} stroke="#8a4a0e" strokeWidth="0.25" />
                <circle cx="0" cy="3" r="0.8" fill="#8a4a0e" />
              </g>
            );
          })}
          <path d="M-3 -1 q3 -3 6 0 q-3 2 -6 0 Z" fill="#b3202a" />
        </g>
      );
  }
}
