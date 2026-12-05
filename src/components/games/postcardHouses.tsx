/**
 * Line drawings for the postcard stamps, in the style of the Saxon houses of Viscri
 * (scalloped roof tiles, the oval gable ornament, arched wooden gates, the fortified
 * church). Each is drawn in a 100 × 100 box and rendered with a crayon filter.
 */

/** Shared <defs>: scalloped roof tiles and the crayon look. Render once per SVG. */
export function HouseDefs({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-tiles`} width="6" height="8" patternUnits="userSpaceOnUse">
        <path d="M0 4 Q3 0.5 6 4 M-3 8 Q0 4.5 3 8 M3 8 Q6 4.5 9 8" fill="none" stroke="currentColor" strokeWidth="0.7" />
      </pattern>
      {/* Wobbly, slightly broken strokes, like a crayon or a worn rubber stamp. */}
      <filter id={`${id}-crayon`} x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="wobble" />
        <feDisplacementMap in="SourceGraphic" in2="wobble" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="shaky" />
        <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed="8" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2.1" result="holes" />
        <feComposite in="shaky" in2="holes" operator="in" />
      </filter>
    </defs>
  );
}

const Quatrefoil = ({ x, y, r = 1.3 }: { x: number; y: number; r?: number }) => (
  <g>
    <circle cx={x - r} cy={y} r={r} />
    <circle cx={x + r} cy={y} r={r} />
    <circle cx={x} cy={y - r} r={r} />
    <circle cx={x} cy={y + r} r={r} />
  </g>
);

const Anchor = ({ x, y }: { x: number; y: number }) => <path d={`M${x - 2} ${y - 2.5} Q${x} ${y} ${x + 2} ${y - 2.5} M${x - 2} ${y + 2.5} Q${x} ${y} ${x + 2} ${y + 2.5}`} />;

const Window = ({ x, y, w = 14, h = 14 }: { x: number; y: number; w?: number; h?: number }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} />
    <rect x={x + 1.6} y={y + 1.6} width={w - 3.2} height={h - 3.2} />
    <path d={`M${x + w / 2} ${y + 1.6} V${y + h - 1.6} M${x + 1.6} ${y + h * 0.45} H${x + w - 1.6}`} />
  </g>
);

const Quoins = ({ x, top, bottom, side }: { x: number; top: number; bottom: number; side: 1 | -1 }) => (
  <g>
    {Array.from({ length: Math.floor((bottom - top) / 5) }, (_, i) => (
      <rect key={i} x={side === 1 ? x : x - 3.5} y={top + i * 5 + 0.8} width="3.5" height="3.4" rx="0.8" />
    ))}
  </g>
);

/** The gable house: tall tiled gable with the oval "O" ornament. */
function GableHouse({ id }: { id: string }) {
  return (
    <g>
      <polygon points="50,7 88,47 12,47" fill={`url(#${id}-tiles)`} />
      <polygon points="50,7 88,47 12,47" fill="none" />
      <polygon points="31,29 69,29 77,41 23,41" fill="var(--paper, #fff)" />
      <ellipse cx="50" cy="35" rx="2.6" ry="4" />
      <path d="M45 39.5 Q50 37 55 39.5" />
      <Quatrefoil x={38.5} y={35} />
      <Quatrefoil x={61.5} y={35} />
      <rect x="10" y="47" width="80" height="5" fill={`url(#${id}-tiles)`} />
      <rect x="10" y="47" width="80" height="5" fill="none" />
      <rect x="14" y="52" width="72" height="39" fill="var(--paper, #fff)" />
      <Quoins x={14} top={53} bottom={90} side={1} />
      <Quoins x={86} top={53} bottom={90} side={-1} />
      <Window x={30} y={61} />
      <Window x={56} y={61} />
      <Anchor x={23} y={58} />
      <Anchor x={77} y={58} />
      <Anchor x={23} y={84} />
      <Anchor x={77} y={84} />
      <path d="M5 91 H95" />
    </g>
  );
}

/** The long house with the arched wooden gate. */
function GateHouse({ id }: { id: string }) {
  const planks = Array.from({ length: 8 }, (_, i) => 46 + i * 4);
  return (
    <g>
      <polygon points="4,44 96,44 89,29 11,29" fill={`url(#${id}-tiles)`} />
      <polygon points="4,44 96,44 89,29 11,29" fill="none" />
      <path d="M7 47 H93" />
      <rect x="8" y="44" width="84" height="47" fill="var(--paper, #fff)" />
      <path d="M42 91 V67 Q61 49 80 67 V91 Z" fill="var(--paper, #fff)" />
      {planks.map((x) => (
        <path key={x} d={`M${x} 91 V${67 - Math.max(0, 9 - Math.abs(x - 61) * 0.55)}`} />
      ))}
      <rect x="15" y="62" width="14" height="29" />
      <rect x="17.5" y="64.5" width="9" height="9" />
      <path d="M22 64.5 V73.5 M17.5 69 H26.5 M26 79 h0.5" />
      <Anchor x={35} y={54} />
      <Anchor x={87} y={54} />
      <path d="M3 91 H97" />
    </g>
  );
}

/** The clipped-gable house with three windows. */
function ClippedHouse({ id }: { id: string }) {
  return (
    <g>
      <polygon points="6,52 94,52 81,23 65,12 35,12 19,23" fill={`url(#${id}-tiles)`} />
      <polygon points="6,52 94,52 81,23 65,12 35,12 19,23" fill="none" />
      <polygon points="27,25 73,25 81,45 19,45" fill="var(--paper, #fff)" />
      <ellipse cx="50" cy="35" rx="2.6" ry="4" />
      <path d="M44 41 Q47 38 50 40.5 Q53 38 56 41" />
      <path d="M36 32 v6 M33 35 h6 M64 32 v6 M61 35 h6" />
      <rect x="10" y="52" width="80" height="39" fill="var(--paper, #fff)" />
      <Window x={17} y={60} w={13} h={15} />
      <Window x={43.5} y={60} w={13} h={15} />
      <Window x={70} y={60} w={13} h={15} />
      <path d="M15 60 v15 M32 60 v15 M68 60 v15 M85 60 v15" />
      <Anchor x={37} y={83} />
      <Anchor x={63} y={83} />
      <path d="M6 91 H94" />
    </g>
  );
}

/** The fortified church tower with its walls. */
function ChurchTower({ id }: { id: string }) {
  return (
    <g>
      <polygon points="31,31 69,31 50,5" fill={`url(#${id}-tiles)`} />
      <polygon points="31,31 69,31 50,5" fill="none" />
      <path d="M50 5 V1.5 M48 3 H52" />
      <rect x="34" y="31" width="32" height="60" fill="var(--paper, #fff)" />
      <circle cx="50" cy="42" r="5" />
      <path d="M50 42 V38.6 M50 42 L52.6 43.4" />
      <path d="M45 61 V55 Q47 52 49 55 V61 Z M51 61 V55 Q53 52 55 55 V61 Z" />
      <path d="M42 91 V80 Q50 71 58 80 V91" />
      <polygon points="4,64 34,58 34,64" fill={`url(#${id}-tiles)`} />
      <polygon points="96,64 66,58 66,64" fill={`url(#${id}-tiles)`} />
      <path d="M4 64 L34 58 M96 64 L66 58" />
      <rect x="6" y="64" width="28" height="27" fill="var(--paper, #fff)" />
      <rect x="66" y="64" width="28" height="27" fill="var(--paper, #fff)" />
      <path d="M13 72 v5 M20 72 v5 M27 72 v5 M73 72 v5 M80 72 v5 M87 72 v5" />
      <path d="M2 91 H98" />
    </g>
  );
}

export const HOUSES = [GableHouse, GateHouse, ClippedHouse, ChurchTower];
