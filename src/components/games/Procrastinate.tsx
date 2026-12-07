import { useEffect, useRef, useState } from 'react';
import { PROCRASTINATE_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap, playTink } from '../../lib/sound';

/** Seconds between distractions, overwhelm per open distraction per second, seconds of focus per step. */
const LEVELS: Record<number, { every: number; rate: number; step: number }> = {
  1: { every: 2.4, rate: 0.035, step: 2.2 },
  2: { every: 1.7, rate: 0.045, step: 2.6 },
  3: { every: 1.2, rate: 0.055, step: 3 },
};
const BIG_RATE = 1 / 60; // working on the whole thing at once: barely moves
const STARE = 0.09; // overwhelm per second spent staring at the huge task
const CALM = 0.06; // overwhelm that fades per second with no distractions open
const MAX_OPEN = 7;

const DISTRACTIONS: [string, string][] = [
  ['📱', '3 new messages'],
  ['📺', 'Next episode in 5…'],
  ['🛒', 'Flash sale, 2 hours left!'],
  ['🧦', 'Sort the sock drawer?'],
  ['🍪', 'A little snack first?'],
  ['📧', 'Re: Re: Fwd: Fwd:'],
  ['🐈', 'The cat needs attention'],
  ['🧹', 'The kitchen could be cleaner…'],
  ['🎮', 'Just one more level'],
  ['😴', 'Quick nap?'],
  ['📰', 'Breaking news!'],
  ['🎵', 'Make a new playlist'],
  ['🪴', 'Water the plants'],
  ['🤳', 'Check who liked your photo'],
  ['🗂️', 'Reorganise your desktop'],
];

interface Distraction {
  id: number;
  x: number;
  y: number;
  emoji: string;
  text: string;
}

type Phase = 'ready' | 'playing' | 'won' | 'lost';

/**
 * Overwhelmed: one huge task, and the whole world suddenly seems more interesting. Wave the
 * distractions away, break the task into small steps, and hold to focus on one at a time.
 * Let the overwhelm meter fill and you'll end up doing anything but the task.
 */
export default function Procrastinate({ day, content, solved }: GameProps) {
  const cfg = content.procrastinate ?? {};
  const task = cfg.task?.trim() || 'Write the Christmas cards';
  const steps = (cfg.steps ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 6);
  const level = LEVELS[cfg.difficulty ?? 2] ?? LEVELS[2];
  const { busy, error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;

  const [phase, setPhase] = useState<Phase>(solved ? 'won' : 'ready');
  const [broken, setBroken] = useState(false);
  const [stepNo, setStepNo] = useState(0);
  const [progress, setProgress] = useState(0); // of the current step (or the whole task)
  const [overwhelm, setOverwhelm] = useState(0);
  const [items, setItems] = useState<Distraction[]>([]);
  const [stared, setStared] = useState(0);
  const [lostTo, setLostTo] = useState<string>('');
  const holding = useRef(false);
  const [held, setHeld] = useState(false);

  const s = useRef({ broken, stepNo, progress, overwhelm, items, stared, nextSpawn: 1.2, id: 0, t: 0 });
  s.current.broken = broken;
  s.current.stepNo = stepNo;

  useEffect(() => {
    if (phase !== 'playing') return;
    let raf = 0;
    let last = performance.now();
    const st = s.current;
    const tick = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - last) / 1000);
      last = nowMs;
      st.t += dt;
      // New distractions, more often as time goes on.
      if (st.t >= st.nextSpawn && st.items.length < MAX_OPEN) {
        const [emoji, text] = DISTRACTIONS[Math.floor(Math.random() * DISTRACTIONS.length)];
        st.items = [...st.items, { id: ++st.id, x: 4 + Math.random() * 62, y: 4 + Math.random() * 70, emoji, text }];
        st.nextSpawn = st.t + level.every * (0.6 + Math.random() * 0.8) * Math.max(0.6, 1 - st.t / 90);
        playTink(1.8 + Math.random() * 0.4, 0.03);
      }
      // Overwhelm grows with every open distraction, and with staring at the huge task.
      const open = st.items.length;
      let ow = st.overwhelm + dt * open * level.rate;
      if (holding.current && !st.broken) {
        ow += dt * STARE;
        st.stared += dt;
      }
      if (open === 0 && !(holding.current && !st.broken)) ow -= dt * CALM;
      st.overwhelm = Math.max(0, ow);
      // Focus: progress slows down with every open distraction.
      if (holding.current) {
        const speed = (st.broken ? 1 / level.step : BIG_RATE) / (1 + open * 0.35);
        st.progress = Math.min(st.broken ? 1 : 0.12, st.progress + dt * speed); // the whole thing at once never gets far
      }
      setItems(st.items);
      setOverwhelm(st.overwhelm);
      setProgress(st.progress);
      setStared(st.stared);
      if (st.overwhelm >= 1) {
        const latest = st.items[st.items.length - 1];
        setLostTo(latest ? `${latest.emoji} ${latest.text}` : '');
        holding.current = false;
        setHeld(false);
        setPhase('lost');
        playSnap();
        void runRef.current('procrastinated'); // counts as a wrong try
        return;
      }
      if (st.progress >= 1 && st.broken) {
        st.progress = 0;
        setProgress(0);
        const next = st.stepNo + 1;
        playChime();
        if (next >= steps.length) {
          holding.current = false;
          setHeld(false);
          setStepNo(next);
          setPhase('won');
          void runRef.current(PROCRASTINATE_DONE);
          return;
        }
        st.stepNo = next;
        setStepNo(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, level, steps.length]);

  if (steps.length < 2) return <p className="game-help">This game isn’t set up yet.</p>;

  const start = () => {
    Object.assign(s.current, { broken: false, stepNo: 0, progress: 0, overwhelm: 0, items: [], stared: 0, nextSpawn: 1.2, t: 0 });
    setBroken(false);
    setStepNo(0);
    setProgress(0);
    setOverwhelm(0);
    setItems([]);
    setStared(0);
    setPhase('playing');
    playClick();
  };

  const dismiss = (id: number) => {
    s.current.items = s.current.items.filter((d) => d.id !== id);
    setItems(s.current.items);
    playClick();
  };

  const breakDown = () => {
    if (broken || phase !== 'playing') return;
    setBroken(true);
    s.current.broken = true;
    s.current.progress = 0;
    s.current.overwhelm = Math.max(0, s.current.overwhelm - 0.25); // what a relief
    setProgress(0);
    playChime();
  };

  const press = (on: boolean) => {
    if (phase !== 'playing') return;
    holding.current = on;
    setHeld(on);
  };

  const won = phase === 'won';
  const current = won ? task : broken ? steps[stepNo] : task;
  const ow = Math.min(1, overwhelm);
  const mood = ow < 0.35 ? '🙂' : ow < 0.6 ? '😬' : ow < 0.85 ? '😰' : '😵‍💫';

  return (
    <div className="game procras">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {phase === 'ready'
          ? 'You have one thing to do today. Hold “Focus” to work on it, and tap distractions away.'
          : phase === 'lost'
            ? `Overwhelmed… ${lostTo ? `and two hours later you’re still on “${lostTo}”.` : 'you did everything but the task.'} Try again!`
            : won
              ? `Done! ✅ “${task}”. One small step at a time.`
              : !broken && stared > 2.5
                ? 'It’s too big to start… maybe break it into small steps?'
                : broken
                  ? `Step ${stepNo + 1} of ${steps.length}. Hold “Focus”, wave the distractions away.`
                  : 'Hold “Focus” to work on it. Tap distractions to say “not now”.'}
      </p>

      {phase !== 'ready' && !won && (
        <div className="procras-meter" aria-label={`Overwhelm ${Math.round(ow * 100)}%`}>
          <span className="procras-mood" aria-hidden="true">{mood}</span>
          <div className="procras-bar">
            <div className="procras-fill" style={{ width: `${ow * 100}%`, background: ow < 0.5 ? '#e7b93c' : ow < 0.8 ? '#e57a2e' : '#c8312a' }} />
          </div>
          <span className="procras-label">overwhelm</span>
        </div>
      )}

      <div className={`procras-desk${phase === 'lost' ? ' is-lost' : ''}${won ? ' is-won' : ''}`}>
        <div className={`procras-task${!broken && phase === 'playing' ? ' is-huge' : ''}${held ? ' is-focus' : ''}`} key={`${broken}-${stepNo}`}>
          <span className="procras-task-label">{won ? 'All done' : broken ? `Step ${stepNo + 1}` : 'To do today'}</span>
          <strong>{current}</strong>
          {phase === 'playing' && (
            <div className="procras-progress">
              <div style={{ width: `${progress * 100}%` }} />
            </div>
          )}
        </div>
        {phase === 'playing' &&
          items.map((d) => (
            <button
              key={d.id}
              type="button"
              className="procras-pop"
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
              onPointerDown={(e) => (e.stopPropagation(), dismiss(d.id))}
              aria-label={`${d.text}: not now`}
            >
              <span aria-hidden="true">{d.emoji}</span> {d.text}
            </button>
          ))}
        {won && <div className="procras-confetti" aria-hidden="true">🎉</div>}
      </div>

      {broken && (
        <ol className="procras-steps">
          {steps.map((st, i) => (
            <li key={i} className={i < stepNo || won ? 'is-done' : i === stepNo ? 'is-now' : ''}>
              {i < stepNo || won ? '✓' : i === stepNo ? '▸' : '○'} {st}
            </li>
          ))}
        </ol>
      )}

      {phase === 'playing' && (
        <div className="procras-actions">
          {!broken && (
            <button type="button" className={`game-secondary${stared > 2.5 ? ' procras-nudge' : ''}`} onClick={breakDown}>
              🪓 Break it down
            </button>
          )}
          <button
            type="button"
            className={`game-primary procras-hold${held ? ' is-held' : ''}`}
            onPointerDown={(e) => (e.currentTarget.setPointerCapture?.(e.pointerId), press(true))}
            onPointerUp={() => press(false)}
            onPointerCancel={() => press(false)}
            onLostPointerCapture={() => press(false)}
            onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), press(true))}
            onKeyUp={() => press(false)}
            onContextMenu={(e) => e.preventDefault()}
          >
            {held ? 'Focusing…' : 'Hold to focus 🎯'}
          </button>
        </div>
      )}
      {(phase === 'ready' || phase === 'lost') && (
        <button type="button" className="game-primary" onClick={start} disabled={busy}>
          {phase === 'ready' ? 'Start the day ☕' : 'Try again, one step at a time'}
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
