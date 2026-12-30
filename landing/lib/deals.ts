type DealWithRedirect = {
  redirectUrl?: string | null;
  redirectLink?: string | null;
};

export function getDealRedirectUrl(deal: DealWithRedirect): string | null {
  const url = deal.redirectUrl?.trim() || deal.redirectLink?.trim();
  return url || null;
}

export function hasDealRedirectUrl(deal: DealWithRedirect): boolean {
  return getDealRedirectUrl(deal) !== null;
}
