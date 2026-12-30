'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { Drawer } from 'vaul';
import type { ReactNode } from 'react';
import { useIsDesktop } from '@/lib/media';
import { cn } from '@/lib/cn';

/**
 * Responsive sheet: a bottom drawer on phone (drag to close), a centred dialog on web.
 * Renders in a portal above everything, including the phone tab bar.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const desktop = useIsDesktop();

  if (desktop) {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[200] bg-ink/45 backdrop-blur-[2px] data-[state=open]:animate-[vt-fade_180ms_ease-out]" />
          <Dialog.Content
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              (e.currentTarget as HTMLElement | null)?.focus();
            }}
            tabIndex={-1}
            className={cn(
              'fixed left-1/2 top-1/2 z-[201] flex max-h-[86dvh] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl bg-surface shadow-overlay outline-none data-[state=open]:animate-[rise-in_260ms_var(--ease-edge)]',
              size === 'sm' && 'max-w-[440px]',
              size === 'md' && 'max-w-[560px]',
              size === 'lg' && 'max-w-[760px]',
            )}
          >
            <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6">
              <div>
                <Dialog.Title className="t-h3 text-ink">{title}</Dialog.Title>
                {description ? <Dialog.Description className="mt-1 t-body-s text-ink-2">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{String(title)}</Dialog.Description>}
              </div>
              <Dialog.Close className="tap-target -mr-2 -mt-1 grid size-10 place-items-center rounded-full text-ink-2 hover:bg-ink/5" aria-label="Close">
                <X className="size-5" />
              </Dialog.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-2">{children}</div>
            {footer && <div className="border-t border-line px-6 py-4">{footer}</div>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[200] bg-ink/45" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[201] flex max-h-[92dvh] flex-col rounded-t-xl bg-surface outline-none short:max-h-[96dvh] short:overflow-y-auto">
          <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line-strong" />
          <div className="px-5 pb-2 pt-3">
            <Drawer.Title className="t-h3 text-ink">{title}</Drawer.Title>
            {description ? <Drawer.Description className="mt-1 t-body-s text-ink-2">{description}</Drawer.Description> : <Drawer.Description className="sr-only">{String(title)}</Drawer.Description>}
          </div>
          {/* Landscape phone: the whole sheet scrolls and only the footer stays, so the content keeps its height. */}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-2 short:flex-none short:overflow-visible">{children}</div>
          {footer && <div className="border-t border-line bg-surface px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 short:sticky short:bottom-0 short:z-10 short:pb-[calc(8px+env(safe-area-inset-bottom))] short:pt-2">{footer}</div>}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
