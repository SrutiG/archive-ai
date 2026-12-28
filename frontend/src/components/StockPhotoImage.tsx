import React, { useState } from 'react';
import './StockPhotoImage.css';
import { useStockPhoto } from '../hooks/useStockPhoto';
import { BLANK_IMAGE, getPlaceholderImage, type ClothingType } from '../utils/placeholderImages';

interface StockPhotoImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  item: ClothingType & { imageUrl?: string };
  apiUrl: string;
  /** Shown over the picture when it is not a photo of this item. The parent must be positioned. */
  exampleLabel?: string;
}

/** The item's own photo. Without one that works, a stock photo, or a built-in picture if there is none. */
const StockPhotoImage: React.FC<StockPhotoImageProps> = ({ item, apiUrl, exampleLabel, ...imgProps }) => {
  const [brokenUrls, setBrokenUrls] = useState<string[]>([]);

  const { category, imageUrl } = item;
  // Older items can hold a path on a server that no longer has the file, so only web addresses count
  const hasOwnPhoto = Boolean(imageUrl?.startsWith('http')) && !brokenUrls.includes(imageUrl ?? '');
  const stockPhoto = useStockPhoto(item, apiUrl, !hasOwnPhoto);
  const workingStockPhoto = stockPhoto && !brokenUrls.includes(stockPhoto) ? stockPhoto : null;
  const shownUrl = (hasOwnPhoto ? imageUrl : workingStockPhoto) ?? getPlaceholderImage(category);
  const isExample = !hasOwnPhoto && shownUrl !== BLANK_IMAGE;

  return (
    <>
      <img
        {...imgProps}
        src={shownUrl}
        referrerPolicy="no-referrer"
        alt={imgProps.alt || category}
        onError={() => setBrokenUrls(urls => (urls.includes(shownUrl) ? urls : [...urls, shownUrl]))}
      />
      {exampleLabel && isExample && <span className="example-photo-label">{exampleLabel}</span>}
    </>
  );
};

export default StockPhotoImage;
