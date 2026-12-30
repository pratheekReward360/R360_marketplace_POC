'use client';

import { ArrowRight, Loader2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { cn } from '@/lib/cn';
import { safeNext } from '@/lib/access';

/** Burgundy-on-burgundy passcode box with the go button inside it. */
export function GateForm() {
  const params = useSearchParams();
  const wrong = params.get('error') === '1';
  const [busy, setBusy] = useState(false);
  const [value, setValue] = useState('');

  // Close the keyboard before leaving: iPhone in-app browsers otherwise open the next page at keyboard height.
  const enter = (e: FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    setBusy(true);
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    window.setTimeout(() => form.submit(), 350);
  };

  return (
    <form method="post" action="/EdgeStore/gate/enter" className="mt-10" onSubmit={enter}>
      <input type="hidden" name="next" value={safeNext(params.get('next'))} />
      <label htmlFor="passcode" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-white/65">
        Passcode
      </label>
      <div
        className={cn(
          'mt-2.5 flex h-16 items-center rounded-2xl bg-white/[.08] pl-5 pr-2 ring-1 ring-inset transition focus-within:bg-white/[.12] focus-within:ring-white/60',
          wrong ? 'ring-[#ffb3c8]' : 'ring-white/20',
        )}
      >
        <input
          id="passcode"
          name="passcode"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={wrong || undefined}
          aria-describedby={wrong ? 'passcode-error' : undefined}
          placeholder="Enter passcode"
          className="h-full min-w-0 flex-1 bg-transparent text-[20px] font-semibold tracking-[0.08em] text-white caret-white outline-none placeholder:text-[17px] placeholder:font-normal placeholder:tracking-normal placeholder:text-white/45"
        />
        <button
          type="submit"
          aria-label="Enter"
          disabled={busy || !value}
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-white text-burgundy shadow-[0_6px_20px_rgba(40,0,16,.35)] transition hover:scale-[1.03] active:scale-95 disabled:bg-white/15 disabled:text-white/50 disabled:shadow-none disabled:hover:scale-100"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowRight className="size-5" strokeWidth={2.5} />}
        </button>
      </div>
      <p id="passcode-error" role={wrong ? 'alert' : undefined} className={cn('mt-3 min-h-5 text-[14px] font-semibold', wrong ? 'text-[#ffc9d8]' : 'text-transparent')}>
        {wrong ? 'That passcode didn’t match. Try again.' : ' '}
      </p>
    </form>
  );
}
