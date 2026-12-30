'use client';

import { Check, Maximize2, MoreHorizontal, Share, SquarePlus, Zap } from 'lucide-react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Sheet, toast } from '@/components/ui';
import { useHydrated } from '@/lib/client-value';
import { TAB_ROOTS } from '@/lib/nav';
import { closeInstall, hasInstallPrompt, isIOS, isStandalone, openInstall, promptInstall, useInstall } from '@/lib/install';

const SNOOZE_KEY = 'edgestore.install.snoozedUntil';
const SNOOZE_DAYS = 3;

/**
 * "Get the EDGE app": offered once, a few seconds into the first visit (on a main tab, never mid-flow), then again after
 * three days if dismissed. Also opened from Account. Never shown inside the installed app.
 */
export function InstallSheet() {
  const { open, deferred, installed } = useInstall();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const mode = hydrated && isIOS() ? 'ios' : deferred ? 'prompt' : 'manual';
  const [busy, setBusy] = useState(false);

  // Offer it on its own, once per visit.
  useEffect(() => {
    if (isStandalone() || installed || !TAB_ROOTS.includes(pathname)) return;
    let until = 0;
    try {
      until = Number(localStorage.getItem(SNOOZE_KEY) ?? 0);
    } catch {}
    if (Date.now() < until || sessionStorage.getItem(SNOOZE_KEY)) return;
    const t = window.setTimeout(() => {
      // Only where installing is possible: iPhone, or a browser that handed us its prompt.
      if (isIOS() || hasInstallPrompt()) {
        sessionStorage.setItem(SNOOZE_KEY, '1');
        openInstall();
      }
    }, 4000);
    return () => window.clearTimeout(t);
  }, [pathname, installed]);

  const later = () => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 864e5));
    } catch {}
    closeInstall();
  };

  const install = async () => {
    setBusy(true);
    const added = await promptInstall();
    setBusy(false);
    if (added) toast('EDGE is on your home screen');
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => (v ? openInstall() : later())}
      size="sm"
      title="Get the EDGE app"
      footer={
        mode === 'prompt' ? (
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button full size="lg" onClick={install} loading={busy}>
              Add to Home Screen
            </Button>
            <Button full size="lg" variant="ghost" onClick={later}>
              Not now
            </Button>
          </div>
        ) : (
          <Button full size="lg" onClick={later}>
            Got it
          </Button>
        )
      }
    >
      <AppBadge />
      {mode === 'prompt' ? (
        <ul className="mt-5 divide-y divide-line">
          <Benefit icon={<Zap />} title="One tap away" sub="Opens from your home screen, like your other apps." />
          <Benefit icon={<Maximize2 />} title="Full screen" sub="No browser bars. Just EDGE." />
          <Benefit icon={<Check />} title="Always up to date" sub="Nothing to download from a store." />
        </ul>
      ) : mode === 'ios' ? (
        <ol className="mt-5 divide-y divide-line">
          <Step n={1} icon={<Share />} title={<>Tap <b>Share</b> in Safari</>} sub={<>On newer iPhones, tap <MoreHorizontal className="inline size-4 align-[-3px]" aria-label="More" /> first, then Share.</>} />
          <Step n={2} icon={<SquarePlus />} title={<>Choose <b>Add to Home Screen</b></>} sub="Scroll the list if you don’t see it." />
          <Step n={3} icon={<Check />} title={<>Tap <b>Add</b></>} sub="EDGE appears on your home screen." />
        </ol>
      ) : (
        <ol className="mt-5 divide-y divide-line">
          <Step n={1} icon={<MoreHorizontal />} title={<>Open your browser’s <b>menu</b></>} sub="The ⋮ or ••• button." />
          <Step n={2} icon={<SquarePlus />} title={<>Tap <b>Install app</b> or <b>Add to Home screen</b></>} sub="EDGE appears with your apps." />
        </ol>
      )}
    </Sheet>
  );
}

function AppBadge() {
  return (
    <div className="relative overflow-hidden rounded-xl bg-burgundy p-4 text-white">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_20%_0%,#c42a6a_0%,transparent_60%)]" />
      <div className="relative flex items-center gap-4">
        <Image src="/EdgeStore/assets/app/icon-192.png" alt="" width={64} height={64} className="size-16 shrink-0 rounded-[18px] shadow-[0_8px_20px_rgba(40,0,16,.4)] ring-1 ring-white/20" />
        <div className="min-w-0">
          <p className="text-[19px] font-black italic leading-6">EDGE</p>
          <p className="mt-0.5 t-body-s text-white/80">Your points, one tap from your home screen.</p>
        </div>
      </div>
    </div>
  );
}

function Step({ n, icon, title, sub }: { n: number; icon: ReactNode; title: ReactNode; sub: ReactNode }) {
  return (
    <li className="flex min-h-16 items-center gap-3.5 py-3">
      <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-blush text-burgundy [&_svg]:size-5">
        {icon}
        <span className="absolute -left-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-burgundy text-[11px] font-bold text-white ring-2 ring-surface">{n}</span>
      </span>
      <span className="min-w-0">
        <span className="block t-body-s text-ink [&_b]:font-bold">{title}</span>
        <span className="block t-caption text-ink-3">{sub}</span>
      </span>
    </li>
  );
}

function Benefit({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <li className="flex min-h-16 items-center gap-3.5 py-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blush text-burgundy [&_svg]:size-5">{icon}</span>
      <span className="min-w-0">
        <span className="block t-body-s font-bold text-ink">{title}</span>
        <span className="block t-caption text-ink-3">{sub}</span>
      </span>
    </li>
  );
}
