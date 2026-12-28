import { closeDatabase, initializeSchema } from '../database';
import type { ShopSection } from '../domain/shopSection';
import { searchProducts } from '../services/productSearch';

const reply = (body: unknown, status = 200) =>
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(Response.json(body, { status }));

const requestedUrl = () => new URL(String(jest.mocked(fetch).mock.calls[0][0]));

// Paid searches are counted in the database
beforeAll(initializeSchema);
afterAll(closeDatabase);

beforeEach(() => {
  delete process.env.OPENAI_API_KEY;
  delete process.env.SERPAPI_KEY;
  delete process.env.ETSY_API_KEY;
});
afterEach(() => jest.restoreAllMocks());

it('says so when no search service is set up', async () => {
  await expect(searchProducts('boots')).rejects.toMatchObject({ code: 'not_configured' });
});

describe('Google Shopping through SerpAPI', () => {
  beforeEach(() => {
    process.env.SERPAPI_KEY = 'serp-key';
  });

  const searchFor = async (query: string, shopSection?: ShopSection, titles: string[] = []) => {
    jest.restoreAllMocks();
    reply({ shopping_results: titles.map(title => ({ title })) });
    const found = await searchProducts(query, shopSection);
    return { asked: requestedUrl().searchParams.get('q'), found: found.map(product => product.title) };
  };

  it.each([
    ['linen shirt', undefined, 'linen shirt clothing'],
    ['linen shirt', 'Both', 'linen shirt clothing'],
    ['linen shirt', "Women's", 'womens linen shirt clothing'],
    ['linen shirt', "Men's", 'mens linen shirt clothing'],
    ["women's fashion belt", "Women's", "women's fashion belt"],
    ["women's fashion belt", "Men's", "women's fashion belt"],
  ] as const)('searches for "%s" by someone who shops for %s as "%s"', async (query, shopSection, asked) => {
    expect((await searchFor(query, shopSection)).asked).toBe(asked);
    expect(requestedUrl().searchParams.get('engine')).toBe('google_shopping');
  });

  it.each([
    [undefined, ['Mens Boots', 'Womens Boots', 'Womens and Mens Boots', 'Laptop Handbag', 'Mystery Thing']],
    ['Both', ['Mens Boots', 'Womens Boots', 'Womens and Mens Boots', 'Laptop Handbag', 'Mystery Thing']],
    ["Women's", ['Womens Boots', 'Womens and Mens Boots', 'Laptop Handbag', 'Mystery Thing']],
    ["Men's", ['Mens Boots', 'Womens and Mens Boots', 'Laptop Handbag', 'Mystery Thing']],
  ] as const)('shows someone who shops for %s only what suits', async (shopSection, expected) => {
    const titles = ['Mens Boots', 'Womens Boots', 'Womens and Mens Boots', 'Phone Charger', 'Laptop Handbag', 'Mystery Thing'];
    expect((await searchFor('boots', shopSection, titles)).found).toEqual(expected);
  });

  it('goes by what the search says before the profile', async () => {
    const { found } = await searchFor("women's boots", "Men's", ['Mens Boots', 'Womens Boots']);
    expect(found).toEqual(['Womens Boots']);
  });

  it('matches whole words, so a laptop is not a top and a garment is not for men', async () => {
    const titles = ['Laptop Stand', 'Garment Dyed Shirt', "Men's Shirt", 'Laptop Tote'];
    reply({ shopping_results: titles.map(title => ({ title })) });
    const found = await searchProducts('shirt', "Women's");
    expect(found.map(product => product.title)).toEqual(['Garment Dyed Shirt', 'Laptop Tote']);
  });

  it('returns at most ten products, with their details', async () => {
    const listing = { product_title: 'Silk Skirt', seller: 'Shop', product_link: 'https://shop.example/1', images: [{ thumbnail: 'https://cdn.example/1.jpg' }], price: '$40' };
    reply({ shopping_results: Array.from({ length: 12 }, () => listing) });
    const found = await searchProducts('skirt');
    expect(found).toHaveLength(10);
    expect(found[0]).toMatchObject({
      title: 'Silk Skirt',
      brand: 'Shop',
      productUrl: 'https://shop.example/1',
      imageUrl: 'https://cdn.example/1.jpg',
      price: '$40',
    });
  });

  it('reports an error in the answer as a failed search', async () => {
    reply({ error: 'Invalid API key' });
    await expect(searchProducts('boots')).rejects.toMatchObject({ code: 'unavailable' });
  });

  it('tries Etsy next when Google Shopping fails', async () => {
    process.env.ETSY_API_KEY = 'etsy-key';
    reply({}, 500);
    reply({ results: [{ listing_id: 7, title: 'Beaded Bag', Shop: { shop_name: 'Beads' }, Images: [{ url_570xN: 'https://etsy.example/7.jpg' }], taxonomy_path: ['Bags'] }] });
    expect(await searchProducts('beaded bag')).toEqual([
      expect.objectContaining({
        title: 'Beaded Bag',
        brand: 'Beads',
        imageUrl: 'https://etsy.example/7.jpg',
        productUrl: 'https://www.etsy.com/listing/7',
        category: 'Bags',
      }),
    ]);
  });

  it('names the section to Etsy, which has no filter for it', async () => {
    delete process.env.SERPAPI_KEY;
    process.env.ETSY_API_KEY = 'etsy-key';
    reply({ results: [] });
    await searchProducts('linen shirt', "Men's");
    expect(requestedUrl().searchParams.get('keywords')).toBe('mens linen shirt');
  });
});
