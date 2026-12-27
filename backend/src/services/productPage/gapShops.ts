const GAP_DOMAINS = ['gap.com', 'gapfactory.com'];

/** Gap, Banana Republic, Old Navy and Gap Factory run on one system that often refuses readers. */
export function isGapShop(host: string): boolean {
  return GAP_DOMAINS.some(domain => host === domain || host.endsWith(`.${domain}`));
}
