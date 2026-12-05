import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import TextAnswer from './TextAnswer';
import { useImageUrl } from './QuestImage';
import { usePhotoSize } from './photoSize';
import { rng, between } from '../../lib/random';

/** How fast the window frosts over again, by setting (share of full frost added per second). */
const REFREEZE: Record<number, number> = { 1: 0.1, 2: 0.2, 3: 0.38 };

/**
 * Breath on the window: a photo hides behind a frosted window pane. Rub the frost
 * away with a finger, but it slowly freezes over again, so guess quickly what it is.
 */
export default function Frost({ day, content, solved }: GameProps) {
  const cfg = content.frost ?? {};
  const url = useImageUrl(content.image);
  const size = usePhotoSize(url);
  const { busy, error, run } = useGameSubmit(day);
  const refreeze = REFREEZE[cfg.speed ?? 2] ?? REFREEZE[2];

  const canvas = useRef<HTMLCanvasElement>(null);
  const frostTile = useRef<HTMLCanvasElement | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [cleared, setCleared] = useState(solved);

  // Paint the frost (once per size), then let it creep back every frame.
  useEffect(() => {
    const c = canvas.current;
    if (!c || !size || cleared) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const fit = () => {
      const rect = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.max(1, Math.round(rect.width * dpr));
      c.height = Math.max(1, Math.round(rect.height * dpr));
      frostTile.current = makeFrost(c.width, c.height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(frostTile.current, 0, 0);
    };
    fit();
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      if (frostTile.current) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = refreeze * dt;
        ctx.drawImage(frostTile.current, 0, 0);
        ctx.globalAlpha = 1;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [size, refreeze, cleared]);

  /** Wipe a soft stroke of frost away from the last point to this one. */
  const rub = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const rect = c.getBoundingClientRect();
    const k = c.width / rect.width;
    const x = (e.clientX - rect.left) * k;
    const y = (e.clientY - rect.top) * k;
    const from = last.current ?? { x, y };
    const r = Math.max(18, c.width * 0.07);
    ctx.globalCompositeOperation = 'destination-out';
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (r / 3)));
    for (let i = 1; i <= steps; i++) {
      const px = from.x + ((x - from.x) * i) / steps;
      const py = from.y + ((y - from.y) * i) / steps;
      const g = ctx.createRadialGradient(px, py, r * 0.2, px, py, r);
      g.addColorStop(0, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    last.current = { x, y };
  };

  const submit = async (answer: string) => {
    const result = await run(answer);
    if (result?.correct) setCleared(true);
    return Boolean(result?.correct);
  };

  return (
    <div className="game frost">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">{cleared ? 'The window is clear! ☀️' : 'Rub the frost off the window with your finger. It freezes over again!'}</p>
      <div className="frost-window" style={size ? { aspectRatio: `${size.w} / ${size.h}` } : undefined}>
        {url && <img src={url} alt="" className="frost-photo" draggable={false} />}
        {!cleared && (
          <canvas
            ref={canvas}
            className="frost-glass"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              last.current = null;
              rub(e);
            }}
            onPointerMove={(e) => (e.buttons || e.pointerType === 'touch') && rub(e)}
            onPointerUp={() => (last.current = null)}
            aria-label="Frosted window: rub to see through"
          />
        )}
        <span className="frost-frame" aria-hidden="true" />
      </div>
      {!solved && !cleared && <TextAnswer busy={busy} placeholder="What’s behind the window?" onSubmit={submit} />}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** A pane of frost: milky white with a little blue, grain, and fern-like ice crystals. */
function makeFrost(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#eef4fa');
  bg.addColorStop(0.5, '#dfe9f3');
  bg.addColorStop(1, '#f4f8fc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const r = rng(2412);
  // Grain
  for (let i = 0; i < (w * h) / 60; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.7)' : 'rgba(150,175,205,0.25)';
    ctx.fillRect(r() * w, r() * h, 1.5, 1.5);
  }
  // Ice ferns growing in from the edges
  ctx.lineCap = 'round';
  const fern = (x: number, y: number, a: number, len: number, depth: number) => {
    if (depth === 0 || len < 3) return;
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + depth * 0.1})`;
    ctx.lineWidth = Math.max(0.6, depth * 0.7);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const n = 3 + Math.floor(r() * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const bx = x + (x2 - x) * t;
      const by = y + (y2 - y) * t;
      fern(bx, by, a + between(r, 0.5, 1.0), len * between(r, 0.3, 0.45), depth - 1);
      fern(bx, by, a - between(r, 0.5, 1.0), len * between(r, 0.3, 0.45), depth - 1);
    }
  };
  const scale = Math.max(w, h);
  for (let i = 0; i < 14; i++) {
    const edge = Math.floor(r() * 4);
    const x = edge === 0 ? 0 : edge === 1 ? w : r() * w;
    const y = edge === 2 ? 0 : edge === 3 ? h : r() * h;
    const a = Math.atan2(h / 2 - y, w / 2 - x) + between(r, -0.6, 0.6);
    fern(x, y, a, scale * between(r, 0.18, 0.32), 3);
  }
  // A soft, slightly darker centre where breath has fogged it
  const fog = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, scale * 0.6);
  fog.addColorStop(0, 'rgba(225,235,245,0.6)');
  fog.addColorStop(1, 'rgba(225,235,245,0)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, w, h);
  return c;
}
