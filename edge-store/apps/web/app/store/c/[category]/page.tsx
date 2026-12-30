import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StorePlace } from '@/features/store/department';
import { ListingSkeleton } from '@/features/store/listing';
import { ServerAnswers } from '@/lib/server-answers';
import { placeAnswers, placeName } from '@/lib/store-server';

type Props = { params: Promise<{ category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ category }, search] = await Promise.all([params, searchParams]);
  return { title: (await placeName(category, search)) ?? 'Reward Store' };
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Place {...props} />
    </Suspense>
  );
}

/** The department or the first page of the list, read here so it is in the first HTML. */
async function Place({ params, searchParams }: Props) {
  const [{ category }, search] = await Promise.all([params, searchParams]);
  const { answers, listed } = await placeAnswers(category, search);
  return (
    <ServerAnswers answers={answers}>
      <StorePlace params={params} listed={listed} />
    </ServerAnswers>
  );
}
