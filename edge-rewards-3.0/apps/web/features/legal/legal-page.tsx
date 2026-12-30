'use client';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button, Card, PageHeader } from '@/components/ui';
import { keepBrand } from '@/features/help/shared';

type Doc = { title: { lead: string; accent: string }; sub: string; updated: string; sections: { id: string; h: string; p: string[] }[] };

const DOCS: Record<string, Doc> = {
  terms: {
    title: { lead: 'Terms and ', accent: 'conditions' },
    sub: 'The rules of the EDGE REWARDS programme, in plain words.',
    updated: '1 October 2026',
    sections: [
      { id: 'programme', h: '1. The programme', p: ['EDGE REWARDS is the loyalty programme of Axis Bank Limited (“Axis Bank”, “we”). It lets eligible Axis Bank customers earn EDGE REWARD Points and EDGE Miles and use them for travel, products, vouchers, bill payments, subscriptions and partner transfers.', 'By using EDGE REWARDS you agree to these terms, the terms of your Axis Bank card or account, and any offer-specific terms shown at the time of redemption.'] },
      { id: 'earning', h: '2. Earning points', p: ['Points are earned on eligible spends on Axis Bank cards and on bookings and purchases made through EDGE REWARDS, at the rates shown for your card and tier.', 'Spends on fuel, rent, wallet loads, EMI conversions, cash withdrawals and government payments do not earn points unless an offer says so.', 'Points are usually credited within 3 working days of a transaction settling. Partner bookings and Grab Deals purchases can take up to 60 days.'] },
      { id: 'value', h: '3. Value of points', p: ['One EDGE REWARD Point is worth ₹0.20 when redeemed on EDGE REWARDS, unless a different value is shown for a specific redemption. Points have no cash value and cannot be exchanged for cash.'] },
      { id: 'redeeming', h: '4. Redeeming', p: ['You can pay fully with points, or with points and an Axis Bank card (“Points\u00a0+\u00a0Pay”). Redemptions of 50,000 points or more need a one-time password.', 'Once a voucher is issued it cannot be cancelled. Travel and product orders can be cancelled or returned as per the policy shown on the order. Points are refunded to your balance; any card amount is refunded to the same card.'] },
      { id: 'expiry', h: '5. Expiry', p: ['Points are valid for three years from the end of the month in which they were earned. When you redeem, the oldest points are used first. We remind you before points expire.'] },
      { id: 'transfers', h: '6. Transfers to partners', p: ['EDGE Miles can be transferred to partner airline and hotel programmes at the ratios shown. The name on the partner account must match your Axis Bank name. Transfers cannot be reversed once sent.'] },
      { id: 'changes', h: '7. Changes and closure', p: ['We may change earn rates, redemption values, partners or these terms with notice, as required by law. If your card or account is closed, unused points lapse after 45 days unless you redeem them.', 'We may withhold or reverse points earned through misuse, fraud or transactions that are later reversed.'] },
      { id: 'contact', h: '8. Contact', p: ['For questions about these terms, raise a request in the Help centre or call 1860\u00a0419\u00a05555.'] },
    ],
  },
  privacy: {
    title: { lead: 'Privacy ', accent: 'policy' },
    sub: 'What we collect for EDGE REWARDS, why, and the choices you have.',
    updated: '1 October 2026',
    sections: [
      { id: 'collect', h: '1. What we collect', p: ['Your name, mobile number, email and customer details that you already share with Axis Bank; your points activity, orders, bookings and preferences on EDGE REWARDS; and device and usage information that keeps the service secure and working.', 'For travel bookings we collect traveller details such as names, dates of birth and passport numbers, only to complete the booking.'] },
      { id: 'use', h: '2. How we use it', p: ['To run your EDGE REWARDS account: credit and redeem points, fulfil orders and bookings, send updates and answer your requests.', 'To keep you safe: detect fraud, verify sign-ins with a one-time password, and meet our legal and regulatory duties.', 'To personalise offers, only if you allow it in Preferences. You can turn this off at any time.'] },
      { id: 'share', h: '3. Who we share it with', p: ['Partners who fulfil what you ask for: airlines, hotels, brands, billers, couriers and loyalty programmes, limited to what they need.', 'Service providers that run EDGE REWARDS for us under contract, such as Reward360, and authorities when the law requires it. We do not sell your personal data.'] },
      { id: 'ai', h: '4. AHA! assistant', p: ['When you use AHA!, your messages are processed to answer you and to act on your behalf when you ask it to. AHA! only takes actions you confirm, within the limits you set in AHA! settings.'] },
      { id: 'keep', h: '5. How long we keep it', p: ['We keep your data for as long as your relationship with Axis Bank lasts and for the period the law requires after that.'] },
      { id: 'rights', h: '6. Your choices', p: ['You can see and update most of your details in My account, change notification and offer preferences, and ask us for a copy of your data or to correct it by raising a request.'] },
      { id: 'contact', h: '7. Contact', p: ['Write to our Grievance Officer through the Help centre or at the Axis Bank registered office. We reply within 30 days.'] },
    ],
  },
};

export function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = use(params);
  const d = DOCS[doc];
  const [active, setActive] = useState<string | null>(d?.sections[0]?.id ?? null);
  // Scroll-spy: the section nearest the top of the reading area is the active one.
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('[data-legal-section]')];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: '-150px 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [doc]);
  if (!d) notFound();
  const other = doc === 'terms' ? { href: '/legal/privacy', label: 'Privacy policy' } : { href: '/legal/terms', label: 'Terms and conditions' };

  return (
    <>
      <PageHeader back={{ href: '/account', label: 'Account' }} eyebrow="EDGE REWARDS · Legal" lead={d.title.lead} accent={d.title.accent} sub={d.sub} phoneTitle={`${d.title.lead}${d.title.accent}`} band />
      <div className="container-edge pb-tabbar pt-6 lg:pb-20 lg:pt-10">
        <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)_280px] lg:gap-10">
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-[150px]">
              <p className="t-eyebrow text-ink-3">On this page</p>
              <ol className="mt-3 space-y-1 border-l border-line">
                {d.sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      aria-current={active === s.id ? 'location' : undefined}
                      className={cn('-ml-px block border-l-2 py-1.5 pl-4 t-body-s transition', active === s.id ? 'border-burgundy font-bold text-burgundy' : 'border-transparent text-ink-2 hover:border-line-strong hover:text-ink')}
                    >
                      {s.h.replace(/^\d+\.\s*/, '')}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>
          <Card className="px-5 py-6 lg:px-12 lg:py-10">
            <p className="t-caption text-ink-3">Last updated {d.updated}</p>
            <article className="mt-4 max-w-[68ch]">
              {d.sections.map((s, i) => (
                <section key={s.id} id={s.id} data-legal-section className={cn('scroll-mt-[150px]', i > 0 && 'mt-9')}>
                  <h2 className="t-h4 text-ink">{s.h}</h2>
                  {s.p.map((p, j) => (
                    <p key={j} className="mt-3 t-body text-ink-2 lg:t-body-l">
                      {keepBrand(p)}
                    </p>
                  ))}
                </section>
              ))}
            </article>
            <p className="mt-10 border-t border-line pt-6 t-body-s text-ink-3">This is a concept for discussion, written by Reward360 for Axis Bank. It is not a legal document.</p>
          </Card>
          <aside className="mt-6 lg:mt-0">
            <div className="flex flex-col gap-5 lg:sticky lg:top-[150px]">
              <Card className="p-5 lg:p-6">
                <p className="t-eyebrow text-ink-3">Questions?</p>
                <p className="mt-2 t-body-s text-ink-2">Ask us anything about this document. We reply within a day.</p>
                <Button href="/help/contact" variant="secondary" full className="mt-4">
                  Raise a request
                </Button>
              </Card>
              <Link href={other.href} className="group flex items-center justify-between gap-3 rounded-lg border border-line bg-white px-5 py-4 shadow-card transition hover:border-line-strong">
                <span>
                  <span className="block t-caption text-ink-3">Also read</span>
                  <span className="block t-body font-bold text-ink">{other.label}</span>
                </span>
                <ArrowRight className="size-5 text-burgundy transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
