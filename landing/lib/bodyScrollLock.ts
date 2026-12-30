/**
 * Locks body scroll without the layout jump that happens when the scrollbar
 * disappears. Layout stability comes from `scrollbar-gutter: stable` and
 * `overflow-y: scroll` on html in globals.css.
 */
export function lockBodyScroll(): number {
  const scrollY = window.scrollY;

  document.body.style.position = "fixed";
  document.body.style.top = `-${scrollY}px`;
  document.body.style.left = "0";
  document.body.style.width = "100%";
  document.body.style.overflow = "hidden";

  return scrollY;
}

export function unlockBodyScroll(scrollY = 0) {
  document.body.style.position = "";
  document.body.style.top = "";
  document.body.style.left = "";
  document.body.style.width = "";
  document.body.style.overflow = "";
  window.scrollTo(0, scrollY);
}
