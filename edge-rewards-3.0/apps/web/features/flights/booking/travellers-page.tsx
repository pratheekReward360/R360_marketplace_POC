'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Mail, Phone, Plus, UserRound } from 'lucide-react';
import { use, useEffect, useMemo, useState } from 'react';
import { account, flights, isApiError, type Traveller } from '@edge/api';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, Checkbox, Segmented, Select, Sheet, TextField, toast } from '@/components/ui';
import { daysBetween, localDay, paxLabel, stepHref } from '../lib';
import { BookingShell, BookingSkeleton, DraftProblem, Flights, PhoneBar, BookingSummary, SectionTitle, draftLines, linesTotal, paxNote, useDraft } from './shell';

type Slot = flights.DraftTraveller;
type Kind = Slot['type'];
const KIND_LABEL: Record<Kind, [string, string]> = { adult: ['adult', 'adults'], child: ['child', 'children'], infant: ['infant', 'infants'] };
const fromSaved = (t: Traveller): Slot => ({ key: `t-${t.id}`, type: t.type, travellerId: t.id, title: t.title, firstName: t.firstName, lastName: t.lastName, dob: t.dob });
const ageOn = (dob: string, on: string) => Math.floor(daysBetween(dob, on) / 365.25);

export function TravellersPage({ params }: { params: Promise<{ offer: string }> }) {
  const { offer: offerId } = use(params);
  const router = useRouter();
  const draft = useDraft();
  const saved = useApi(account.listTravellers);
  const update = useApiMutation(flights.updateDraft, { invalidates: [flights.getDraft] });

  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [contact, setContact] = useState<{ mobile: string; email: string; fromBank: boolean } | null>(null);
  const [gstOn, setGstOn] = useState(false);
  const [gst, setGst] = useState({ number: '', company: '' });
  const [adding, setAdding] = useState<Kind | null>(null);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!draft.data || !saved.data || slots) return;
    const d = draft.data;
    if (d.travellers.length) setSlots(d.travellers);
    else {
      const self = saved.data.find((t) => t.isSelf && t.type === 'adult');
      setSlots(self ? [fromSaved(self)] : []);
    }
    setContact(d.contact);
    if (d.gst) {
      setGstOn(true);
      setGst(d.gst);
    }
  }, [draft.data, saved.data, slots]);

  const need = draft.data?.pax;
  const have = useMemo(() => {
    const c = { adult: 0, child: 0, infant: 0 };
    for (const s of slots ?? []) c[s.type] += 1;
    return c;
  }, [slots]);

  const problem = DraftProblem({ id: draft.id, error: draft.error, draft: draft.data });
  if (problem) return problem;
  if (!draft.data || !saved.data || !slots || !contact || !need) return <BookingSkeleton step={1} />;
  const d = draft.data;
  const travelDay = localDay(d.offer.departAt);
  const needOf = (k: Kind) => (k === 'adult' ? need.adults : k === 'child' ? need.children : need.infants);
  const missing = (['adult', 'child', 'infant'] as const).filter((k) => have[k] < needOf(k));
  const complete = !missing.length;

  const toggle = (t: Traveller) => {
    const key = `t-${t.id}`;
    if (slots.some((s) => s.key === key)) return setSlots(slots.filter((s) => s.key !== key));
    if (needOf(t.type) === 0) return toast(`This search has no ${KIND_LABEL[t.type][1]}. Change travellers on the search to add ${t.firstName}.`);
    if (have[t.type] >= needOf(t.type)) return toast(`You’ve added all ${needOf(t.type)} ${KIND_LABEL[t.type][needOf(t.type) === 1 ? 0 : 1]}. Remove one to swap.`);
    setSlots([...slots, fromSaved(t)]);
  };

  const mobileOk = contact.fromBank || /^[6-9]\d{9}$/.test(contact.mobile.replace(/\D/g, '').slice(-10));
  const emailOk = contact.fromBank || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email);
  const gstOk = !gstOn || (/^[0-9A-Z]{15}$/.test(gst.number) && gst.company.trim().length >= 2);

  const next = async () => {
    setTried(true);
    if (!complete) return toast.error(`Add ${missing.map((k) => `${needOf(k) - have[k]} more ${KIND_LABEL[k][needOf(k) - have[k] === 1 ? 0 : 1]}`).join(' and ')}`);
    if (!mobileOk || !emailOk || !gstOk) return toast.error('Check the contact details');
    try {
      await update.mutateAsync({ params: { id: d.id }, body: { travellers: slots, contact: contact.fromBank ? contact : { ...contact, mobile: `+91 ${contact.mobile.replace(/\D/g, '').slice(-10)}` }, gst: gstOn ? { number: gst.number, company: gst.company.trim() } : null } });
      router.push(stepHref(offerId, 'seats', d.id), { transitionTypes: ['nav-forward'] } as never);
    } catch (e) {
      toast.error(isApiError(e) ? e.message : 'Could not save travellers');
    }
  };

  const lines = draftLines(d);
  const summary = <BookingSummary offer={d.offer} ret={d.returnOffer} fareName={d.fare.name} lines={lines} />;
  const cta = (
    <Button full size="lg" loading={update.isPending} onClick={next} trailing={<ArrowRight className="size-5" />}>
      Continue to seats
    </Button>
  );

  return (
    <BookingShell
      step={1}
      back={{ href: stepHref(offerId, 'fare', d.id), label: 'Fare' }}
      lead="Who’s "
      accent="flying?"
      sub={`Add ${paxLabel(d.pax)}. Names must match a government photo ID.`}
      rail={
        <div className="space-y-4">
          {summary}
          {cta}
        </div>
      }
      bar={<PhoneBar total={linesTotal(lines)} note={paxNote(d.pax)} summary={summary} action={<Button size="lg" loading={update.isPending} onClick={next}>Continue</Button>} />}
    >
      <Flights offer={d.offer} ret={d.returnOffer} compact />

      <section>
        <SectionTitle
          title="Travellers"
          sub={
            <span className="flex flex-wrap gap-x-3 gap-y-1">
              {(['adult', 'child', 'infant'] as const)
                .filter((k) => needOf(k) > 0)
                .map((k) => (
                  <span key={k} className={cn('inline-flex items-center gap-1 font-semibold', have[k] === needOf(k) ? 'text-ink' : 'text-burgundy')}>
                    {have[k] === needOf(k) && <Check className="size-4 text-burgundy" strokeWidth={3} />}
                    {have[k]} of {needOf(k)} {KIND_LABEL[k][needOf(k) === 1 ? 0 : 1]}
                  </span>
                ))}
            </span>
          }
        />
        <Card className="divide-y divide-line">
          {saved.data.map((t) => {
            const on = slots.some((s) => s.key === `t-${t.id}`);
            const blocked = !on && (needOf(t.type) === 0 || have[t.type] >= needOf(t.type));
            const age = ageOn(t.dob, travelDay);
            return (
              <button key={t.id} type="button" aria-pressed={on} onClick={() => toggle(t)} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-canvas/60 lg:px-5">
                <span className={cn('grid size-6 shrink-0 place-items-center rounded-[7px] ring-1 ring-inset transition', on ? 'bg-burgundy ring-burgundy' : blocked ? 'bg-canvas ring-line' : 'bg-white ring-line-strong')}>{on && <Check className="size-4 text-white" strokeWidth={3} />}</span>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lavender text-[15px] font-bold text-burgundy">
                  {t.firstName[0]}
                  {t.lastName[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('flex items-center gap-2 truncate t-body font-bold', blocked ? 'text-ink-3' : 'text-ink')}>
                    {t.title} {t.firstName} {t.lastName}
                    {t.isSelf && <Badge>You</Badge>}
                  </span>
                  <span className="block truncate t-body-s text-ink-3">
                    {t.type === 'adult' ? 'Adult' : t.type === 'child' ? `Child · ${age} years` : 'Infant'}
                    {t.passport ? ` · Passport ${t.passport.number.slice(-4)}` : ''}
                    {blocked && needOf(t.type) === 0 ? ` · not on this search` : ''}
                  </span>
                </span>
              </button>
            );
          })}
          {slots
            .filter((s) => !s.travellerId)
            .map((s) => (
              <div key={s.key} className="flex items-center gap-3.5 px-4 py-3.5 lg:px-5">
                <span className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-burgundy">
                  <Check className="size-4 text-white" strokeWidth={3} />
                </span>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lavender text-burgundy">
                  <UserRound className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate t-body font-bold text-ink">
                    {s.title} {s.firstName} {s.lastName}
                  </span>
                  <span className="block t-body-s text-ink-3">{s.type === 'adult' ? 'Adult' : s.type === 'child' ? 'Child' : 'Infant'} · this booking only</span>
                </span>
                <button type="button" onClick={() => setSlots(slots.filter((x) => x.key !== s.key))} className="tap-target shrink-0 rounded-md px-2 py-1.5 t-body-s font-bold text-burgundy hover:bg-blush">
                  Remove
                </button>
              </div>
            ))}
          {missing.length > 0 && (
            <div className="flex flex-wrap gap-2 px-4 py-3.5 lg:px-5">
              {missing.map((k) => (
                <Button key={k} variant="soft" size="md" leading={<Plus className="size-4" />} onClick={() => setAdding(k)}>
                  Add a new {KIND_LABEL[k][0]}
                </Button>
              ))}
            </div>
          )}
        </Card>
        {tried && !complete && <p className="mt-2 t-body-s text-danger">Add {missing.map((k) => `${needOf(k) - have[k]} more ${KIND_LABEL[k][needOf(k) - have[k] === 1 ? 0 : 1]}`).join(' and ')} to continue.</p>}
      </section>

      <section>
        <SectionTitle title="Contact details" sub="Your e-ticket and flight updates go here." />
        <Card className="p-4 lg:p-5">
          {contact.fromBank ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="flex items-center gap-2 t-body text-ink">
                <Phone className="size-4 text-burgundy" /> {contact.mobile}
              </span>
              <span className="flex items-center gap-2 t-body text-ink">
                <Mail className="size-4 text-burgundy" /> {contact.email}
              </span>
              <span className="t-caption text-ink-3">From your Axis Bank profile</span>
              <button type="button" onClick={() => setContact({ mobile: '', email: '', fromBank: false })} className="-mr-2 ml-auto inline-flex min-h-11 items-center rounded-md px-2 t-body-s font-bold text-burgundy hover:bg-blush">
                Use different details
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label="Mobile number" inputMode="tel" autoComplete="tel-national" leading={<span className="t-body-s font-semibold text-ink-2">+91</span>} value={contact.mobile} onChange={(e) => setContact({ ...contact, mobile: e.target.value.replace(/[^\d ]/g, '').slice(0, 11) })} error={tried && !mobileOk ? 'Enter a 10-digit Indian mobile number' : undefined} />
              <TextField label="Email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value.trim() })} error={tried && !emailOk ? 'Enter a valid email' : undefined} />
              <button type="button" onClick={() => setContact(d.contact)} className="-ml-2 inline-flex min-h-11 items-center justify-self-start rounded-md px-2 t-body-s font-bold text-burgundy hover:bg-blush md:col-span-2">
                Use my bank profile instead
              </button>
            </div>
          )}
        </Card>
      </section>

      <section>
        <Card className="p-4 lg:p-5">
          <Checkbox checked={gstOn} onChange={setGstOn} label="Add GST details for business travel" sub="Get a GST invoice to claim input tax credit" />
          {gstOn && (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <TextField label="GSTIN" value={gst.number} maxLength={15} onChange={(e) => setGst({ ...gst, number: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '') })} error={tried && gstOn && !/^[0-9A-Z]{15}$/.test(gst.number) ? '15 characters, like 27AAACA1234B1Z5' : undefined} />
              <TextField label="Company name" value={gst.company} onChange={(e) => setGst({ ...gst, company: e.target.value })} error={tried && gstOn && gst.company.trim().length < 2 ? 'Enter the registered company name' : undefined} />
            </div>
          )}
        </Card>
      </section>

      <AddTravellerSheet
        kind={adding}
        travelDay={travelDay}
        allowed={missing}
        onClose={() => setAdding(null)}
        onAdd={(s) => {
          setSlots((cur) => [...(cur ?? []), s]);
          setAdding(null);
        }}
      />
    </BookingShell>
  );
}

/* ---------------- Add a traveller ---------------- */

const TITLES: Record<Kind, Slot['title'][]> = { adult: ['Mr', 'Ms', 'Mrs'], child: ['Mstr', 'Miss'], infant: ['Mstr', 'Miss'] };

function AddTravellerSheet({ kind, travelDay, allowed, onClose, onAdd }: { kind: Kind | null; travelDay: string; allowed: Kind[]; onClose: () => void; onAdd: (s: Slot) => void }) {
  const [type, setType] = useState<Kind>('adult');
  const [title, setTitle] = useState<Slot['title']>('Mr');
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [dob, setDob] = useState('');
  const [save, setSave] = useState(true);
  const [tried, setTried] = useState(false);
  const create = useApiMutation(account.createTraveller, { invalidates: [account.listTravellers] });
  useEffect(() => {
    if (!kind) return;
    setType(kind);
    setTitle(TITLES[kind][0]!);
    setFirst('');
    setLast('');
    setDob('');
    setSave(true);
    setTried(false);
  }, [kind]);

  const age = dob ? ageOn(dob, travelDay) : null;
  const ageOk = age !== null && (type === 'adult' ? age >= 12 && age < 110 : type === 'child' ? age >= 2 && age <= 11 : age >= 0 && age < 2 && dob <= travelDay);
  const nameOk = (v: string) => /^[A-Za-z][A-Za-z .'-]{0,39}$/.test(v.trim());
  const ok = nameOk(first) && nameOk(last) && ageOk;

  const submit = async () => {
    setTried(true);
    if (!ok) return;
    const base = { title, firstName: first.trim(), lastName: last.trim(), dob, type };
    if (save) {
      try {
        const t = await create.mutateAsync({ body: { ...base, gender: title === 'Mr' || title === 'Mstr' ? 'male' : 'female', nationality: 'Indian' } });
        onAdd(fromSaved(t));
        toast.success(`${t.firstName} saved to your travellers`);
      } catch (e) {
        toast.error(isApiError(e) ? e.message : 'Could not save the traveller');
      }
    } else onAdd({ key: `new-${first.trim().toLowerCase()}-${dob}`, travellerId: null, ...base });
  };

  return (
    <Sheet
      open={!!kind}
      onOpenChange={(v) => !v && onClose()}
      title="Add a traveller"
      description="Enter the name exactly as on the ID they will carry."
      footer={
        <Button full size="lg" loading={create.isPending} onClick={submit}>
          Add traveller
        </Button>
      }
    >
      <div className="grid gap-4">
        {allowed.length > 1 && <Segmented value={type} onChange={(v) => (setType(v), setTitle(TITLES[v][0]!))} options={allowed.map((k) => ({ value: k, label: KIND_LABEL[k][0][0]!.toUpperCase() + KIND_LABEL[k][0].slice(1) }))} className="w-full" />}
        <div className="grid grid-cols-[110px_1fr] gap-3">
          <Select label="Title" value={title} onChange={(e) => setTitle(e.target.value as Slot['title'])} options={TITLES[type].map((t) => ({ value: t, label: t }))} />
          <TextField label="First and middle name" autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} error={tried && !nameOk(first) ? 'Letters only' : undefined} />
        </div>
        <TextField label="Last name" autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} error={tried && !nameOk(last) ? 'Letters only' : undefined} />
        <TextField
          label="Date of birth"
          type="date"
          value={dob}
          max={travelDay}
          onChange={(e) => setDob(e.target.value)}
          hint={type === 'adult' ? '12 years or older on the travel date' : type === 'child' ? '2 to 11 years on the travel date' : 'Under 2 on the travel date'}
          error={tried && !ageOk ? (dob ? `That makes them ${age} on the travel date — not ${type === 'adult' ? 'an adult' : type === 'child' ? 'a child' : 'an infant'}` : 'Enter the date of birth') : undefined}
        />
        <Checkbox checked={save} onChange={setSave} label="Save to my travellers" sub="Book faster next time. You can edit this in Account." />
      </div>
    </Sheet>
  );
}
