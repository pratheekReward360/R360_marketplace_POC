'use client';

import { Landmark, Lock } from 'lucide-react';
import { account } from '@edge/api';
import { fmtDate, initials } from '@edge/core';
import { useApi } from '@/lib/api';
import { Badge, Card, ErrorState, Skeleton } from '@/components/ui';
import { AccountLayout } from './layout';

export function ProfilePage() {
  const { data: me, isPending, error, refetch } = useApi(account.me);
  const rows = me
    ? [
        { label: 'Full name', value: me.name },
        { label: 'Mobile number', value: me.mobile },
        { label: 'Email', value: me.email },
        { label: 'City', value: me.city },
        { label: 'Relationship', value: me.tier },
        { label: 'Member since', value: fmtDate(me.memberSince) },
      ]
    : [];

  return (
    <AccountLayout lead="Your " accent="profile" sub="From Axis Bank, always in sync." phoneTitle="Profile">
      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : (
        <div className="flex flex-col gap-5 lg:gap-6">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-4 border-b border-line p-5 lg:p-7">
              <span className="grid size-16 shrink-0 place-items-center rounded-full bg-lavender t-h3 text-burgundy ring-1 ring-inset ring-lavender-strong">{me ? initials(me.name) : ''}</span>
              <div className="min-w-0">
                {me ? (
                  <>
                    <p className="truncate t-h3 text-ink">{me.name}</p>
                    <Badge tone="solid" className="mt-1.5">
                      {me.tier}
                    </Badge>
                  </>
                ) : (
                  <Skeleton className="h-6 w-40" />
                )}
              </div>
            </div>
            <dl className="divide-y divide-line">
              {isPending
                ? Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="px-5 py-4 lg:px-7">
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  ))
                : rows.map((r) => (
                    // Phone: label over value, so long values (email) are never cut. Web: label column + value.
                    <div key={r.label} className="flex min-h-[60px] flex-col justify-center gap-0.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-start sm:gap-4 lg:px-7">
                      <dt className="t-caption text-ink-3 sm:w-[180px] sm:shrink-0 sm:t-body-s sm:text-ink-2">{r.label}</dt>
                      <dd className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="min-w-0 flex-1 break-words t-body font-semibold text-ink">{r.value}</span>
                        <Lock className="size-4 shrink-0 text-ink-3" aria-label="Read only" />
                      </dd>
                    </div>
                  ))}
            </dl>
          </Card>
          <Card className="flex items-start gap-4 p-5 lg:p-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
              <Landmark className="size-5" />
            </span>
            <div>
              <p className="t-h4 text-ink">Need to change something?</p>
              <p className="mt-1 t-body-s text-ink-2">Update your name, mobile or email in the Axis Mobile app, on internet banking or at any branch. It shows here within a day.</p>
            </div>
          </Card>
        </div>
      )}
    </AccountLayout>
  );
}
