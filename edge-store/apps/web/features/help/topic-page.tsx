'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { Accordion } from 'radix-ui';
import { motion } from 'motion/react';
import { Check, ChevronDown, ChevronRight, FileQuestion, ThumbsDown, ThumbsUp } from 'lucide-react';
import { help, isApiError } from '@edge/api';
import { useApi, useApiMutation } from '@/lib/api';
import { AhaTip, Button, Card, EmptyState, ErrorState, IconTile, PageHeader, Skeleton } from '@/components/ui';
import { FaqAnswer, keepBrand, splitTitle } from './shared';

export function TopicPage({ params }: { params: Promise<{ topic: string }> }) {
  const { topic: id } = use(params);
  const sp = useSearchParams();
  const want = sp.get('faq');
  const { data, isPending, error, refetch } = useApi(help.topic, { params: { id } });
  const [open, setOpen] = useState<string[]>(want ? [want] : []);

  const [asked, setAsked] = useState(want);
  if (want !== asked) {
    setAsked(want);
    if (want && !open.includes(want)) setOpen([...open, want]);
  }

  useEffect(() => {
    if (!want || !data) return;
    const t = setTimeout(() => document.getElementById(`faq-${want}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
    return () => clearTimeout(t);
  }, [want, data]);

  if (error && isApiError(error) && error.status === 404)
    return (
      <>
        <PageHeader back={{ href: '/help', label: 'Help centre' }} lead="Topic " accent="not found" />
        <div className="container-edge pb-16">
          <Card>
            <EmptyState icon={<FileQuestion />} title="We couldn’t find that topic" body="It may have moved. Search the help centre or browse the topics." action={<Button href="/help">Help centre</Button>} />
          </Card>
        </div>
      </>
    );

  const t = data ? splitTitle(data.topic.title) : { lead: '', accent: '' };

  return (
    <>
      <PageHeader back={{ href: '/help', label: 'Help centre' }} lead={t.lead} accent={t.accent} sub={data?.topic.sub} phoneTitle={data?.topic.title ?? 'Help'} />
      <div className="container-edge pb-tabbar lg:pb-12">
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={refetch} />
          </Card>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
            <div className="min-w-0">
              {isPending ? (
                <Card className="divide-y divide-line">
                  {Array.from({ length: 5 }, (_, i) => (
                    <div key={i} className="px-5 py-5">
                      <Skeleton className="h-5 w-3/4" />
                    </div>
                  ))}
                </Card>
              ) : (
                <Accordion.Root type="multiple" value={open} onValueChange={setOpen} asChild>
                  <Card className="divide-y divide-line overflow-hidden">
                    {data.faqs.map((f, i) => (
                      <Accordion.Item key={f.id} value={f.id} id={`faq-${f.id}`} className="scroll-mt-[104px]">
                        <Accordion.Header asChild>
                          <h2>
                            <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-canvas/70 lg:px-6 lg:py-5">
                              <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="t-body font-bold text-ink text-balance lg:t-body-l lg:font-bold">
                                {keepBrand(f.q)}
                              </motion.span>
                              <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-burgundy" />
                            </Accordion.Trigger>
                          </h2>
                        </Accordion.Header>
                        <Accordion.Content className="overflow-hidden data-[state=closed]:animate-[acc-up_200ms_ease-out] data-[state=open]:animate-[acc-down_240ms_var(--ease-edge)]">
                          <div className="px-5 pb-5 lg:px-6 lg:pb-6">
                            <FaqAnswer faq={f} />
                            <Feedback id={f.id} />
                          </div>
                        </Accordion.Content>
                      </Accordion.Item>
                    ))}
                  </Card>
                </Accordion.Root>
              )}
              <style>{`@keyframes acc-down{from{height:0}to{height:var(--radix-accordion-content-height)}}@keyframes acc-up{from{height:var(--radix-accordion-content-height)}to{height:0}}`}</style>
            </div>
            <aside className="mt-8 lg:mt-0">
              <div className="flex flex-col gap-6 lg:sticky lg:top-[96px]">
                <Card className="p-5 lg:p-6">
                  <p className="t-h4 text-ink">Still need help?</p>
                  <p className="mt-1 t-body-s text-ink-2">Tell us what happened. A person replies within a day.</p>
                  <Button href="/help/contact" full className="mt-4">
                    Raise a request
                  </Button>
                </Card>
                {data && data.related.length > 0 && (
                  <section>
                    <h2 className="mb-3 t-h4 text-ink">Other topics</h2>
                    <Card className="divide-y divide-line overflow-hidden">
                      {data.related.map((r) => (
                        <Link key={r.id} href={`/help/${r.id}`} transitionTypes={['nav-forward']} className="group flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/70">
                          <IconTile name={r.icon} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate t-body-s font-bold text-ink">{r.title}</span>
                            <span className="block truncate t-caption text-ink-3">{r.sub}</span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-ink-3" />
                        </Link>
                      ))}
                    </Card>
                  </section>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}

function Feedback({ id }: { id: string }) {
  const [vote, setVote] = useState<boolean | null>(null);
  const send = useApiMutation(help.faqFeedback);
  const cast = (helpful: boolean) => {
    setVote(helpful);
    send.mutate({ params: { id }, body: { helpful } });
  };
  if (vote === false)
    return (
      <AhaTip className="mt-5" action={{ label: 'Raise a request', href: '/help/contact' }}>
        Sorry that didn’t help. Tell us what happened and a person will reply within 24&nbsp;hours.
      </AhaTip>
    );
  if (vote)
    return (
      <p className="mt-5 flex items-center gap-2 border-t border-line pt-4 t-body-s text-ink-2" role="status">
        <Check className="size-4 text-success" strokeWidth={3} /> Thanks for telling us.
      </p>
    );
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
      <span className="mr-1 t-body-s text-ink-2">Was this helpful?</span>
      {[
        { v: true, icon: ThumbsUp, label: 'Yes' },
        { v: false, icon: ThumbsDown, label: 'No' },
      ].map((b) => (
        <Button key={b.label} size="sm" variant="secondary" leading={<b.icon className="size-4" />} onClick={() => cast(b.v)}>
          {b.label}
        </Button>
      ))}
    </div>
  );
}
