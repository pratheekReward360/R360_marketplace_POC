/**
 * Team-review passcode for hosted previews. Off unless SITE_PASSCODE is set (local dev and review builds stay open).
 * The cookie holds a hash of the passcode, never the passcode itself.
 */
export const ACCESS_COOKIE = 'edgestore_access';

export async function accessToken(passcode: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`edge3-preview:${passcode}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Only same-site paths, so the gate can't be used to bounce people elsewhere. */
export const safeNext = (v: unknown) => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : '/store');
