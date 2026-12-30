'use client';

import { BedDouble, CalendarDays } from 'lucide-react';
import { use, useState } from 'react';
import { isApiError } from '@edge/api';
import { useWallet } from '@/lib/api';
import { Button, EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { PageTransition } from './bits';
import { fmtStayDay, guestsLabel } from './lib';
import { ModifySheet } from './modify-sheet';
import { BookingPanel, PhoneBookBar, RoomList, pickRate } from './rooms';
import { useHotel } from './use-hotel';

/** Room selection as its own page (deep link / phone flow). Same rooms and rail as the detail page. */
export function HotelRooms({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const h = useHotel(id);
  const { data: w } = useWallet();
  const [modify, setModify] = useState(false);
  const data = h.data;
  const back = { href: h.href(`/travel/hotels/${id}`), label: data ? data.name : 'Hotel' };

  if (h.error && !data)
    return (
      <PageTransition>
        <PageHeader back={back} eyebrow="Travel EDGE" lead="Choose your " accent="room" />
        <div className="container-edge">
          {isApiError(h.error) && h.error.status === 404 ? (
            <EmptyState icon={<BedDouble />} title="We couldn’t find that hotel" action={<Button href="/travel/hotels">Browse stays</Button>} />
          ) : (
            <ErrorState error={h.error} onRetry={() => h.refetch()} />
          )}
        </div>
      </PageTransition>
    );

  const pick = data ? pickRate(data, h.p.rate) : null;
  const reserveHref = pick ? h.href(`/travel/hotels/${id}/book`, { room: pick.room.id, rate: pick.rate.id }) : null;

  return (
    <PageTransition>
      <PageHeader
        back={back}
        eyebrow={data ? `${data.name}, ${data.area}` : 'Travel EDGE'}
        lead="Choose your "
        accent="room"
        sub={data ? `${fmtStayDay(data.stay.checkIn)} – ${fmtStayDay(data.stay.checkOut)} · ${guestsLabel(data.stay.rooms, data.stay.guests)}` : <Skeleton className="h-5 w-64" />}
        phoneActions={[{ icon: <CalendarDays />, label: 'Change dates', onClick: () => setModify(true) }]}
      />
      <div className="container-edge pb-32 lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
          <div className="min-w-0">{data ? <RoomList hotel={data} selected={pick?.rate.id ?? null} onSelect={(room, rate) => h.setP({ room: room.id, rate: rate.id })} onEditStay={() => setModify(true)} /> : <RoomsSkeleton />}</div>
          <aside className="max-lg:hidden">
            <div className="sticky top-[136px]">{data ? <BookingPanel hotel={data} pick={pick} balance={w?.points ?? null} onEditStay={() => setModify(true)} reserveHref={reserveHref} /> : <Skeleton className="h-[420px] w-full rounded-lg" />}</div>
          </aside>
        </div>
      </div>
      {data && <PhoneBookBar pick={pick} nights={data.stay.nights} reserveHref={reserveHref} onChangeRoom={() => window.scrollTo({ top: 0, behavior: 'smooth' })} onEditStay={() => setModify(true)} />}
      {data && (
        <ModifySheet
          open={modify}
          onOpenChange={setModify}
          showCity={false}
          title="Change dates and guests"
          submitLabel="Update prices"
          initial={{ city: data.city.code, in: data.stay.checkIn, out: data.stay.checkOut, rooms: data.stay.rooms, guests: data.stay.guests }}
          onApply={(s) => {
            setModify(false);
            h.setP({ in: s.in, out: s.out, rooms: s.rooms, guests: s.guests, room: null, rate: null });
          }}
        />
      )}
    </PageTransition>
  );
}

function RoomsSkeleton() {
  return (
    <div className="grid gap-4">
      {[0, 1].map((i) => (
        <Skeleton key={i} className="h-[300px] w-full rounded-lg" />
      ))}
    </div>
  );
}

export function RoomsPageSkeleton() {
  return (
    <div>
      <div className="container-edge pb-6 pt-16 lg:pt-10">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="mt-3 h-10 w-72" />
        <Skeleton className="mt-3 h-5 w-64" />
      </div>
      <div className="container-edge">
        <RoomsSkeleton />
      </div>
    </div>
  );
}
