import { useEffect, useRef, useState } from 'react';
import { TREELOT_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap } from '../../lib/sound';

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
        <defs>
          <linearGradient id="tl-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1b2645" />
            <stop offset="1" stopColor="#5b5d86" />
          </linearGradient>
        </defs>
        <rect width={W} height="270" fill="url(#tl-sky)" />
        {/* Shop hut with its sign and clock */}
        <rect x="4" y="160" width="54" height="86" fill="#7a4b2a" />
        <path d="M0 162 L31 136 L62 162 Z" fill="#f4f4f4" />
        <rect x="9" y="168" width="44" height="16" rx="2" fill="#f3e3c0" />
        <text x="31" y="179.5" textAnchor="middle" className="treelot-sign">BRAZI</text>
        <rect x="12" y="190" width="38" height="16" rx="3" fill="#160c08" />
        <text x="31" y="202" textAnchor="middle" className={left < 15 && state === 'shopping' ? 'treelot-clock is-late' : 'treelot-clock'}>{clock}</text>
        {/* String lights */}
        <path d={`M64 132 Q${W / 2} 150 ${W} 128`} fill="none" stroke="#333" strokeWidth="0.8" />
        {Array.from({ length: 16 }, (_, i) => (
          <circle key={i} cx={70 + i * 18} cy={136 + Math.sin((i / 15) * Math.PI) * 9} r="2.3" fill={['#ffd34d', '#ff6b6b', '#6bc4ff', '#7be07b'][i % 4]} className="market-bulb" style={{ animationDelay: `${i * 0.1}s` }} />
        ))}
        <rect y={GROUND} width={W} height={270 - GROUND} fill="#eef3f8" />

        {/* The seller: 1.80 m, your measuring stick */}
        <g transform={`translate(80 ${GROUND})`}>
          <rect x="-7" y={-SELLER * PX + 22} width="14" height={SELLER * PX - 46} rx="5" fill="#9c2a22" />
          <rect x="-6" y="-24" width="5" height="24" fill="#2d2a26" />
          <rect x="1" y="-24" width="5" height="24" fill="#2d2a26" />
          <circle cx="0" cy={-SELLER * PX + 13} r="9" fill="#e5b98f" />
          <path d={`M-9 ${-SELLER * PX + 11} Q0 ${-SELLER * PX - 4} 9 ${-SELLER * PX + 11} Z`} fill="#3a5a8a" />
          <text x="0" y={-SELLER * PX - 8} textAnchor="middle" className="treelot-tag">1.80 m</text>
        </g>

        {/* The trees */}
        {lot.map((t, i) => {
          const top = GROUND - t.h * PX;
          const half = (t.w * PX) / 2;
          const tiers = 4;
          return (
            <g key={i} className={pick === i ? 'treelot-tree is-picked' : 'treelot-tree'} onClick={() => state === 'shopping' && setPick(i)} role="button" aria-label={`Tree ${i + 1}`}>
              <rect x={t.x - half - 6} y={top - 10} width={half * 2 + 12} height={GROUND - top + 12} fill="transparent" />
              <rect x={t.x - 3} y={GROUND - 14} width="6" height="14" fill="#6b4423" />
              {Array.from({ length: tiers }, (_, k) => {
                const y0 = top + ((GROUND - 12 - top) * k) / tiers;
                const y1 = top + ((GROUND - 12 - top) * (k + 1.35)) / tiers;
                const w = half * ((k + 1.2) / (tiers + 0.2));
                return <path key={k} d={`M${t.x} ${y0} L${t.x + w} ${Math.min(y1, GROUND - 12)} L${t.x - w} ${Math.min(y1, GROUND - 12)} Z`} fill={t.tone} />;
              })}
              <path d={`M${t.x - half * 0.3} ${top + (GROUND - top) * 0.3} l${half * 0.25} -3 M${t.x + half * 0.1} ${top + (GROUND - top) * 0.55} l${half * 0.3} -3`} stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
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
