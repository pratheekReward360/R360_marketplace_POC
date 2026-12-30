'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Copy, Share2 } from 'lucide-react';
import { Badge, Button, Card, ErrorState, IconTile, PageHeader, Skeleton, toast } from '@/components/ui';
import { useWaysToEarn } from './use-ways';

const CODE = 'AARAV2400';

export function EarnPage() {
  const { data, isPending, error, refetch } = useWaysToEarn();
  const ways = (data ?? []).filter((w) => w.id !== 'refer');

  return (
    <>
      <PageHeader back={{ href: '/points', label: 'My Points' }} eyebrow="My Points" lead="Ways to " accent="earn more" sub="Every Axis relationship earns. These earn the most." phoneTitle="Ways to earn" />
      <div className="container-edge pb-tabbar lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-8">
          <div className="min-w-0">
            {error ? (
              <Card>
                <ErrorState error={error} onRetry={refetch} />
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:gap-5">
                {(isPending ? [null, null, null, null] : ways).map((w, i) =>
                  w ? (
                    <motion.div key={w.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                      <Link href={w.href} transitionTypes={['nav-forward']} className="group flex h-full flex-col rounded-lg border border-line bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised lg:p-6">
                        <div className="flex items-start justify-between gap-3">
                          <IconTile name={w.icon} />
                          <Badge>{w.rate}</Badge>
                        </div>
                        <p className="mt-4 t-h4 text-ink">{w.title}</p>
                        <p className="mt-1 t-body-s text-ink-2">{w.body}</p>
                        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 t-body-s font-bold text-burgundy">
                          {w.id === 'card' ? 'See my cards' : w.id === 'milestone' ? 'Track milestone' : 'Start earning'}
                          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </Link>
                    </motion.div>
                  ) : (
                    <Skeleton key={i} className="h-[196px] w-full rounded-lg" />
                  ),
                )}
              </div>
            )}
          </div>
          <aside className="mt-6 lg:mt-0">
            <div className="lg:sticky lg:top-[136px]">
              <Referral />
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

function Referral() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CODE);
      setCopied(true);
      toast.success('Referral code copied');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      toast('Your code is ' + CODE);
    }
  };
  const share = async () => {
    const text = `Get an Axis Bank credit card with my code ${CODE} and we both get rewarded.`;
    try {
      if (navigator.share) await navigator.share({ title: 'Axis Bank referral', text });
      else await copy();
    } catch {
      /* share sheet closed */
    }
  };
  return (
    <Card id="refer" className="scroll-mt-[140px] overflow-hidden">
      {/* The photo carries the mood; the headline sits on a solid burgundy panel so it always reads (white on #6E0F38 ≈ 10:1). */}
      <div className="relative h-[184px] bg-burgundy-deep">
        <Image src="/EdgeRewards3.0/assets/photos/1599318011235-904154a09c36.jpg" alt="Friends taking a selfie together" fill loading="eager" sizes="(min-width:1024px) 420px, 100vw" className="object-cover object-[50%_28%]" />
      </div>
      <div className="bg-burgundy-deep px-5 py-4 text-white lg:px-6">
        <p className="t-eyebrow text-white">Refer a friend</p>
        <p className="mt-1 t-h3 font-normal text-white">
          Vouchers worth up{'\u00a0'}to <span className="font-black italic">₹10,000</span>
        </p>
      </div>
      <div className="p-5 lg:p-6">
        <p className="t-body-s text-ink-2">When a friend gets an Axis Bank credit card with your code, you get an Amazon voucher for each card approved.</p>
        <p className="mt-5 t-caption font-semibold text-ink-3">Your code</p>
        <div className="mt-1.5 flex items-center gap-2 border-y border-line py-2.5">
          <span className="t-num t-h4 flex-1 tracking-[0.12em] text-burgundy">{CODE}</span>
          <Button size="sm" variant={copied ? 'soft' : 'secondary'} onClick={copy} leading={copied ? <Check className="size-4" /> : <Copy className="size-4" />}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <Button full className="mt-4" onClick={share} leading={<Share2 className="size-[18px]" />}>
          Share with friends
        </Button>
        <ol className="mt-5 grid grid-cols-3 gap-2 text-center">
          {['Share your code', 'Friend gets a card', 'You get a voucher'].map((s, i) => (
            <li key={s} className="flex flex-col items-center">
              <span className="grid size-7 place-items-center rounded-full bg-lavender t-caption font-bold text-burgundy">{i + 1}</span>
              <span className="mt-1.5 t-caption text-ink-2">{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 t-micro text-ink-3">Up to 5 referrals a year. Voucher sent within 30 days of card activation. T&amp;C apply.</p>
      </div>
    </Card>
  );
}
