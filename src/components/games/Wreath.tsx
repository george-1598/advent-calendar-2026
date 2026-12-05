import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { WREATH_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap } from '../../lib/sound';
import { between, pick, rng } from '../../lib/random';

type Kind = 'bow' | 'cone' | 'orange' | 'mistletoe';
const KINDS: { id: Kind; name: string; plural: string }[] = [
  { id: 'bow', name: 'Red bow', plural: 'bows' },
  { id: 'cone', name: 'Pine cone', plural: 'pine cones' },
  { id: 'orange', name: 'Orange slice', plural: 'orange slices' },
  { id: 'mistletoe', name: 'Mistletoe', plural: 'sprigs of mistletoe' },
];
const DEFAULTS: Record<Kind, number> = { bow: 5, cone: 3, orange: 2, mistletoe: 3 };

// The scene is a 300 × 300 box; decorations stick anywhere on the ring of greenery.
const CX = 150;
const CY = 158;
const R_IN = 70;
const R_OUT = 128;
const onRing = (x: number, y: number) => {
  const d = Math.hypot(x - CX, y - CY);
  return d >= R_IN && d <= R_OUT;
};

interface Placed {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  rot: number;
}
interface Drag {
  kind: Kind;
  /** Moving a decoration that's already on the wreath. */
  id?: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
}

/**
 * Decorate the wreath: drag red bows, pine cones, orange slices and mistletoe onto a
 * bare wreath hanging on old planks. Once it's complete, the wooden sign in the middle
 * shows the message.
 */
export default function Wreath({ day, content, solved }: GameProps) {
  const cfg = content.wreath ?? {};
  const needed: Record<Kind, number> = {
    bow: cfg.bows ?? DEFAULTS.bow,
    cone: cfg.cones ?? DEFAULTS.cone,
    orange: cfg.oranges ?? DEFAULTS.orange,
    mistletoe: cfg.mistletoe ?? DEFAULTS.mistletoe,
  };
  const total = KINDS.reduce((n, k) => n + needed[k.id], 0);
  const message = cfg.message?.trim() ?? '';

  const { error, run } = useGameSubmit(day);
  const [placed, setPlaced] = useState<Placed[]>(() => (solved ? solvedLayout(needed) : []));
  const [selected, setSelected] = useState<Kind | null>(null);
  const [drag, setDragState] = useState<Drag | null>(null);
  // Kept in a ref too, so the page-wide pointer listeners always see the latest drag.
  const dragRef = useRef<Drag | null>(null);
  const setDrag = (d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  };
  const [done, setDone] = useState(solved);
  const svg = useRef<SVGSVGElement>(null);
  const nextId = useRef(1000);

  const left = (k: Kind) => needed[k] - placed.filter((p) => p.kind === k).length;

  /** Screen point → scene coordinates. */
  const toScene = (clientX: number, clientY: number) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: -1, y: -1 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const place = (kind: Kind, x: number, y: number, id?: number) => {
    if (!onRing(x, y)) {
      // Dropped off the wreath: a moved decoration goes back in the basket.
      if (id !== undefined) setPlaced((ps) => ps.filter((p) => p.id !== id));
      return;
    }
    playSnap();
    if (id !== undefined) {
      setPlaced((ps) => ps.map((p) => (p.id === id ? { ...p, x, y } : p)));
      return;
    }
    const rot = kind === 'bow' ? between(Math.random, -15, 15) : between(Math.random, -60, 60);
    const newId = nextId.current++;
    setPlaced((ps) => (ps.filter((p) => p.kind === kind).length >= needed[kind] ? ps : [...ps, { id: newId, kind, x, y, rot }]));
  };

  // Finished: every decoration is on the wreath.
  useEffect(() => {
    if (done || placed.length < total) return;
    setDone(true);
    setSelected(null);
    playChime();
    void run(WREATH_DONE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed.length]);

  // While dragging, follow the pointer anywhere on the page.
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (d) setDrag({ ...d, x: e.clientX, y: e.clientY, moved: d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6 });
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      setDrag(null);
      if (!d) return;
      if (d.moved) {
        const p = toScene(e.clientX, e.clientY);
        place(d.kind, p.x, p.y, d.id);
      } else if (d.id === undefined) {
        // A tap on the basket picks the decoration; then tap the wreath to place it.
        playClick();
        setSelected((s) => (s === d.kind ? null : d.kind));
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag !== null]);

  const grab = (e: ReactPointerEvent, kind: Kind, id?: number) => {
    if (done || (id === undefined && left(kind) <= 0)) return;
    e.preventDefault();
    setDrag({ kind, id, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, moved: false });
  };

  const tapScene = (e: React.MouseEvent) => {
    if (!selected || done) return;
    const p = toScene(e.clientX, e.clientY);
    if (onRing(p.x, p.y)) {
      place(selected, p.x, p.y);
      if (left(selected) <= 1) setSelected(null);
    }
  };

  const dragging = drag?.moved ? drag : null;
  return (
    <div className="game wreath">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {done
          ? 'What a beautiful wreath! 🎄'
          : selected
            ? `Tap the wreath to add the ${KINDS.find((k) => k.id === selected)!.name.toLowerCase()}`
            : `Drag the decorations onto the wreath · ${placed.length}/${total}`}
      </p>

      <svg
        ref={svg}
        viewBox="0 0 300 300"
        className={['wreath-svg', done ? 'is-done' : '', selected ? 'is-aiming' : ''].join(' ')}
        onClick={tapScene}
        role="img"
        aria-label={`Wreath with ${placed.length} of ${total} decorations`}
      >
        <Scene />
        <Sign text={done ? message : ''} />
        {placed.map((p) => (
          <g
            key={p.id}
            transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`}
            className={drag?.id === p.id && drag.moved ? 'wreath-item is-lifted' : 'wreath-item'}
            onPointerDown={(e) => grab(e, p.kind, p.id)}
          >
            <Decoration kind={p.kind} />
          </g>
        ))}
        {done && <Sparkles />}
      </svg>

      {!done && (
        <div className="wreath-basket" aria-label="Decorations">
          {KINDS.filter((k) => needed[k.id] > 0).map((k) => (
            <button
              key={k.id}
              type="button"
              className={selected === k.id ? 'wreath-pick is-on' : 'wreath-pick'}
              disabled={left(k.id) <= 0}
              onPointerDown={(e) => grab(e, k.id)}
              aria-label={`${k.name}: ${left(k.id)} left`}
            >
              <svg viewBox="-20 -20 40 40" aria-hidden="true">
                <Decoration kind={k.id} />
              </svg>
              <small>{left(k.id)}</small>
            </button>
          ))}
        </div>
      )}

      {dragging && (
        <svg className="wreath-ghost" viewBox="-20 -20 40 40" style={{ left: dragging.x, top: dragging.y }} aria-hidden="true">
          <Decoration kind={dragging.kind} />
        </svg>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** Old planks, the nail and ribbon, and the bare wreath (generated once, the same every time). */
function Scene() {
  const art = useMemo(() => {
    const r = rng(1225);
    const greens = ['#24452c', '#2f5a3a', '#3d6e46', '#4f7d4c', '#1d3a25'];
    const needles: { x1: number; y1: number; x2: number; y2: number; c: string; w: number }[] = [];
    for (let i = 0; i < 520; i++) {
      const a = r() * Math.PI * 2;
      const d = between(r, R_IN + 6, R_OUT - 8);
      const x = CX + Math.cos(a) * d;
      const y = CY + Math.sin(a) * d;
      // Needles point roughly along the ring, like a bound pine wreath.
      const dir = a + Math.PI / 2 + between(r, -0.9, 0.9);
      const len = between(r, 8, 17);
      needles.push({ x1: x, y1: y, x2: x + Math.cos(dir) * len, y2: y + Math.sin(dir) * len, c: pick(r, greens), w: between(r, 1.1, 2.2) });
    }
    const planks = Array.from({ length: 6 }, (_, i) => ({ x: i * 50, tone: pick(r, ['#c9a77c', '#bf9b6e', '#d2b58c', '#b8946a']) }));
    return { needles, planks };
  }, []);
  return (
    <g pointerEvents="none">
      <defs>
        <pattern id="wreath-grain" width="50" height="60" patternUnits="userSpaceOnUse">
          <path d="M6 0 Q10 30 5 60 M18 0 Q14 22 20 60 M31 0 Q36 35 29 60 M42 0 Q39 25 44 60" fill="none" stroke="rgba(90,60,30,0.22)" strokeWidth="0.8" />
          <ellipse cx="30" cy="38" rx="2.5" ry="5" fill="none" stroke="rgba(90,60,30,0.3)" strokeWidth="0.8" />
        </pattern>
      </defs>
      {art.planks.map((p) => (
        <g key={p.x}>
          <rect x={p.x} y="0" width="50" height="300" fill={p.tone} />
          <rect x={p.x} y="0" width="50" height="300" fill="url(#wreath-grain)" />
          <rect x={p.x} y="0" width="1.6" height="300" fill="rgba(70,45,20,0.45)" />
        </g>
      ))}
      <circle cx="150" cy="14" r="3" fill="#5b5550" />
      <path d="M150 14 L136 40 M150 14 L164 40" stroke="#9c1f1a" strokeWidth="3" strokeLinecap="round" />
      <circle cx={CX} cy={CY} r={(R_IN + R_OUT) / 2} fill="none" stroke="#1f3b26" strokeWidth={R_OUT - R_IN - 18} opacity="0.9" />
      {art.needles.map((n, i) => (
        <line key={i} x1={n.x1} y1={n.y1} x2={n.x2} y2={n.y2} stroke={n.c} strokeWidth={n.w} strokeLinecap="round" />
      ))}
    </g>
  );
}

/** The wooden sign in the middle; the message appears burnt into it when the wreath is done. */
function Sign({ text }: { text: string }) {
  const lines = wrap(text, 14).slice(0, 3);
  return (
    <g pointerEvents="none">
      <rect x="108" y="128" width="84" height="60" rx="2" fill="#dcc29a" />
      <rect x="108" y="128" width="84" height="60" rx="2" fill="url(#wreath-grain)" />
      <rect x="108" y="128" width="84" height="60" rx="2" fill="none" stroke="rgba(90,60,30,0.45)" strokeWidth="1" />
      {[[112, 132], [188, 132], [112, 184], [188, 184]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="#6b5a48" />
      ))}
      {lines.map((l, i) => (
        <text key={i} x="150" y={160 - (lines.length - 1) * 8 + i * 16} textAnchor="middle" className="wreath-sign-text" style={{ animationDelay: `${0.3 + i * 0.25}s` }}>
          {l}
        </text>
      ))}
    </g>
  );
}

/** The four decorations, drawn around (0, 0), about 34 across. */
function Decoration({ kind }: { kind: Kind }) {
  switch (kind) {
    case 'bow':
      return (
        <g>
          <path d="M-2 2 L-9 17 L-5 15 L-3 19 Z M2 2 L9 17 L5 15 L3 19 Z" fill="#9c1f1a" />
          <path d="M0 0 C-8 -12 -19 -8 -16 1 C-14 7 -6 4 0 0 Z" fill="#c42a22" stroke="#8a1a15" strokeWidth="1" />
          <path d="M0 0 C8 -12 19 -8 16 1 C14 7 6 4 0 0 Z" fill="#c42a22" stroke="#8a1a15" strokeWidth="1" />
          <path d="M-12 -3 Q-8 -5 -4 -1 M12 -3 Q8 -5 4 -1" stroke="#e2574d" strokeWidth="1" fill="none" />
          <ellipse cx="0" cy="0.5" rx="3.6" ry="4" fill="#a3201a" stroke="#7a1612" strokeWidth="0.8" />
        </g>
      );
    case 'cone':
      return (
        <g>
          <ellipse cx="0" cy="0" rx="8" ry="12" fill="#6e4122" />
          {[-8, -3, 2, 7].map((y) => (
            <path key={y} d={`M-7 ${y} Q-3.5 ${y + 4} 0 ${y} Q3.5 ${y + 4} 7 ${y}`} fill="none" stroke="#a8713f" strokeWidth="1.3" />
          ))}
          <path d="M0 -12 v-4" stroke="#5a3a1e" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );
    case 'orange':
      return (
        <g>
          <circle r="11" fill="#c8661c" />
          <circle r="9" fill="#f0a447" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return <line key={i} x1="0" y1="0" x2={Math.cos(a) * 8.5} y2={Math.sin(a) * 8.5} stroke="#fbe0b0" strokeWidth="0.9" />;
          })}
          <circle r="1.6" fill="#fbe0b0" />
        </g>
      );
    case 'mistletoe':
      return (
        <g>
          <path d="M0 6 Q-2 -2 -9 -9 M0 6 Q2 -2 9 -9" stroke="#6f7f3f" strokeWidth="1.4" fill="none" />
          <path d="M-9 -9 C-16 -8 -16 1 -10 2 C-6 1 -6 -6 -9 -9 Z" fill="#8ea25c" />
          <path d="M9 -9 C16 -8 16 1 10 2 C6 1 6 -6 9 -9 Z" fill="#8ea25c" />
          <path d="M-3 -4 C-8 -14 0 -18 2 -12 C3 -8 0 -5 -3 -4 Z" fill="#7d9350" />
          {[[-2, 5], [2.5, 6], [0, 1.8]].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="2.4" fill="#f6f3e8" stroke="#cfc8b4" strokeWidth="0.6" />
          ))}
        </g>
      );
  }
}

function Sparkles() {
  const stars = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: 14 }, () => {
      const a = r() * Math.PI * 2;
      const d = between(r, R_IN, R_OUT + 10);
      return { x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d, delay: r() * 0.9, s: between(r, 0.6, 1.2) };
    });
  }, []);
  return (
    <g pointerEvents="none">
      {stars.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y}) scale(${s.s})`}>
          <path d="M0 -6 L1.4 -1.4 L6 0 L1.4 1.4 L0 6 L-1.4 1.4 L-6 0 L-1.4 -1.4 Z" className="wreath-sparkle" style={{ animationDelay: `${s.delay}s` }} />
        </g>
      ))}
    </g>
  );
}

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + word).length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/** A tidy finished wreath to show on a day that's already solved. */
function solvedLayout(needed: Record<Kind, number>): Placed[] {
  const all: Kind[] = [];
  KINDS.forEach((k) => {
    for (let i = 0; i < needed[k.id]; i++) all.push(k.id);
  });
  // Spread them evenly round the ring, taking turns between the kinds.
  const queues = KINDS.map((k) => all.filter((x) => x === k.id));
  const order: Kind[] = [];
  while (queues.some((q) => q.length)) queues.forEach((q) => q.length && order.push(q.shift()!));
  const d = (R_IN + R_OUT) / 2;
  return order.map((kind, i) => {
    const a = (i / order.length) * Math.PI * 2 - Math.PI / 2;
    return { id: i, kind, x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d, rot: kind === 'bow' ? 0 : (i * 37) % 90 - 45 };
  });
}
