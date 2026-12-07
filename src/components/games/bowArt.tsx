import { memo } from 'react';
import { FirTree } from './treelotArt';

/** Drawing for the jute bow game. */

/** Burlap texture, shading and metal for the scissors. */
export function BowDefs() {
  return (
    <defs>
      <pattern id="jute" width="5" height="5" patternUnits="userSpaceOnUse">
        <rect width="5" height="5" fill="#b98d52" />
        <rect x="0" y="0.3" width="2.3" height="2" rx="0.9" fill="#d6b073" />
        <rect x="2.6" y="0.3" width="2.3" height="2" rx="0.9" fill="#caa163" />
        <rect x="0.3" y="2.7" width="2" height="2.1" rx="0.9" fill="#c69c5e" />
        <rect x="2.8" y="2.7" width="2" height="2.1" rx="0.9" fill="#dcb87c" />
        <circle cx="2.45" cy="2.45" r="0.35" fill="#7d5a2c" />
      </pattern>
      <radialGradient id="jute-shade" cx="0.5" cy="0.42" r="0.6">
        <stop offset="0.45" stopColor="#3b2508" stopOpacity="0" />
        <stop offset="1" stopColor="#3b2508" stopOpacity="0.38" />
      </radialGradient>
      {/* Loops get darker where the ribbon is gathered at the knot */}
      <linearGradient id="jute-fold-l" x1="1" y1="0" x2="0" y2="0">
        <stop offset="0" stopColor="#3b2508" stopOpacity="0.45" />
        <stop offset="0.35" stopColor="#3b2508" stopOpacity="0.1" />
        <stop offset="0.8" stopColor="#fff2d0" stopOpacity="0.08" />
        <stop offset="1" stopColor="#3b2508" stopOpacity="0.22" />
      </linearGradient>
      <linearGradient id="jute-fold-r" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3b2508" stopOpacity="0.45" />
        <stop offset="0.35" stopColor="#3b2508" stopOpacity="0.1" />
        <stop offset="0.8" stopColor="#fff2d0" stopOpacity="0.08" />
        <stop offset="1" stopColor="#3b2508" stopOpacity="0.22" />
      </linearGradient>
      <linearGradient id="bow-steel" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8e959e" />
        <stop offset="0.5" stopColor="#f2f5f8" />
        <stop offset="1" stopColor="#a5acb5" />
      </linearGradient>
      <pattern id="bow-wood" width="320" height="34" patternUnits="userSpaceOnUse">
        <rect width="320" height="34" fill="#a8743f" />
        <rect y="33" width="320" height="1.2" fill="#6e4520" />
        <path d="M0 9 Q80 5 160 10 T320 8 M0 22 Q100 26 190 21 T320 24" fill="none" stroke="#94632f" strokeWidth="1" opacity="0.7" />
        <ellipse cx="70" cy="16" rx="7" ry="2.4" fill="none" stroke="#8a5a2a" strokeWidth="0.8" opacity="0.6" />
        <ellipse cx="250" cy="12" rx="5" ry="1.8" fill="none" stroke="#8a5a2a" strokeWidth="0.8" opacity="0.6" />
      </pattern>
      <radialGradient id="bow-lamp" cx="0.5" cy="0.45" r="0.7">
        <stop offset="0" stopColor="#fff1d0" stopOpacity="0.45" />
        <stop offset="1" stopColor="#3a210c" stopOpacity="0.45" />
      </radialGradient>
    </defs>
  );
}

/** The craft table: wooden planks, a spool of twine, a ball of jute, pine and cinnamon, a mug. */
export const CraftTable = memo(function CraftTable() {
  return (
    <g>
      <rect width="320" height="250" fill="url(#bow-wood)" />
      <rect width="320" height="250" fill="url(#bow-lamp)" />
      {/* Spool of twine, top left */}
      <g transform="translate(34 34)">
        <ellipse cx="2" cy="16" rx="20" ry="5" fill="rgba(0,0,0,0.2)" />
        <rect x="-16" y="-14" width="32" height="28" rx="3" fill="#8a6a3e" />
        {Array.from({ length: 9 }, (_, i) => (
          <line key={i} x1="-16" x2="16" y1={-12 + i * 3} y2={-11 + i * 3} stroke="#6e5530" strokeWidth="1.4" />
        ))}
        <rect x="-19" y="-17" width="38" height="5" rx="2" fill="#d8c3a0" />
        <rect x="-19" y="12" width="38" height="5" rx="2" fill="#d8c3a0" />
        <path d="M16 4 Q30 10 26 26 T44 36" fill="none" stroke="#6e5530" strokeWidth="1.4" />
      </g>
      {/* Pine sprig and cinnamon sticks, top right */}
      <g transform="translate(276 26) rotate(-24)">
        <line x1="-30" y1="0" x2="30" y2="0" stroke="#5a3a1e" strokeWidth="2" />
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i}>
            <line x1={-26 + i * 5} y1="0" x2={-22 + i * 5} y2="-9" stroke="#2f6b3f" strokeWidth="1.8" strokeLinecap="round" />
            <line x1={-26 + i * 5} y1="0" x2={-22 + i * 5} y2="9" stroke="#3a7a48" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ))}
        <circle cx="26" cy="-4" r="3" fill="#c0392b" />
        <circle cx="29" cy="1" r="3" fill="#d6453a" />
      </g>
      <g transform="translate(272 62) rotate(12)">
        <rect x="-22" y="-3.5" width="44" height="7" rx="3.5" fill="#8b4a22" />
        <rect x="-22" y="3.5" width="44" height="7" rx="3.5" fill="#7a3f1c" />
        <path d="M-12 -3.5 v14 M10 -3.5 v14" stroke="#c49a5c" strokeWidth="2.6" />
      </g>
      {/* A ball of burlap ribbon, bottom left */}
      <g transform="translate(36 214)">
        <ellipse cx="2" cy="20" rx="26" ry="6" fill="rgba(0,0,0,0.22)" />
        <circle r="22" fill="url(#jute)" />
        <circle r="22" fill="url(#jute-shade)" />
        <path d="M-20 -6 Q0 -16 20 -6 M-21 4 Q0 -6 21 4 M-16 14 Q0 6 16 14" fill="none" stroke="#8d6c3c" strokeWidth="1" opacity="0.7" />
        <path d="M18 10 Q40 18 52 8" fill="none" stroke="#b98d52" strokeWidth="9" strokeLinecap="round" opacity="0.9" />
      </g>
      {/* Mug of tea, bottom right */}
      <g transform="translate(286 214)">
        <ellipse cx="0" cy="20" rx="22" ry="5" fill="rgba(0,0,0,0.22)" />
        <rect x="-15" y="-8" width="30" height="28" rx="5" fill="#b3202a" />
        <path d="M15 -2 q11 0 11 9 t-11 9" fill="none" stroke="#b3202a" strokeWidth="4" />
        <ellipse cx="0" cy="-8" rx="14" ry="3.5" fill="#6b3a17" />
        <path d="M-8 2 h16 M-6 8 l3 -3 3 3 3 -3 3 3" stroke="#fff" strokeWidth="1.2" fill="none" opacity="0.85" />
        <g className="breakfast-steam">
          <path d="M-4 -14 q-4 -6 0 -12 t0 -12" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          <path d="M5 -15 q4 -6 0 -12" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
        </g>
      </g>
    </g>
  );
});

/** Shaded scissors, pivot at the origin, blades pointing up. */
export function Scissors() {
  return (
    <g>
      <path d="M-1.2 2 L-4.2 -44 Q-2.6 -48 -0.6 -46 L1.4 2 Z" fill="url(#bow-steel)" stroke="#6b7078" strokeWidth="0.6" />
      <path d="M1.2 2 L4.2 -44 Q2.6 -48 0.6 -46 L-1.4 2 Z" fill="url(#bow-steel)" stroke="#6b7078" strokeWidth="0.6" opacity="0.92" />
      <path d="M-1 2 L-4 10 M1 2 L4 10" stroke="#8e959e" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="-6.5" cy="16" rx="5.4" ry="6.4" fill="none" stroke="#c0392b" strokeWidth="3" />
      <ellipse cx="6.5" cy="16" rx="5.4" ry="6.4" fill="none" stroke="#a83024" strokeWidth="3" />
      <circle cx="0" cy="1" r="2" fill="#4a4f57" />
      <circle cx="-0.5" cy="0.5" r="0.7" fill="#d5dae0" />
    </g>
  );
}

/** The living room at night: wallpaper, a snowy window, a garland, and the tree under a warm light. */
export const LivingRoom = memo(function LivingRoom() {
  return (
    <g>
      <defs>
        <linearGradient id="bow-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a2a44" />
          <stop offset="1" stopColor="#24375a" />
        </linearGradient>
        <radialGradient id="bow-warm" cx="0.5" cy="0.55" r="0.55">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.2" />
          <stop offset="1" stopColor="#ffcf7a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="bow-bulb">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffd34d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="250" fill="url(#bow-wall)" />
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={i * 20 + 8} y="0" width="4" height="214" fill="#2c4068" opacity="0.5" />
      ))}
      {/* Window with snow falling outside and a moon */}
      <g transform="translate(18 30)">
        <rect width="62" height="82" rx="3" fill="#0b1430" />
        <circle cx="44" cy="18" r="8" fill="#fdf1cf" />
        {[[10, 12], [22, 30], [36, 46], [14, 58], [50, 64], [28, 72], [52, 36]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.3" fill="#fff" opacity="0.8" />
        ))}
        <path d="M0 70 Q31 62 62 70 V82 H0 Z" fill="#e9eef7" />
        <rect x="-4" y="-4" width="70" height="90" rx="4" fill="none" stroke="#f1e6d2" strokeWidth="5" />
        <path d="M31 -2 V84 M-2 41 H64" stroke="#f1e6d2" strokeWidth="3" />
        <rect x="-8" y="84" width="78" height="6" rx="2" fill="#f1e6d2" />
      </g>
      {/* Floor */}
      <rect y="214" width="320" height="36" fill="#5a3a22" />
      <path d="M0 214 H320" stroke="#3a2412" strokeWidth="2" />
      {Array.from({ length: 6 }, (_, i) => (
        <line key={i} x1={i * 64 + 20} y1="214" x2={i * 64 + 8} y2="250" stroke="#4a2e18" strokeWidth="1" />
      ))}
      <ellipse cx="160" cy="232" rx="120" ry="14" fill="#8a2a2a" opacity="0.85" />
      <ellipse cx="160" cy="232" rx="108" ry="10" fill="none" stroke="#d9b24c" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
      <circle cx="160" cy="160" r="110" fill="url(#bow-warm)" />
      {/* The tree, with lights and baubles */}
      <FirTree x={160} top={78} ground={232} half={86} tone="#2f6b3f" seed={1} tag={false} snow={false} />
      {[
        [138, 122], [178, 132], [150, 158], [196, 168], [124, 176], [170, 192], [214, 202], [104, 206], [146, 210], [186, 214],
      ].map(([x, y], i) => (
        <g key={i} className="market-bulb" style={{ animationDelay: `${i * 0.17}s` }}>
          <circle cx={x} cy={y} r="6" fill="url(#bow-bulb)" />
          <circle cx={x} cy={y} r="2" fill={['#ffd34d', '#ff6b6b', '#6bc4ff', '#9ff08f'][i % 4]} />
        </g>
      ))}
      {[
        [160, 110, '#c0392b'], [130, 148, '#d9b24c'], [190, 150, '#c0392b'], [114, 190, '#e8e8e8'], [160, 180, '#d9b24c'], [208, 186, '#e8e8e8'], [134, 218, '#c0392b'], [192, 220, '#d9b24c'],
      ].map(([x, y, c], i) => (
        <g key={`b${i}`}>
          <circle cx={x as number} cy={y as number} r="4.4" fill={c as string} />
          <circle cx={(x as number) - 1.4} cy={(y as number) - 1.4} r="1.3" fill="#fff" opacity="0.7" />
        </g>
      ))}
      {/* Presents */}
      <g>
        <rect x="88" y="214" width="26" height="20" fill="#c0392b" />
        <rect x="99" y="214" width="4" height="20" fill="#d9b24c" />
        <rect x="216" y="218" width="22" height="16" fill="#2e6e9e" />
        <rect x="225" y="218" width="4" height="16" fill="#f1e6d2" />
        <rect x="236" y="222" width="18" height="12" fill="#b98d52" />
        <path d="M236 228 H254 M245 222 V234" stroke="#6e5530" strokeWidth="1.4" />
      </g>
    </g>
  );
});
