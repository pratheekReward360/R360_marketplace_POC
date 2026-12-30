'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Clock3, Lock } from 'lucide-react';
import { auth } from '@edge/api';
import { useApiMutation } from '@/lib/api';
import { Button, DemoHint, Eyebrow, Segmented, TextField, Title } from '@/components/ui';
import { AuthFrame, safeNext, writePending } from './auth-frame';

type Mode = 'mobile' | 'customer';

export function LoginPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const expired = sp.get('expired') === '1';
  const next = safeNext(sp.get('next'));
  const [mode, setMode] = useState<Mode>('mobile');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Arriving here ends any current session (the header's "Sign out" links here).
  const logout = useApiMutation(auth.logout);
  useEffect(() => {
    logout.mutate({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = useApiMutation(auth.sendOtp, {
    onSuccess: (r) => {
      writePending({ ...r, sentAt: Date.now(), login: value });
      router.push(`/login/otp${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`, { transitionTypes: ['nav-forward'] } as never);
    },
    onError: (e) => setError(e.message),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (mode === 'mobile' && !/^[6-9]\d{9}$/.test(v)) return setError('Enter the 10-digit mobile number registered with Axis Bank');
    if (mode === 'customer' && !/^\d{6,12}$/.test(v)) return setError('Your Customer ID is 6 to 12 digits. It is on your cheque book and statements.');
    setError(null);
    send.mutate({ body: { login: v } });
  };

  return (
    <AuthFrame>
      {expired && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} role="status" className="mb-6 flex gap-3 rounded-lg border border-warning/25 bg-warning-soft p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-warning">
            <Clock3 className="size-[18px]" />
          </span>
          <div>
            <p className="t-body font-bold text-ink">Your session ended</p>
            <p className="mt-0.5 t-body-s text-ink-2">For your security we sign you out after 10 minutes without activity. Sign in again to pick up where you left off.</p>
          </div>
        </motion.div>
      )}

      <Eyebrow>{expired ? 'Sign in again' : 'Sign in'}</Eyebrow>
      <Title as="h2" size="h2" lead="Log in to " accent="EDGE REWARDS" className="mt-2" />
      <p className="mt-2 t-body text-ink-2 text-pretty">Use the mobile number or Customer ID registered with Axis&nbsp;Bank.</p>

      <form onSubmit={submit} noValidate className="mt-7 flex flex-col gap-4">
        <Segmented
          className="w-full"
          options={[
            { value: 'mobile', label: 'Mobile number' },
            { value: 'customer', label: 'Customer ID' },
          ]}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setValue('');
            setError(null);
          }}
        />
        {mode === 'mobile' ? (
          <TextField
            key="mobile"
            label="Registered mobile number"
            inputMode="numeric"
            autoComplete="tel-national"
            autoFocus
            maxLength={10}
            placeholder="10-digit mobile number"
            value={value}
            onChange={(e) => (setValue(e.target.value.replace(/\D/g, '')), setError(null))}
            prefix="+91"
            error={error}
          />
        ) : (
          <TextField
            key="customer"
            label="Customer ID"
            inputMode="numeric"
            autoComplete="username"
            autoFocus
            maxLength={12}
            placeholder="Customer ID (6–12 digits)"
            value={value}
            onChange={(e) => (setValue(e.target.value.replace(/\D/g, '')), setError(null))}
            error={error}
            hint="Find it on your cheque book or account statement."
          />
        )}
        <Button type="submit" size="lg" full loading={send.isPending} trailing={<ArrowRight className="size-5" />} className="mt-1">
          Log in with Axis
        </Button>
      </form>

      <p className="mt-5 flex items-start gap-2 t-caption text-ink-3">
        <Lock className="mt-0.5 size-3.5 shrink-0" />
        <span>
          We send an OTP to your registered mobile. Axis Bank never asks for your card PIN, CVV or password. By continuing you agree to the{' '}
          <Link href="/legal/terms" className="font-semibold text-burgundy hover:underline">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/legal/privacy" className="font-semibold text-burgundy hover:underline">
            Privacy policy
          </Link>
          .
        </span>
      </p>
      <DemoHint className="mt-6">any 10-digit number starting 6–9 works.</DemoHint>
    </AuthFrame>
  );
}
