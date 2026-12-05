import { useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { SPOTDIFF_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { useImageUrl } from './QuestImage';
import { usePhotoSize } from './photoSize';
import { playChime, playClick } from '../../lib/sound';

export type DiffEffect = 'color' | 'gone' | 'goneLeft' | 'goneRight' | 'goneUp' | 'goneDown' | 'flip' | 'bigger';
export interface DiffSpot {
  /** Centre, as a share of the photo's width and height (0–1). */
  x: number;
  y: number;
  /** Radius, as a share of the photo's width. */
  r: number;
  effect: DiffEffect;
}
export const DIFF_EFFECTS: { id: DiffEffect; label: string }[] = [
  { id: 'color', label: 'Different colour' },
  { id: 'gone', label: 'Disappears' },
  { id: 'goneLeft', label: 'Disappears (cover from the left)' },
  { id: 'goneRight', label: 'Disappears (cover from the right)' },
  { id: 'goneUp', label: 'Disappears (cover from above)' },
  { id: 'goneDown', label: 'Disappears (cover from below)' },
  { id: 'flip', label: 'Mirrored' },
  { id: 'bigger', label: 'Bigger' },
];

const VW = 1000; // the photo is drawn 1000 wide; height follows its shape

/** The photo, either as it is or with every spot changed. */
export function DiffPhoto({
  url,
  ratio,
  spots,
  altered,
  children,
  onTap,
  className,
}: {
  url: string;
  /** height / width */
  ratio: number;
  spots: DiffSpot[];
  altered: boolean;
  children?: React.ReactNode;
  onTap?: (x: number, y: number) => void;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const VH = VW * ratio;
  const svg = useRef<SVGSVGElement>(null);
  const tap = (e: ReactMouseEvent) => {
    if (!onTap || !svg.current) return;
    const m = svg.current.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    onTap(p.x / VW, p.y / VH);
  };
  const img = (extra?: { x?: number; y?: number }) => <image href={url} x={extra?.x ?? 0} y={extra?.y ?? 0} width={VW} height={VH} preserveAspectRatio="none" />;
  return (
    <svg ref={svg} viewBox={`0 0 ${VW} ${VH}`} className={className} onClick={tap}>
      <defs>
        <radialGradient id={`${uid}-soft`}>
          <stop offset="0.6" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <filter id={`${uid}-hue`}>
          <feColorMatrix type="hueRotate" values="160" />
          <feColorMatrix type="saturate" values="1.5" />
        </filter>
        {altered &&
          spots.map((s, i) => (
            <mask key={i} id={`${uid}-m${i}`}>
              <circle cx={s.x * VW} cy={s.y * VH} r={s.r * VW} fill={`url(#${uid}-soft)`} />
            </mask>
          ))}
      </defs>
      {img()}
      {altered &&
        spots.map((s, i) => {
          const cx = s.x * VW;
          const cy = s.y * VH;
          const r = s.r * VW;
          let inner;
          if (s.effect === 'color') inner = <g filter={`url(#${uid}-hue)`}>{img()}</g>;
          else if (s.effect === 'flip') inner = <g transform={`translate(${cx} 0) scale(-1 1) translate(${-cx} 0)`}>{img()}</g>;
          else if (s.effect === 'bigger') inner = <g transform={`translate(${cx} ${cy}) scale(1.4) translate(${-cx} ${-cy})`}>{img()}</g>;
          else {
            // "Gone": cover it with a patch of the photo from beside it (by default, toward the middle).
            const d = r * 2.3;
            const [sx, sy] =
              s.effect === 'goneLeft' ? [-d, 0] : s.effect === 'goneRight' ? [d, 0] : s.effect === 'goneUp' ? [0, -d] : s.effect === 'goneDown' ? [0, d] : [cx < VW / 2 ? d : -d, 0];
            inner = img({ x: -sx, y: -sy });
          }
          return (
            <g key={i} mask={`url(#${uid}-m${i})`}>
              {inner}
            </g>
          );
        })}
      {children}
    </svg>
  );
}

/**
 * Spot the difference: the same photo twice, but the second has a few changes.
 * Tap every difference (on either photo) to solve the day.
 */
export default function SpotDiff({ day, content, solved }: GameProps) {
  const spots = content.spots ?? [];
  const url = useImageUrl(content.image);
  const size = usePhotoSize(url);
  const ratio = size ? size.h / size.w : 0.75;
  const { error, run } = useGameSubmit(day);
  const [found, setFoundState] = useState<Set<number>>(() => new Set(solved ? spots.map((_, i) => i) : []));
  // Kept in a ref too, so two quick taps never miss each other.
  const foundRef = useRef(found);
  const setFound = (next: Set<number>) => {
    foundRef.current = next;
    setFoundState(next);
  };
  const [misses, setMisses] = useState<{ x: number; y: number; at: number }[]>([]);
  const [coolUntil, setCoolUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const done = solved || (spots.length > 0 && found.size === spots.length);

  // Clear old miss marks, and count down a cool-off.
  useEffect(() => {
    if (!misses.length && coolUntil < Date.now()) return;
    const id = window.setInterval(() => {
      setNow(Date.now());
      setMisses((m) => m.filter((x) => Date.now() - x.at < 900));
    }, 200);
    return () => window.clearInterval(id);
  }, [misses.length, coolUntil]);

  const tap = (x: number, y: number) => {
    if (done || Date.now() < coolUntil) return;
    const current = foundRef.current;
    const hit = spots.findIndex((s, i) => !current.has(i) && Math.hypot(x - s.x, (y - s.y) * ratio) <= s.r * 1.3);
    if (hit >= 0) {
      playClick();
      const next = new Set(current).add(hit);
      setFound(next);
      if (next.size === spots.length) {
        window.setTimeout(playChime, 200);
        void run(SPOTDIFF_DONE);
      }
      return;
    }
    if (spots.some((s) => Math.hypot(x - s.x, (y - s.y) * ratio) <= s.r * 1.3)) return; // already found
    const t = Date.now();
    const recent = [...misses.filter((m) => t - m.at < 5000), { x, y, at: t }];
    setMisses(recent);
    // Three wild guesses in a row: a short pause, so tapping everywhere doesn't work.
    if (recent.length >= 3) setCoolUntil(t + 3000);
  };

  const marks = (
    <>
      {spots.map((s, i) =>
        found.has(i) ? (
          <circle key={i} cx={s.x * VW} cy={s.y * VW * ratio} r={s.r * VW * 1.15} className="spot-found" />
        ) : null,
      )}
      {misses.map((m) => (
        <g key={m.at} transform={`translate(${m.x * VW} ${m.y * VW * ratio})`} className="spot-miss">
          <path d="M-18 -18 L18 18 M18 -18 L-18 18" />
        </g>
      ))}
    </>
  );
  const cooling = coolUntil > now;

  return (
    <div className="game spotdiff">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {done
          ? 'You found them all! 🔍'
          : cooling
            ? `Too many wild guesses. Wait ${Math.ceil((coolUntil - now) / 1000)}s…`
            : `Find the ${spots.length} differences · ${found.size}/${spots.length}`}
      </p>
      {url && size ? (
        <div className={cooling ? 'spotdiff-pair is-cooling' : 'spotdiff-pair'}>
          <DiffPhoto url={url} ratio={ratio} spots={spots} altered={false} onTap={tap} className="spotdiff-photo">
            {marks}
          </DiffPhoto>
          <DiffPhoto url={url} ratio={ratio} spots={spots} altered onTap={tap} className="spotdiff-photo">
            {marks}
          </DiffPhoto>
        </div>
      ) : (
        <p className="game-help">Loading the photos…</p>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
