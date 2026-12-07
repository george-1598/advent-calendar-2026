import { useEffect, useRef, useState } from 'react';
import { TREELOT_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap } from '../../lib/sound';
import { FirTree, Hut, LotBackdrop, Seller } from './treelotArt';
import { Snowfall } from './marketArt';

const W = 360;
const GROUND = 246;
const PX = 64; // pixels per metre
const SELLER = 1.8;

/** How wide the "fits" window is (metres), by difficulty. */
const GAP: Record<number, number> = { 1: 0.25, 2: 0.15, 3: 0.08 };
const MEASURE_COST = 10;

interface Tree {
  x: number;
  h: number;
  w: number;
  tone: string;
}

function makeLot(lo: number, hi: number, easy: boolean): Tree[] {
  const n = 5;
  const heights: number[] = [];
  const fits = easy ? 2 : 1;
  for (let i = 0; i < fits; i++) heights.push(lo + Math.random() * (hi - lo));
  while (heights.length < n) {
    // Close calls just outside the window, plus some obvious ones.
    const near = Math.random() < 0.6;
    const h = near
      ? Math.random() < 0.5
        ? lo - 0.05 - Math.random() * 0.3
        : hi + 0.05 + Math.random() * 0.3
      : 1.3 + Math.random() * 1.6;
    if ((h < lo - 0.04 || h > hi + 0.04) && h >= 1.2 && h <= 3.05) heights.push(h);
  }
  heights.sort(() => Math.random() - 0.5);
  const tones = ['#2f6b3f', '#3a7a48', '#2a5e3a', '#366f43', '#2d6640'];
  const left = 122;
  const step = (W - left - 32) / (n - 1);
  return heights.map((h, i) => ({ x: left + i * step, h, w: Math.min(0.78, h * (0.3 + Math.random() * 0.06)), tone: tones[i % tones.length] }));
}

/**
 * The perfect tree: the tree lot closes soon. Pick a tree that fits under your ceiling
 * (with room for the star) by eye — the seller is your measuring stick. Measuring a
 * tree costs precious seconds.
 */
export default function TreeLot({ day, content, solved }: GameProps) {
  const cfg = content.treelot ?? {};
  const ceiling = Math.max(2, Math.min(3.2, cfg.ceiling ?? 2.5));
  const topper = Math.max(0, Math.min(0.5, cfg.topper ?? 0.2));
  const seconds = Math.max(30, Math.min(180, cfg.seconds ?? 60));
  const difficulty = cfg.difficulty ?? 2;
  const hi = ceiling - topper;
  const lo = hi - (GAP[difficulty] ?? GAP[2]);

  const { busy, error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;
  const [lot, setLot] = useState<Tree[]>(() => makeLot(lo, hi, difficulty === 1));
  const [measured, setMeasured] = useState<Set<number>>(new Set());
  const [pick, setPick] = useState<number | null>(null);
  const [left, setLeft] = useState(seconds);
  const [state, setState] = useState<'ready' | 'shopping' | 'won' | 'lost'>(solved ? 'won' : 'ready');
  const [why, setWhy] = useState('');
  const penalty = useRef(0);

  const start = () => {
    setLot(makeLot(lo, hi, difficulty === 1));
    setMeasured(new Set());
    setPick(null);
    setLeft(seconds);
    penalty.current = 0;
    setState('shopping');
  };

  // The shop's closing time ticks closer.
  useEffect(() => {
    if (state !== 'shopping') return;
    const startAt = Date.now();
    const id = window.setInterval(() => {
      const remaining = seconds - (Date.now() - startAt) / 1000 - penalty.current;
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        window.clearInterval(id);
        setWhy('The shop closed! The lights go out… 🌙');
        setState('lost');
        void runRef.current('shop closed'); // counts as a wrong try
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [state, seconds]);

  const measure = () => {
    if (pick === null || measured.has(pick)) return;
    playClick();
    penalty.current += MEASURE_COST;
    setMeasured(new Set(measured).add(pick));
  };
  const buy = () => {
    if (pick === null || state !== 'shopping') return;
    const h = lot[pick].h;
    if (h >= lo && h <= hi) {
      setState('won');
      playChime();
      void runRef.current(TREELOT_DONE);
      return;
    }
    playSnap();
    setWhy(
      h > hi
        ? `Too tall! At ${h.toFixed(2)} m the star would hit the ceiling 😬`
        : `Too small! At ${h.toFixed(2)} m it looks lost in the corner 🥲`,
    );
    setMeasured(new Set(measured).add(pick));
    setState('lost');
    void runRef.current('wrong tree'); // counts as a wrong try
  };

  // The clock on the shop sign: from 19:50 to closing at 20:00.
  const clockMin = Math.floor(((seconds - left) / seconds) * 10);
  const clock = `19:${String(50 + Math.min(9, clockMin)).padStart(2, '0')}`;
  const dark = state === 'lost' && left <= 0;

  return (
    <div className="game treelot">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {state === 'won'
          ? 'Perfect fit! Home with the tree 🎄🚗'
          : state === 'lost'
            ? why
            : `Ceiling ${ceiling.toFixed(2)} m, star ${Math.round(topper * 100)} cm → a tree between ${lo.toFixed(2)} and ${hi.toFixed(2)} m.`}
      </p>

      <svg viewBox={`0 0 ${W} 270`} className={dark ? 'treelot-svg is-closed' : 'treelot-svg'}>
        <LotBackdrop W={W} H={270} ground={GROUND} />
        <Hut clock={clock} late={left < 15 && state === 'shopping'} />

        {/* The seller: 1.80 m, your measuring stick */}
        <g transform={`translate(80 ${GROUND})`}>
          <Seller height={SELLER * PX} />
          <rect x="-17" y={-SELLER * PX - 19} width="34" height="13" rx="6.5" fill="rgba(20,24,50,0.75)" />
          <text x="0" y={-SELLER * PX - 9.5} textAnchor="middle" className="treelot-tag">1.80 m</text>
        </g>

        {/* The trees */}
        {lot.map((t, i) => {
          const top = GROUND - t.h * PX;
          const half = (t.w * PX) / 2;
          return (
            <g key={i} className={pick === i ? 'treelot-tree is-picked' : 'treelot-tree'} onClick={() => state === 'shopping' && setPick(i)} role="button" aria-label={`Tree ${i + 1}`}>
              <rect x={t.x - half - 6} y={top - 10} width={half * 2 + 12} height={GROUND - top + 12} fill="transparent" />
              <FirTree x={t.x} top={top} ground={GROUND} half={half} tone={t.tone} seed={i} />
              {measured.has(i) && (
                <g>
                  <line x1={t.x + half + 4} x2={t.x + half + 4} y1={top} y2={GROUND} stroke="#ffd34d" strokeWidth="1" strokeDasharray="3 2" />
                  <rect x={t.x - 19} y={top - 22} width="38" height="14" rx="7" fill="#ffd34d" />
                  <text x={t.x} y={top - 12} textAnchor="middle" className="treelot-height">{t.h.toFixed(2)} m</text>
                </g>
              )}
            </g>
          );
        })}
        <Snowfall W={W} H={270} />
        {dark && <rect width={W} height="270" fill="rgba(5,8,20,0.6)" />}
      </svg>

      {state === 'shopping' && (
        <>
          <div className="tent-timer" aria-hidden="true">
            <span style={{ width: `${(1 - left / seconds) * 100}%` }} />
          </div>
          <div className="game-row">
            <button type="button" className="game-secondary" onClick={measure} disabled={pick === null || measured.has(pick)}>
              📏 Measure (−{MEASURE_COST} s)
            </button>
            <button type="button" className="game-primary" onClick={buy} disabled={pick === null || busy}>
              🛒 Buy {pick === null ? 'a tree' : 'this one'}
            </button>
          </div>
        </>
      )}
      {(state === 'ready' || state === 'lost') && (
        <button type="button" className="game-primary" onClick={start} disabled={busy}>
          {state === 'ready' ? `Go shopping (${seconds} s until closing)` : 'Try again tomorrow evening'}
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
