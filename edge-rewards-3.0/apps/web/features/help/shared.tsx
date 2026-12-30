'use client';

import Link from 'next/link';
import { ArrowLeftRight, ChevronRight, MessageSquareText } from 'lucide-react';
import type { help } from '@edge/api';
import { Badge, IconTile } from '@/components/ui';
import { Thumb, nbh } from '@/features/points/visuals';

/** Brand names never split across lines: "EDGE REWARD Points", "EDGE Miles", "Travel EDGE". */
export const keepBrand = (s: string) => s.replace(/\b(EDGE REWARDS?|EDGE Miles|Travel EDGE|Grab Deals|Points \+ Pay|AHA!)/g, (m) => m.replace(/ /g, '\u00a0'));

/** Topic icon: the kit icon set, plus a transfer glyph the shared set doesn't have. Same tile as IconTile. */
export function TopicIcon({ name }: { name: string }) {
  if (name === 'transfer')
    return (
      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
        <ArrowLeftRight className="size-[20px]" strokeWidth={2} aria-hidden />
      </span>
    );
  return <IconTile name={name} />;
}

/** "Points and miles" → lead "Points and ", accent "miles" (Axis title style). */
export function splitTitle(title: string) {
  const i = title.lastIndexOf(' ');
  return i < 0 ? { lead: '', accent: title } : { lead: title.slice(0, i + 1), accent: title.slice(i + 1) };
}

/** FAQ answer: paragraphs + follow-up links. */
export function FaqAnswer({ faq }: { faq: help.Faq }) {
  return (
    <div className="space-y-3 t-body text-ink-2">
      {faq.a.split(/\n\s*\n/).map((p, i) => (
        <p key={i}>{keepBrand(p)}</p>
      ))}
      {faq.links.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {faq.links.map((l) => (
            <Link key={l.href} href={l.href} className="tap-target inline-flex h-9 items-center gap-1 rounded-full bg-blush px-3.5 t-body-s font-bold text-burgundy transition hover:bg-blush-strong">
              {l.label} <ChevronRight className="size-4" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** Request row: what went wrong on line 1, the order and date on line 2. */
export function TicketRow({ t }: { t: help.TicketSummary }) {
  const date = new Date(t.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const [about, issue] = t.subject.includes(' · ') ? t.subject.split(' · ') : [null, t.subject];
  return (
    <Link href={`/help/requests/${t.id}`} transitionTypes={['nav-forward']} className="group flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/70 lg:px-5">
      {t.order?.image ? (
        <Thumb src={t.order.image} alt="" size={44} />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-[22%] bg-blush text-burgundy">
          <MessageSquareText className="size-5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate t-body-s font-bold text-ink">{issue}</span>
        <span className="line-clamp-2 t-caption text-ink-3">{about ? nbh(about) : t.id}<span className="whitespace-nowrap"> · {date}</span></span>
      </span>
      <Badge tone={t.status.tone}>{t.status.label}</Badge>
    </Link>
  );
}
