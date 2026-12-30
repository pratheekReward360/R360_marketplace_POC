'use client';

import { Gift } from 'lucide-react';
import type { store } from '@edge/api';
import { fmtDay } from '@edge/core';
import { cn } from '@/lib/cn';
import { RadioList, Switch } from '@/components/ui';

const NOTE_MAX = 160;

/** When it comes, and whether it is wrapped. The earliest slot is already picked. `gift` is the note, or null when it is not a gift. */
export function DeliveryChoices({ quote, slotId, onSlot, gift, onGift }: { quote: store.CheckoutQuote; slotId: string; onSlot: (id: string) => void; gift: string | null; onGift: (note: string | null) => void }) {
  const days = [...new Set(quote.slots.map((s) => s.date))];
  const chosen = quote.slots.find((s) => s.id === slotId) ?? quote.slots[0]!;
  const pill = (on: boolean) => cn('min-h-12 rounded-md px-2 text-center text-[14px] font-bold leading-5 ring-inset transition', on ? 'bg-blush text-burgundy ring-2 ring-burgundy' : 'bg-white text-ink-2 ring-1 ring-line-strong hover:ring-burgundy');
  return (
    <div className="mt-5 border-t border-line pt-5">
      <p className="t-eyebrow text-ink-3">Delivery slot</p>
      <RadioList aria-label="Delivery day" className="mt-3 grid grid-cols-3 gap-2">
        {days.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={chosen.date === d} onClick={() => onSlot(quote.slots.find((s) => s.date === d && s.window === chosen.window)!.id)} className={pill(chosen.date === d)}>
            {fmtDay(d)}
          </button>
        ))}
      </RadioList>
      <RadioList aria-label="Time of day" className="mt-2 grid grid-cols-2 gap-2">
        {quote.slots
          .filter((s) => s.date === chosen.date)
          .map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={chosen.id === s.id} onClick={() => onSlot(s.id)} className={pill(chosen.id === s.id)}>
              {s.window}
            </button>
          ))}
      </RadioList>
      {quote.canGiftWrap && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="flex min-h-11 items-center gap-3">
            <Gift className="size-5 shrink-0 text-burgundy" aria-hidden />
            <p className="min-w-0 flex-1 t-body font-bold text-ink">
              Gift wrap <span className="font-semibold text-ink-3">· Free</span>
            </p>
            <Switch checked={gift !== null} onChange={(on) => onGift(on ? '' : null)} label="Gift wrap" />
          </div>
          {gift !== null && (
            <label className="mt-2 block">
              <span className="flex justify-between t-caption font-semibold text-ink-2">
                Note on the card <span className="t-num font-normal text-ink-3">{NOTE_MAX - gift.length} left</span>
              </span>
              <textarea value={gift} maxLength={NOTE_MAX} rows={2} onChange={(e) => onGift(e.target.value)} className="mt-1.5 block w-full resize-none rounded-md bg-white px-3.5 py-3 text-[16px] leading-6 text-ink outline-none ring-1 ring-inset ring-line-strong focus:ring-2 focus:ring-burgundy" />
            </label>
          )}
        </div>
      )}
    </div>
  );
}
