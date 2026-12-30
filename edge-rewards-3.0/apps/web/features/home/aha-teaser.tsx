'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { BellRing, CalendarCheck, Check, Compass, Infinity as InfinityIcon, Plane, Route, SlidersHorizontal, Wallet } from 'lucide-react';
import { AhaOrb, Button, Coin, Title } from '@/components/ui';

const STEPS = [
  { name: 'Discover', line: 'Finds rewards, deals and trips that fit you.', icon: Compass },
  { name: 'Plan', line: 'Builds the trip, the gift or the cart.', icon: Route },
  { name: 'Book', line: 'Compares every option. Books in one tap.', icon: CalendarCheck },
  { name: 'Pay', line: 'Picks the best mix of points and card.', icon: Wallet },
  { name: 'Manage', line: 'Changes, cancellations and refunds.', icon: SlidersHorizontal },
  { name: 'Beyond', line: 'Delays, renewals and expiring points.', icon: InfinityIcon },
];

/** Web: copy + funnel on the left, a live-looking chat on the right. Phone: a short teaser. */
export function AhaTeaser() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
      <div>
        <p className="mb-3 flex items-center gap-2 t-eyebrow text-burgundy">
          <AhaOrb size={26} /> AHA! · now an agent
        </p>
        <Title as="h2" lead="Ask " accent="AHA!" trail={<><br />It does the rest.</>} />
        <p className="mt-4 max-w-[520px] t-body-l text-ink-2">AHA! plans, compares, books and pays with the best mix of points and card. Then it keeps watching, so delays, renewals and expiring points never catch you out.</p>
        <ol className="mt-8 hidden space-y-1 lg:block">
          {STEPS.map((s, i) => (
            <motion.li
              key={s.name}
              initial={{ opacity: 0, x: -8 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              className={i === 2 ? 'flex items-center gap-4 rounded-lg bg-blush px-3 py-2.5 ring-1 ring-blush-strong' : 'flex items-center gap-4 px-3 py-2.5'}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-burgundy ring-1 ring-blush-strong">
                <s.icon className="size-[18px]" />
              </span>
              <span className="w-24 shrink-0 t-body font-bold text-ink">{s.name}</span>
              <span className="t-body-s text-ink-2">{s.line}</span>
            </motion.li>
          ))}
        </ol>
        <Button href="/aha" className="mt-6 lg:hidden" size="md" leading={<AhaOrb size={26} />}>
          Ask AHA!
        </Button>
      </div>
      <ChatDemo />
    </div>
  );
}

function ChatDemo() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white shadow-raised">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <AhaOrb size={40} glow />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-black italic text-ink">AHA!</p>
          <p className="t-caption text-ink-3">Your EDGE REWARDS agent</p>
        </div>
        <span className="rounded-full bg-success-soft px-2.5 py-1 text-[12px] font-bold text-success">● Agent mode</span>
      </div>
      <div className="space-y-4 p-5">
        <div className="ml-auto max-w-[85%] rounded-[18px] rounded-br-md bg-burgundy px-4 py-3 t-body-s text-white">Plan 3 nights in Goa for two, 24–27 Oct. Use up to 40,000 points.</div>
        <p className="flex items-center gap-2 t-caption text-ink-3">
          <Check className="size-4 text-success" /> Searched 214 flights and 86 hotels on Travel EDGE
        </p>
        <p className="t-body-s text-ink">The whole trip is about 2,46,900 points. I’ll use your 40,000 and put the rest on your Burgundy card — the stay earns 10X.</p>
        <div className="rounded-lg border border-line">
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="grid size-10 place-items-center rounded-[12px] bg-blush text-burgundy">
              <Plane className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate t-body-s font-bold text-ink">IndiGo 6E 5102 · Non-stop</p>
              <p className="truncate t-caption text-ink-3">BOM 07:05 → GOI 08:20 · return Tue · 2 travellers</p>
            </div>
            <span className="flex items-center gap-1 t-body-s font-bold">
              <Coin size={16} /> 79,900
            </span>
          </div>
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="relative size-10 overflow-hidden rounded-[12px]">
              <Image src="/EdgeRewards3.0/assets/photos/1582719508461-905c673771fd.jpg" alt="" fill sizes="40px" className="object-cover" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate t-body-s font-bold text-ink">Cliffside Resort, Vagator</p>
              <p className="truncate t-caption text-ink-3">3 nights · Breakfast · Free cancellation</p>
            </div>
            <span className="flex items-center gap-1 t-body-s font-bold">
              <Coin size={16} /> 1,67,000
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="t-body-s font-bold">You pay</span>
            <span className="flex items-center gap-1.5 text-[18px] font-bold">
              <Coin size={18} /> 40,000 <span className="t-body-s font-bold text-ink">+ ₹41,380</span>
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button href="/aha?q=Plan%203%20nights%20in%20Goa%20for%20two" full leading={<Check className="size-4" />}>
            Book this plan
          </Button>
          <Button href="/travel/hotels?city=GOI" variant="secondary">
            Change hotel
          </Button>
        </div>
        <div className="hidden rounded-lg bg-lavender px-4 py-3 sm:block">
          <p className="flex items-center gap-2 t-eyebrow text-burgundy">
            <BellRing className="size-3.5" /> 24 Oct · 05:12 · while you slept
          </p>
          <p className="mt-1 t-body-s text-ink">Your flight is 40 min late. I moved your cab to 06:10 and your lounge access is still on.</p>
        </div>
      </div>
      <Link href="/aha" className="flex items-center justify-between border-t border-line px-5 py-3.5 t-body-s text-ink-3 hover:bg-canvas">
        Ask AHA! to plan, book, redeem or pay… <span className="grid size-8 place-items-center rounded-full bg-cta text-white">↑</span>
      </Link>
    </div>
  );
}
