'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Heart } from 'lucide-react';
import { deals } from '@edge/api';
import { useApi } from '@/lib/api';
import { AhaTip, Badge, Button, Card, EmptyState, ErrorState, PageHeader } from '@/components/ui';
import { DealGrid, DealTile, DealTileSkeleton, SubHeader, useNow } from './kit';

const SOON_MS = 3 * 86_400_000;

export function SavedPage() {
  const { data, isPending, error, refetch } = useApi(deals.listSaved);
  const now = useNow(60_000);
  const soon = now && data ? data.filter((d) => new Date(d.endsAt).getTime() - now < SOON_MS) : [];
  const rest = data ? data.filter((d) => !soon.includes(d)) : [];

  return (
    <>
      <PageHeader
        back={{ href: '/deals', label: 'Grab Deals' }}
        eyebrow="Grab Deals"
        lead="Saved "
        accent="deals"
        phoneTitle="Saved deals"
        sub={data ? (data.length ? `${data.length} saved` : 'Keep deals here and shop when you are ready.') : '\u00a0'}
      />
      <div className="container-edge pb-12 lg:pb-16">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : isPending ? (
          <DealGrid>
            {Array.from({ length: 3 }, (_, i) => (
              <DealTileSkeleton key={i} />
            ))}
          </DealGrid>
        ) : data.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Heart />}
              title="No saved deals yet"
              body="Tap the heart on any deal to keep it here. We remind you a day before it ends."
              action={<Button href="/deals">Browse deals</Button>}
            />
          </Card>
        ) : (
          <div className="space-y-10 lg:space-y-14">
            {data.length <= 4 || !soon.length || !rest.length ? (
              <section>
                <SubHeader
                  title={
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      All saved deals
                      {soon.length > 0 && <Badge tone="warning">{soon.length} ending in 3 days</Badge>}
                    </span>
                  }
                  sub="Ending soonest first"
                />
                <Grid items={data} />
              </section>
            ) : (
              <>
                <section>
                  <SubHeader
                    title={
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        Ending soon <Badge tone="warning">{soon.length} in the next 3 days</Badge>
                      </span>
                    }
                    sub="Shop these before they go"
                  />
                  <Grid items={soon} />
                </section>
                <section>
                  <SubHeader title="More saved deals" />
                  <Grid items={rest} />
                </section>
              </>
            )}
            <AhaTip action={{ label: 'Browse deals', href: '/deals' }}>We will remind you a day before a saved deal ends, so you never miss one.</AhaTip>
          </div>
        )}
      </div>
    </>
  );
}

function Grid({ items }: { items: deals.DealCard[] }) {
  return (
    <DealGrid>
      <AnimatePresence initial={false}>
        {items.map((d) => (
          <motion.div key={d.id} layout exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.2 }}>
            <DealTile deal={d} urgentMs={SOON_MS} />
          </motion.div>
        ))}
      </AnimatePresence>
    </DealGrid>
  );
}
