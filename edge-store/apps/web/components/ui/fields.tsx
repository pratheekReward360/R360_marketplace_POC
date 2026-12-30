'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

const fieldBox =
  'w-full rounded-md bg-white text-[16px] text-ink ring-1 ring-inset ring-line-strong outline-none transition placeholder:text-ink-3 focus:ring-2 focus:ring-burgundy aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger';

export function Field({ label, hint, error, children, htmlFor, noteId, className }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string; /** Id of the line below the field, for `aria-describedby` */ noteId?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="t-body-s font-semibold text-ink-2">
          {label}
        </label>
      )}
      {children}
      {error ? <p id={noteId} className="t-caption text-danger">{error}</p> : hint ? <p id={noteId} className="t-caption text-ink-3">{hint}</p> : null}
    </div>
  );
}

export function TextField({ label, hint, error, leading, trailing, prefix, pill, className, ...rest }: { /** Search fields are round-ended everywhere */ pill?: boolean; label?: ReactNode; hint?: ReactNode; error?: ReactNode; leading?: ReactNode; trailing?: ReactNode; /** Fixed text before the value, with a divider — e.g. "+91" for mobile numbers (one look everywhere). */ prefix?: string } & Omit<ComponentProps<'input'>, 'prefix'>) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={rest.id ?? id} noteId={`${id}-note`} className={className}>
      <div className="relative">
        {leading && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3">{leading}</span>}
        {prefix && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center gap-3 t-num font-semibold text-ink-2">
            {prefix}
            <span className="h-5 w-px bg-line-strong" />
          </span>
        )}
        <input id={rest.id ?? id} aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-note` : undefined} className={cn(fieldBox, 'h-11 px-3.5', leading && 'pl-11', prefix && 'pl-[4.25rem]', pill && 'rounded-full', trailing && 'pr-11')} {...rest} />
        {trailing && <span className="absolute right-3 top-1/2 -translate-y-1/2">{trailing}</span>}
      </div>
    </Field>
  );
}

export function TextArea({ label, hint, error, className, ...rest }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode } & ComponentProps<'textarea'>) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={rest.id ?? id} noteId={`${id}-note`} className={className}>
      <textarea id={rest.id ?? id} aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-note` : undefined} className={cn(fieldBox, 'min-h-28 px-3.5 py-3')} {...rest} />
    </Field>
  );
}

export function Select({ label, hint, error, options, className, ...rest }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; options: { value: string; label: string }[] } & ComponentProps<'select'>) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={rest.id ?? id} noteId={`${id}-note`} className={className}>
      <div className="relative">
        <select id={rest.id ?? id} aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-note` : undefined} className={cn(fieldBox, 'h-11 appearance-none px-3.5 pr-10')} {...rest}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
      </div>
    </Field>
  );
}

/**
 * 6-digit OTP with SMS autofill (`autocomplete="one-time-code"`) and paste support.
 * Boxes flex to fit narrow phones.
 */
export function OtpInput({ length = 6, value, onChange, onComplete, error, autoFocus = true, fill }: { length?: number; value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; error?: boolean; autoFocus?: boolean; /** Run the boxes across the full width (inside sheets), instead of the 360px default. */ fill?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [focus, setFocus] = useState(-1);
  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);
  // A wrong code clears the boxes: start again from the first one.
  const cleared = !!error && !value;
  useEffect(() => {
    if (cleared) refs.current[0]?.focus();
  }, [cleared]);
  const set = (next: string) => {
    const v = next.replace(/\D/g, '').slice(0, length);
    onChange(v);
    if (v.length === length) onComplete?.(v);
    refs.current[Math.min(v.length, length - 1)]?.focus();
  };
  return (
    <div className={cn('flex w-full min-w-0 gap-1.5 sm:gap-2.5', !fill && 'max-w-[360px]')} onPaste={(e) => (e.preventDefault(), set(e.clipboardData.getData('text')))}>
      {Array.from({ length }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={error || undefined}
          maxLength={length}
          value={value[i] ?? ''}
          onFocus={() => setFocus(i)}
          onBlur={() => setFocus((f) => (f === i ? -1 : f))}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '');
            if (d.length > 1) return set(d); // autofill / paste into one box
            const arr = value.split('');
            arr[i] = d;
            set(arr.join('').slice(0, length));
            if (d) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[i] && i > 0) {
              refs.current[i - 1]?.focus();
              set(value.slice(0, i - 1));
            }
          }}
          className={cn(
            'h-14 min-w-0 flex-1 rounded-md bg-white text-center text-[22px] font-bold text-ink ring-1 ring-inset transition outline-none',
            error ? 'ring-2 ring-danger' : focus === i ? 'ring-2 ring-burgundy' : 'ring-line-strong',
          )}
        />
      ))}
    </div>
  );
}

/** Demo-only help (test numbers, OTP rules). Hidden unless NEXT_PUBLIC_SHOW_DEMO_HINTS=1, so customers never see it. */
export function DemoHint({ children, className }: { children: ReactNode; className?: string }) {
  if (process.env.NEXT_PUBLIC_SHOW_DEMO_HINTS !== '1') return null;
  return (
    <p className={cn('rounded-md bg-lavender px-3.5 py-2.5 t-caption text-ink-2', className)}>
      <b className="text-burgundy">Demo:</b> {children}
    </p>
  );
}
