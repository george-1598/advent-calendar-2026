import { useEffect, useRef, useState } from 'react';
import { ORNAMENTS_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { useImageUrl } from './QuestImage';
import { HOOKS, HOOK_SETS, ORNAMENT_KINDS, Ornament, OrnamentDefs, TreeScene, type OrnamentKind } from './ornamentsArt';
import { playChime, playClick, playSnap, playTink } from '../../lib/sound';

/** Seconds to memorise, peek length and mismatches allowed, by difficulty. */
const LEVELS: Record<number, { look: number; peek: number; allowed: number }> = {
  1: { look: 10, peek: 4, allowed: 1 },
  2: { look: 10, peek: 3, allowed: 1 },
  3: { look: 12, peek: 2.5, allowed: 2 },
};

type Phase = 'ready' | 'look' | 'decorate' | 'peek' | 'won';

function makeTarget(hooks: number[]): Record<number, OrnamentKind> {
  const kinds = ORNAMENT_KINDS.map((k) => k.id);
  // Every kind at least once (when there's room), the rest random, then shuffled over the hooks.
  const list: OrnamentKind[] = kinds.slice(0, Math.min(kinds.length, hooks.length));
  while (list.length < hooks.length) list.push(kinds[Math.floor(Math.random() * kinds.length)]);
  list.sort(() => Math.random() - 0.5);
  return Object.fromEntries(hooks.map((h, i) => [h, list[i]]));
}

/**
 * Decorate our tree: look at how our tree is decorated (gold baubles, burlap bows, red
 * berries, straw stars, amber beads), then hang everything back in the same places.
 */
export default function Ornaments({ day, content, solved }: GameProps) {
  const cfg = content.ornaments ?? {};
  const levelNo = cfg.difficulty ?? 2;
  const level = LEVELS[levelNo] ?? LEVELS[2];
  const hooks = HOOK_SETS[levelNo] ?? HOOK_SETS[2];
  const photo = useImageUrl(content.image);
  const { busy, error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;

  const [target, setTarget] = useState(() => makeTarget(hooks));
  const [placed, setPlaced] = useState<Record<number, OrnamentKind>>({});
  const [phase, setPhase] = useState<Phase>(solved ? 'won' : 'ready');
  const [tool, setTool] = useState<OrnamentKind>('ball');
  const [left, setLeft] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [checks, setChecks] = useState(0);

  // Countdown for looking / peeking.
  useEffect(() => {
    if (phase !== 'look' && phase !== 'peek') return;
    const end = performance.now() + (phase === 'look' ? level.look : level.peek) * 1000;
    const id = window.setInterval(() => {
      const ms = end - performance.now();
      if (ms <= 0) {
        window.clearInterval(id);
        setPhase('decorate');
        setLeft(0);
      } else setLeft(Math.ceil(ms / 1000));
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, level.look, level.peek]);

  const start = () => {
    setTarget(makeTarget(hooks));
    setPlaced({});
    setFeedback(null);
    setPhase('look');
    playTink(1.2);
  };

  const hang = (h: number) => {
    if (phase !== 'decorate') return;
    setFeedback(null);
    setPlaced((p) => {
      const next = { ...p };
      if (next[h] === tool) delete next[h];
      else next[h] = tool;
      return next;
    });
    playTink(0.9 + Math.random() * 0.3, 0.05);
  };

  const filled = hooks.filter((h) => placed[h]).length;
  const check = async () => {
    if (phase !== 'decorate' || filled < hooks.length) return;
    const wrong = hooks.filter((h) => placed[h] !== target[h]).length;
    setChecks((c) => c + 1);
    if (wrong <= level.allowed) {
      setPhase('won');
      playChime();
      await runRef.current(ORNAMENTS_DONE);
      return;
    }
    playSnap();
    setFeedback(`${hooks.length - wrong} of ${hooks.length} in the right place. Not quite our tree yet…`);
    await runRef.current(`ornaments ${hooks.map((h) => placed[h]).join(',')}`); // counts as a wrong try
  };

  const won = phase === 'won';
  const showing: Record<number, OrnamentKind> = phase === 'decorate' ? placed : phase === 'ready' ? {} : target;

  return (
    <div className="game ornaments">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {phase === 'ready'
          ? `Look closely at our tree for ${level.look} seconds, then decorate it the same way.`
          : phase === 'look'
            ? `Remember where everything hangs… ${left}`
            : phase === 'peek'
              ? `Quick peek… ${left}`
              : won
                ? 'That’s our tree! 🎄✨'
                : `Pick a decoration, then tap a spot on the tree (${filled}/${hooks.length}).${level.allowed ? ` You may be off by ${level.allowed}.` : ''}`}
      </p>

      <svg viewBox="0 0 300 300" className={`ornaments-svg${phase === 'decorate' ? ' is-decorating' : ''}`} role="img" aria-label="Christmas tree">
        <OrnamentDefs />
        <TreeScene lit={phase !== 'ready'} />
        {(phase === 'look' || phase === 'peek') && <rect width="300" height="300" fill="none" stroke="#e6bf52" strokeWidth="6" className="ornaments-frame" />}
        {hooks.map((h) => {
          const [x, y] = HOOKS[h];
          const k = showing[h];
          return (
            <g key={h} className={phase === 'decorate' ? 'ornaments-hook is-active' : 'ornaments-hook'} onClick={() => hang(h)}>
              <circle cx={x} cy={y + 6} r="15" fill="transparent" />
              {k ? (
                <g className="ornaments-hang" key={`${h}-${k}`}>
                  <Ornament kind={k} x={x} y={y} />
                </g>
              ) : (
                phase === 'decorate' && <circle cx={x} cy={y + 6} r="8" className="ornaments-spot" />
              )}
            </g>
          );
        })}
        {phase === 'ready' && (
          <g className="ornaments-cover">
            <rect width="300" height="300" fill="#2a2118" opacity="0.45" />
          </g>
        )}
      </svg>

      {phase === 'ready' && (
        <button type="button" className="game-primary" onClick={start}>
          Show me our tree 🎄
        </button>
      )}

      {phase === 'decorate' && (
        <>
          <div className="ornaments-tray" role="radiogroup" aria-label="Decorations">
            {ORNAMENT_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                role="radio"
                aria-checked={tool === k.id}
                className={tool === k.id ? 'ornaments-pick is-on' : 'ornaments-pick'}
                onClick={() => (setTool(k.id), playClick())}
              >
                <svg viewBox="-16 -14 32 40" aria-hidden="true">
                  <OrnamentDefs id="t" />
                  <Ornament kind={k.id} x={0} y={-2} id="t" />
                </svg>
                <span>{k.label}</span>
              </button>
            ))}
          </div>
          <div className="ornaments-actions">
            <button type="button" className="game-secondary" onClick={() => setPhase('peek')} disabled={busy || checks === 0}>
              {checks === 0 ? 'Peek (after a check)' : 'Peek again 👀'}
            </button>
            <button type="button" className="game-primary" onClick={check} disabled={busy || filled < hooks.length}>
              {busy ? 'Checking…' : filled < hooks.length ? `${hooks.length - filled} spots left` : 'Is this our tree?'}
            </button>
          </div>
        </>
      )}

      {won && photo && (
        <figure className="ornaments-photo">
          <img src={photo} alt="Our real tree" />
          <figcaption>Our real tree 💛</figcaption>
        </figure>
      )}
      {feedback && <p className="form-error">{feedback}</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
