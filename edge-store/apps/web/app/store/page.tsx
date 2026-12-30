import { departmentLinks } from '@/features/store/store-frame';
import { StoreHome } from '@/features/store/store-home';
import { ServerAnswers } from '@/lib/server-answers';
import { homeAnswers } from '@/lib/store-server';

export const metadata = { title: 'Reward Store' };

export default async function Page() {
  const [links, answers] = await Promise.all([departmentLinks(), homeAnswers()]);
  return (
    <ServerAnswers answers={answers}>
      <StoreHome links={links} />
    </ServerAnswers>
  );
}
