import React, { useEffect, useState } from 'react';
import './StockPhotoImage.css';
import { findStockPhoto, getPlaceholderImage, type ClothingType } from '../utils/placeholderImages';

interface StockPhotoImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  item: ClothingType & { imageUrl?: string };
  apiUrl: string;
  /** Shown over the picture when it is not a photo of this item. The parent must be positioned. */
  exampleLabel?: string;
}

/** The item's own photo. Without one that works, a stock photo, and a built-in picture until that has loaded. */
const StockPhotoImage: React.FC<StockPhotoImageProps> = ({ item, apiUrl, exampleLabel, ...imgProps }) => {
  const [stockPhoto, setStockPhoto] = useState<string | null>(null);
  const [brokenUrls, setBrokenUrls] = useState<string[]>([]);

  const { category, subCategory, imageUrl } = item;
  const color = item.colors?.[0];
  // Older items can hold a path on a server that no longer has the file, so only web addresses count
  const hasOwnPhoto = Boolean(imageUrl?.startsWith('http')) && !brokenUrls.includes(imageUrl ?? '');

  useEffect(() => {
    if (hasOwnPhoto) return;

    let isCurrent = true;
    setStockPhoto(null);
    findStockPhoto({ category, subCategory, colors: color ? [color] : [] }, apiUrl).then(url => {
      if (isCurrent) setStockPhoto(url);
    });
    return () => {
      isCurrent = false;
    };
  }, [hasOwnPhoto, category, subCategory, color, apiUrl]);

  const workingStockPhoto = stockPhoto && !brokenUrls.includes(stockPhoto) ? stockPhoto : null;
  const shownUrl = (hasOwnPhoto ? imageUrl : workingStockPhoto) ?? getPlaceholderImage(category);

  return (
    <>
      <img
        {...imgProps}
        src={shownUrl}
        alt={imgProps.alt || category}
        onError={() => setBrokenUrls(urls => (urls.includes(shownUrl) ? urls : [...urls, shownUrl]))}
      />
      {exampleLabel && !hasOwnPhoto && <span className="example-photo-label">{exampleLabel}</span>}
    </>
  );
};

export default StockPhotoImage;
