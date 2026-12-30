import { Suspense } from 'react';
import { GateForm } from '@/features/auth/gate-form';

export const metadata = { title: 'Welcome', robots: { index: false, follow: false } };

/** Team-preview entrance: one burgundy screen, one passcode box. */
export default function Page() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-burgundy px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(28px,env(safe-area-inset-top))] text-white">
      {/* depth: a soft light from the top, deeper burgundy at the foot, and two quiet rings */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_70%_at_50%_0%,#b51c5e_0%,transparent_60%),linear-gradient(180deg,transparent_40%,var(--color-burgundy-deep)_100%)]" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[38%] -z-10 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-white/[.07] sm:size-[760px]" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[38%] -z-10 size-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-white/[.09] sm:size-[520px]" />

      <header className="mx-auto w-full max-w-[420px]">
        <img src="/EdgeRewards3.0/assets/brand/open_edge_rewards_white.svg" alt="EDGE REWARDS" className="h-[18px] w-auto opacity-90" />
      </header>

      <section className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">
        <h1 className="text-[44px] leading-[1.02] tracking-[-0.02em] sm:text-[56px]">
          <span className="block font-light">Welcome to the</span>
          <span className="block font-black italic">EDGE World</span>
        </h1>
        <p className="mt-4 max-w-[30ch] text-[17px] leading-6 text-white/75">Fly, stay, shop, gift and pay, all with your points. Enter your team passcode to step in.</p>
        <Suspense>
          <GateForm />
        </Suspense>
      </section>

      <footer className="mx-auto w-full max-w-[420px] text-[12px] leading-[18px] text-white/55">
        Design prototype with demo data by Reward360. Not a live banking service: no real payments, cards or accounts.
      </footer>
    </main>
  );
}
