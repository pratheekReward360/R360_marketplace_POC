'use client';

import { motion } from 'motion/react';
import { ArrowUp, Mic, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Chip, toast } from '@/components/ui';

type SpeechResult = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: SpeechResult) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

/**
 * Composer pinned to the bottom of the chat: follow-up chips, a growing text box, mic, send / stop.
 * Chips scroll sideways on phone (bleeding to the screen edge with a fade, so words are never clipped)
 * and wrap on web.
 */
export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  streaming,
  busy,
  suggestions,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (text: string) => void;
  onStop: () => void;
  streaming: boolean;
  busy?: boolean;
  suggestions: string[];
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);

  // Grow the text box with its content (1–5 lines).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [value, inputRef]);

  useEffect(() => () => rec.current?.stop(), []);

  const submit = () => {
    const t = value.trim();
    if (!t || streaming || busy) return;
    onSubmit(t);
  };

  const mic = () => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const W = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!SR) {
      toast('Voice isn’t available in this browser. Type your question instead.');
      return;
    }
    const r = new SR();
    r.lang = 'en-IN';
    r.interimResults = true;
    r.continuous = false;
    let finalText = '';
    r.onresult = (e) => {
      let s = '';
      for (let i = 0; i < e.results.length; i++) s += e.results[i]?.[0]?.transcript ?? '';
      finalText = s;
      onChange(s);
    };
    r.onerror = () => {
      setListening(false);
      toast('I couldn’t hear that. Try again or type instead.');
    };
    r.onend = () => {
      setListening(false);
      if (finalText.trim()) onSubmit(finalText.trim());
    };
    rec.current = r;
    setListening(true);
    r.start();
  };

  const showChips = suggestions.length > 0 && !streaming;

  return (
    <div className="relative shrink-0 pb-[max(12px,var(--safe-b))] pt-2">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-8 h-8 bg-gradient-to-t from-canvas to-canvas/0" />
      {showChips && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            'no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2.5 [mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-56px),transparent)] lg:flex-wrap lg:overflow-visible lg:px-0 lg:[mask-image:none]',
            value && 'max-lg:hidden',
          )}
          aria-label="Suggestions"
        >
          {suggestions.map((s) => (
            <Chip key={s} onClick={() => onSubmit(s)} className="whitespace-nowrap bg-white">
              {s}
            </Chip>
          ))}
          <span className="w-10 shrink-0 lg:hidden" aria-hidden />
        </motion.div>
      )}
      <form
        className="px-3 lg:px-0"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className={cn('flex items-end gap-1 rounded-[26px] bg-white p-1.5 pl-4 shadow-raised ring-1 ring-line transition focus-within:ring-2 focus-within:ring-burgundy/50', listening && 'ring-2 ring-burgundy/60')}>
          <label htmlFor="aha-input" className="sr-only">
            Ask AHA!
          </label>
          <textarea
            id="aha-input"
            ref={inputRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={listening ? 'Listening…' : 'Ask AHA! anything…'}
            className="max-h-[148px] min-h-11 flex-1 resize-none bg-transparent py-2.5 focus-visible:outline-none text-[16px] leading-6 text-ink outline-none placeholder:text-ink-3"
            enterKeyHint="send"
            style={{ outline: 'none' }}
          />
          <button
            type="button"
            onClick={mic}
            aria-label={listening ? 'Stop listening' : 'Speak to AHA!'}
            aria-pressed={listening}
            className={cn('relative grid size-11 shrink-0 place-items-center rounded-full transition', listening ? 'bg-blush text-burgundy' : 'text-ink-3 hover:bg-ink/5 hover:text-ink-2')}
          >
            {listening && <span className="absolute inset-0 animate-ping rounded-full bg-burgundy/20" />}
            <Mic className="relative size-5" />
          </button>
          {streaming ? (
            <button type="button" onClick={onStop} aria-label="Stop AHA!" className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white transition hover:bg-ink-2 active:scale-95">
              <Square className="size-4 fill-current" />
            </button>
          ) : (
            <button type="submit" aria-label="Send" disabled={!value.trim() || busy} className="grid size-11 shrink-0 place-items-center rounded-full bg-cta text-white shadow-cta transition hover:bg-burgundy active:scale-95 disabled:bg-line-strong disabled:shadow-none">
              <ArrowUp className="size-5" strokeWidth={2.4} />
            </button>
          )}
        </div>
        <p className="mt-2 px-2 text-center t-micro text-ink-3">Check important details</p>
      </form>
    </div>
  );
}
