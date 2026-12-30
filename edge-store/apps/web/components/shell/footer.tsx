/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { QuietLink } from '@/components/ui/quiet-link';
import { EdgeWordmark } from './brand';

const COLS: [string, [string, string][]][] = [
  ['Shop', [['/store', 'Reward Store'], ['/store/categories', 'All categories'], ['/store/c/all?collection=deals', 'Offers'], ['/store/brands', 'Brands'], ['/store/buy-again', 'Buy again']]],
  ['My EDGE', [['/points', 'My points'], ['/points/history', 'Points history'], ['/points/earn', 'Ways to earn']]],
  ['Help', [['/help', 'Help centre'], ['/aha', 'Ask AHA!'], ['/orders', 'My orders'], ['/help/contact', 'Contact us'], ['/account', 'My account']]],
];

export function Footer() {
  return (
    <footer className="mt-auto bg-[linear-gradient(120deg,#6E0F38,#97144D_55%,#7a0f3f)] text-white max-lg:hidden">
      <div className="container-edge grid gap-10 py-14 lg:grid-cols-[1.3fr_2fr] lg:py-12">
        <div>
          <div className="flex items-center gap-4">
            <img src="/EdgeStore/assets/brand/axis_logo_white.svg" alt="Axis Bank" className="h-7" />
            <span className="h-7 w-px bg-white/30" />
            <EdgeWordmark white height={19} />
          </div>
          <p className="mt-6 text-[15px] text-white/90">
            Call <a href="tel:18604195555" className="whitespace-nowrap font-bold hover:underline underline-offset-4">1860 419 5555</a>
            <span className="mt-1 block text-[13px] text-white/70">24×7 for Burgundy members</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLS.map(([h, links]) => (
            <div key={h}>
              <p className="t-eyebrow text-white/70">{h}</p>
              <ul className="mt-4 space-y-2.5">
                {links.map(([href, label]) => (
                  <li key={href}>
                    <QuietLink href={href} className="text-[15px] text-white/90 hover:text-white hover:underline underline-offset-4">
                      {label}
                    </QuietLink>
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
            <Link href="/legal/photos" className="hover:text-white">Photo credits</Link>
            <Link href="/help" className="hover:text-white">FAQs</Link>
            <span>EdgeStore concept by Reward360 for Axis Bank, for discussion. Prices, stock and offers are samples.</span>
          </div>
          <span className="flex items-center gap-2">
            Powered by <img src="/EdgeStore/assets/brand/reward360_logo.svg" alt="Reward360" className="h-4 brightness-0 invert" />
          </span>
        </div>
      </div>
    </footer>
  );
}
