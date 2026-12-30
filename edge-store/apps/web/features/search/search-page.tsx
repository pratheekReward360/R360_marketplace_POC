'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Clock, LifeBuoy, Search, ShoppingBag, X } from 'lucide-react';
import { search, store, type SearchHit } from '@edge/api';
import { fmtNum, nb } from '@edge/core';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';
import { AhaOrb, ArrowLink, Button, Card, Chip, ChipRow, Coin, ErrorState, IconTile, PageHeader, Skeleton } from '@/components/ui';
import { Thumb } from '@/features/points/visuals';
import { useAddToCart, useLiveWallet, useWishlist } from '@/features/store/hooks';
import { ProductCardSkeleton, StoreProductCard } from '@/features/store/product-card';
import { AffordableShelf } from '@/features/store/sections';

const RECENT_KEY = 'edgestore.search.recent';
const TYPE_ICON: Record<SearchHit['type'], typeof ShoppingBag> = { product: ShoppingBag, help: LifeBuoy, page: ArrowUpRight };
const TYPE_NAME: Record<SearchHit['type'], string> = { product: 'Product', help: 'Help', page: 'Page' };

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}
function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {}
}

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Bold the part of `text` that matches what the customer typed. */
function Price({ points, className }: { points: number; className?: string }) {
  return (
    <span className={cn('flex shrink-0 items-baseline gap-1 t-body-s font-bold text-ink', className)}>
      <Coin size={15} className="self-center" />
      <span className="t-num">{fmtNum(points)}</span>
      <span className="t-micro font-semibold text-ink-3">pts</span>
    </span>
  );
}

function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <b className="font-bold text-ink">{text.slice(i, i + q.length)}</b>
      {text.slice(i + q.length)}
    </>
  );
}

export function SearchPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const q = (sp.get('q') ?? '').trim();
  const type = (sp.get('type') ?? '') as SearchHit['type'] | '';
  const [draft, setDraft] = useState(q);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const stored = useClientValue(readRecent);
  const [changed, setRecent] = useState<string[] | null>(null);
  const recent = changed ?? stored ?? [];
  const input = useRef<HTMLInputElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = band.current;
    if (!el) return;
    const on = () => {
      const top = parseFloat(getComputedStyle(el).top) || 0;
      setStuck(window.scrollY > 0 && el.getBoundingClientRect().top <= top + 0.5);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => (window.removeEventListener('scroll', on), window.removeEventListener('resize', on));
  }, []);
  const listId = useId();

  const [draftFor, setDraftFor] = useState(q);
  if (q !== draftFor) {
    setDraftFor(q);
    setDraft(q);
  }
  useEffect(() => {
    if (!q) input.current?.focus();
  }, [q]);

  const typed = useDebounced(draft.trim(), 140);
  const showSuggest = focused && typed.length > 0 && typed !== q;
  const sug = useApi(search.suggest, { query: { q: typed } }, { enabled: showSuggest, placeholderData: (p) => p });
  const res = useApi(search.query, { query: { q: q || ' ', ...(type ? { type } : {}) } }, { enabled: !!q });
  const all = useApi(search.query, { query: { q: q || ' ' } }, { enabled: !!q && !!type });
  const trending = useApi(search.trending);

  // Whole rows only: the list always fits without scrolling (phone 4 terms + 2 hits, web 5 + 3).
  const desktop = useIsDesktop();
  const options = useMemo(() => {
    const s = (sug.data?.suggestions ?? []).slice(0, desktop ? 5 : 4).map((t) => ({ kind: 'term' as const, text: t }));
    const h = (sug.data?.hits ?? []).slice(0, desktop ? 3 : 2).map((hit) => ({ kind: 'hit' as const, hit }));
    return [...s, ...h];
  }, [sug.data, desktop]);

  const go = (term: string, t?: string) => {
    const v = term.trim();
    if (!v) return;
    const next = [v, ...recent.filter((r) => r.toLowerCase() !== v.toLowerCase())].slice(0, 8);
    setRecent(next);
    writeRecent(next);
    setFocused(false);
    setActive(-1);
    input.current?.blur();
    router.replace(`/search?q=${encodeURIComponent(v)}${t ? `&type=${t}` : ''}`, { scroll: false });
  };
  const pick = (i: number) => {
    const o = options[i];
    if (!o) return go(draft);
    if (o.kind === 'term') return go(o.text);
    go(draft);
    router.push(o.hit.href, { transitionTypes: ['nav-forward'] } as never);
  };
  const removeRecent = (r: string) => {
    const next = recent.filter((x) => x !== r);
    setRecent(next);
    writeRecent(next);
  };

  const counts = (type ? all.data : res.data)?.groups ?? [];
  const terms = options.filter((o) => o.kind === 'term').length;

  return (
    <>
      {/* This page has its own search box: hide the header's so there is one search on screen. */}
      <style>{'header form[role="search"]{visibility:hidden}'}</style>
      <PageHeader back={{ href: '/store', label: 'Store' }} lead="Search " accent="everything" phoneTitle="Search" />
      {/* Sticky search band: full-bleed and opaque like the app bars, with a hairline once it is stuck. */}
      <div ref={band} className={cn('sticky top-14 z-30 border-b bg-canvas transition-colors lg:top-[72px]', stuck ? 'border-line' : 'border-transparent')}>
        <div className="container-edge pb-3 pt-2 lg:pt-3">
          <div className={cn(!q && 'lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8')}>
            <div className="min-w-0">
              <div className="relative">
                <form
                  role="search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (active >= 0) pick(active);
                    else go(draft);
                  }}
                >
                  <label className="flex h-14 items-center gap-3 rounded-full bg-white px-5 shadow-card ring-1 ring-inset ring-line-strong transition focus-within:ring-2 focus-within:ring-burgundy">
                    <Search className="size-5 shrink-0 text-ink-3" />
                    <input
                      ref={input}
                      value={draft}
                      onChange={(e) => (setDraft(e.target.value), setActive(-1), setFocused(true))}
                      onFocus={() => setFocused(true)}
                      onBlur={() => setTimeout(() => setFocused(false), 150)}
                      onKeyDown={(e) => {
                        if (!showSuggest) return;
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setActive((a) => Math.min(options.length - 1, a + 1));
                        }
                        if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setActive((a) => Math.max(-1, a - 1));
                        }
                        if (e.key === 'Escape') setFocused(false);
                      }}
                      placeholder="Search products or brands"
                      aria-label="Search EDGE REWARDS"
                      role="combobox"
                      aria-expanded={showSuggest}
                      aria-controls={listId}
                      aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                      enterKeyHint="search"
                      className="h-full min-w-0 flex-1 bg-transparent t-body text-ink outline-none placeholder:text-ink-3"
                    />
                    {draft && (
                      <button type="button" aria-label="Clear" onClick={() => (setDraft(''), input.current?.focus())} className="relative tap grid size-8 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
                        <X className="size-4" />
                      </button>
                    )}
                  </label>
                </form>

                <AnimatePresence>
                  {showSuggest && options.length > 0 && (
                    <motion.ul
                      id={listId}
                      role="listbox"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      // Phone: in the flow under the box (pushes the page down, never covers a heading). Web: a dropdown.
                      className="mt-2 rounded-lg bg-white py-2 ring-1 ring-line max-lg:shadow-card lg:absolute lg:inset-x-0 lg:top-[calc(100%+8px)] lg:z-40 lg:mt-0 lg:shadow-overlay"
                    >
                      {options.map((o, i) => (
                        <li key={o.kind === 'term' ? `t-${o.text}` : `h-${o.hit.id}`} id={`${listId}-${i}`} role="option" aria-selected={active === i}>
                          {i === 0 && terms > 0 && <p className="px-4 pb-1 pt-2 t-eyebrow text-ink-3">Suggestions</p>}
                          {i === terms && <p className={cn('px-4 pb-1 pt-3 t-eyebrow text-ink-3', terms > 0 && 'mt-1 border-t border-line')}>Top results</p>}
                          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)} onMouseEnter={() => setActive(i)} className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-left', active === i && 'bg-canvas')}>
                            {o.kind === 'term' ? (
                              <>
                                <Search className="size-4 shrink-0 text-ink-3" />
                                <span className="min-w-0 flex-1 truncate t-body text-ink-2">
                                  <Mark text={o.text} q={typed} />
                                </span>
                              </>
                            ) : (
                              <>
                                <HitVisual hit={o.hit} size={40} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate t-body-s font-bold text-ink">{o.hit.title}</span>
                                  <span className="block truncate t-caption text-ink-3">{o.hit.subtitle}</span>
                                </span>
                                <span className="shrink-0 t-caption font-semibold text-ink-3">{TYPE_NAME[o.hit.type]}</span>
                              </>
                            )}
                          </button>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>

              {q && counts.length > 0 && (
                <ChipRow className="mt-3">
                  <Chip selected={!type} onClick={() => go(q)}>
                    All
                  </Chip>
                  {counts.map((g) => (
                    <Chip key={g.type} selected={type === g.type} onClick={() => go(q, type === g.type ? undefined : g.type)} >
                      {g.label}
                    </Chip>
                  ))}
                </ChipRow>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="container-edge pb-tabbar lg:pb-12">
        {/* Results use the whole page; the side column is only for the start page */}
        <div className={cn(!q && 'lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8')}>
          <div className="min-w-0">
            <div className="mt-3 lg:mt-4">
              {q ? (
                <Results q={q} res={res} />
              ) : (
                <Start trending={trending.data} onPick={go}>
                  {recent.length > 0 && (
                    <div className="lg:hidden">
                      <Recent recent={recent} onPick={go} onRemove={removeRecent} onClear={() => (setRecent([]), writeRecent([]))} />
                    </div>
                  )}
                </Start>
              )}
            </div>
          </div>

          {!q && (
            <aside className="mt-8 lg:mt-0">
              <div className="flex flex-col gap-6 lg:mt-4">
                <div className="max-lg:hidden">
                  <Recent recent={recent} onPick={go} onRemove={removeRecent} onClear={() => (setRecent([]), writeRecent([]))} empty />
                </div>
                <CantFind />
              </div>
            </aside>
          )}
        </div>
      </div>
    </>
  );
}

/** The way out when nothing fits: AHA!, or a person. */
function CantFind({ q }: { q?: string }) {
  return (
    <Card className="p-5">
      <p className="t-h4 text-ink">Can’t find it?</p>
      <Button href={`/aha${q ? `?q=${encodeURIComponent(q)}` : ''}`} transitionTypes={['nav-up']} variant="soft" full className="mt-4" leading={<AhaOrb size={24} />}>
        Ask AHA!
      </Button>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button href="/help" variant="secondary">
          Help centre
        </Button>
        <Button href="/help/contact" variant="secondary">
          Contact us
        </Button>
      </div>
    </Card>
  );
}

/** Products in search are the store's own cards: same order, same price, heart and "+". */
function ProductHits({ hits, q }: { hits: SearchHit[]; q: string }) {
  const { data } = useApi(store.listProducts, { query: { ids: hits.map((h) => h.id).join(','), limit: hits.length } });
  const wl = useWishlist();
  const cart = useAddToCart();
  // Whole rows on web: four across.
  const n = hits.length > 4 ? Math.floor(hits.length / 4) * 4 : hits.length;
  return (
    <section aria-label="Reward Store" className="lg:col-span-2">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="t-h3 text-ink">Reward Store</h2>
        <ArrowLink href={`/store/c/all?q=${encodeURIComponent(q)}`} className="-my-3 min-h-11 text-[14px]">
          See all
        </ArrowLink>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-5">
        {data
          ? data.items.slice(0, n).map((p, i) => <StoreProductCard key={p.id} p={p} priority={i < 4} morph={false} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => cart.add({ productId: p.id, name: p.name })} adding={cart.pendingId === p.id} sizes="(min-width:1024px) 300px, 46vw" />)
          : Array.from({ length: n }, (_, i) => <ProductCardSkeleton key={i} />)}
      </div>
    </section>
  );
}

function HitVisual({ hit, size = 44, eager }: { hit: SearchHit; size?: number; eager?: boolean }) {
  if (hit.image) return <Thumb src={hit.image} alt="" size={size} eager={eager} />;
  const Icon = TYPE_ICON[hit.type];
  return (
    <span className="grid shrink-0 place-items-center rounded-[22%] bg-blush text-burgundy" style={{ width: size, height: size }}>
      <Icon className="size-[18px]" />
    </span>
  );
}

function Results({ q, res }: { q: string; res: ReturnType<typeof useApi<typeof search.query>> }) {
  const balance = useLiveWallet().data?.points;
  if (res.error)
    return (
      <Card>
        <ErrorState error={res.error} onRetry={res.refetch} />
      </Card>
    );
  if (res.isPending)
    return (
      <div className="flex flex-col gap-6">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <Skeleton className="mb-3 h-6 w-40" />
            <Card className="divide-y divide-line">
              {[0, 1, 2].map((j) => (
                <div key={j} className="flex items-center gap-3.5 px-4 py-4">
                  <Skeleton className="size-11 rounded-[22%]" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3.5 w-2/3" />
                  </div>
                </div>
              ))}
            </Card>
          </div>
        ))}
      </div>
    );
  if (res.data.total === 0)
    return (
      <div className="flex flex-col gap-8">
        <h2 className="t-h3 text-ink [overflow-wrap:anywhere]">No results for “{q}”</h2>
        <AffordableShelf balance={balance} />
        <div className="lg:max-w-[420px]">
          <CantFind q={q} />
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-8">
      {res.data.incomplete && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 t-body-s text-ink-2">
          Some results didn’t load.
          <button type="button" onClick={() => void res.refetch()} className="relative max-lg:tap font-bold text-burgundy hover:underline">
            Try again
          </button>
        </p>
      )}
      {res.data.corrected && (
        <p className="t-body text-ink-2">
          Showing <b className="text-ink">“{res.data.corrected}”</b>
        </p>
      )}
      {/* Web: products take the full width, short lists sit two across. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-flow-dense lg:grid-cols-2 lg:gap-x-6">
      {res.data.groups.map((g, gi) => g.type === 'product' ? <ProductHits key={g.type} hits={g.items} q={res.data.corrected ?? q} /> : (
        <section key={g.type} aria-label={g.label} className={"min-w-0"}>
          <h2 className="mb-3 t-h3 text-ink">{g.label}</h2>
          <HitList items={g.items} q={q} gi={gi} />
        </section>
      ))}
        <CantFind q={q} />
      </div>
      <AffordableShelf balance={balance} exclude={res.data.groups.flatMap((g) => (g.type === 'product' ? g.items.map((h) => h.id) : []))} />
    </div>
  );
}

function HitList({ items, q, gi, className }: { items: SearchHit[]; q: string; gi: number; className?: string }) {
  return (
    <Card className={cn('divide-y divide-line overflow-hidden', className)}>
      {items.map((h) => (
        <Link key={h.id} href={h.href} transitionTypes={['nav-forward']} className="group flex min-h-[72px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/70 lg:px-5">
          <HitVisual hit={h} eager={gi < 3} />
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 t-body font-bold text-ink">
              <Mark text={nb(h.title)} q={q} />
            </span>
            <span className="line-clamp-2 t-body-s text-ink-2">{nb(h.subtitle)}</span>
            {/* Phone: the price sits under the text, so titles get the full width */}
            {h.price && <Price points={h.price.points} className="mt-1 sm:hidden" />}
          </span>
          {h.price && <Price points={h.price.points} className="max-sm:hidden" />}
          <ArrowUpRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      ))}
    </Card>
  );
}

function Recent({ recent, onPick, onRemove, onClear, empty }: { recent: string[]; onPick: (q: string) => void; onRemove: (q: string) => void; onClear: () => void; empty?: boolean }) {
  if (!recent.length && !empty) return null;
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="t-h4 text-ink">Recent searches</h2>
        {recent.length > 0 && (
          <button type="button" onClick={onClear} className="relative max-lg:tap t-body-s font-bold text-burgundy hover:underline">
            Clear all
          </button>
        )}
      </div>
      <Card className="divide-y divide-line overflow-hidden">
        {recent.length === 0 ? (
          <p className="flex items-center gap-3 px-5 py-4 t-body-s text-ink-3">
            <Clock className="size-[18px]" /> Your searches show up here.
          </p>
        ) : (
          recent.map((r) => (
            <div key={r} className="flex items-center">
              <button type="button" onClick={() => onPick(r)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 text-left t-body text-ink hover:bg-canvas/70 lg:px-5">
                <Clock className="size-[18px] shrink-0 text-ink-3" />
                <span className="truncate">{r}</span>
              </button>
              <button type="button" aria-label={`Remove ${r}`} onClick={() => onRemove(r)} className="mr-2 grid size-10 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
                <X className="size-4" />
              </button>
            </div>
          ))
        )}
      </Card>
    </section>
  );
}

function Start({ trending, onPick, children }: { trending?: { terms: string[]; shortcuts: { id: string; title: string; icon: string; href: string }[] }; onPick: (q: string) => void; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-8">
      {children}
      <section>
        <h2 className="mb-3 flex items-center gap-2 t-h4 text-ink">
          <Search className="size-5 text-burgundy" /> Try searching for
        </h2>
        {trending ? (
          <ChipRow>
            {trending.terms.map((t) => (
              <Chip key={t} onClick={() => onPick(t)}>
                {t}
              </Chip>
            ))}
          </ChipRow>
        ) : (
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-28 rounded-full" />
            ))}
          </div>
        )}
      </section>
      <section>
        <h2 className="mb-3 t-h4 text-ink">Jump to</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
          {(trending?.shortcuts ?? Array.from({ length: 4 }, () => null)).map((s, i) =>
            s ? (
              <Link key={s.id} href={s.href} transitionTypes={['nav-forward']} className="flex items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-raised">
                <IconTile name={s.icon} />
                <span className="t-body font-bold text-ink">{s.title}</span>
              </Link>
            ) : (
              <Skeleton key={i} className="h-[78px] rounded-lg" />
            ),
          )}
        </div>
      </section>
    </div>
  );
}
