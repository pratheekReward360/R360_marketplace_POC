'use client';

import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Scratch to reveal. Scratch with finger or mouse; reveals fully at ~45% or with the "Reveal" button
 * (keyboard and screen-reader friendly).
 */
export function ScratchCard({ children, onReveal, className, hint = 'Scratch to reveal your code' }: { children: ReactNode; onReveal?: () => void; className?: string; hint?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [revealed, setRevealed] = useState(false);
  const drawing = useRef(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = c.getBoundingClientRect();
    c.width = width * dpr;
    c.height = height * dpr;
    const ctx = c.getContext('2d')!;
    ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#6E0F38');
    g.addColorStop(0.5, '#C80F55');
    g.addColorStop(1, '#97144D');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    // subtle foil pattern
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 160; i++) ctx.fillRect(Math.random() * width, Math.random() * height, 2, 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = '700 15px Lato, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(hint, width / 2, height / 2 + 5);
    ctx.globalCompositeOperation = 'destination-out';
  }, [hint]);

  const reveal = () => {
    if (revealed) return;
    setRevealed(true);
    if (navigator.vibrate) navigator.vibrate([10, 30, 10]);
    onReveal?.();
  };

  const scratch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || revealed) return;
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    const ctx = c.getContext('2d')!;
    ctx.beginPath();
    ctx.arc(e.clientX - r.left, e.clientY - r.top, 22, 0, Math.PI * 2);
    ctx.fill();
  };

  const check = () => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let clear = 0;
    for (let i = 3; i < data.length; i += 4 * 16) if (data[i] === 0) clear++;
    if (clear / (data.length / (4 * 16)) > 0.45) reveal();
  };

  return (
    <div className={cn('relative overflow-hidden rounded-lg', className)}>
      <div className="relative">{children}</div>
      <motion.canvas
        ref={canvas}
        aria-hidden
        animate={revealed ? { opacity: 0, scale: 1.04 } : { opacity: 1 }}
        transition={{ duration: 0.45 }}
        className={cn('absolute inset-0 h-full w-full touch-none', revealed ? 'pointer-events-none' : 'cursor-crosshair')}
        onPointerDown={(e) => {
          drawing.current = true;
          (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
          scratch(e);
        }}
        onPointerMove={scratch}
        onPointerUp={() => {
          drawing.current = false;
          check();
        }}
      />
      {!revealed && (
        <button type="button" onClick={reveal} className="tap-target absolute bottom-2 right-2 rounded-full bg-white/90 px-3 py-1.5 text-[13px] font-bold text-burgundy shadow-card">
          Reveal
        </button>
      )}
    </div>
  );
}
