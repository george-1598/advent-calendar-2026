import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { JIGSAW_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { useImageUrl } from './QuestImage';
import { usePhotoSize } from './photoSize';
import { playChime, playSnap } from '../../lib/sound';
import { rng } from '../../lib/random';

const W = 300; // the board is 300 wide; its height follows the photo

interface Piece {
  id: number;
  row: number;
  col: number;
  /** Where the piece's own spot is (top-left of its cell). */
  hx: number;
  hy: number;
  path: string;
}

/** The knob of a jigsaw tab, along an edge in its own frame: u along (0–1), v outward. */
const TAB: [number, number][][] = [
  [[0.4, 0], [0.43, 0.05], [0.38, 0.12]],
  [[0.32, 0.22], [0.45, 0.28], [0.5, 0.28]],
  [[0.55, 0.28], [0.68, 0.22], [0.62, 0.12]],
  [[0.57, 0.05], [0.6, 0], [0.66, 0]],
];

/** One edge from a to b; sign +1 bumps outward, -1 inward, 0 is a flat border edge. */
function edge(ax: number, ay: number, bx: number, by: number, sign: number): string {
  if (!sign) return ` L${bx.toFixed(2)} ${by.toFixed(2)}`;
  const dx = bx - ax;
  const dy = by - ay;
  // Outward normal for a clockwise outline (screen coordinates).
  const nx = dy;
  const ny = -dx;
  const p = (u: number, v: number) => `${(ax + dx * u + nx * v * sign).toFixed(2)} ${(ay + dy * u + ny * v * sign).toFixed(2)}`;
  return ` L${p(0.34, 0)}` + TAB.map((c) => ` C${p(...c[0])} ${p(...c[1])} ${p(...c[2])}`).join('') + ` L${p(1, 0)}`;
}

function cut(cols: number, rows: number, H: number): Piece[] {
  const r = rng(cols * 100 + rows);
  // +1: the knob of a shared edge points right/down, -1: left/up.
  const vert = Array.from({ length: rows }, () => Array.from({ length: cols - 1 }, () => (r() < 0.5 ? 1 : -1)));
  const horiz = Array.from({ length: rows - 1 }, () => Array.from({ length: cols }, () => (r() < 0.5 ? 1 : -1)));
  const cw = W / cols;
  const ch = H / rows;
  const pieces: Piece[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = col * cw;
      const y0 = row * ch;
      const x1 = x0 + cw;
      const y1 = y0 + ch;
      const top = row === 0 ? 0 : -horiz[row - 1][col];
      const right = col === cols - 1 ? 0 : vert[row][col];
      const bottom = row === rows - 1 ? 0 : horiz[row][col];
      const left = col === 0 ? 0 : -vert[row][col - 1];
      const path =
        `M${x0} ${y0}` + edge(x0, y0, x1, y0, top) + edge(x1, y0, x1, y1, right) + edge(x1, y1, x0, y1, bottom) + edge(x0, y1, x0, y0, left) + ' Z';
      pieces.push({ id: row * cols + col, row, col, hx: x0, hy: y0, path });
    }
  }
  return pieces;
}

/**
 * Jigsaw: the photo is cut into pieces scattered below the board. Drag them into
 * place (they snap when close); finish the picture to solve the day.
 */
export default function Jigsaw({ day, content, solved }: GameProps) {
  const cfg = content.jigsaw ?? {};
  const n = Math.max(2, Math.min(6, cfg.size ?? 3));
  const url = useImageUrl(content.image);
  const size = usePhotoSize(url);
  const H = size ? Math.round((W * size.h) / size.w) : 225;
  const pieces = useMemo(() => cut(n, n, H), [n, H]);
  const cw = W / n;
  const ch = H / n;
  const trayTop = H + 14;
  const trayH = Math.max(ch * 2.2, H * 0.7);

  const { error, run } = useGameSubmit(day);
  // Each piece's offset from its home spot; [0, 0] and locked = in place.
  const [offsets, setOffsets] = useState<Record<number, [number, number]>>({});
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [order, setOrder] = useState<number[]>([]);
  const [done, setDone] = useState(solved);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; px: number; py: number; ox: number; oy: number } | null>(null);

  // Scatter the pieces in the tray below the board.
  useEffect(() => {
    if (solved) {
      setLocked(new Set(pieces.map((p) => p.id)));
      setOffsets({});
      setOrder(pieces.map((p) => p.id));
      return;
    }
    const r = rng(Date.now() % 100000);
    const next: Record<number, [number, number]> = {};
    pieces.forEach((p) => {
      const tx = cw * 0.15 + r() * (W - cw * 1.3);
      const ty = trayTop + ch * 0.15 + r() * (trayH - ch * 1.3);
      next[p.id] = [tx - p.hx, ty - p.hy];
    });
    setOffsets(next);
    setLocked(new Set());
    setOrder(pieces.map((p) => p.id).sort(() => r() - 0.5));
    setDone(false);
  }, [pieces, solved, cw, ch, trayTop, trayH]);

  const toScene = (clientX: number, clientY: number) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const grab = (e: ReactPointerEvent, id: number) => {
    if (done || locked.has(id)) return;
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const p = toScene(e.clientX, e.clientY);
    const [ox, oy] = offsets[id] ?? [0, 0];
    drag.current = { id, px: p.x, py: p.y, ox, oy };
    setOrder((o) => [...o.filter((x) => x !== id), id]);
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = toScene(e.clientX, e.clientY);
    setOffsets((o) => ({ ...o, [d.id]: [d.ox + p.x - d.px, d.oy + p.y - d.py] }));
  };
  const drop = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const [ox, oy] = offsets[d.id] ?? [0, 0];
    // Close enough to its spot: snap in and lock.
    if (Math.hypot(ox, oy) < Math.min(cw, ch) * 0.28) {
      playSnap();
      setOffsets((o) => ({ ...o, [d.id]: [0, 0] }));
      const next = new Set(locked).add(d.id);
      setLocked(next);
      if (next.size === pieces.length && !done) {
        setDone(true);
        window.setTimeout(playChime, 250);
        void run(JIGSAW_DONE);
      }
    }
  };

  const guide = cfg.guide !== false;
  const placed = locked.size;
  return (
    <div className="game jigsaw">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">{done ? 'Picture complete! 🧩' : `Drag the pieces into the frame · ${placed}/${pieces.length}`}</p>
      {url && (
        <svg
          ref={svg}
          viewBox={`-6 -6 ${W + 12} ${done ? H + 12 : trayTop + trayH + 6}`}
          className="jigsaw-svg"
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
        >
          <defs>
            {pieces.map((p) => (
              <clipPath key={p.id} id={`jig-${day}-${p.id}`}>
                <path d={p.path} />
              </clipPath>
            ))}
          </defs>
          {/* The board, with a faint guide picture */}
          <rect x="0" y="0" width={W} height={H} className="jigsaw-board" />
          {guide && !done && <image href={url} x="0" y="0" width={W} height={H} opacity="0.16" preserveAspectRatio="none" />}
          {!done && <rect x="-6" y={trayTop - 4} width={W + 12} height={trayH + 10} rx="8" className="jigsaw-tray" />}
          {order.map((id) => {
            const p = pieces[id];
            if (!p) return null;
            const [ox, oy] = offsets[id] ?? [0, 0];
            const isLocked = locked.has(id);
            return (
              <g
                key={id}
                transform={`translate(${ox} ${oy})`}
                className={isLocked ? 'jigsaw-piece is-locked' : 'jigsaw-piece'}
                onPointerDown={(e) => grab(e, id)}
              >
                <g clipPath={`url(#jig-${day}-${id})`}>
                  <image href={url} x="0" y="0" width={W} height={H} preserveAspectRatio="none" />
                </g>
                {!done && <path d={p.path} className="jigsaw-edge" />}
              </g>
            );
          })}
          {done && <rect x="0" y="0" width={W} height={H} className="jigsaw-shine" />}
        </svg>
      )}
      {!url && <p className="game-help">Loading the picture…</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
