'use client';

import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight, Check, X } from 'lucide-react';
import { createContext, use, useState } from 'react';
import type { aha } from '@edge/api';
import { cn } from '@/lib/cn';
import { Button, Points, Sheet } from '@/components/ui';
import { AhaIcon } from './bits';

/** What an action needs from the chat it lives in. */
export interface ChatApi {
  streaming: boolean;
  decisions: Map<string, 'confirm' | 'decline'>;
  sendText: (text: string) => void;
  decide: (a: { id: string; label: string }, decision: 'confirm' | 'decline') => void;
}
export const ChatContext = createContext<ChatApi | null>(null);

/** Buttons never truncate: labels wrap inside a taller button instead (design review: "Book flig…"). */
const wrap = 'h-auto min-h-11 py-2.5 leading-tight [&>span]:overflow-visible [&>span]:whitespace-normal [&>span]:text-clip';

/**
 * Action buttons for a card or a reply.
 *  - Phone: every action full width, stacked (thumb-first, no truncation).
 *  - Web: primary full width, the rest share a row and wrap.
 *  - `footer` (web plan panel): primary full width, the rest split into equal columns below it.
 */
export function ActionList({ actions, className, layout = 'stack' }: { actions: aha.Action[]; className?: string; layout?: 'stack' | 'footer' }) {
  const [open, setOpen] = useState<aha.Action & { kind: 'confirm' } | null>(null);
  if (!actions.length) return null;
  const primary = actions.filter((a) => a.style === 'primary');
  const rest = actions.filter((a) => a.style !== 'primary');
  const hint = primary.find((a) => a.kind === 'link' && a.prefilled.length) as (aha.Action & { kind: 'link' }) | undefined;
  return (
    <div className={cn('space-y-2', className)}>
      {primary.map((a) => (
        <ActionButton key={a.id} action={a} onConfirm={setOpen} full />
      ))}
      {rest.length > 0 && (
        <div className={cn(layout === 'footer' ? cn('grid gap-2', rest.length > 1 && 'grid-cols-2') : 'flex flex-col gap-2 sm:flex-row sm:flex-wrap')}>
          {rest.map((a) => (
            <ActionButton key={a.id} action={a} onConfirm={setOpen} full={layout === 'footer'} />
          ))}
        </div>
      )}
      {hint && (
        <p className={cn('flex items-start gap-1.5 pt-0.5 t-caption text-ink-3', layout === 'footer' && '[@media(max-height:860px)]:hidden')}>
          <Check className="mt-0.5 size-3.5 shrink-0 text-burgundy" strokeWidth={3} />
          <span>Filled in for you: {hint.prefilled.join(' · ')}</span>
        </p>
      )}
      <ConfirmSheet action={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function ActionButton({ action: a, onConfirm, full }: { action: aha.Action; onConfirm: (a: aha.Action & { kind: 'confirm' }) => void; full?: boolean }) {
  const chat = use(ChatContext);
  const decided = chat?.decisions.get(a.id);
  const variant = a.style === 'primary' ? 'primary' : a.style === 'secondary' ? 'secondary' : 'ghost';
  const cls = cn(wrap, (full || a.style !== 'quiet') && 'max-sm:w-full', full && 'w-full', a.style === 'quiet' && 'text-burgundy hover:bg-blush/60 max-sm:justify-start max-sm:px-3');
  const icon = a.icon ? <AhaIcon name={a.icon} className="size-[18px] shrink-0" /> : undefined;

  if (a.kind === 'link') {
    return (
      <Button href={a.href} transitionTypes={['nav-forward']} variant={variant} size="md" leading={icon} trailing={a.style === 'primary' ? <ArrowRight className="size-4 shrink-0" /> : undefined} className={cls}>
        {a.label}
      </Button>
    );
  }
  if (a.kind === 'prompt') {
    return (
      <Button variant={variant} size="md" leading={icon} className={cls} disabled={chat?.streaming} onClick={() => chat?.sendText(a.prompt)}>
        {a.label}
      </Button>
    );
  }
  if (decided && !a.href) {
    return (
      <span className={cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 t-body font-bold', decided === 'confirm' ? 'text-success' : 'text-ink-3', full && 'w-full')}>
        {decided === 'confirm' ? <Check className="size-[18px]" strokeWidth={2.6} /> : <X className="size-[18px]" />}
        {decided === 'confirm' ? `${a.label}: done` : `${a.label}: not now`}
      </span>
    );
  }
  return (
    <Button variant={variant} size="md" leading={icon} className={cls} disabled={chat?.streaming && !a.href} onClick={() => onConfirm(a)}>
      {a.label}
    </Button>
  );
}

/** Shows exactly what will happen before AHA! (or the next screen) does it. */
function ConfirmSheet({ action, onClose }: { action: (aha.Action & { kind: 'confirm' }) | null; onClose: () => void }) {
  const router = useRouter();
  const chat = use(ChatContext);
  const c = action?.confirm;
  return (
    <Sheet
      open={!!action}
      onOpenChange={(v) => !v && onClose()}
      title={c?.title ?? ''}
      description={c?.body}
      size="sm"
      footer={
        action &&
        c && (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" className={cn(wrap, 'max-sm:w-full')} onClick={onClose}>
              {c.cancel}
            </Button>
            <Button
              className={cn(wrap, 'max-sm:w-full')}
              leading={<Check className="size-[18px]" strokeWidth={2.6} />}
              onClick={() => {
                onClose();
                if (action.href) router.push(action.href, { transitionTypes: ['nav-forward'] } as never);
                else chat?.decide({ id: action.id, label: action.label }, 'confirm');
              }}
            >
              {c.cta}
            </Button>
          </div>
        )
      }
    >
      {c && (
        <div className="space-y-4">
          <dl className="divide-y divide-line rounded-lg ring-1 ring-inset ring-line">
            {c.lines.map((l) => (
              <div key={l.label} className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="t-body-s text-ink-2">{l.label}</dt>
                <dd className="t-num text-right t-body-s font-bold text-ink">{l.value}</dd>
              </div>
            ))}
            {c.total && (
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="t-body-s font-bold text-ink">Total</dt>
                <dd>
                  <Points value={c.total.points} />
                </dd>
              </div>
            )}
          </dl>
          {c.irreversible && (
            <p className="flex items-start gap-2 t-body-s font-semibold text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> This can’t be undone once it’s sent.
            </p>
          )}
          {c.note && <p className="t-caption text-ink-3">{c.note}</p>}
        </div>
      )}
    </Sheet>
  );
}
