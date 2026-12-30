'use client';

import { account, wallet } from '@edge/api';
import { useApi } from '@/lib/api';

/**
 * Ways to earn, with the card line quoting the member's own primary card rate so /points/earn and
 * /account/cards always say the same thing.
 */
export function useWaysToEarn() {
  const ways = useApi(wallet.waysToEarn);
  const { data: cards } = useApi(account.listCards);
  const primary = cards?.find((c) => c.isPrimary);
  const data = ways.data?.map((w) => (w.id === 'card' && primary ? { ...w, rate: `${primary.earnRate} on Burgundy` } : w));
  return { ...ways, data };
}
