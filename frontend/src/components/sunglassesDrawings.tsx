import type { ReactNode } from 'react';

const BRIDGE = <path d="M28 27 C31 24 33 24 36 27" fill="none" stroke="currentColor" strokeWidth="3" />;

/** One for each shape, because the shape is what tells sunglasses apart. */
export const SUNGLASSES_DRAWINGS: Record<string, ReactNode> = {
  'cat-eye-sunglasses': (
    <>
      <path d="M3 19 C12 23 20 24 28 25 C29 38 22 43 16 42 C9 41 7 31 3 19 Z" />
      <path d="M61 19 C52 23 44 24 36 25 C35 38 42 43 48 42 C55 41 57 31 61 19 Z" />
      {BRIDGE}
    </>
  ),
  'round-sunglasses': (
    <>
      <circle cx="17" cy="32" r="12" />
      <circle cx="47" cy="32" r="12" />
      {BRIDGE}
    </>
  ),
  'aviator-sunglasses': (
    <>
      <path d="M5 23 C12 20 23 21 28 24 C29 35 23 45 16 45 C8 45 4 33 5 23 Z" />
      <path d="M59 23 C52 20 41 21 36 24 C35 35 41 45 48 45 C56 45 60 33 59 23 Z" />
      <path d="M26 21 H38 M28 27 C31 25 33 25 36 27" fill="none" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  'rectangular-sunglasses': (
    <>
      <rect x="4" y="25" width="25" height="13" rx="2" />
      <rect x="35" y="25" width="25" height="13" rx="2" />
      {BRIDGE}
    </>
  ),
  'square-sunglasses': (
    <>
      <rect x="6" y="21" width="22" height="22" rx="3" />
      <rect x="36" y="21" width="22" height="22" rx="3" />
      {BRIDGE}
    </>
  ),
  'oversized-sunglasses': (
    <>
      <rect x="2" y="16" width="28" height="32" rx="12" />
      <rect x="34" y="16" width="28" height="32" rx="12" />
      <path d="M29 26 C31 24 33 24 35 26" fill="none" stroke="currentColor" strokeWidth="3" />
    </>
  ),
  'wraparound-sunglasses': (
    <path d="M2 24 C20 17 44 17 62 24 C62 36 54 42 46 41 C38 40 36 34 32 34 C28 34 26 40 18 41 C10 42 2 36 2 24 Z" />
  ),
};
