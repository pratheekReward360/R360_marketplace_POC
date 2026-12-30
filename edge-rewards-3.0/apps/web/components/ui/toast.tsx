'use client';

import { Toaster as Sonner, toast } from 'sonner';
import { useIsDesktop } from '@/lib/media';

/** Toasts: on phone they drop over the top app bar, like a system banner (clear of the page heading,
 *  tab bar and sticky pay bars); bottom-right on web. */
export function Toaster() {
  const desktop = useIsDesktop();
  return (
    <Sonner
      position={desktop ? 'bottom-right' : 'top-center'}
      offset={desktop ? 24 : { top: 8 }}
      mobileOffset={{ top: 'calc(8px + env(safe-area-inset-top))', left: 12, right: 12 }}
      gap={10}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: 'flex w-full items-center gap-3 font-sans rounded-lg bg-ink px-4 py-3.5 text-[15px] font-semibold text-white shadow-overlay lg:w-[380px]',
          title: 'leading-snug',
          description: 'text-[13px] font-normal text-white/75',
          actionButton: 'tap-target ml-auto shrink-0 rounded-md bg-white/15 px-3 py-1.5 text-[13px] font-bold text-white hover:bg-white/25',
          icon: 'text-[#FF86B5]',
          error: '!bg-danger',
        },
      }}
    />
  );
}

export { toast };
