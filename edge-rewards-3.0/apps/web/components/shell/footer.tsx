/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { EdgeWordmark } from './brand';

const COLS: [string, [string, string][]][] = [
  ['Travel EDGE', [['/travel', 'Flights'], ['/travel/hotels', 'Hotels'], ['/travel/experiences', 'Experiences'], ['/trips', 'My trips'], ['/miles', 'Points/Miles Transfer']]],
  ['EDGE REWARDS', [['/store', 'Reward Store'], ['/vouchers', 'Gift vouchers'], ['/deals', 'Grab Deals'], ['/bills', 'Bill Pay'], ['/subscriptions', 'Subscriptions']]],
  ['Help', [['/help', 'Help centre'], ['/aha', 'Ask AHA!'], ['/orders', 'My orders'], ['/help/contact', 'Contact us'], ['/account', 'My account']]],
];

export function Footer() {
  return (
    <footer className="mt-auto bg-[linear-gradient(120deg,#6E0F38,#97144D_55%,#7a0f3f)] text-white max-lg:hidden">
      <div className="container-edge grid gap-10 py-14 lg:grid-cols-[1.3fr_2fr] lg:py-16">
        <div>
          <div className="flex items-center gap-4">
            <img src="/EdgeRewards3.0/assets/brand/axis_logo_white.svg" alt="Axis Bank" className="h-7" />
            <span className="h-7 w-px bg-white/30" />
            <EdgeWordmark white height={19} />
          </div>
          <p className="mt-6 text-[26px] font-black italic leading-tight">Progress with EDGE REWARDS.</p>
          <p className="mt-2 max-w-[420px] t-body text-white/75">Earn on every relationship with Axis Bank. Redeem for 500+ ways to fly, stay, shop and pay.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {['App Store', 'Google Play'].map((s) => (
              <span key={s} className="inline-flex h-11 items-center gap-2 rounded-md bg-black/25 px-4 text-[13px] font-bold ring-1 ring-white/20">
                Get open on {s}
              </span>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLS.map(([h, links]) => (
            <div key={h}>
              <p className="t-eyebrow text-white/70">{h}</p>
              <ul className="mt-4 space-y-2.5">
                {links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="text-[15px] text-white/90 hover:text-white hover:underline underline-offset-4">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="container-edge flex flex-wrap items-center justify-between gap-4 py-5 text-[13px] text-white/70">
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/legal/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/legal/terms" className="hover:text-white">Terms</Link>
            <Link href="/help" className="hover:text-white">FAQs</Link>
            <span>EDGE 3.0 concept by Reward360 for Axis Bank, for discussion. Photos are illustrative.</span>
          </div>
          <span className="flex items-center gap-2">
            Powered by <img src="/EdgeRewards3.0/assets/brand/reward360_logo.svg" alt="Reward360" className="h-4 brightness-0 invert" />
          </span>
        </div>
      </div>
    </footer>
  );
}
