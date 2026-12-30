/**
 * Persistent mock state. Each domain owns a slice; slices survive page refreshes (localStorage)
 * so the demo behaves like a real account. `resetAll()` restores the seeds.
 */

// Bump the version when seeds change shape or content; older demo data is cleared on first load.
const PREFIX = 'edgestore.mock.v8.';
const registry = new Map<string, Slice<any>>();
const listeners = new Set<() => void>();

let swept = false;
const storage = (): Storage | null => {
  try {
    const s = typeof window !== 'undefined' ? window.localStorage : null;
    if (s && !swept) {
      swept = true;
      for (let i = s.length - 1; i >= 0; i--) {
        const k = s.key(i);
        if (k?.startsWith('edgestore.mock.') && !k.startsWith(PREFIX)) s.removeItem(k);
      }
    }
    return s;
  } catch {
    return null;
  }
};

export interface Slice<T> {
  readonly name: string;
  get(): T;
  update(fn: (draft: T) => void): T;
  set(next: T): void;
  reset(): void;
}

export function slice<T>(name: string, seed: () => T): Slice<T> {
  if (registry.has(name)) return registry.get(name)!;
  let value: T | undefined;
  /** The saved text `value` came from. Another tab may have saved newer data since. */
  let from: string | null = null;
  const load = (): T => {
    const raw = storage()?.getItem(PREFIX + name) ?? null;
    if (value !== undefined && raw === from) return value;
    from = raw;
    if (raw) {
      try {
        value = JSON.parse(raw) as T;
        return value;
      } catch {}
    }
    value = seed();
    return value;
  };
  const save = () => {
    const raw = JSON.stringify(value);
    try {
      storage()?.setItem(PREFIX + name, raw);
      from = storage() ? raw : null;
    } catch {}
    listeners.forEach((l) => l());
  };
  const s: Slice<T> = {
    name,
    get: load,
    update(fn) {
      const draft = structuredClone(load());
      fn(draft);
      value = draft;
      save();
      return draft;
    },
    set(next) {
      value = next;
      save();
    },
    reset() {
      value = seed();
      from = null;
      storage()?.removeItem(PREFIX + name);
      listeners.forEach((l) => l());
    },
  };
  registry.set(name, s);
  return s;
}

export function resetAll() {
  // Journeys not opened on this visit have saved data too, but no slice yet.
  const s = storage();
  for (let i = (s?.length ?? 0) - 1; i >= 0; i--) {
    const k = s!.key(i);
    if (k?.startsWith(PREFIX)) s!.removeItem(k);
  }
  registry.forEach((x) => x.reset());
}

export function onChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Runs when another tab of the demo saves something. */
export function onOtherTab(fn: () => void) {
  const on = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith(PREFIX)) fn();
  };
  window.addEventListener('storage', on);
  return () => window.removeEventListener('storage', on);
}

let seq = 0;
/** Readable ids: "ord_7KQ2M9" */
export function newId(prefix: string) {
  seq += 1;
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}_${rand}${(seq % 36).toString(36).toUpperCase()}`;
}

/** "X7K2LM" style references (PNRs, confirmations) */
export function newRef(len = 6) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: len }, () => A[Math.floor(Math.random() * A.length)]).join('');
}

export const nowIso = () => new Date().toISOString();
