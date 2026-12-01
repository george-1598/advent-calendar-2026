import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { playChime } from '../../lib/sound';
import { useProgress } from '../../lib/progress';
import { GAME_KINDS, type GameProps } from './types';
import Game from './Game';

/** Several games in a row; the server tracks which step the player is on. */
export default function Chain({ day, content, solved, code }: GameProps) {
  const { byDay } = useProgress();
  const steps = content.parts ?? [];
  const current = Math.min(byDay[day]?.chain_step ?? 0, Math.max(0, steps.length - 1));
  const [celebrate, setCelebrate] = useState(false);
  const prev = useRef(current);

  // A step was just solved: a short "step complete" moment (badge, confetti, chime) before the next game.
  useEffect(() => {
    if (current > prev.current) {
      setCelebrate(true);
      playChime();
      const t = window.setTimeout(() => setCelebrate(false), 1900);
      prev.current = current;
      return () => window.clearTimeout(t);
    }
    prev.current = current;
  }, [current]);

  const label = (k: string) => GAME_KINDS.find((g) => g.id === k)?.label.split(' (')[0] ?? k;

  return (
    <div className="game chain">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <ol className="chain-steps" aria-label="Steps">
        {steps.map((s, i) => (
          <li
            key={i}
            className={[
              solved || i < current ? 'is-done' : i === current ? 'is-current' : '',
              celebrate && i === current - 1 ? 'is-just-done' : '',
            ].join(' ')}
          >
            <span className="chain-num">{solved || i < current ? '✓' : i + 1}</span>
            <span className="chain-label">{i <= current || solved ? label(s.kind) : '???'}</span>
          </li>
        ))}
      </ol>
      {solved ? (
        <p className="chain-done">All {steps.length} steps complete! 🎉</p>
      ) : celebrate ? (
        <StepComplete step={current} total={steps.length} />
      ) : (
        steps[current] && (
          <div className="chain-stage" key={current}>
            <span className="chain-kicker">Step {current + 1} of {steps.length}</span>
            <Game kind={steps[current].kind} day={day} content={steps[current].content ?? {}} solved={false} step={current} code={code} />
          </div>
        )
      )}
    </div>
  );
}

const CHEERS = ['Nice one!', 'Brilliant!', 'Nailed it!', 'Well done!', 'Spot on!', 'Bravo!'];
const CONFETTI = ['var(--day)', '#FFD166', '#7FD3A0', '#7FB2FF', '#F7A6D8', '#FF8A65'];

/** The short celebration between two steps of a chain. */
function StepComplete({ step, total }: { step: number; total: number }) {
  const cheer = CHEERS[(step - 1) % CHEERS.length];
  // Random once per celebration, not on every render.
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2 + Math.random() * 0.3;
        const d = 70 + Math.random() * 80;
        return {
          background: CONFETTI[i % CONFETTI.length],
          '--dx': `${Math.cos(a) * d}px`,
          '--dy': `${Math.sin(a) * d - 50}px`,
          '--r': `${Math.random() * 720 - 360}deg`,
          animationDelay: `${0.12 + Math.random() * 0.1}s`,
        } as CSSProperties;
      }),
    [],
  );
  return (
    <div className="chain-celebrate" role="status">
      <div className="chain-celebrate-badge">
        <span className="confetti" aria-hidden="true">
          {pieces.map((style, i) => (
            <i key={i} style={style} />
          ))}
        </span>
        <span className="chain-celebrate-ring" aria-hidden="true" />
        <span className="chain-celebrate-check" aria-hidden="true">✓</span>
      </div>
      <strong>{cheer}</strong>
      <span className="chain-celebrate-sub">Step {step} of {total} complete</span>
      <div className="chain-celebrate-bar" aria-hidden="true">
        <span style={{ '--from': `${((step - 1) / total) * 100}%`, '--to': `${(step / total) * 100}%` } as CSSProperties} />
      </div>
      <small>On to step {step + 1}…</small>
    </div>
  );
}
