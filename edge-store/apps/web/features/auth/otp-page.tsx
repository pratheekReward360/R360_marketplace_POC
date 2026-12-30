'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { useQueryClient } from '@tanstack/react-query';
import { MessageSquareText, RotateCw } from 'lucide-react';
import { auth, isApiError } from '@edge/api';
import { useApiMutation } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { Button, DemoHint, Eyebrow, OtpInput, Skeleton, SuccessTick, Title, toast } from '@/components/ui';
import { AuthFrame, readPending, safeNext, writePending, type Pending } from './auth-frame';

const MAX_TRIES = 3;

export function OtpPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get('next'));
  const qc = useQueryClient();
  const shake = useAnimationControls();

  const [pending, setPending] = useState<Pending | null | undefined>(undefined);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const opened = useClientValue(() => Date.now());
  const [tick, setNow] = useState(0);
  const now = tick || (opened ?? 0);
  const [done, setDone] = useState<string | null>(null);
  const submitted = useRef<string | null>(null);

  if (opened !== null && pending === undefined) setPending(readPending());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const resendIn = pending ? Math.max(0, Math.ceil((pending.sentAt + pending.resendInSec * 1000 - now) / 1000)) : 0;
  const expired = pending ? now > pending.sentAt + pending.expiresInSec * 1000 : false;
  const locked = tries >= MAX_TRIES;

  const verify = useApiMutation(auth.verifyOtp, {
    onSuccess: async (r) => {
      writePending(null);
      setDone(r.customer.name.split(' ')[0] ?? '');
      await qc.invalidateQueries();
      setTimeout(() => router.replace(next, { transitionTypes: ['nav-up'] } as never), 900);
    },
    onError: async (e) => {
      const left = MAX_TRIES - (tries + 1);
      setTries((t) => t + 1);
      if (isApiError(e) && e.code === 'otp_expired') setError('This OTP has expired. Request a new one.');
      else setError(left > 0 ? `That OTP is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Request a new OTP.');
      navigator.vibrate?.([30, 40, 30]);
      await shake.start({ x: [0, -10, 10, -7, 7, -3, 0], transition: { duration: 0.42 } });
      setOtp('');
      submitted.current = null;
    },
  });

  const resend = useApiMutation(auth.sendOtp, {
    onSuccess: (r) => {
      const p = { ...r, sentAt: Date.now(), login: pending?.login ?? '' };
      writePending(p);
      setPending(p);
      setNow(Date.now());
      setTries(0);
      setError(null);
      setOtp('');
      toast.success(`New OTP sent to ${r.maskedMobile}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const submit = (code: string) => {
    if (!pending || code.length !== 6 || locked || expired || verify.isPending || submitted.current === code) return;
    submitted.current = code;
    setError(null);
    verify.mutate({ body: { requestId: pending.requestId, otp: code } });
  };

  // SMS autofill on Android Chrome (WebOTP). iOS fills from the keyboard via autocomplete="one-time-code".
  useEffect(() => {
    if (!pending || typeof window === 'undefined' || !('OTPCredential' in window)) return;
    const ac = new AbortController();
    (navigator.credentials.get({ otp: { transport: ['sms'] }, signal: ac.signal } as CredentialRequestOptions) as Promise<(Credential & { code?: string }) | null>)
      .then((c) => {
        if (c?.code) {
          setOtp(c.code);
          submit(c.code);
        }
      })
      .catch(() => {});
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending?.requestId]);

  if (pending === undefined)
    return (
      <AuthFrame>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-4 h-14 w-full" />
      </AuthFrame>
    );

  if (pending === null)
    return (
      <AuthFrame>
        <span className="grid size-14 place-items-center rounded-full bg-blush text-burgundy">
          <MessageSquareText className="size-6" />
        </span>
        <Title as="h2" size="h2" lead="Let’s start " accent="again" className="mt-5" />
        <p className="mt-2 t-body text-ink-2">This sign-in link has expired. Enter your mobile number and we will send a fresh OTP.</p>
        <Button href={`/login${next !== '/store' ? `?next=${encodeURIComponent(next)}` : ''}`} size="lg" full className="mt-6">
          Back to sign in
        </Button>
      </AuthFrame>
    );

  if (done !== null)
    return (
      <AuthFrame>
        <div className="flex flex-col items-center text-center" role="status">
          <SuccessTick size={84} />
          <Title as="h2" size="h2" lead="Welcome back, " accent={done || 'there'} className="mt-6" />
          <p className="mt-2 t-body text-ink-2">Taking you in…</p>
        </div>
      </AuthFrame>
    );

  const mm = Math.floor(resendIn / 60);
  const ss = String(resendIn % 60).padStart(2, '0');

  return (
    <AuthFrame>
      <Eyebrow>Verify it’s you</Eyebrow>
      <Title as="h2" size="h2" lead="Enter the " accent="OTP" className="mt-2" />
      <p className="mt-2 t-body text-ink-2">
        We sent a 6-digit code to <b className="t-num whitespace-nowrap text-ink">{pending.maskedMobile}</b>.{' '}
        <Link href={`/login${next !== '/store' ? `?next=${encodeURIComponent(next)}` : ''}`} transitionTypes={['nav-back']} className="font-bold text-burgundy hover:underline">
          Change
        </Link>
      </p>

      <form
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          submit(otp);
        }}
      >
        <motion.div animate={shake}>
          <OtpInput fill value={otp} onChange={(v) => (setOtp(v), error && !locked && setError(null))} onComplete={submit} error={!!error} />
        </motion.div>
        <p className="mt-3 min-h-5 t-body-s" aria-live="assertive">
          {error ? <span className="font-semibold text-danger">{error}</span> : expired ? <span className="font-semibold text-danger">This OTP has expired. Request a new one.</span> : <span className="text-ink-3">The code is valid for 3 minutes.</span>}
        </p>

        <Button type="submit" size="lg" full className="mt-4" loading={verify.isPending} disabled={otp.length !== 6 || locked || expired}>
          Verify and continue
        </Button>
      </form>

      <div className="mt-5 flex items-center justify-center gap-2 t-body-s text-ink-2">
        {resendIn > 0 && !locked && !expired ? (
          <span>
            Didn’t get it? Resend in{' '}
            <b className="t-num text-ink">
              {mm}:{ss}
            </b>
          </span>
        ) : (
          <Button variant="link" leading={<RotateCw className="size-4" />} loading={resend.isPending} onClick={() => resend.mutate({ body: { login: pending.login || '9820043210' } })}>
            Resend OTP
          </Button>
        )}
      </div>

      <DemoHint className="mt-8">any 6 digits work, except 000000 (shows the wrong‑OTP state).</DemoHint>
    </AuthFrame>
  );
}
