'use client';

import Image from 'next/image';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState, ViewTransition } from 'react';
import { cn } from '@/lib/cn';

type Img = { src: string; alt: string };

/**
 * One DOM for both layouts: a swipeable full-bleed strip on phone, a 1 + 4 mosaic on web.
 * The lead photo carries the shared-element name so the card photo morphs into it.
 */
export function HeroGallery({ images, name, morphName, onOpen, className }: { images: Img[]; name: string; morphName?: string; onOpen: (i: number) => void; className?: string }) {
  const [i, setI] = useState(0);
  const n = images.length;
  const mosaic = n >= 5;
  return (
    <div className={cn('relative -mx-4 lg:mx-0', className)}>
      <div
        onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className={cn(
          'no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain lg:grid lg:h-[clamp(360px,34vw,468px)] lg:gap-2 lg:overflow-hidden lg:rounded-xl',
          mosaic ? 'lg:grid-cols-4 lg:grid-rows-2' : n > 1 ? 'lg:grid-cols-3 lg:grid-rows-2' : 'lg:grid-cols-1',
        )}
      >
        {images.map((im, k) => {
          const img = <Image src={im.src} alt={k === 0 ? name : im.alt} fill loading={(k < 3) ? 'eager' : undefined} sizes={k === 0 ? '(min-width:1024px) 720px, 120vw' : '(min-width:1024px) 360px, 120vw'} className="object-cover transition duration-700 ease-[var(--ease-edge)] group-hover:scale-[1.03]" />;
          return (
            <button
              key={im.src + k}
              type="button"
              onClick={() => onOpen(k)}
              aria-label={`Open photo ${k + 1} of ${n}`}
              className={cn(
                'group relative aspect-[4/3] w-full shrink-0 snap-center overflow-hidden bg-[#E9E4EA] sm:aspect-[16/9] lg:aspect-auto lg:w-auto',
                k === 0 && n > 1 && 'lg:col-span-2 lg:row-span-2',
                k >= (mosaic ? 5 : 3) && 'lg:hidden',
              )}
            >
              {k === 0 && morphName ? (
                <ViewTransition name={morphName} share="morph" default="none">
                  <div className="absolute inset-0">{img}</div>
                </ViewTransition>
              ) : (
                img
              )}
            </button>
          );
        })}
      </div>
      <span className="pointer-events-none absolute bottom-3 right-4 rounded-full bg-ink/70 px-2.5 py-1 t-caption font-semibold text-white backdrop-blur lg:hidden">
        {i + 1} / {n}
      </span>
      <button type="button" onClick={() => onOpen(0)} className="absolute bottom-4 right-4 hidden h-10 items-center gap-2 rounded-md bg-white px-4 text-[14px] font-bold text-ink shadow-raised ring-1 ring-line transition hover:bg-blush/60 lg:inline-flex">
        <Images className="size-4" /> Show all {n} photos
      </button>
    </div>
  );
}

/** Full-screen photo viewer: swipe on phone, arrows and keys on web, thumbnails along the bottom. */
export function GalleryOverlay({ open, onOpenChange, images, start, title }: { open: boolean; onOpenChange: (v: boolean) => void; images: Img[]; start: number; title: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(start);
  const n = images.length;
  const go = (k: number, smooth = true) => {
    const el = track.current;
    const next = Math.max(0, Math.min(n - 1, k));
    setI(next);
    el?.scrollTo({ left: next * el.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
  };
  // Each time it opens, start on the photo that was tapped (adjusted while rendering, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setI(start);
  }
  useEffect(() => {
    if (!open) return;
    const t = requestAnimationFrame(() => {
      const el = track.current;
      el?.scrollTo({ left: start * el.clientWidth, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(t);
  }, [open, start]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          className="fixed inset-0 z-[300] flex flex-col bg-[#111015] text-white outline-none data-[state=open]:animate-[vt-fade_200ms_ease-out]"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') go(i + 1);
            if (e.key === 'ArrowLeft') go(i - 1);
          }}
        >
          <div className="flex h-16 shrink-0 items-center gap-3 px-4 pt-[env(safe-area-inset-top)] lg:px-8">
            <Dialog.Title className="min-w-0 flex-1 truncate text-[16px] font-bold">{title}</Dialog.Title>
            <Dialog.Description className="t-num t-body-s text-white/70">
              {i + 1} / {n}
            </Dialog.Description>
            <Dialog.Close className="grid size-11 place-items-center rounded-full bg-white/10 transition hover:bg-white/20" aria-label="Close photos">
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <div className="relative min-h-0 flex-1">
            <div
              ref={track}
              onScroll={(e) => {
                const k = Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth));
                if (k !== i) setI(k);
              }}
              className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-contain"
            >
              {images.map((im, k) => (
                <div key={im.src + k} className="relative h-full w-full shrink-0 snap-center">
                  {Math.abs(k - i) <= 2 && <Image src={im.src} alt={im.alt} fill sizes="100vw" className="object-contain" loading={(k === start) ? 'eager' : undefined} />}
                </div>
              ))}
            </div>
            <button type="button" aria-label="Previous photo" disabled={i === 0} onClick={() => go(i - 1)} className="absolute left-6 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 transition hover:bg-white/20 disabled:opacity-0 lg:grid">
              <ChevronLeft className="size-6" />
            </button>
            <button type="button" aria-label="Next photo" disabled={i === n - 1} onClick={() => go(i + 1)} className="absolute right-6 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 transition hover:bg-white/20 disabled:opacity-0 lg:grid">
              <ChevronRight className="size-6" />
            </button>
          </div>
          <div className="no-scrollbar flex shrink-0 justify-start gap-2 overflow-x-auto px-4 py-4 pb-[calc(16px+env(safe-area-inset-bottom))] max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:justify-center lg:px-8">
            {images.map((im, k) => (
              <button key={im.src + k} type="button" aria-label={`Photo ${k + 1}`} onClick={() => go(k)} className={cn('relative h-14 w-20 shrink-0 overflow-hidden rounded-md transition', k === i ? 'opacity-100 ring-2 ring-white' : 'opacity-50 hover:opacity-80')}>
                <Image src={im.src} alt="" fill sizes="96px" className="object-cover" />
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
