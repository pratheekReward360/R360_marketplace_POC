'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';
import { useState } from 'react';
import { hotels } from '@edge/api';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { defaultStay, detailParsers, stayHref } from './lib';

type SearchOut = { items: hotels.HotelCard[] };

/** The stay in the URL (dates, rooms, guests, chosen room/rate) + the hotel for it. */
export function useHotel(id: string) {
  const [p, setP] = useQueryStates(detailParsers, { history: 'replace', scroll: false });
  const defaults = useClientValue(defaultStay);
  const checkIn = p.in ?? defaults?.in ?? null;
  const checkOut = p.out ?? defaults?.out ?? null;
  const rooms = Math.max(1, Math.min(5, p.rooms));
  const guests = Math.max(rooms, Math.min(12, p.guests));
  const ready = !!checkIn && !!checkOut;
  const q = useApi(hotels.getHotel, { params: { id }, query: { in: checkIn ?? '', out: checkOut ?? '', rooms, guests } }, { enabled: ready, placeholderData: (prev) => (prev?.id === id ? prev : undefined) });
  const stay = { in: checkIn, out: checkOut, rooms, guests };
  const href = (path: string, extra: { room?: string | null; rate?: string | null } = {}) => stayHref(path, { in: checkIn, out: checkOut, rooms, guests, ...extra });
  return { ...q, p, setP, stay, ready, href };
}

/** A card we already showed in results — lets the detail page paint its hero (and morph) instantly. */
export function useCachedCard(id: string) {
  const qc = useQueryClient();
  const [card] = useState(() => {
    for (const [, d] of qc.getQueriesData<SearchOut>({ queryKey: [hotels.search.id] })) {
      const h = d?.items?.find((x) => x.id === id);
      if (h) return h;
    }
    return null;
  });
  return card;
}
