import type { ProductSearchResult, ProductSearchProvider } from './productSearch';
import * as cheerio from 'cheerio';

/**
 * SerpAPI Provider (Alternative - requires paid API)
 * 
 * To use this:
 * 1. Sign up at https://serpapi.com/
 * 2. Get your API key
 * 3. Set environment variable: SERPAPI_KEY=your_api_key
 */
export class SerpAPIProvider implements ProductSearchProvider {
  private apiKey: string;

  constructor() {
    const apiKey = process.env.SERPAPI_KEY;
    if (!apiKey) {
      throw new Error('SerpAPI requires SERPAPI_KEY environment variable');
    }
    this.apiKey = apiKey;
  }

  async search(query: string): Promise<ProductSearchResult[]> {
    try {
      // Enhance query to focus on women's clothing/fashion
      // Add "womens" or "women's" if not already present, and clothing terms
      const lowerQuery = query.toLowerCase();
      let enhancedQuery = query;
      
      // Add gender filter if not present
      if (!lowerQuery.includes('women') && !lowerQuery.includes('womens') && !lowerQuery.includes("women's")) {
        enhancedQuery = `womens ${query}`;
      }
      
      // Add clothing/fashion terms if not present
      const clothingTerms = ['clothing', 'fashion', 'apparel', 'wear'];
      const hasClothingTerm = clothingTerms.some(term => lowerQuery.includes(term));
      if (!hasClothingTerm) {
        enhancedQuery = `${enhancedQuery} clothing`;
      }
      
      // Use Google Shopping engine for product-specific results
      const url = new URL('https://serpapi.com/search.json');
      url.searchParams.set('api_key', this.apiKey);
      url.searchParams.set('q', enhancedQuery);
      url.searchParams.set('engine', 'google_shopping');
      url.searchParams.set('num', '20'); // Get more results so we can filter
      url.searchParams.set('tbs', 'vw:g'); // View grid layout (product-focused)
      
      console.log(`[SerpAPIProvider] Original query: "${query}" -> Enhanced: "${enhancedQuery}"`);

      const response = await fetch(url.toString());
      if (!response.ok) {
        const errorText = await response.text();
        console.error('[SerpAPIProvider] API error response:', errorText);
        throw new Error(`SerpAPI error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as { 
        shopping_results?: any[];
        error?: string;
        organic_results?: any[];
      };

      if (data.error) {
        console.error('[SerpAPIProvider] API returned error:', data.error);
        throw new Error(`SerpAPI error: ${data.error}`);
      }

      // Only use shopping_results - these are actual product listings
      // Don't use organic_results as they're general web search results
      const shoppingResults = data.shopping_results || [];
      
      console.log(`[SerpAPIProvider] Found ${shoppingResults.length} raw shopping results`);
      
      // Filter for women's clothing only
      const clothingCategories = [
        'clothing', 'apparel', 'fashion', 'wear',
        'top', 'shirt', 'blouse', 'sweater', 'jacket', 'coat',
        'dress', 'skirt', 'pants', 'trousers', 'jeans',
        'shoes', 'boots', 'heels', 'sneakers', 'sandals',
        'bag', 'handbag', 'purse', 'accessories', 'jewelry',
        'underwear', 'lingerie', 'swimwear'
      ];
      
      const menTerms = ['men', "men's", 'mens', 'male', 'guy', 'boys'];
      
      const filteredResults = shoppingResults.filter((result: any) => {
        const title = (result.title || result.product_title || '').toLowerCase();
        const description = (result.description || result.product_description || '').toLowerCase();
        const combined = `${title} ${description}`;
        
        // Exclude men's products
        if (menTerms.some(term => combined.includes(term) && !combined.includes('women'))) {
          console.log(`[SerpAPIProvider] Excluding men's product: "${result.title || result.product_title}"`);
          return false;
        }
        
        // Include if it has clothing-related terms
        const hasClothingTerm = clothingCategories.some(term => combined.includes(term));
        if (hasClothingTerm) {
          return true;
        }
        
        // Exclude common non-clothing categories
        const nonClothingTerms = [
          'electronics', 'phone', 'laptop', 'tablet', 'computer',
          'furniture', 'home', 'kitchen', 'appliance',
          'book', 'game', 'toy', 'tool', 'hardware',
          'food', 'beverage', 'supplement', 'vitamin',
          'car', 'vehicle', 'automotive'
        ];
        
        if (nonClothingTerms.some(term => combined.includes(term))) {
          console.log(`[SerpAPIProvider] Excluding non-clothing product: "${result.title || result.product_title}"`);
          return false;
        }
        
        // If we can't determine, include it (better to show than hide)
        return true;
      }).slice(0, 10); // Limit to top 10 after filtering
      
      console.log(`[SerpAPIProvider] Filtered to ${filteredResults.length} women's clothing results`);
      
      if (filteredResults.length === 0) {
        console.warn('[SerpAPIProvider] No women\'s clothing results found after filtering');
      }

      return filteredResults.map((result: any) => {
        // Try multiple image fields - SerpAPI can return images in different formats
        const imageUrl = result.thumbnail || 
                        result.image || 
                        result.product_image || 
                        result.original_image ||
                        result.images?.[0]?.original ||
                        result.images?.[0]?.thumbnail ||
                        '';
        
        console.log(`[SerpAPIProvider] Product: "${result.title || result.product_title}" - Image: ${imageUrl || 'MISSING'}`);
        
        return {
          title: result.title || result.product_title || '',
          brand: result.source || result.brand || result.seller || undefined,
          description: result.description || result.product_description || '',
          imageUrl: imageUrl,
          productUrl: result.link || result.product_link || '',
          price: result.price || result.product_price || undefined,
          rawMetadata: result,
        };
      });
    } catch (error) {
      console.error('[SerpAPIProvider] Error searching:', error);
      throw error;
    }
  }
}

/**
 * Etsy API Provider for Product Search
 * 
 * To use this:
 * 1. Register at https://www.etsy.com/developers/
 * 2. Create an app and get your API key
 * 3. Set environment variable: ETSY_API_KEY=your_api_key
 * 
 * Note: Good for unique, handmade, and vintage items
 */
export class EtsyProvider implements ProductSearchProvider {
  private apiKey: string;

  constructor() {
    const apiKey = process.env.ETSY_API_KEY;
    if (!apiKey) {
      throw new Error('Etsy API requires ETSY_API_KEY environment variable');
    }
    this.apiKey = apiKey;
  }

  async search(query: string): Promise<ProductSearchResult[]> {
    try {
      const url = new URL('https://openapi.etsy.com/v3/application/listings/active');
      url.searchParams.set('keywords', query);
      url.searchParams.set('limit', '10');
      url.searchParams.set('includes', 'Images,Shop');

      const response = await fetch(url.toString(), {
        headers: {
          'x-api-key': this.apiKey,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[EtsyProvider] API error response:', errorText);
        throw new Error(`Etsy API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as {
        results?: any[];
        error?: string;
      };

      if (data.error) {
        console.error('[EtsyProvider] API returned error:', data.error);
        throw new Error(`Etsy API error: ${data.error}`);
      }

      const listings = data.results || [];
      console.log(`[EtsyProvider] Found ${listings.length} listings`);

      return listings.map((listing: any) => {
        // Get the first image URL
        const imageUrl = listing.Images?.[0]?.url_fullxfull || 
                        listing.Images?.[0]?.url_570xN || 
                        listing.Images?.[0]?.url_75x75 || 
                        '';

        return {
          title: listing.title || '',
          brand: listing.Shop?.shop_name || undefined,
          description: listing.description || '',
          imageUrl: imageUrl,
          productUrl: listing.url || `https://www.etsy.com/listing/${listing.listing_id}`,
          price: listing.price ? `$${listing.price}` : undefined,
          category: listing.taxonomy_path?.[0] || undefined,
          rawMetadata: listing,
        };
      });
    } catch (error) {
      console.error('[EtsyProvider] Error searching:', error);
      throw error;
    }
  }
}

/**
 * Rakuten API Provider for Product Search
 * 
 * To use this:
 * 1. Register at https://webservice.rakuten.co.jp/
 * 2. Get your Application ID (affiliate ID)
 * 3. Set environment variable: RAKUTEN_APPLICATION_ID=your_application_id
 * 
 * Note: Rakuten API is primarily for Japanese products, but provides high-quality product data.
 */
export class RakutenProvider implements ProductSearchProvider {
  private applicationId: string;

  constructor() {
    const applicationId = process.env.RAKUTEN_APPLICATION_ID;
    if (!applicationId) {
      throw new Error('Rakuten API requires RAKUTEN_APPLICATION_ID environment variable');
    }
    this.applicationId = applicationId;
  }

  /**
   * Search for products on Rakuten
   */
  async search(query: string): Promise<ProductSearchResult[]> {
    try {
      const url = new URL('https://app.rakuten.co.jp/services/api/IchibaItem/Search/20170706');
      url.searchParams.set('applicationId', this.applicationId);
      url.searchParams.set('format', 'json');
      url.searchParams.set('keyword', query);
      url.searchParams.set('hits', '10'); // Limit to 10 results
      url.searchParams.set('sort', '-itemPrice'); // Sort by price descending

      const response = await fetch(url.toString());
      if (!response.ok) {
        throw new Error(`Rakuten API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as {
        Items?: Array<{ Item: any }>;
        error?: string;
      };

      if (data.error) {
        throw new Error(`Rakuten API error: ${data.error}`);
      }

      const items = data.Items || [];

      return items.map((itemWrapper: { Item: any }) => {
        const item = itemWrapper.Item;
        return {
          title: item.itemName || '',
          brand: item.brandName || item.shopName,
          description: item.itemCaption || '',
          imageUrl: item.mediumImageUrls?.[0] || item.smallImageUrls?.[0] || '',
          productUrl: item.itemUrl || '',
          price: item.itemPrice ? `¥${item.itemPrice}` : undefined,
          category: item.genreName || undefined,
          colors: this.extractColors(item),
          materials: this.extractMaterials(item),
          measurements: {
            size: item.size,
            ...(item.itemCode && { itemCode: item.itemCode }),
          },
          rawMetadata: item,
        };
      });
    } catch (error) {
      console.error('[RakutenProvider] Error searching:', error);
      throw error;
    }
  }

  /**
   * Enrich a product result with Rakuten details by searching for similar items
   */
  async enrichProduct(product: ProductSearchResult): Promise<ProductSearchResult> {
    try {
      // Try to find the product on Rakuten using the title/brand
      const searchQuery = product.brand
        ? `${product.brand} ${product.title}`
        : product.title;

      const rakutenResults = await this.search(searchQuery);
      
      if (rakutenResults.length > 0) {
        const bestMatch = rakutenResults[0];
        
        // Merge data, prioritizing Rakuten's detailed information
        return {
          ...product,
          // Use Rakuten's image if available and better quality
          imageUrl: bestMatch.imageUrl || product.imageUrl,
          // Merge descriptions
          description: bestMatch.description || product.description,
          // Add Rakuten's detailed metadata
          price: bestMatch.price || product.price,
          colors: bestMatch.colors || product.colors,
          materials: bestMatch.materials || product.materials,
          measurements: bestMatch.measurements || product.measurements,
          // Keep original product URL but add Rakuten URL if available
          productUrl: product.productUrl, // Keep original
          rawMetadata: {
            ...product.rawMetadata,
            rakuten: bestMatch.rawMetadata,
          },
        };
      }

      return product;
    } catch (error) {
      console.warn('[RakutenProvider] Failed to enrich product, returning original:', error);
      return product;
    }
  }

  private extractColors(item: any): string[] | undefined {
    // Try to extract colors from item name, caption, or tags
    const text = `${item.itemName} ${item.itemCaption || ''}`.toLowerCase();
    const colorKeywords = [
      'black', 'white', 'navy', 'blue', 'red', 'green', 'yellow', 'pink',
      'purple', 'orange', 'brown', 'gray', 'grey', 'beige', 'cream', 'ivory',
      'tan', 'khaki', 'olive', 'burgundy', 'maroon', 'coral', 'teal', 'turquoise',
      'charcoal', 'slate', 'silver', 'cyan', 'sky-blue', 'indigo',
      'emerald', 'mint', 'sage', 'forest', 'lime', 'crimson', 'rust', 'terracotta',
      'magenta', 'fuchsia', 'rose', 'salmon', 'violet', 'eggplant', 'lilac',
      'lavender', 'plum', 'gold', 'mustard', 'amber', 'peach', 'apricot',
      'chocolate', 'caramel', 'coffee', 'taupe', 'ecru', 'camel',
    ];
    
    const foundColors = colorKeywords.filter(color => text.includes(color));
    return foundColors.length > 0 ? foundColors : undefined;
  }

  private extractMaterials(item: any): string[] | undefined {
    // Try to extract materials from item caption
    const text = (item.itemCaption || '').toLowerCase();
    const materialKeywords = [
      'cotton', 'wool', 'silk', 'polyester', 'nylon', 'linen', 'cashmere',
      'leather', 'denim', 'suede', 'canvas', 'synthetic', 'spandex', 'elastane',
      'viscose', 'rayon', 'modal', 'bamboo', 'organic',
    ];
    
    const foundMaterials = materialKeywords.filter(material => text.includes(material));
    return foundMaterials.length > 0 ? foundMaterials : undefined;
  }
}

/**
 * Mock Provider for Testing
 * Returns sample data without making API calls
 */
export class MockProductSearchProvider implements ProductSearchProvider {
  async search(query: string): Promise<ProductSearchResult[]> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));

    return [
      {
        title: `${query} - Example Product`,
        brand: 'Example Brand',
        description: `A stylish ${query} with modern design and premium materials.`,
        imageUrl: 'https://via.placeholder.com/300x400',
        productUrl: 'https://example.com/product',
        price: '$99.99',
        category: 'Tops',
        colors: ['black', 'white'],
        materials: ['cotton', 'polyester'],
      },
    ];
  }
}

