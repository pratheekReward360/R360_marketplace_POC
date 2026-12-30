'use client';

import { useRouter } from 'next/navigation';
import { ArrowUpLeft, Search, Store, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { store } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { LiveStatus } from '@/components/ui';
import { Thumb } from './media';
import { nbName } from './text';

type Option = { key: string; href: string; name: string; note?: string; product?: store.ProductSummary; brand?: boolean };

/** The typed words once typing has paused for a moment, so not every key asks the server. */
function useSettled(value: string, ms: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** Store search with categories, brands and products while typing. Arrow keys move, Enter opens, Escape closes. */
export function StoreSearchBox({ size, initial = '', className }: { size: 'lg' | 'md' | 'sm'; initial?: string; className?: string }) {
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const typed = q.trim();
  const asked = useSettled(typed, 130);
  const { data, isPlaceholderData } = useApi(store.suggest, { query: { q: asked } }, { enabled: open && asked.length > 1, placeholderData: (prev) => prev, staleTime: 60_000 });

  const options: Option[] =
    data && typed.length > 1
      ? [
          ...data.categories.map((c) => ({ key: `c-${c.id}`, href: c.href, name: c.name, note: c.within ? `in ${c.within}` : 'Department' })),
          ...data.brands.map((b) => ({ key: `b-${b.name}`, href: b.href, name: b.name, note: 'Brand', brand: true })),
          ...data.products.map((p) => ({ key: `p-${p.id}`, href: p.href, name: p.name, product: p })),
        ]
      : [];
  const show = open && options.length > 0;

  const go = (href: string) => {
    setOpen(false);
    input.current?.blur();
    router.push(href, { transitionTypes: ['nav-forward'] } as never);
  };
  const lg = size === 'lg';

  return (
    <form
      ref={box}
      role="search"
      className={cn('relative min-w-0', className)}
      onSubmit={(e) => {
        e.preventDefault();
        const pick = show ? options[at] : undefined;
        if (pick) go(pick.href);
        else if (typed) go(`/store/c/all?q=${encodeURIComponent(typed)}`);
      }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <label className={cn('flex items-center rounded-full bg-white ring-1 ring-inset transition focus-within:ring-2 focus-within:ring-burgundy', lg ? 'h-14 gap-3 px-5 shadow-card ring-line-strong' : size === 'md' ? 'h-12 gap-2.5 px-4 ring-line-strong' : 'h-11 gap-2.5 px-4 ring-line-strong')}>
        <Search className={cn('shrink-0 text-ink-3', lg ? 'size-5' : 'size-[18px]')} />
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && show) {
              e.preventDefault();
              setOpen(false);
            } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && options.length) {
              e.preventDefault();
              setOpen(true);
              const n = options.length + 1; // one stop on the words themselves
              setAt((i) => ((i + 1 + (e.key === 'ArrowDown' ? 1 : -1) + n) % n) - 1);
            }
          }}
          role="combobox"
          aria-expanded={show}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={show && at >= 0 ? `${id}-${at}` : undefined}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="Search products and brands"
          aria-label="Search the Reward Store"
          className={cn('w-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3', size === 'sm' ? 'text-[15px]' : 'text-[16px]')}
        />
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQ('');
              input.current?.focus();
            }}
            className={cn('-mr-2 grid shrink-0 place-items-center rounded-full text-ink-3 hover:text-ink', size === 'sm' ? 'size-8' : 'size-11')}
          >
            <X className="size-[18px]" />
          </button>
        )}
        {lg && (
          <button type="submit" className={cn('-mr-1 shrink-0 rounded-full bg-cta px-4 py-2 text-[14px] font-bold text-white transition hover:bg-burgundy', !typed && 'max-lg:hidden')}>
            Search
          </button>
        )}
      </label>
      <LiveStatus>{show && asked === typed && !isPlaceholderData && `${options.length} suggestion${options.length === 1 ? '' : 's'}`}</LiveStatus>
      {show && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Suggestions"
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-[min(460px,56dvh)] overflow-y-auto overscroll-contain rounded-lg bg-white p-1.5 shadow-overlay ring-1 ring-line animate-[rise-in_160ms_var(--ease-edge)]"
        >
          {options.map((o, i) => (
            <li
              key={o.key}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === at}
              onPointerDown={(e) => e.preventDefault()} // the box keeps the focus until the tap lands
              onPointerMove={(e) => e.pointerType === 'mouse' && setAt(i)}
              onClick={() => go(o.href)}
              className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-1.5', i === at && 'bg-canvas')}
            >
              {o.product ? <Thumb src={o.product.image.src} alt="" fit={o.product.image.fit} size={40} /> : <span className="grid w-10 shrink-0 place-items-center text-ink-3">{o.brand ? <Store className="size-[18px]" /> : <Search className="size-[18px]" />}</span>}
              <span className="min-w-0 flex-1 truncate t-body-s font-semibold text-ink">{o.product ? nbName(o.name) : o.name}</span>
              {o.product ? <span className="t-num shrink-0 t-caption text-ink-2">{fmtNum(o.product.price.points)} pts</span> : <span className="shrink-0 truncate t-caption text-ink-3">{o.note}</span>}
              {!o.product && <ArrowUpLeft className="size-4 shrink-0 rotate-90 text-ink-3" aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
