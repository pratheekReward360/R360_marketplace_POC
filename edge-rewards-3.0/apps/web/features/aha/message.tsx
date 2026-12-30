'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { AlertTriangle, ArrowRight, Check, Eye, RotateCcw, X } from 'lucide-react';
import type { aha } from '@edge/api';
import { cn } from '@/lib/cn';
import { ActionList } from './actions';
import { MiniOrb, RichText, TypingDots } from './bits';
import { AhaCardView, CardRef } from './cards';
import { StepTrace } from './steps';

export function UserBubble({ message }: { message: aha.Message }) {
  const t = message.parts.find((p) => p.type === 'text');
  const text = t?.type === 'text' ? t.text : '';
  const d = message.decision;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end pl-10">
      <div
        className={cn(
          'max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-[6px] px-4 py-2.5 t-body lg:max-w-[520px]',
          d?.decision === 'decline' ? 'bg-white text-ink-2 ring-1 ring-line' : 'bg-burgundy text-white shadow-[0_8px_18px_-12px_rgb(151_20_77/.8)]',
        )}
      >
        {d && (d.decision === 'confirm' ? <Check className="-mt-0.5 mr-1.5 inline size-4" strokeWidth={3} /> : <X className="-mt-0.5 mr-1.5 inline size-4" />)}
        {text}
      </div>
    </motion.div>
  );
}

const bubble = 'w-fit max-w-full rounded-[20px] rounded-tl-[6px] bg-white px-4 py-3 t-body text-ink shadow-card ring-1 ring-line lg:max-w-[600px]';

export function AhaReply({
  message: m,
  live,
  selectedKey,
  onSelectCard,
  onRetry,
}: {
  message: aha.Message;
  live: boolean;
  selectedKey: string | null;
  onSelectCard: (key: string) => void;
  onRetry?: () => void;
}) {
  const last = m.parts[m.parts.length - 1];
  const thinking = live && (!last || (last.type === 'steps' && last.steps.every((s) => s.state !== 'running')));
  return (
    <div className="flex gap-3" aria-busy={live || undefined}>
      <MiniOrb size={30} className="mt-0.5" glow={live} />
      <div className="min-w-0 flex-1 space-y-3">
        {m.parts.map((p, i) => {
          switch (p.type) {
            case 'steps':
              return <StepTrace key={i} steps={p.steps} running={live} durationMs={m.durationMs} stopped={m.status === 'stopped'} />;
            case 'text':
              return (
                <motion.div key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={bubble}>
                  <RichText text={p.text} caret={live && i === m.parts.length - 1} />
                </motion.div>
              );
            case 'card': {
              const key = `${m.id}:${p.card.id}`;
              return (
                <div key={i} className="max-lg:-ml-[42px]">
                  <AhaCardView card={p.card} className="lg:hidden" />
                  <div className="hidden lg:block">
                    <CardRef card={p.card} selected={selectedKey === key} onSelect={() => onSelectCard(key)} />
                  </div>
                </div>
              );
            }
            case 'actions':
              return <ActionList key={i} actions={p.actions} className="max-w-[560px] max-lg:-ml-[42px]" />;
            case 'watch':
              return (
                <Link key={i} href={p.item.href} transitionTypes={['nav-forward']} className="group flex w-fit items-center gap-2 rounded-full bg-lavender py-1.5 pl-2 pr-3.5 t-body-s text-ink ring-1 ring-inset ring-lavender-strong">
                  <span className="grid size-6 place-items-center rounded-full bg-white text-burgundy">
                    <Eye className="size-3.5" />
                  </span>
                  <span>
                    Now watching · <b className="font-bold">{p.item.title}</b>
                  </span>
                  <ArrowRight className="size-3.5 text-burgundy transition-transform group-hover:translate-x-0.5" />
                </Link>
              );
          }
        })}
        {thinking && (
          <div className={cn(bubble, 'py-3.5')}>
            <TypingDots />
          </div>
        )}
        {m.status === 'stopped' && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 t-caption text-ink-3">
            <span>You stopped this reply.</span>
            {onRetry && (
              <button type="button" onClick={onRetry} className="tap-target inline-flex min-h-8 items-center gap-1 font-bold text-burgundy hover:underline">
                <RotateCcw className="size-3.5" /> Ask again
              </button>
            )}
          </p>
        )}
        {m.status === 'error' && m.error && (
          <div role="alert" className="flex max-w-[560px] items-start gap-3 rounded-lg bg-white px-4 py-3 ring-1 ring-inset ring-danger/25">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" />
            <div className="min-w-0 flex-1">
              <p className="t-body-s font-bold text-ink">That didn’t work</p>
              <p className="t-body-s text-ink-2">{m.error.message}</p>
            </div>
            {m.error.retryable && onRetry && (
              <button type="button" onClick={onRetry} className="tap-target inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-blush px-3 text-[14px] font-bold text-burgundy hover:bg-blush-strong">
                <RotateCcw className="size-4" /> Try again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
