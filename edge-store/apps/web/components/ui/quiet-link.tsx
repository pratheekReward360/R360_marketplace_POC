'use client';

import Link from 'next/link';
import { useState, type ComponentProps } from 'react';

/**
 * A link that loads its page ahead only once someone points at it, touches it or tabs to it. For long lists of links
 * (brands, chips, the menu, the footer), where loading every page ahead costs more than it saves.
 */
export function QuietLink(props: Omit<ComponentProps<typeof Link>, 'prefetch' | 'onPointerEnter' | 'onTouchStart' | 'onFocus'>) {
  const [near, setNear] = useState(false);
  const on = () => setNear(true);
  return <Link {...props} prefetch={near ? null : false} onPointerEnter={on} onTouchStart={on} onFocus={on} />;
}
