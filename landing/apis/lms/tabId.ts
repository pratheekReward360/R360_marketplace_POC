export const TAB_ID_STORAGE_KEY = "lmsTabId";

function readStoredTabId(): string | undefined {
  try {
    return window.sessionStorage.getItem(TAB_ID_STORAGE_KEY) || undefined;
  } catch {
    // sessionStorage can be unavailable (blocked storage, private mode).
    return undefined;
  }
}

function storeTabId(tabId: string): void {
  try {
    window.sessionStorage.setItem(TAB_ID_STORAGE_KEY, tabId);
  } catch {
    // Falls back to window.name only.
  }
}

export function resolveTabId(): string | undefined {
  if (typeof window === "undefined") return undefined;

  const stored = readStoredTabId();
  // Stored wins: any page that held this tab can write `window.name`.
  const tabId = stored || window.name || crypto.randomUUID();

  if (window.name !== tabId) window.name = tabId;
  if (stored !== tabId) storeTabId(tabId);

  return tabId;
}

export function adoptTabId(tabId: string): void {
  if (typeof window === "undefined" || !tabId) return;

  window.name = tabId;
  storeTabId(tabId);
}
