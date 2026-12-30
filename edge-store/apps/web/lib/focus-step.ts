/** Takes the customer to the part of a form that still needs an answer: scrolls it into view and focuses its first control. */
export function focusStep(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  el.querySelector<HTMLElement>('textarea, [role="radio"][tabindex="0"], input:not([type="hidden"], :disabled), [role="radio"], button:not(:disabled)')?.focus({ preventScroll: true });
}
