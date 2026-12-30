'use client';

import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'motion/react';
import { subscriptions } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { AhaTip, Badge, BrandLogo, Chip, ChipRow, Coin, ErrorState, PageHeader, Skeleton } from '@/components/ui';

export function Discover() {
  const [cat, setCat] = useState<subscriptions.SubCategory | null>(null);
  const { data, error, refetch } = useApi(subscriptions.plans);
  // Plans you don't have yet come first; the ones you own sit at the end with a badge.
  const items = (data?.items ?? []).filter((p) => !cat || p.category === cat).sort((a, b) => Number(!!a.ownedId) - Number(!!b.ownedId));
  return (
    <>
      <PageHeader
        back={{ href: '/subscriptions', label: 'Subscriptions' }}
        eyebrow="Subscriptions"
        lead="Subscribe "
        accent="with points"
        phoneTitle="Discover plans"
        sub="Streaming, music and memberships. Pay with EDGE REWARD Points, card, or both."
      />
      <div className="container-edge pb-16">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <>
            <AhaTip className="mb-6">Paying for a year upfront saves up to 17% on Spotify, YouTube Premium and Apple TV+.</AhaTip>
            <ChipRow className="mb-5 lg:mb-6">
              <Chip selected={!cat} onClick={() => setCat(null)} count={data?.items.length}>
                All
              </Chip>
              {(data?.categories ?? []).map((c) => (
                <Chip key={c.id} selected={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)} count={c.count}>
                  {c.name}
                </Chip>
              ))}
            </ChipRow>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {data
                ? items.map((p, i) => (
                    <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                      <Link
                        href={p.ownedId ? `/subscriptions/${p.ownedId}` : p.href}
                        transitionTypes={['nav-forward']}
                        className="flex h-full flex-col rounded-lg border border-line bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised lg:p-5"
                      >
                        <BrandLogo src={p.logo} name={p.name} size={48} />
                        <span className="mt-3 block truncate whitespace-nowrap t-body font-bold text-ink lg:t-h4">{p.name}</span>
                        {/* Owned plans: the status sits under the name (never over the logo row). */}
                        <span className="mt-1 min-h-10">
                          {p.ownedId ? <Badge tone="success">Active</Badge> : <span className="line-clamp-2 text-balance t-body-s text-ink-2">{p.tagline}</span>}
                        </span>
                        <span className="mt-auto pt-4">
                          <span className="flex items-center gap-1.5 t-body font-bold text-ink">
                            <Coin size={16} />
                            <span className="t-num">{fmtNum(p.from.points)}</span>
                            <span className="t-caption font-semibold text-ink-3">/ month</span>
                          </span>
                          <span className="block t-micro text-ink-3">Worth {fmtINR(p.from.inr)} a month</span>
                        </span>
                      </Link>
                    </motion.div>
                  ))
                : Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="rounded-lg border border-line bg-white p-5">
                      <Skeleton className="size-12 rounded-[10px]" />
                      <Skeleton className="mt-4 h-4 w-2/3" />
                      <Skeleton className="mt-2 h-3 w-full" />
                      <Skeleton className="mt-6 h-4 w-1/2" />
                    </div>
                  ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
