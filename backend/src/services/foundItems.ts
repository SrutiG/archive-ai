import type { ProductListing, WardrobeItem } from '../domain';
import { findCategoryInText, findCategoryInTitle } from '../domain/categoryKeywords';
import { parseWebUrl } from '../shared/formFields';
import { RequestError } from '../shared/requestError';
import { resolveSubCategory } from '../wardrobeSubcategories';
import { extractAttributes } from './attributeExtraction';
import { asItemAttributes } from './itemAttributes';
import { extractItemMetadata } from './itemMetadata';
import { cleanPhoto, cropPhoto, fromSquare, toAIPhoto, toSquareAIPhoto, type PhotoArea } from './photoCleaning';
import { findItemsInPhoto } from './photoItems';
import { externalImageUrl } from './photos';
import { findVersions } from './productSearch/webSearch';
import { readPageDescription } from './productPage';
import { readProductPage } from './productPage/readProductPage';
import { getUserProfile } from './userProfile';
import { generateWardrobeItemsFromText, type GeneratedWardrobeDraftItem } from './quickEntry';

const MAX_PRODUCT_TITLE_LENGTH = 150;
const MAX_PRODUCT_DESCRIPTION_LENGTH = 2_000;
const DEFAULT_PRODUCT_CATEGORY = 'Tops';

/** An item with its details filled in, before the user has added it to their wardrobe. */
export type FoundItem = Omit<WardrobeItem, 'id' | 'createdAt' | 'userId'>;

type DescribedItem = FoundItem & {
  /** Set when details come from keyword matching alone. */
  aiWarning?: string;
  /** Set when nobody could open the shop's page, so that the name comes from the link. */
  isNamedByLink?: boolean;
};

export type ProductMetadata = Omit<Awaited<ReturnType<typeof extractItemMetadata>>, 'aiWarning'>;

export async function findItemsInText(text: string): Promise<DescribedItem[]> {
  const drafts = await generateWardrobeItemsFromText(text);
  return Promise.all(drafts.map(draft => describeDraft(draft)));
}

export async function findItemAtLink(url: string): Promise<DescribedItem> {
  const product = await readProductPage(url);
  if (!product) {
    throw new RequestError(422, "This shop didn't let us open the page. Add a photo or type the brand and name instead.");
  }
  const isNamedByLink = product.rawMetadata?.source === 'address';
  return { ...(await describeProduct(product)), isNamedByLink };
}

/** Shop listings that could be the user's item. Those without a photo are left out, as nobody could tell. */
export async function findShopVersions(
  userId: string,
  description: string,
  difference?: string
): Promise<ProductListing[]> {
  const { shopSection } = await getUserProfile(userId);
  const versions = await findVersions(description, { difference, shopSection });
  return versions.filter(({ imageUrl }) => externalImageUrl(imageUrl));
}

/** A search result has one sentence about a product. The shop's page often has more, such as the exact materials. */
export async function readFullDescription({ description, productUrl }: ProductListing): Promise<string> {
  const pageUrl = parseWebUrl(productUrl);
  const pageDescription = pageUrl && (await readPageDescription(pageUrl));
  return [description, pageDescription].filter(text => typeof text === 'string').join('\n');
}

/** Reads a listing that the user picked. Its details come from all of its text, and its description stays short. */
export async function describeVersion(version: ProductListing): Promise<DescribedItem> {
  const described = await describeProduct({ ...version, description: await readFullDescription(version) });
  return { ...described, description: shorten(version.description, MAX_PRODUCT_DESCRIPTION_LENGTH) };
}

/** Each item comes with its place in the photo, unless it is the only one there. */
export async function findItemsOnPhoto(original: Buffer): Promise<Array<DescribedItem & { photoArea?: PhotoArea }>> {
  const photo = await cleanPhoto(original);
  const drafts = await findItemsInPhoto(await toSquareAIPhoto(photo));
  return Promise.all(
    drafts.map(async ({ photoArea, ...draft }) => {
      const area = drafts.length > 1 && photoArea ? await fromSquare(photo, photoArea) : undefined;
      const ownPhoto = area ? { bytes: await cropPhoto(photo, area) } : photo;
      return { ...(await describeDraft(draft, await toAIPhoto(ownPhoto))), photoArea: area };
    })
  );
}

async function describeDraft(draft: GeneratedWardrobeDraftItem, photoUrl?: string): Promise<DescribedItem> {
  const { title, category, description } = draft;
  const { aiWarning, measurements, ...detected } = await extractAttributes({ ...draft, photoUrl });
  return {
    title,
    category,
    subCategory: resolveSubCategory(category, undefined, title, description),
    description,
    measurements,
    ...asItemAttributes(detected),
    aiWarning,
  };
}

/** Works out a product's details with AI unless they are already known. */
export async function describeProduct(product: ProductListing, knownMetadata?: ProductMetadata): Promise<DescribedItem> {
  const title = shorten(product.title, MAX_PRODUCT_TITLE_LENGTH);
  if (!title) {
    throw new RequestError(400, 'Product data is required');
  }
  const description = shorten(product.description, MAX_PRODUCT_DESCRIPTION_LENGTH);
  const imageUrl = externalImageUrl(product.imageUrl);
  const { aiWarning, category: readCategory, subCategory, measurements, ...details }: Awaited<ReturnType<typeof extractItemMetadata>> =
    knownMetadata ?? (await extractItemMetadata(title, description, imageUrl));
  const category =
    readCategory ||
    product.category ||
    findCategoryInTitle(title) ||
    findCategoryInText(description) ||
    DEFAULT_PRODUCT_CATEGORY;

  return {
    title,
    category,
    subCategory: resolveSubCategory(category, subCategory, title, description),
    description: description || undefined,
    imageUrl,
    productUrl: parseWebUrl(product.productUrl),
    measurements,
    ...asItemAttributes({
      brand: shorten(product.brand, MAX_PRODUCT_TITLE_LENGTH),
      colors: details.colors,
      fabrics: details.fabrics,
      likelyFabrics: details.likelyFabrics,
      pattern: details.pattern,
      silhouettes: details.silhouettes,
      silhouette: details.silhouettes?.[0],
      fit: details.fit,
      warmth: details.warmth,
      sheerness: details.sheerness,
      formalities: details.formalities,
      styleTags: details.styleTags,
      seasons: details.seasons,
      occasions: details.occasions,
    }),
    aiWarning,
  };
}

/** Shops and browsers send these, so they may not even be text. */
const shorten = (value: unknown, maxLength: number): string | undefined =>
  typeof value === 'string' ? value.slice(0, maxLength) : undefined;
