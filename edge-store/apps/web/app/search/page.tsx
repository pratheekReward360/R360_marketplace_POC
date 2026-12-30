import { Suspense } from 'react';
import { SearchPage } from '@/features/search/search-page';
import { ServerAnswers } from '@/lib/server-answers';
import { searchAnswers } from '@/lib/store-server';

type Search = Promise<{ q?: string | string[]; type?: string | string[] }>;

const term = async (searchParams: Search) => [(await searchParams).q ?? ''].flat()[0]!.trim();

export async function generateMetadata({ searchParams }: { searchParams: Search }) {
  const q = await term(searchParams);
  return { title: q ? `“${q.slice(0, 60)}”` : 'Search' };
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Found searchParams={searchParams} />
    </Suspense>
  );
}

async function Found({ searchParams }: { searchParams: Search }) {
  const [q, { type }] = await Promise.all([term(searchParams), searchParams]);
  return (
    <ServerAnswers answers={q && !type ? await searchAnswers(q) : []}>
      <SearchPage />
    </ServerAnswers>
  );
}
