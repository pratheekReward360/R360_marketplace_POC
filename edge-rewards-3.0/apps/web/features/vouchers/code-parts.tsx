'use client';

import { useState, type ReactNode } from 'react';
import { Check, Copy, ExternalLink, QrCode, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { vouchers } from '@edge/api';
import { fmtDate, fmtINR, nb } from '@edge/core';
import { cn } from '@/lib/cn';
import { Button, Segmented, Sheet, toast } from '@/components/ui';
import { Barcode } from './barcode';
import { BrandThumb } from './art';

type Code = vouchers.VoucherCode;

export async function copyText(text: string, what = 'Code') {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
    return true;
  } catch {
    toast.error('Could not copy. Select the text and copy it instead.');
    return false;
  }
}

export async function shareCode(c: Code) {
  const text = `${c.brand.name} e-voucher ${fmtINR(c.inr)}\nCode: ${c.code}${c.pin ? `\nPIN: ${c.pin}` : ''}\nValid till ${fmtDate(c.expiresOn)}`;
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: `${c.brand.name} e-voucher`, text });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  copyText(text, 'Voucher details');
}

/** Label + big monospace-ish value + copy button. */
export function CopyRow({ label, value, className, onDark }: { label: string; value: string; className?: string; onDark?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <div className="min-w-0">
        <p className={cn('t-eyebrow', onDark ? 'text-white/70' : 'text-ink-3')}>{label}</p>
        <p className={cn('t-stat-s mt-1 tracking-[0.05em] [overflow-wrap:anywhere]', onDark ? 'text-white' : 'text-ink')}>{value}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          if (await copyText(value.replace(/\s/g, ''), label)) {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          }
        }}
        aria-label={`Copy ${label.toLowerCase()}`}
        className={cn('inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-[14px] font-bold transition active:scale-95 max-sm:w-11 sm:px-4', done ? 'bg-success-soft text-success' : 'bg-blush text-burgundy hover:bg-blush-strong')}
      >
        {done ? <Check className="size-4" /> : <Copy className="size-4" />}
        <span className="max-sm:sr-only">{done ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
}

/** Code + PIN panel (what sits under the scratch foil). */
export function CodePanel({ code, className }: { code: Code; className?: string }) {
  return (
    <div className={cn('space-y-4 bg-white p-5 lg:p-6', className)}>
      <CopyRow label="Voucher code" value={code.code} />
      {code.pin && <CopyRow label="PIN" value={code.pin} />}
      <p className="t-caption text-ink-3">
        {fmtINR(code.inr)} · Valid till {fmtDate(code.expiresOn)}
      </p>
    </div>
  );
}

/** QR / barcode the cashier scans. */
export function InStoreCode({ code, className }: { code: Code; className?: string }) {
  const [kind, setKind] = useState<'qr' | 'bar'>('qr');
  const raw = code.code.replace(/\s/g, '');
  return (
    <div className={cn('flex flex-col items-center', className)}>
      <Segmented
        size="sm"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'qr', label: <span className="whitespace-nowrap">QR code</span> },
          { value: 'bar', label: <span className="whitespace-nowrap">Barcode</span> },
        ]}
      />
      <div className="mt-4 grid h-[232px] w-full max-w-[320px] place-items-center rounded-lg bg-white p-4 ring-1 ring-inset ring-line">
        {kind === 'qr' ? (
          <QRCodeSVG value={`${raw}${code.pin ? `|${code.pin}` : ''}`} size={196} level="M" marginSize={0} fgColor="#1B1B22" title={`QR code for ${code.brand.name} voucher`} />
        ) : (
          <div className="w-full">
            <Barcode value={raw} className="h-[120px] w-full" />
            <p className="t-num mt-2 text-center text-[15px] font-bold tracking-[0.18em] text-ink">{code.code}</p>
          </div>
        )}
      </div>
      <p className="mt-3 text-center t-caption text-ink-3">Turn your screen brightness up at the counter.</p>
    </div>
  );
}

/** Sheet: show the code at the store counter. */
export function InStoreSheet({ code, open, onOpenChange }: { code: Code | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} size="sm" title={code ? `Show at ${code.brand.name}` : 'Show in store'} description="Let the cashier scan this, or read out the code.">
      {code && (
        <>
          <div className="mb-4 flex items-center gap-3 rounded-lg bg-canvas px-3.5 py-3">
            <BrandThumb brand={code.brand} width={64} />
            <div className="min-w-0 flex-1">
              <p className="t-body-s font-bold text-ink [overflow-wrap:anywhere]">{nb(code.brand.name)}</p>
              <p className="t-caption text-ink-3">E-voucher · balance {fmtINR(code.balanceInr)}</p>
            </div>
          </div>
          <InStoreCode code={code} />
          {code.pin && <CopyRow className="mt-5 border-t border-line pt-4" label="PIN" value={code.pin} />}
        </>
      )}
    </Sheet>
  );
}

/**
 * "Use on Flipkart" · "Show in store" · "Share".
 * Phone: the main action is full width, the others share the row below in equal halves (no ragged rows).
 * Web: one row at natural widths.
 */
export function CodeActions({ code, onShowStore, showStore = true, className }: { code: Code; onShowStore?: () => void; showStore?: boolean; className?: string }) {
  const usable = code.status === 'active';
  const online = usable && code.brand.mode !== 'instore' && !!code.redeemUrl;
  const instore = showStore && usable && code.brand.mode !== 'online' && !!onShowStore;
  const actions: { key: string; node: (cls: string, primary: boolean) => ReactNode }[] = [];
  if (online)
    actions.push({
      key: 'online',
      node: (cls, primary) => (
        <Button href={code.redeemUrl!} target="_blank" rel="noopener noreferrer" size="md" variant={primary ? 'primary' : 'secondary'} className={cls} trailing={<ExternalLink className="size-4" />}>
          Use on {nb(code.brand.name)}
        </Button>
      ),
    });
  if (instore)
    actions.push({
      key: 'store',
      node: (cls, primary) => (
        <Button size="md" variant={primary ? 'primary' : 'secondary'} className={cls} leading={<QrCode className="size-[18px]" />} onClick={onShowStore}>
          Show in store
        </Button>
      ),
    });
  actions.push({
    key: 'share',
    node: (cls) => (
      <Button size="md" variant="secondary" className={cls} leading={<Share2 className="size-[18px]" />} onClick={() => shareCode(code)}>
        Share
      </Button>
    ),
  });
  const secondaries = actions.length - 1;
  return (
    <div className={cn('grid grid-cols-2 gap-2 sm:flex sm:flex-wrap', className)}>
      {actions.map((a, i) => {
        const full = i === 0 || secondaries === 1;
        // half-width phone buttons drop the icon and tighten padding so labels never truncate
        const span = full ? 'max-sm:col-span-2' : 'max-sm:px-3 max-sm:[&>svg]:hidden';
        return (
          <span key={a.key} className="contents">
            {a.node(cn('max-sm:w-full', span), i === 0)}
          </span>
        );
      })}
    </div>
  );
}

