import type { WardrobeColorOption } from '../App';

/** How to draw each color. Metallic, multicolor and other have no single color of their own. */
export const COLOR_SWATCHES: Partial<Record<WardrobeColorOption, string>> = {
  black: '#1d1d1f', white: '#f6f6f4', gray: '#8d8f94', charcoal: '#3f4146', slate: '#5f6b78', silver: '#a9adb3',
  navy: '#1f2a4a', blue: '#2f5fae', teal: '#1f7a7a', turquoise: '#3fb8af', cyan: '#4fc3d9', 'sky-blue': '#8fc1e3',
  indigo: '#3a3a7c', green: '#3a7d44', emerald: '#0f6b4f', mint: '#b5e2cd', sage: '#a3b18a', forest: '#26472f',
  lime: '#a8c93a', olive: '#6f7040', red: '#b5272d', crimson: '#9b1b30', maroon: '#6a1f2b', rust: '#a3552f',
  terracotta: '#c0694a', burgundy: '#611f34', pink: '#eba9bd', magenta: '#b8327f', fuchsia: '#d13a92', rose: '#d98594',
  coral: '#ee7f69', salmon: '#f0a08c', purple: '#6b3f8f', violet: '#7f5bb5', eggplant: '#43264a', lilac: '#c4a9d6',
  lavender: '#cdc3e6', plum: '#6f3357', yellow: '#efd04f', gold: '#c9a24a', mustard: '#c79a2c', amber: '#cf8a2a',
  orange: '#e07a2f', peach: '#f5c3a3', apricot: '#f0b27c', brown: '#6b4429', chocolate: '#46291c', caramel: '#b07a45',
  coffee: '#5a4032', taupe: '#8f8175', tan: '#c49a6c', beige: '#dccfb8', cream: '#f3ead7', ivory: '#f5f0e1',
  ecru: '#e3d8c0', camel: '#c19a6b', khaki: '#a99a6d',
};
