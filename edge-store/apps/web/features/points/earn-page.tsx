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
      <PageHeader back={{ href: '/points', label: 'My Points' }} lead="Ways to " accent="earn more" phoneTitle="Ways to earn" />
      <div className="container-edge pb-tabbar lg:pb-12">
        <div>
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
          <div className="mt-6">
            <Referral />
          </div>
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
    const text = `Get an Axis Bank credit card with my code ${CODE}.`;
    try {
      if (navigator.share) await navigator.share({ title: 'Axis Bank referral', text });
      else await copy();
    } catch {
      /* share sheet closed */
    }
  };
  return (
    <Card id="refer" className="scroll-mt-[104px] overflow-hidden lg:grid lg:grid-cols-2">
      {/* The photo carries the mood; the headline sits on a solid burgundy panel so it always reads (white on #6E0F38 ≈ 10:1). */}
      <div className="flex flex-col">
      <div className="relative h-[184px] bg-burgundy-deep lg:h-auto lg:min-h-[260px] lg:flex-1">
        <Image src="/EdgeStore/assets/photos/partners/axis-refer.jpg" alt="Three friends on one long bicycle, thumbs up" fill loading="eager" sizes="(min-width:1024px) 720px, 100vw" className="object-cover object-[50%_30%]" />
      </div>
      <div className="bg-burgundy-deep px-5 py-4 text-white lg:px-6">
        <h2 className="t-h3 font-normal text-white text-pretty">
          Bonus points for <span className="font-black italic">every friend’s card</span>
        </h2>
      </div>
      </div>
      <div className="p-5 lg:p-8">
        <p className="t-body-s text-ink-2">Up to 50,000 bonus points, worth ₹10,000.</p>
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
          {['Share your code', 'Friend gets a card', 'You get points'].map((s, i) => (
            <li key={s} className="flex flex-col items-center">
              <span className="grid size-7 place-items-center rounded-full bg-lavender t-caption font-bold text-burgundy">{i + 1}</span>
              <span className="mt-1.5 t-caption text-ink-2">{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 t-micro text-ink-3">Up to 5 referrals a year. Points credited within 30 days of card activation. T&amp;C apply.</p>
      </div>
    </Card>
  );
}
