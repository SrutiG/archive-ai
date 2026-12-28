import { scrapeProductFromUrl } from '../services/productPage';
import { safeFetch } from '../security/urlGuard';
import { closeDatabase, initializeSchema } from '../database';
import { findProductDetails } from '../services/productSearch/webSearch';

jest.mock('../security/urlGuard', () => ({ ...jest.requireActual('../security/urlGuard'), safeFetch: jest.fn() }));
jest.mock('../services/productSearch/webSearch', () => ({ findProductDetails: jest.fn() }));

const FILLER = `<p>${'Soft cloth for every day. '.repeat(30)}</p>`;
const page = (head: string, body = '<h1>Product details page</h1>') =>
  `<html><head>${head}</head><body>${body}${FILLER}</body></html>`;
const og = (property: string, content: string) => `<meta property="og:${property}" content="${content}">`;
const linkedData = (product: object) =>
  `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', ...product })}</script>`;

const shopAnswers = (html: string, status = 200) =>
  jest.mocked(safeFetch).mockImplementation(async () => new Response(html, { status }) as never);

/** Some shops send more headers than Node accepts, to keep readers out. */
const shopSendsTooManyHeaders = () =>
  jest.mocked(safeFetch).mockRejectedValue(
    Object.assign(new TypeError('fetch failed'), { cause: { code: 'UND_ERR_HEADERS_OVERFLOW' } })
  );

// Paid AI calls are counted in the database
beforeAll(initializeSchema);
afterAll(closeDatabase);

beforeEach(() => {
  delete process.env.OPENAI_API_KEY;
  jest.mocked(safeFetch).mockReset();
  jest.mocked(findProductDetails).mockReset();
});
afterEach(() => jest.restoreAllMocks());

describe('details on a shop page', () => {
  it('prefers the product data that the shop publishes for search engines', async () => {
    shopAnswers(
      page(
        og('title', 'Shop the look') + og('image', 'https://cdn.example/og.jpg') + og('description', 'Fluid silk blouse') +
          linkedData({ name: 'Bow Silk Blouse', brand: { name: 'Atelier' }, image: ['/ld.jpg'], color: 'Ivory' })
      )
    );
    expect(await scrapeProductFromUrl('https://www.store.example/p/bow-blouse#reviews')).toMatchObject({
      title: 'Bow Silk Blouse',
      brand: 'Atelier',
      description: 'Fluid silk blouse',
      imageUrl: 'https://cdn.example/og.jpg',
      productUrl: 'https://www.store.example/p/bow-blouse#reviews',
      category: 'Tops',
      colors: ['ivory'],
    });
    expect(jest.mocked(safeFetch).mock.calls[0][0]).toBe('https://www.store.example/p/bow-blouse');
  });

  it('takes the longer description, as plain text, and adds the published material', async () => {
    shopAnswers(
      page(
        og('title', 'Sling Bag') + og('image', 'https://cdn.example/a.jpg') + og('description', 'Meet your new bag') +
          linkedData({ name: 'Sling Bag', description: '<p>A small bag with a padded strap.</p>', material: 'Ballistic nylon' })
      )
    );
    expect((await scrapeProductFromUrl('https://store.example/p/1'))!.description).toBe(
      'A small bag with a padded strap.\nMaterial: Ballistic nylon'
    );
  });

  it('finds what the product is made of in the page, and not in its discounts', async () => {
    const readDescription = async (body: string) => {
      shopAnswers(page(og('title', 'Zip Jacket') + og('image', 'https://cdn.example/a.jpg'), body));
      return (await scrapeProductFromUrl('https://store.example/p/1'))!.description;
    };
    expect(await readDescription('<p>Shell: 80% recycled nylon, 20% cotton.</p><p>Next: 100% silk</p>')).toBe(
      'Material: 80% nylon, 20% cotton'
    );
    expect(await readDescription('<p>Take 30% off wool coats</p>')).toBe('');
  });

  it('uses the link preview, and completes a relative photo address', async () => {
    shopAnswers(page(og('title', 'Navy Wool Trousers') + og('image', '/images/trousers.jpg')));
    expect(await scrapeProductFromUrl('https://store.example/p/1')).toMatchObject({
      title: 'Navy Wool Trousers',
      brand: 'store',
      imageUrl: 'https://store.example/images/trousers.jpg',
      category: 'Bottoms',
      colors: ['navy'],
    });
  });

  it('takes the name from the address when the title only names the shop', async () => {
    shopAnswers(page('<title>Store official site</title>', '<h1>Store</h1><img src="https://cdn.example/a.jpg">'));
    expect(await scrapeProductFromUrl('https://store.example/products/pleated-midi-skirt/12345')).toMatchObject({
      title: 'Pleated Midi Skirt',
      imageUrl: 'https://cdn.example/a.jpg',
    });
  });

  it('shortens a very long title', async () => {
    const name = `${'Hand finished '.repeat(12)}Coat`;
    shopAnswers(page(og('title', name) + og('image', 'https://cdn.example/a.jpg')));
    const found = await scrapeProductFromUrl('https://store.example/p/1');
    expect(found!.title.length).toBeLessThanOrEqual(150);
    expect(found!.title).toMatch(/^Hand finished .*\.\.\.$/);
  });

  it('skips tracking pixels and picks the product photo', async () => {
    shopAnswers(
      page(
        og('title', 'Leather Ankle Boots') + og('image', 'https://track.example/pixel.gif'),
        `<h1>Leather Ankle Boots</h1>
         <img src="https://cdn.example/logo.png">
         <img srcset="https://cdn.example/product/small.jpg 200w, https://cdn.example/product/large.jpg 900w">`
      )
    );
    expect((await scrapeProductFromUrl('https://store.example/p/1'))!.imageUrl).toBe('https://cdn.example/product/large.jpg');
  });

  it('corrects the photo address of a Shopify shop', async () => {
    shopAnswers(page(og('title', 'Canvas Belt Bag') + og('image', 'https://bags.example/products/files/bag.jpg')));
    expect((await scrapeProductFromUrl('https://bags.example/products/bag'))!.imageUrl).toBe(
      'https://bags.example/cdn/shop/files/bag.jpg'
    );
  });

  it('finds the photo in the data that a page loads its content from', async () => {
    const state = { list: { banner: '/banner.png', item: { photo: '/pdp/coat.jpg' } } };
    shopAnswers(page(`${og('title', 'Belted Wool Coat')}<script>window.__PRELOADED_STATE__ = ${JSON.stringify(state)};</script>`));
    expect((await scrapeProductFromUrl('https://store.example/p/1'))!.imageUrl).toBe('https://store.example/pdp/coat.jpg');
  });

  it('reads product data that is not marked as such', async () => {
    const product = {
      '@context': 'https://schema.org', '@type': 'Product', name: 'Vintage Straight Jean', brand: { name: 'Gap' },
      image: { PRIMARY: '/webcontent/jean.jpg' }, color: 'Black',
    };
    shopAnswers(page(`<script>self.push(${JSON.stringify(product)})</script>`));
    expect(await scrapeProductFromUrl('https://oldnavy.gap.com/browse/product.do?pid=1')).toMatchObject({
      title: 'Vintage Straight Jean',
      brand: 'Old Navy',
      imageUrl: 'https://oldnavy.gap.com/webcontent/jean.jpg',
      colors: ['black'],
    });
  });

  it('reads the color from a label', async () => {
    shopAnswers(page(og('title', 'Transport Mid Boot') + og('image', 'https://cdn.example/a.jpg'), '<h1>Transport Mid Boot</h1><span>Color: Olive / Olive</span>'));
    expect((await scrapeProductFromUrl('https://www.hoka.com/p/1'))).toMatchObject({ brand: 'Hoka', colors: ['olive'] });
  });
});

describe('pages that are hard to read', () => {
  it.each([
    ['an error page', '<title>Access Denied</title>', '<h1>Access Denied</h1>'],
    ['a missing page', '<title>Shop</title>', '<h1>Page not found</h1>'],
    ['a notice about a problem', '<title>Patagonia</title>', '<h1>We’re working on it.</h1><p>Gift cards from $25</p>'],
  ])('refuses %s', async (_case, head, body) => {
    shopAnswers(page(head, body));
    await expect(scrapeProductFromUrl('https://store.example/p/1')).rejects.toThrow('non_product_page');
  });

  it('asks three times, then works from the address alone', async () => {
    shopAnswers('no', 403);
    expect(await scrapeProductFromUrl('https://www.urbanoutfitters.com/shop/lace-trim-henley-top')).toMatchObject({
      title: 'Lace Trim Henley Top', brand: 'Urban Outfitters',
    });
    expect(safeFetch).toHaveBeenCalledTimes(3);
    expect(await scrapeProductFromUrl('https://store.example/p/1')).toBeNull();
  });

  it('looks up a product on the web when the shop refuses', async () => {
    process.env.OPENAI_API_KEY = 'key';
    jest.mocked(findProductDetails).mockResolvedValue({ title: 'Quilted Vest', imageUrl: 'https://found.example/a.jpg' });
    shopAnswers('no', 403);
    expect(await scrapeProductFromUrl('https://www.macys.com/shop/product/petite-quilted-vest?ID=1')).toMatchObject({
      title: 'Quilted Vest', brand: 'macys', imageUrl: 'https://found.example/a.jpg',
    });
    expect(jest.mocked(findProductDetails).mock.calls[0][0]).toBe('macys Petite Quilted Vest');
  });

  const SCRIPTS_ONLY = `<div id="app"></div><script>${'load();'.repeat(100)}</script>`;

  it('does not take an empty page that scripts fill in for a product', async () => {
    shopAnswers(`<html><head><title>Store</title></head><body>${SCRIPTS_ONLY}</body></html>`);
    expect(await scrapeProductFromUrl('https://store.example/p/1')).toBeNull();
  });

  it('uses the link preview of a page that scripts fill in', async () => {
    const preview = og('title', 'Rendered Knit Dress') + og('image', 'https://cdn.example/a.jpg');
    shopAnswers(`<html><head><title>Store</title>${preview}</head><body>${SCRIPTS_ONLY}</body></html>`);
    expect(await scrapeProductFromUrl('https://store.example/p/1')).toMatchObject({
      title: 'Rendered Knit Dress', imageUrl: 'https://cdn.example/a.jpg',
    });
  });

  it('asks a reading service for Gap shops that refuse', async () => {
    shopAnswers('no', 403);
    const readingService = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(`Title: x\n${page(og('title', 'Linen Shirt') + og('image', 'https://cdn.example/a.jpg'))}`)
    );
    expect(await scrapeProductFromUrl('https://www.gap.com/browse/product.do?pid=1')).toMatchObject({ title: 'Linen Shirt', brand: 'Gap' });
    expect(readingService.mock.calls[0][0]).toBe('https://r.jina.ai/https://www.gap.com/browse/product.do?pid=1');
  });

  it.each([['a refusal', 'no', 403], ['an error page', page('<title>Access Denied</title>', '<h1>Access Denied</h1>'), 200]])(
    'takes the name from the address of a small shop after %s',
    async (_case, html, status) => {
      shopAnswers(html, status);
      expect(await scrapeProductFromUrl('https://www.store.example/collections/new/products/wrap-vest-black')).toMatchObject({
        title: 'Wrap Vest Black', colors: ['black'], rawMetadata: { source: 'address' },
      });
      expect(await scrapeProductFromUrl('https://www.store.example/products/12345').catch(() => null)).toBeNull();
    }
  );

  it('keeps the name that a web search finds, also without a photo', async () => {
    process.env.OPENAI_API_KEY = 'key';
    jest.mocked(findProductDetails).mockResolvedValue({ title: 'Quilted Vest' });
    shopAnswers('no', 403);
    expect(await scrapeProductFromUrl('https://store.example/p/quilted-vest')).toMatchObject({ title: 'Quilted Vest' });
  });

  it('works from the address alone when the shop sends too many headers', async () => {
    shopSendsTooManyHeaders();
    const read = (url: string) => scrapeProductFromUrl(url);

    expect(await read('https://www.ssense.com/en-us/women/product/by-far/black-wool-pants/123')).toMatchObject({
      title: 'Black Wool Pants', brand: 'By Far', category: 'Bottoms', colors: ['black'],
    });
    expect(await read('https://www.hoka.com/en/us/gifts-for-running-lifestyle/transport-gtx/1133958.html')).toMatchObject({
      title: 'Transport Gtx', brand: 'Hoka',
    });
    expect(await read('https://www.loft.com/clothing/sweaters/catl000012/relaxed-everyday-sweater/778238.html')).toMatchObject({
      title: 'Relaxed Everyday Sweater', brand: 'LOFT',
    });
    expect(await read('https://www.urbanoutfitters.com/shop/lace-trim-henley-top')).toMatchObject({
      title: 'Lace Trim Henley Top', brand: 'Urban Outfitters',
    });
    // H&M's addresses hold only a number
    expect(await read('https://www2.hm.com/en_us/productpage.0983240057.html')).toBeNull();
    expect(await read('https://store.example/p/unknown-thing')).toBeNull();
  });

  it('fills in details for an SSENSE item that it only knows from the address', async () => {
    shopSendsTooManyHeaders();
    expect(
      await scrapeProductFromUrl('https://www.ssense.com/en-us/women/product/by-far/brown-wool-sweater/123')
    ).toMatchObject({ title: 'Brown Wool Sweater', category: 'Tops', colors: ['brown'] });
  });

  it('looks for the photo on the web when the page has none', async () => {
    process.env.OPENAI_API_KEY = 'key';
    jest.mocked(findProductDetails).mockResolvedValue({ imageUrl: 'https://found.example/a.jpg' });
    shopAnswers(page(og('title', 'Quilted Barn Jacket') + '<meta name="brand" content="Field">'));
    expect(await scrapeProductFromUrl('https://store.example/p/1')).toMatchObject({
      title: 'Quilted Barn Jacket',
      imageUrl: 'https://found.example/a.jpg',
    });
    expect(jest.mocked(findProductDetails).mock.calls[0].slice(0, 2)).toEqual(['Field Quilted Barn Jacket', 'https://store.example/p/1']);
  });

  it('looks up the whole product on the web when the page cannot be read', async () => {
    process.env.OPENAI_API_KEY = 'key';
    jest.mocked(findProductDetails).mockResolvedValue({ title: 'Down Sweater', imageUrl: 'https://found.example/a.jpg' });
    shopSendsTooManyHeaders();
    expect(await scrapeProductFromUrl('https://www.patagonia.com/product/womens-down-sweater/84684.html')).toMatchObject({
      title: 'Down Sweater', brand: 'Patagonia', imageUrl: 'https://found.example/a.jpg',
    });
    expect(jest.mocked(findProductDetails).mock.calls[0][0]).toBe('Patagonia Womens Down Sweater');
  });
});
