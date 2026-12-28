/** Shops that sell only their own brand. A page of theirs can leave the brand out or spell it oddly. */
const OWN_BRAND_SHOPS: Array<[domain: string, brand: string]> = [
  ['bananarepublic.gap.com', 'Banana Republic'],
  ['bananarepublic.com', 'Banana Republic'],
  ['oldnavy.gap.com', 'Old Navy'],
  ['oldnavy.com', 'Old Navy'],
  ['gapfactory.gap.com', 'Gap Factory'],
  ['gapfactory.com', 'Gap Factory'],
  ['gap.com', 'Gap'],
  ['hoka.com', 'Hoka'],
  ['marcellanyc.com', 'Marcella NYC'],
];

/** How to write the shop's name when its address is all there is to go by. */
const SHOP_NAMES: Array<[domain: string, name: string]> = [
  ...OWN_BRAND_SHOPS,
  ['gymshark.com', 'Gymshark'],
  ['patagonia.com', 'Patagonia'],
  ['rei.com', 'REI'],
  ['depop.com', 'Depop'],
  ['loft.com', 'LOFT'],
  ['urbanoutfitters.com', 'Urban Outfitters'],
];

export function isShop(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** Gap, Banana Republic, Old Navy and Gap Factory run on one system that often refuses readers. */
export function isGapShop(host: string): boolean {
  return isShop(host, 'gap.com') || isShop(host, 'gapfactory.com');
}

export function ownBrandOf(host: string): string | undefined {
  return OWN_BRAND_SHOPS.find(([domain]) => isShop(host, domain))?.[1];
}

export function shopNameOf(host: string): string {
  return SHOP_NAMES.find(([domain]) => isShop(host, domain))?.[1] ?? shopSlugOf(host);
}

/** "store" for www.store.com. */
export function shopSlugOf(host: string): string {
  return host.replace('www.', '').split('.')[0];
}
