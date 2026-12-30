/** Whether the person would wear an outfit. "style" means that it is not their style, and "anyone" that it suits nobody. */
export const OUTFIT_VERDICTS = ['wear', 'style', 'anyone'] as const;
export type OutfitVerdict = (typeof OUTFIT_VERDICTS)[number];

/** What the person said about an outfit that the app made. They can leave out any answer. */
export interface OutfitGrade {
  verdict?: OutfitVerdict;
  /** Apart from the verdict, because an outfit can be one they would wear, but not what they asked for. */
  fitsRequest?: boolean;
  /** The styling suggestions that they would not follow, word for word. */
  unwantedSuggestions: string[];
  note?: string;
}

/** Whether a picture shows the outfit the way it is. */
export interface PictureGrade {
  isRight: boolean;
  problems: string[];
}
