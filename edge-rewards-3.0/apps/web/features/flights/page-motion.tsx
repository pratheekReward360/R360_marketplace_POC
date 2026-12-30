import { ViewTransition, type ReactNode } from 'react';

const map = { 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', 'nav-up': 'nav-up', default: 'none' };

/** Directional page motion for links tagged with transitionTypes (styles live in globals.css). */
export function PageMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={map} exit={map} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
