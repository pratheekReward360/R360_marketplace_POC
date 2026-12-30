'use client';

import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Children, useCallback, useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Horizontal rail / carousel. On phone it peeks the next card; on web it shows arrows.
 *   <Rail itemClassName="basis-[78%] lg:basis-1/4">{cards}</Rail>
 */
export function Rail({ children, itemClassName, className, dots, arrows = true, loop = false, autoplayMs }: { children: ReactNode; itemClassName?: string; className?: string; dots?: boolean; arrows?: boolean; loop?: boolean; autoplayMs?: number }) {
  const [ref, api] = useEmblaCarousel({ align: 'start', containScroll: 'trimSnaps', loop, dragFree: false });
  const [index, setIndex] = useState(0);
  const [snaps, setSnaps] = useState<number[]>([]);
  const [can, setCan] = useState({ prev: false, next: false });

  const sync = useCallback(() => {
    if (!api) return;
    setIndex(api.selectedScrollSnap());
    setSnaps(api.scrollSnapList());
    setCan({ prev: api.canScrollPrev(), next: api.canScrollNext() });
  }, [api]);

  useEffect(() => {
    if (!api) return;
    sync();
    api.on('select', sync).on('reInit', sync);
  }, [api, sync]);

  useEffect(() => {
    if (!api || !autoplayMs) return;
    const t = setInterval(() => (api.canScrollNext() ? api.scrollNext() : api.scrollTo(0)), autoplayMs);
    return () => clearInterval(t);
  }, [api, autoplayMs]);

  return (
    <div className={cn('relative', className)}>
      <div ref={ref} className="-mx-4 overflow-hidden px-4 lg:mx-0 lg:px-0">
        <div className="flex gap-3 lg:gap-5">
          {Children.map(children, (c) => (
            <div className={cn('min-w-0 shrink-0 grow-0', itemClassName)}>{c}</div>
          ))}
        </div>
      </div>
      {arrows && (can.prev || can.next) && (
        <>
          <button type="button" aria-label="Previous" onClick={() => api?.scrollPrev()} disabled={!can.prev} className="absolute -left-16 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-raised ring-1 ring-line transition hover:ring-line-strong disabled:opacity-0 min-[1400px]:grid">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" aria-label="Next" onClick={() => api?.scrollNext()} disabled={!can.next} className="absolute -right-16 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-raised ring-1 ring-line transition hover:ring-line-strong disabled:opacity-0 min-[1400px]:grid">
            <ChevronRight className="size-5" />
          </button>
        </>
      )}
      {dots && snaps.length > 1 && (
        <div className="-mb-[19px] -mt-[3px] flex justify-center">
          {snaps.map((_, i) => (
            <button key={i} type="button" aria-label={`Slide ${i + 1}`} onClick={() => api?.scrollTo(i)} className="grid h-11 place-items-center px-[3px]">
              <span className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-6 bg-burgundy' : 'w-1.5 bg-line-strong')} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
