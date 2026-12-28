import React from 'react';
import type { WardrobeItem } from '../App';
import ItemCard from './ItemCard';

interface ItemGridProps {
  items: WardrobeItem[];
  onOpenItem: (item: WardrobeItem) => void;
  apiUrl: string;
}

const ItemGrid: React.FC<ItemGridProps> = ({ items, onOpenItem, apiUrl }) => (
  <div className="ItemList__grid">
    {items.map(item => (
      <ItemCard key={item.id} item={item} onOpen={() => onOpenItem(item)} apiUrl={apiUrl} />
    ))}
  </div>
);

export default ItemGrid;
