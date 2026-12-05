import { useEffect, useId, useState } from 'react';
import type { GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick } from '../../lib/sound';
import { DOORS, DoorDefs, DoorDrawing, PALETTE, encodeColors, type ColorId } from './doorArt';
import QuestImage from './QuestImage';

/**
 * Paint the door: look at a painted village door for a few seconds, then colour
 * the line drawing from memory. Every part must be the right colour.
 */
export default function PaintDoor({ day, content, solved }: GameProps) {
  const uid = useId().replace(/:/g, '');
  const cfg = content.paint ?? {};
  const design = DOORS[cfg.design ?? 0] ?? DOORS[0];
  const target = { ...design.example, ...(cfg.colors ?? {}) } as Record<string, ColorId>;
  // 0 seconds = the reference stays visible the whole time (the easiest setting).
  const showFor = cfg.show ?? 5;
  const alwaysVisible = showFor === 0;

  const { busy, error, run } = useGameSubmit(day);
  const [colors, setColors] = useState<Record<string, string | undefined>>(() => (solved ? target : {}));
  const [brush, setBrush] = useState<ColorId>('blue');
  const [phase, setPhase] = useState<'look' | 'paint' | 'done'>(solved ? 'done' : alwaysVisible ? 'paint' : 'look');
  const [left, setLeft] = useState(showFor);
  const [feedback, setFeedback] = useState<string | null>(null);
  // One more look is allowed after each wrong try (that try already counted).
  const [canPeek, setCanPeek] = useState(false);

  // Countdown while looking at the reference.
  useEffect(() => {
    if (phase !== 'look') return;
    setLeft(showFor);
    const started = Date.now();
    const id = window.setInterval(() => {
      const remaining = showFor - (Date.now() - started) / 1000;
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) setPhase('paint');
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, showFor]);

  const paint = (region: string) => {
    if (phase !== 'paint') return;
    playClick();
    setFeedback(null);
    setColors((c) => ({ ...c, [region]: brush }));
  };

  const allPainted = design.regions.every((r) => colors[r.id]);
  const check = async () => {
    const result = await run(encodeColors(design, colors));
    if (!result) return;
    if (result.solved) {
      setPhase('done');
      playChime();
    } else {
      const right = design.regions.filter((r) => colors[r.id] === target[r.id]).length;
      setFeedback(`${right} of ${design.regions.length} parts are the right colour.`);
      setCanPeek(true);
    }
  };

  const reference = (
    <div className="paint-reference">
      {cfg.photo ? (
        <QuestImage path={cfg.photo} className="paint-photo" />
      ) : (
        <svg viewBox="0 0 100 130" className="paint-svg" aria-label="The door to paint">
          <DoorDefs id={`${uid}r`} />
          <DoorDrawing design={design} colors={target} filter={`url(#${uid}r-door-crayon)`} />
        </svg>
      )}
    </div>
  );

  return (
    <div className="game paint">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}

      {phase === 'look' ? (
        <>
          <p className="game-help">Remember the colours! ({Math.ceil(left)}s)</p>
          <div className="paint-look">
            {reference}
            <div className="paint-timer" aria-hidden="true">
              <span style={{ width: `${(left / showFor) * 100}%` }} />
            </div>
            <button type="button" className="game-secondary" onClick={() => setPhase('paint')}>
              I’ve got it, let me paint
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="game-help">
            {phase === 'done' ? 'Beautifully painted! 🎨' : 'Pick a colour, then tap a part of the door.'}
          </p>
          <div className={alwaysVisible && phase === 'paint' ? 'paint-board has-reference' : 'paint-board'}>
            {alwaysVisible && phase === 'paint' && reference}
            <svg viewBox="0 0 100 130" className={phase === 'done' ? 'paint-svg is-done' : 'paint-svg'} aria-label="Your door">
              <DoorDefs id={uid} />
              <DoorDrawing design={design} colors={colors} onRegion={phase === 'paint' ? paint : undefined} filter={`url(#${uid}-door-crayon)`} />
            </svg>
          </div>
          {phase === 'paint' && (
            <>
              <div className="paint-palette" role="radiogroup" aria-label="Colours">
                {PALETTE.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={brush === c.id}
                    aria-label={c.name}
                    title={c.name}
                    className={brush === c.id ? 'paint-swatch is-on' : 'paint-swatch'}
                    style={{ background: c.hex }}
                    onClick={() => setBrush(c.id)}
                  />
                ))}
              </div>
              <p className="paint-brush-name">{PALETTE.find((c) => c.id === brush)?.name}</p>
              {feedback && <p className="form-error">{feedback}</p>}
              <div className="game-row">
                {!alwaysVisible && canPeek && (
                  <button type="button" className="game-secondary" onClick={() => (setCanPeek(false), setPhase('look'))} disabled={busy}>
                    Look again
                  </button>
                )}
                <button type="button" className="game-primary" onClick={check} disabled={busy || !allPainted}>
                  {allPainted ? 'Is this the door?' : 'Paint every part first'}
                </button>
              </div>
            </>
          )}
        </>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
