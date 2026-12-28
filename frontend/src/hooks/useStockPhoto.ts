import { useEffect, useState } from 'react';
import { BLANK_IMAGE, findStockPhoto, type ClothingType } from '../utils/placeholderImages';

/** The address of a picture for this type of clothing: blank until we know which, and null if there is none. */
export function useStockPhoto({ category, subCategory, colors }: ClothingType, apiUrl: string, isNeeded: boolean) {
  const [stockPhoto, setStockPhoto] = useState<string | null>(BLANK_IMAGE);
  const color = colors?.[0];

  useEffect(() => {
    if (!isNeeded) return;

    let isCurrent = true;
    setStockPhoto(BLANK_IMAGE);
    findStockPhoto({ category, subCategory, colors: color ? [color] : [] }, apiUrl).then(url => {
      if (isCurrent) setStockPhoto(url);
    });
    return () => {
      isCurrent = false;
    };
  }, [isNeeded, category, subCategory, color, apiUrl]);

  return stockPhoto;
}
