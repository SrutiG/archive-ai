type Section = "Women's" | "Men's";

/** Which clothes the user shops for, as they answered in their profile. */
export type ShopSection = Section | 'Both';

const NAMES: Record<Section, string[]> = {
  "Women's": ['women', 'ladies', 'female', 'girl'],
  "Men's": ['men', 'male', 'guy', 'boy'],
};
const SECTIONS = Object.keys(NAMES) as Section[];

/** Whole words only: "women" is not "men", and neither is "garment". */
export const sectionsNamedIn = (text: string): Section[] =>
  SECTIONS.filter(section => new RegExp(`\\b(?:${NAMES[section].join('|')})(?:['’]?s)?\\b`, 'i').test(text));

/** The one section to search in, or undefined for all of them. What the query says wins over the profile. */
export function sectionToSearch(query: string, shopSection?: ShopSection): Section | undefined {
  const named = sectionsNamedIn(query);
  if (named.length > 0) {
    return named.length === 1 ? named[0] : undefined;
  }
  return SECTIONS.find(section => section === shopSection);
}

/** For shops that search by words alone. */
export function nameSection(query: string, section?: Section): string {
  if (!section || sectionsNamedIn(query).length > 0) {
    return query;
  }
  return `${section.toLowerCase().replace("'", '')} ${query}`;
}
