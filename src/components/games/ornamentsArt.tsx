import { memo } from 'react';

/** Drawing for "decorate the tree": a natural fir by sheer curtains, warm fairy lights. */

export type OrnamentKind = 'ball' | 'bow' | 'berries' | 'star' | 'beads';
export const ORNAMENT_KINDS: { id: OrnamentKind; label: string }[] = [
  { id: 'ball', label: 'Gold bauble' },
  { id: 'bow', label: 'Burlap bow' },
  { id: 'berries', label: 'Red berries' },
  { id: 'star', label: 'Straw star' },
  { id: 'beads', label: 'Amber beads' },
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
      <radialGradient id={`or-gold${id}`} cx="0.35" cy="0.3" r="0.75">
        <stop offset="0" stopColor="#fff3b8" />
        <stop offset="0.35" stopColor="#e6bf52" />
        <stop offset="0.8" stopColor="#b88a24" />
        <stop offset="1" stopColor="#7d5c12" />
      </radialGradient>
      <radialGradient id={`or-glow${id}`}>
        <stop offset="0" stopColor="#fff6c8" stopOpacity="0.95" />
        <stop offset="0.4" stopColor="#ffe08a" stopOpacity="0.45" />
        <stop offset="1" stopColor="#ffd060" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`or-curtain${id}`} x1="0" y1="0" x2="1" y2="0">
        {Array.from({ length: 13 }, (_, i) => (
          <stop key={i} offset={i / 12} stopColor={i % 2 ? '#efe7d8' : '#fbf6ec'} />
        ))}
      </linearGradient>
      <radialGradient id={`or-room${id}`} cx="0.55" cy="0.5" r="0.65">
        <stop offset="0" stopColor="#ffe9b0" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffe9b0" stopOpacity="0" />
      </radialGradient>
      <pattern id={`or-burlap${id}`} width="3" height="3" patternUnits="userSpaceOnUse">
        <rect width="3" height="3" fill="#d6c4a0" />
        <rect width="3" height="1" fill="#c3ae86" />
        <rect width="1" height="3" fill="#e4d6b8" />
      </pattern>
    </defs>
  );
}

/** Deterministic pseudo-random 0..1. */
function rnd(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** A fir branch with needles: a drooping stem from (x0, y0), needles on both sides. */
function branchPath(x0: number, y0: number, len: number, s: number, droop: number, seed: number) {
  const cx = x0 + s * len * 0.5;
  const cy = y0 - len * 0.14;
  const ex = x0 + s * len;
  const ey = y0 + droop;
  let stem = `M${x0} ${y0} Q${cx} ${cy} ${ex} ${ey}`;
  let needles = '';
  const n = Math.max(6, Math.round(len / 2.6));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const px = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * cx + t * t * ex;
    const py = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * cy + t * t * ey;
    const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (ex - cx);
    const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (ey - cy);
    const a = Math.atan2(dy, dx);
    const L = (7.5 - t * 3.5) * (0.85 + rnd(seed + i) * 0.3);
    for (const side of [-1, 1]) {
      const b = a + side * (0.95 + rnd(seed + i * 3 + side) * 0.25);
      needles += `M${px.toFixed(1)} ${py.toFixed(1)}l${(Math.cos(b) * L).toFixed(1)} ${(Math.sin(b) * L + 1.2).toFixed(1)}`;
    }
  }
  // Little side shoots on longer branches
  if (len > 40) {
    for (const f of [0.45, 0.72]) {
      const px = (1 - f) * (1 - f) * x0 + 2 * f * (1 - f) * cx + f * f * ex;
      const py = (1 - f) * (1 - f) * y0 + 2 * f * (1 - f) * cy + f * f * ey;
      const sl = len * 0.28;
      const sx = px + s * sl * 0.8;
      const sy = py + (f > 0.5 ? 7 : -9);
      stem += `M${px.toFixed(1)} ${py.toFixed(1)}L${sx.toFixed(1)} ${sy.toFixed(1)}`;
      for (let i = 1; i <= 5; i++) {
        const t = i / 5;
        const qx = px + (sx - px) * t;
        const qy = py + (sy - py) * t;
        const a = Math.atan2(sy - py, sx - px);
        for (const side of [-1, 1]) {
          const b = a + side * 1.0;
          needles += `M${qx.toFixed(1)} ${qy.toFixed(1)}l${(Math.cos(b) * 5).toFixed(1)} ${(Math.sin(b) * 5 + 1).toFixed(1)}`;
        }
      }
    }
  }
  return { stem, needles };
}

/** All the branches, back to front, computed once. */
const BRANCHES = (() => {
  const out: { stem: string; needles: string; layer: number }[] = [];
  for (let k = 0; k < 10; k++) {
    const y = 34 + k * 26.5;
    const w = 20 + k * 14;
    for (const s of [-1, 1]) {
      // A back branch (darker, higher) and a front branch (lighter, drooping)
      const back = branchPath(150, y - 6, w * 0.82, s, 4 + k * 0.6, k * 31 + s * 7);
      const front = branchPath(150, y, w * (0.95 + rnd(k * 5 + s) * 0.12), s, 9 + k * 1.1, k * 17 + s * 3);
      out.push({ ...back, layer: 0 }, { ...front, layer: 1 });
    }
    // Branches pointing towards us, short ones near the trunk
    if (k > 1) {
      for (const s of [-1, 1]) {
        const mid = branchPath(150 + s * 4, y + 9, w * 0.42, s, 6, k * 13 + s);
        out.push({ ...mid, layer: 2 });
      }
    }
  }
  return out;
})();

/** The room and the bare (lit) tree. */
export const TreeScene = memo(function TreeScene({ id = '', lit = true }: { id?: string; lit?: boolean }) {
  return (
    <g>
      <rect width="300" height="300" fill={`url(#or-curtain${id})`} />
      <rect width="300" height="300" fill={`url(#or-room${id})`} />
      {/* A plant's long leaves on the right */}
      {[0, 1, 2, 3, 4].map((k) => (
        <path key={k} d={`M${276 + k * 4} 300 Q${262 + k * 6} ${200 - k * 12} ${246 + k * 12} ${120 + k * 14}`} fill="none" stroke={k % 2 ? '#7a8a4a' : '#8f9e5a'} strokeWidth="2.4" />
      ))}
      {/* Soft shadow of the tree's depth */}
      <path d="M150 30 C170 90 236 200 262 296 H38 C64 200 130 90 150 30 Z" fill="#203a25" opacity="0.28" />
      {/* Trunk */}
      <rect x="147.5" y="24" width="5" height="276" fill="#cdbb98" />
      {BRANCHES.map((b, i) => (
        <g key={i}>
          <path d={b.stem} stroke="#5b4a32" strokeWidth="1.2" fill="none" />
          <path d={b.needles} stroke={b.layer === 0 ? '#22402a' : b.layer === 1 ? '#2f5636' : '#3a6640'} strokeWidth="1.5" strokeLinecap="round" fill="none" />
          {b.layer > 0 && <path d={b.needles} stroke="#6f9a68" strokeWidth="0.5" strokeLinecap="round" fill="none" opacity="0.55" transform="translate(0 -0.6)" />}
        </g>
      ))}
      <path d="M150 8 L150 36" stroke="#2f5636" strokeWidth="3" strokeLinecap="round" />
      <path d={branchPath(150, 14, 10, -1, 3, 1).needles + branchPath(150, 14, 10, 1, 3, 2).needles} stroke="#2f5636" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      {/* Warm fairy lights draped over the tree */}
      {Array.from({ length: 7 }, (_, row) => {
        const y = 52 + row * 36;
        const w = 30 + row * 17;
        return (
          <g key={row}>
            <path d={`M${150 - w} ${y} Q150 ${y + 18} ${150 + w} ${y - 2}`} fill="none" stroke="#d8cfb4" strokeWidth="0.5" opacity="0.6" />
            {Array.from({ length: 6 + row * 2 }, (_, i) => {
              const f = (i + 0.5) / (6 + row * 2);
              const x = 150 - w + f * 2 * w;
              const yy = (1 - f) * (1 - f) * y + 2 * f * (1 - f) * (y + 18) + f * f * (y - 2);
              return (
                <g key={i} className={lit ? 'market-bulb' : undefined} style={lit ? { animationDelay: `${((row * 7 + i * 3) % 11) * 0.17}s` } : undefined}>
                  <circle cx={x} cy={yy} r="6" fill={`url(#or-glow${id})`} opacity={lit ? 1 : 0.3} />
                  <circle cx={x} cy={yy} r="1.5" fill="#fffbe6" />
                </g>
              );
            })}
          </g>
        );
      })}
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
          <rect x="-2.6" y="-4" width="5.2" height="3.4" rx="1" fill="#c9a23a" />
        </g>
      );
    case 'bow':
      return (
        <g transform={`translate(${x} ${y}) scale(1.25)`}>
          <path d="M0 2 l-5 14 l3 -1 l2 3 Z M0 2 l5 14 l-3 -1 l-2 3 Z" fill={`url(#or-burlap${id})`} stroke="#a8946a" strokeWidth="0.5" />
          <path d="M0 2 C-6 -8 -16 -6 -14 1 C-13 7 -5 6 0 2 Z" fill={`url(#or-burlap${id})`} stroke="#a8946a" strokeWidth="0.6" />
          <path d="M0 2 C6 -8 16 -6 14 1 C13 7 5 6 0 2 Z" fill={`url(#or-burlap${id})`} stroke="#a8946a" strokeWidth="0.6" />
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
    case 'beads':
      return (
        <g transform={`translate(${x} ${y}) scale(1.25)`}>
          <path d="M-4 -2 Q-7 10 0 18 Q7 10 4 -2" fill="none" stroke="#a86a1a" strokeWidth="0.5" />
          {Array.from({ length: 9 }, (_, i) => {
            const t = i / 8;
            const bx = -Math.cos(t * Math.PI) * 5;
            const yy = -2 + Math.sin(t * Math.PI) * 18;
            return <ellipse key={i} cx={bx} cy={yy} rx="2.4" ry="2" fill={i % 2 ? '#f0a838' : '#d9821e'} stroke="#9a5a10" strokeWidth="0.3" />;
          })}
        </g>
      );
  }
}
