import type { WardrobeItem } from '../../domain';

/** People who pick these with other styles mean their comfortable clothes, which the AI takes without being told. */
const COMFORTABLE_STYLES = ['athleisure', 'sporty'];
const CATEGORIES_SEEN_FIRST = ['Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Shoes'];

/** The clothes and shoes that show one of the person's favorite styles. None when they have not picked any. */
export function findPiecesInTheirStyle(wardrobe: WardrobeItem[], favoriteStyles: string[] = []): WardrobeItem[] {
  const styles = favoriteStyles.map(style => style.toLowerCase());
  const telling = styles.filter(style => !COMFORTABLE_STYLES.includes(style));
  const hasStyle = ({ styleTags = [] }: WardrobeItem, wanted: string[]) => styleTags.some(tag => wanted.includes(tag));
  return wardrobe.filter(item =>
    CATEGORIES_SEEN_FIRST.includes(item.category) &&
    item.comfort !== 'few-minutes' &&
    (telling.length > 0 ? hasStyle(item, telling) && !hasStyle(item, COMFORTABLE_STYLES) : hasStyle(item, styles))
  );
}
