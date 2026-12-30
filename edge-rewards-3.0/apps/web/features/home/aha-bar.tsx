'use client';

import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Mic } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fmtNum } from '@edge/core';
import { useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaOrb } from '@/components/ui';

/** Rotating prompts: the full question (sent to AHA!, shown on web) and a short form that fits a phone bar. */
const prompts = (points?: number) => [
  { full: 'Plan a Goa trip for two using my points', short: 'Plan a Goa trip' },
  { full: points ? `What’s the best use of my ${fmtNum(points)} points?` : 'What’s the best use of my points?', short: 'Best use of my points?' },
  { full: 'Pay my card bill with points', short: 'Pay my card bill' },
  { full: 'Gift ₹2,000 to Riya on her birthday', short: 'Gift ₹2,000 to Riya' },
];

/** The hero's main action: talk to AHA!. Rotating prompt, blinking caret, glow. */
export function AhaBar({ className, onDark }: { className?: string; onDark?: boolean }) {
  const router = useRouter();
  const { data: w } = useWallet();
  const PROMPTS = prompts(w?.points);
  const [i, setI] = useState(0);
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % PROMPTS.length), 3600);
    return () => clearInterval(t);
  }, []);
  const go = (text: string) => router.push(`/aha?q=${encodeURIComponent(text)}`, { transitionTypes: ['nav-up'] } as never);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go(q || PROMPTS[i]!.full);
      }}
      className={cn('relative flex h-16 items-center gap-3 rounded-[20px] bg-white pl-2.5 pr-2 shadow-[0_18px_40px_-14px_rgb(40_4_20/.55)]', onDark && 'ring-4 ring-white/15', className)}
    >
      <AhaOrb size={44} glow />
      <div className="relative min-w-0 flex-1">
        <p className="t-eyebrow text-burgundy">Ask AHA!</p>
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Ask AHA!" className="peer -my-2.5 w-full bg-transparent py-2.5 text-[16px] text-ink outline-none" />
        {!q && (
          <span className="pointer-events-none absolute bottom-0 left-0 right-0 flex h-6 min-w-0 items-center overflow-hidden text-[16px] text-ink-2 peer-focus:opacity-60">
            <AnimatePresence mode="wait">
              <motion.span key={i} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.28 }} className="min-w-0 truncate">
                <span className="sm:hidden">{PROMPTS[i]!.short}</span>
                <span className="max-sm:hidden">{PROMPTS[i]!.full}</span>
              </motion.span>
            </AnimatePresence>
            <span className="ml-0.5 h-5 w-[2px] shrink-0 animate-pulse bg-burgundy" />
          </span>
        )}
      </div>
      {/* Voice lives inside AHA! on phone, so the prompt gets the room */}
      <button type="button" aria-label="Speak to AHA!" onClick={() => go('')} className="tap-target grid size-10 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-ink/5 max-sm:hidden">
        <Mic className="size-5" />
      </button>
      <button type="submit" aria-label="Ask" className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-cta text-white shadow-cta transition hover:bg-burgundy active:scale-95">
        <ArrowRight className="size-5" />
      </button>
    </form>
  );
}
