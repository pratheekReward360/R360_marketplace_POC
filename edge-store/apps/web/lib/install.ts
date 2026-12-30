'use client';

import { useSyncExternalStore } from 'react';

/**
 * "Add to Home Screen" state. Chrome, Edge and Samsung fire `beforeinstallprompt` once, early, so we catch it as soon as
 * this module loads and keep it for when the person taps Install. iPhone Safari has no prompt: we show the steps instead.
 */
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type State = { open: boolean; deferred: PromptEvent | null; installed: boolean };

let state: State = { open: false, deferred: null, installed: false };
const subs = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  subs.forEach((f) => f());
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own sheet instead of the browser's mini bar
    set({ deferred: e as PromptEvent });
  });
  window.addEventListener('appinstalled', () => set({ installed: true, deferred: null, open: false }));
}

export const openInstall = () => set({ open: true });
/** The browser has handed us its install prompt (Chrome, Edge, Samsung). */
export const hasInstallPrompt = () => !!state.deferred;
export const closeInstall = () => set({ open: false });

export async function promptInstall() {
  const e = state.deferred;
  if (!e) return false;
  await e.prompt();
  const { outcome } = await e.userChoice;
  set({ deferred: null, ...(outcome === 'accepted' ? { installed: true, open: false } : {}) });
  return outcome === 'accepted';
}

/** Already running from the home screen (or installed this session). */
export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

const server: State = { open: false, deferred: null, installed: false };
export function useInstall() {
  const s = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => server,
  );
  return s;
}
