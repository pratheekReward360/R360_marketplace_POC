/**
 * Persistent mock state. Each domain owns a slice; slices survive page refreshes (localStorage)
 * so the demo behaves like a real account. `resetAll()` restores the seeds.
 */

// Bump the version when seeds change shape or content; older demo data is cleared on first load.
const PREFIX = 'edge3.mock.v3.';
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
        if (k?.startsWith('edge3.mock.') && !k.startsWith(PREFIX)) s.removeItem(k);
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
  const load = (): T => {
    if (value !== undefined) return value;
    const raw = storage()?.getItem(PREFIX + name);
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
    try {
      storage()?.setItem(PREFIX + name, JSON.stringify(value));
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
      storage()?.removeItem(PREFIX + name);
      listeners.forEach((l) => l());
    },
  };
  registry.set(name, s);
  return s;
}

export function resetAll() {
  registry.forEach((s) => s.reset());
}

export function onChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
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
