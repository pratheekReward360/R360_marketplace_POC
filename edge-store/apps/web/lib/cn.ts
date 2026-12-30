import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind classes safely: cn('px-4', cond && 'px-6') → 'px-6' */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
