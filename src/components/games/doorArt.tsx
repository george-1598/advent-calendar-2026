import type { ReactNode } from 'react';

/**
 * Village doors (in the spirit of Viscri's painted doors), drawn as colourable regions
 * in a 100 × 130 box. Used by "Paint the door" and "Door memory".
 */

export const PALETTE = [
  { id: 'lime', name: 'Lime white', hex: '#f2eee3' },
  { id: 'sky', name: 'Pale blue', hex: '#b8cde6' },
  { id: 'blue', name: 'Viscri blue', hex: '#2f4f9a' },
  { id: 'green', name: 'Bottle green', hex: '#2f6a4c' },
  { id: 'red', name: 'Ox-blood red', hex: '#8b2e22' },
  { id: 'ochre', name: 'Ochre', hex: '#d6a13f' },
  { id: 'wood', name: 'Old wood', hex: '#8a5a33' },
  { id: 'stone', name: 'Stone grey', hex: '#a39e94' },
  { id: 'rose', name: 'Rose', hex: '#d79a93' },
] as const;
export type ColorId = (typeof PALETTE)[number]['id'];
export const colorHex = (id: string | undefined) => PALETTE.find((c) => c.id === id)?.hex;

export interface Region {
  id: string;
  label: string;
  /** One or more shapes that make up the region (all filled with its colour). */
  shapes: string[];
}

export interface DoorDesign {
  name: string;
  /** Painted from the back (wall) to the front (details). */
  regions: Region[];
  /** Colours of the photo this design is based on. */
  example: Record<string, ColorId>;
  /** Lines drawn on top that aren't painted (planks, glass, handle…). */
  lines: ReactNode;
  /** The door leaves (swing open in Door memory), as x ranges. */
  leaf: { x: number; y: number; w: number; h: number; arch?: boolean };
}

const arch = (x1: number, x2: number, top: number, bottom: number) => {
  const r = (x2 - x1) / 2;
  return `M${x1} ${bottom} V${top + r} A${r} ${r} 0 0 1 ${x2} ${top + r} V${bottom} Z`;
};

/** The arched blue double door with raised panels. */
const ARCHED: DoorDesign = {
  name: 'Arched double door',
  regions: [
    { id: 'wall', label: 'Wall', shapes: ['M0 0 H100 V112 H0 Z'] },
    { id: 'plinth', label: 'Plinth', shapes: ['M0 104 H20 V122 H0 Z', 'M80 104 H100 V122 H80 Z'] },
    { id: 'step', label: 'Step', shapes: ['M16 116 H84 L88 128 H12 Z'] },
    { id: 'frame', label: 'Arch', shapes: [arch(20, 80, 12, 116)] },
    { id: 'door', label: 'Door', shapes: [arch(26, 74, 18, 116)] },
    {
      id: 'detail',
      label: 'Panels',
      shapes: [
        'M30 52 h15 v20 h-15 Z', 'M55 52 h15 v20 h-15 Z',
        'M30 78 h15 v14 h-15 Z', 'M55 78 h15 v14 h-15 Z',
        'M30 97 h15 v15 h-15 Z', 'M55 97 h15 v15 h-15 Z',
      ],
    },
  ],
  example: { wall: 'lime', plinth: 'stone', step: 'stone', frame: 'lime', door: 'blue', detail: 'blue' },
  lines: (
    <>
      <path d="M26 45 H74" />
      <path d="M50 45 V116" />
      <path d="M29 44 A21 21 0 0 1 71 44 Z" className="door-glass" />
      <path d="M50 24 V44 M36 30 L50 44 L64 30" />
      <path d="M45 82 v6 M47 85 h-3" className="door-handle" />
      <path d="M16 116 H84" />
    </>
  ),
  leaf: { x: 26, y: 45, w: 48, h: 71 },
};

/** The herringbone plank door in a white arched niche. */
const HERRINGBONE: DoorDesign = {
  name: 'Herringbone door',
  regions: [
    { id: 'wall', label: 'Wall', shapes: ['M0 0 H100 V112 H0 Z'] },
    { id: 'plinth', label: 'Plinth', shapes: ['M0 106 H14 V122 H0 Z', 'M86 106 H100 V122 H86 Z'] },
    { id: 'step', label: 'Step', shapes: ['M20 118 H80 L83 128 H17 Z'] },
    { id: 'frame', label: 'Niche', shapes: [arch(14, 86, 10, 118)] },
    { id: 'detail', label: 'Door frame', shapes: ['M24 34 H76 V118 H24 Z'] },
    { id: 'door', label: 'Door', shapes: ['M28 38 H72 V118 H28 Z'] },
  ],
  example: { wall: 'ochre', plinth: 'stone', step: 'stone', frame: 'lime', detail: 'green', door: 'green' },
  lines: (
    <>
      <path d="M20 34 A30 22 0 0 1 80 34" />
      <path d="M50 38 V118" />
      {Array.from({ length: 9 }, (_, i) => {
        const y = 40 + i * 9;
        return <path key={i} d={`M28 ${y + 8} L50 ${y} M72 ${y + 8} L50 ${y}`} />;
      })}
      <path d="M28 78 H72" />
      <path d="M68 74 v6" className="door-handle" />
      <rect x="84" y="8" width="11" height="8" rx="1" className="door-number" />
    </>
  ),
  leaf: { x: 28, y: 38, w: 44, h: 80 },
};

/** The old wooden double barn door with little windows and iron straps. */
const BARN: DoorDesign = {
  name: 'Barn door',
  regions: [
    { id: 'wall', label: 'Wall', shapes: ['M0 0 H100 V114 H0 Z'] },
    { id: 'plinth', label: 'Plinth', shapes: ['M0 108 H8 V122 H0 Z', 'M92 108 H100 V122 H92 Z'] },
    { id: 'step', label: 'Ground', shapes: ['M0 122 H100 V130 H0 Z'] },
    { id: 'frame', label: 'Beam', shapes: ['M8 10 H92 V18 H8 Z', 'M8 18 H14 V122 H8 Z', 'M86 18 H92 V122 H86 Z'] },
    { id: 'door', label: 'Door', shapes: ['M14 18 H86 V122 H14 Z'] },
    { id: 'detail', label: 'Iron straps', shapes: ['M14 50 H86 V54 H14 Z', 'M14 92 H86 V96 H14 Z'] },
  ],
  example: { wall: 'ochre', plinth: 'stone', step: 'stone', frame: 'wood', door: 'wood', detail: 'stone' },
  lines: (
    <>
      <path d="M50 18 V122" />
      {[20, 26, 32, 38, 44, 56, 62, 68, 74, 80].map((x) => (
        <path key={x} d={`M${x} 18 V122`} className="door-plank" />
      ))}
      <rect x="22" y="24" width="18" height="14" className="door-glass" />
      <rect x="60" y="24" width="18" height="14" className="door-glass" />
      <rect x="28" y="60" width="16" height="12" className="door-sign" />
    </>
  ),
  leaf: { x: 14, y: 18, w: 72, h: 104 },
};

export const DOORS: DoorDesign[] = [ARCHED, HERRINGBONE, BARN];

/** A soft crayon look for the doors (drawn larger than the postcard stamps). Render once per SVG. */
export function DoorDefs({ id }: { id: string }) {
  return (
    <defs>
      <filter id={`${id}-door-crayon`} x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="4" result="wobble" />
        <feDisplacementMap in="SourceGraphic" in2="wobble" scale="0.9" xChannelSelector="R" yChannelSelector="G" result="shaky" />
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="9" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.75" result="holes" />
        <feComposite in="shaky" in2="holes" operator="in" />
      </filter>
    </defs>
  );
}

/** Draw a door with the given colours (uncoloured regions are blank paper). */
export function DoorDrawing({
  design,
  colors,
  onRegion,
  selected,
  filter,
}: {
  design: DoorDesign;
  colors: Record<string, string | undefined>;
  onRegion?: (id: string) => void;
  selected?: string | null;
  filter?: string;
}) {
  return (
    <g className="door-drawing">
      <g className="door-fills">
        {design.regions.map((r) => (
          <g
            key={r.id}
            className={['door-region', onRegion ? 'is-paintable' : '', selected === r.id ? 'is-selected' : ''].join(' ')}
            onClick={onRegion ? (e) => (e.stopPropagation(), onRegion(r.id)) : undefined}
          >
            {r.shapes.map((d, i) => (
              <path key={i} d={d} fill={colorHex(colors[r.id]) ?? '#fffdf8'} />
            ))}
          </g>
        ))}
      </g>
      <g className="door-lines" filter={filter} pointerEvents="none">
        {design.regions.map((r) => r.shapes.map((d, i) => <path key={`${r.id}${i}`} d={d} />))}
        {design.lines}
      </g>
    </g>
  );
}

/** Region ids of a design, in a fixed order (used to write and check answers). */
export const regionIds = (design: DoorDesign) => design.regions.map((r) => r.id).sort();

/** "detail blue door blue frame lime …": a door's colours as an answer. */
export const encodeColors = (design: DoorDesign, colors: Record<string, string | undefined>) =>
  regionIds(design).map((id) => `${id} ${colors[id] ?? 'none'}`).join(' ');
