import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import TextAnswer from './TextAnswer';
import { useImageUrl } from './QuestImage';
import { usePhotoSize } from './photoSize';

/**
 * Then and now: an old photo and a new one of the same place or people, one on top of
 * the other. Drag the slider to compare them, then answer the question about what changed.
 */
export default function ThenNow({ day, content, solved }: GameProps) {
  const cfg = content.thennow ?? {};
  const thenUrl = useImageUrl(cfg.then);
  const nowUrl = useImageUrl(cfg.now);
  const size = usePhotoSize(thenUrl);
  const { busy, error, run } = useGameSubmit(day);
  const [split, setSplit] = useState(0.5);
  const [touched, setTouched] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const moveTo = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setSplit(Math.max(0, Math.min(1, (clientX - r.left) / r.width)));
    setTouched(true);
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    moveTo(e.clientX);
  };

  return (
    <div className="game thennow">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      {thenUrl && nowUrl ? (
        <div
          ref={box}
          className="thennow-frame"
          style={size ? { aspectRatio: `${size.w} / ${size.h}` } : undefined}
          onPointerDown={down}
          onPointerMove={(e) => (e.buttons || e.pointerType === 'touch') && moveTo(e.clientX)}
          role="slider"
          aria-label="Compare then and now"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(split * 100)}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setSplit((s) => Math.max(0, s - 0.05));
            if (e.key === 'ArrowRight') setSplit((s) => Math.min(1, s + 0.05));
          }}
        >
          {/* "Now" underneath, "then" on top, cut off at the slider */}
          <img src={nowUrl} alt="Now" className="thennow-img" draggable={false} />
          <div className="thennow-then" style={{ clipPath: `inset(0 ${(1 - split) * 100}% 0 0)` }}>
            <img src={thenUrl} alt="Then" className="thennow-img is-old" draggable={false} />
          </div>
          <span className="thennow-tag is-then">{cfg.thenLabel?.trim() || 'Then'}</span>
          <span className="thennow-tag is-now">{cfg.nowLabel?.trim() || 'Now'}</span>
          <span className="thennow-handle" style={{ left: `${split * 100}%` }}>
            <span className={touched ? 'thennow-knob' : 'thennow-knob is-hint'}>⟷</span>
          </span>
        </div>
      ) : (
        <p className="game-help">Loading the photos…</p>
      )}
      {cfg.question?.trim() && <p className="thennow-question">{cfg.question}</p>}
      {!solved && <TextAnswer busy={busy} placeholder="Your answer" onSubmit={async (a) => Boolean((await run(a))?.correct)} />}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
