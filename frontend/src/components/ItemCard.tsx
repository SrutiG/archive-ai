import React from 'react';
import './ItemCard.css';
import type { WardrobeItem } from '../App';
import StockPhotoImage from './StockPhotoImage';

interface ItemCardProps {
  item: WardrobeItem;
  onOpen: () => void;
  apiUrl: string;
}

const ItemCard: React.FC<ItemCardProps> = ({ item, onOpen, apiUrl }) => (
  <button
    type="button"
    className="item-card"
    data-item-id={item.id}
    onClick={onOpen}
    aria-label={`Edit ${item.title}`}
  >
    <span className="item-image-container">
      <StockPhotoImage
        item={item}
        apiUrl={apiUrl}
        alt={item.title}
        className="item-image"
        exampleLabel="Example photo"
        loading="lazy"
      />
    </span>
    <span className="item-title">{item.title}</span>
  </button>
);

export default ItemCard;
