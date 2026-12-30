'use client';

import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { Children, useCallback, useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useReducedMotion } from '@/lib/media';

/**
 * For anything that moves on its own. It waits while someone points at it or has the focus in it (spread `hold` on the
 * moving part), starts still for people who ask for less motion, and `toggle` goes on a <PlayPause>.
 */
export function useAutoplay() {
  const calm = useReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  const [held, setHeld] = useState(false);
  const playing = choice ?? !calm;
  const hold = {
    onPointerEnter: () => setHeld(true),
    onPointerLeave: () => setHeld(false),
    onFocus: () => setHeld(true),
    onBlur: () => setHeld(false),
  };
  return { calm, playing, moving: playing && !held, toggle: () => setChoice(!playing), hold };
}

/** Small pause / play button for moving content: a 28px circle inside a 44px hit area. */
export function PlayPause({ playing, onToggle, what, onDark, className }: { playing: boolean; onToggle: () => void; /** What moves: "slides" */ what: string; onDark?: boolean; className?: string }) {
  const Icon = playing ? Pause : Play;
  return (
    <button type="button" onClick={onToggle} aria-label={`${playing ? 'Pause' : 'Play'} ${what}`} className={cn('group/pp grid size-11 shrink-0 place-items-center rounded-full', className)}>
      <span className={cn('grid size-7 place-items-center rounded-full ring-1 ring-inset transition', onDark ? 'bg-burgundy-ink text-white ring-white/40 group-hover/pp:ring-white' : 'bg-white text-ink-2 ring-line-strong group-hover/pp:text-burgundy group-hover/pp:ring-burgundy')}>
        <Icon className="size-3 fill-current" aria-hidden />
      </span>
    </button>
  );
}

/** On a laptop the arrows sit on the edge of the rail; with room to spare they stand beside it. */
const ARROW = 'absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-raised ring-1 ring-line transition hover:ring-line-strong disabled:pointer-events-none disabled:opacity-0 lg:grid';

/**
 * Horizontal rail / carousel. On phone it peeks the next card; on web it shows arrows.
 *   <Rail itemClassName="basis-[78%] lg:basis-1/4">{cards}</Rail>
 */
export function Rail({ children, itemClassName, className, dots, arrows = true, tight, loop = false, autoplayMs }: { children: ReactNode; itemClassName?: string; className?: string; dots?: boolean; arrows?: boolean; /** something stands beside the rail: keep the arrows on its edges */ tight?: boolean; loop?: boolean; autoplayMs?: number }) {
  const [ref, api] = useEmblaCarousel({ align: 'start', containScroll: 'trimSnaps', loop, dragFree: false });
  const [index, setIndex] = useState(0);
  const [snaps, setSnaps] = useState<number[]>([]);
  const [can, setCan] = useState({ prev: false, next: false });
  const { playing, moving, toggle, hold } = useAutoplay();

  const sync = useCallback(() => {
    if (!api) return;
    setIndex(api.selectedScrollSnap());
    setSnaps(api.scrollSnapList());
    setCan({ prev: api.canScrollPrev(), next: api.canScrollNext() });
  }, [api]);

  useEffect(() => {
    if (!api) return;
    const first = requestAnimationFrame(sync);
    api.on('select', sync).on('reInit', sync);
    return () => {
      cancelAnimationFrame(first);
      api.off('select', sync).off('reInit', sync);
    };
  }, [api, sync]);

  useEffect(() => {
    if (!api || !autoplayMs || !moving) return;
    const t = setInterval(() => (api.canScrollNext() ? api.scrollNext() : api.scrollTo(0)), autoplayMs);
    return () => clearInterval(t);
  }, [api, autoplayMs, moving, index]);

  return (
    <div className={cn('relative', className)}>
      <div ref={ref} {...(autoplayMs ? hold : {})} className="-mx-4 overflow-hidden px-4 lg:mx-0 lg:px-0">
        <div className="flex gap-3 lg:gap-5">
          {Children.map(children, (c) => (
            <div className={cn('min-w-0 shrink-0 grow-0', itemClassName)}>{c}</div>
          ))}
        </div>
      </div>
      {arrows && (can.prev || can.next) && (
        <>
          <button type="button" aria-label="Previous" onClick={() => api?.scrollPrev()} disabled={!can.prev} className={cn(ARROW, '-left-5', !tight && 'min-[1400px]:-left-16')}>
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" aria-label="Next" onClick={() => api?.scrollNext()} disabled={!can.next} className={cn(ARROW, '-right-5', !tight && 'min-[1400px]:-right-16')}>
            <ChevronRight className="size-5" />
          </button>
        </>
      )}
      {dots && snaps.length > 1 && (
        <div className="flex justify-center">
          {snaps.map((_, i) => (
            <button key={i} type="button" aria-label={`Slide ${i + 1}`} aria-current={i === index || undefined} onClick={() => api?.scrollTo(i)} className="grid h-11 min-w-11 place-items-center lg:min-w-8">
              <span className={cn('block h-1.5 rounded-full transition-all', i === index ? 'w-6 bg-burgundy' : 'w-1.5 bg-line-strong')} />
            </button>
          ))}
          {!!autoplayMs && <PlayPause playing={playing} onToggle={toggle} what="slides" />}
        </div>
      )}
    </div>
  );
}
