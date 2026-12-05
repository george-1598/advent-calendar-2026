import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { DOORS_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playMusicNote } from '../../lib/sound';
import { DOORS, DoorDefs, DoorDrawing, colorHex, type ColorId } from './doorArt';

/** The doors on the street: design, colours, and the note each one plays. */
const STREET: { design: number; colors: Record<string, ColorId>; note: number }[] = [
  { design: 0, colors: { wall: 'lime', plinth: 'stone', step: 'stone', frame: 'lime', door: 'blue', detail: 'blue' }, note: 60 },
  { design: 1, colors: { wall: 'ochre', plinth: 'stone', step: 'stone', frame: 'lime', detail: 'green', door: 'green' }, note: 64 },
  { design: 2, colors: { wall: 'sky', plinth: 'stone', step: 'stone', frame: 'wood', door: 'wood', detail: 'stone' }, note: 67 },
  { design: 1, colors: { wall: 'lime', plinth: 'stone', step: 'stone', frame: 'lime', detail: 'red', door: 'red' }, note: 69 },
  { design: 0, colors: { wall: 'rose', plinth: 'stone', step: 'stone', frame: 'lime', door: 'green', detail: 'green' }, note: 72 },
  { design: 2, colors: { wall: 'lime', plinth: 'stone', step: 'stone', frame: 'red', door: 'red', detail: 'stone' }, note: 62 },
];
/** How long a door stays open while showing the sequence, by speed (ms). */
const SHOW_MS: Record<number, number> = { 1: 900, 2: 650, 3: 430 };

/**
 * Door memory: doors on a village street open one after another; open them in the
 * same order. Each round adds one more door.
 */
export default function DoorMemory({ day, content, solved }: GameProps) {
  const uid = useId().replace(/:/g, '');
  const count = content.doors?.count === 6 ? 6 : 4;
  const rounds = Math.max(2, Math.min(8, content.doors?.rounds ?? 5));
  const speed = Math.max(1, Math.min(3, content.doors?.speed ?? 2));
  const street = STREET.slice(0, count);

  const { busy, error, run } = useGameSubmit(day);
  const [sequence, setSequence] = useState<number[]>([]);
  const [round, setRound] = useState(0); // rounds completed
  const [input, setInput] = useState(0); // doors repeated so far this round
  const [open, setOpen] = useState<number | null>(null);
  const [state, setState] = useState<'ready' | 'showing' | 'yours' | 'won' | 'lost'>(solved ? 'won' : 'ready');
  const timers = useRef<number[]>([]);
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const flash = useCallback((door: number, ms: number) => {
    setOpen(door);
    playMusicNote(street[door].note, 0.12);
    timers.current.push(window.setTimeout(() => setOpen((o) => (o === door ? null : o)), ms));
  }, [street]);

  // Play the sequence for this round (one more door than the round number, starting at 2).
  const show = useCallback((seq: number[], length: number) => {
    clearTimers();
    setState('showing');
    setInput(0);
    const ms = SHOW_MS[speed];
    seq.slice(0, length).forEach((door, i) => {
      timers.current.push(window.setTimeout(() => flash(door, ms), 700 + i * (ms + 220)));
    });
    timers.current.push(window.setTimeout(() => setState('yours'), 700 + length * (ms + 220)));
  }, [speed, flash]);

  const start = () => {
    // A fresh random order each game; no door twice in a row.
    const seq: number[] = [];
    while (seq.length < rounds + 1) {
      const d = Math.floor(Math.random() * count);
      if (d !== seq[seq.length - 1]) seq.push(d);
    }
    setSequence(seq);
    setRound(0);
    show(seq, 2);
  };

  const knock = (door: number) => {
    if (state !== 'yours') return;
    const length = round + 2;
    if (door !== sequence[input]) {
      flash(door, 400);
      setState('lost');
      void run('wrong door'); // counts as a wrong try
      return;
    }
    flash(door, 320);
    const next = input + 1;
    if (next < length) return setInput(next);
    const done = round + 1;
    setRound(done);
    if (done >= rounds) {
      setState('won');
      timers.current.push(window.setTimeout(playChime, 350));
      void run(DOORS_DONE);
    } else {
      setState('showing');
      timers.current.push(window.setTimeout(() => show(sequence, done + 2), 600));
    }
  };

  const length = round + 2;
  return (
    <div className="game doors">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {state === 'won'
          ? 'You remembered the whole street! 🏡'
          : state === 'lost'
            ? `Wrong door! You reached round ${round + 1} of ${rounds}.`
            : state === 'ready'
              ? `Watch which doors open, then open them in the same order. ${rounds} rounds.`
              : state === 'showing'
                ? `Round ${round + 1} of ${rounds} · watch…`
                : `Round ${round + 1} of ${rounds} · your turn: ${input} / ${length}`}
      </p>
      <svg width="0" height="0" className="doors-defs" aria-hidden="true">
        <DoorDefs id={uid} />
      </svg>
      <div className={`doors-street doors-street--${count}`}>
        {street.map((d, i) => {
          const design = DOORS[d.design];
          const leaf = design.leaf;
          return (
            <button
              key={i}
              type="button"
              className={open === i ? 'doors-door is-open' : 'doors-door'}
              onClick={() => knock(i)}
              disabled={state !== 'yours' || busy}
              aria-label={`Door ${i + 1}`}
            >
              <svg viewBox="0 0 100 130">
                <DoorDrawing design={design} colors={d.colors} filter={`url(#${uid}-door-crayon)`} />
                {/* Warm light behind the door, and the leaf that swings open */}
                <rect x={leaf.x} y={leaf.y} width={leaf.w} height={leaf.h} className="doors-light" />
                <rect x={leaf.x} y={leaf.y} width={leaf.w} height={leaf.h} className="doors-leaf" fill={colorHex(d.colors.door)} />
              </svg>
            </button>
          );
        })}
      </div>
      {(state === 'ready' || state === 'lost') && (
        <button type="button" className="game-primary" onClick={start} disabled={busy}>
          {state === 'ready' ? 'Start' : 'Try again'}
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
