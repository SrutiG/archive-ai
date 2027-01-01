import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { useOutfitPictures } from '../hooks/useOutfitPictures';
import { useSavedOutfitFilter, type SortedOutfit } from '../hooks/useSavedOutfitFilter';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import CategoryRow from './CategoryRow';
import CategoryTabs from './CategoryTabs';
import SavedOutfitCard from './SavedOutfitCard';
import SavedOutfitDialog from './SavedOutfitDialog';
import SavedOutfitFilters from './SavedOutfitFilters';

interface SavedOutfitListProps {
  outfits: SavedOutfit[];
  remove: (id: string) => Promise<boolean>;
  items: WardrobeItem[];
  apiUrl: string;
}

/** A row for each level of dressiness, or a grid of the one that the user chose. A few outfits are only a grid. */
const SavedOutfitList: React.FC<SavedOutfitListProps> = ({ outfits, remove, items, apiUrl }) => {
  const saved = useSavedOutfitFilter(outfits, items);
  const pictures = useOutfitPictures();
  const [openId, setOpenId] = useState<string | null>(null);
  const { hasFilters, filter, changeFilter, shown, dressinessCounts } = saved;
  const opened = shown.find(({ outfit }) => outfit.id === openId);
  const hasGroups = hasFilters && dressinessCounts.length > 1;

  const card = ({ outfit, pieces }: SortedOutfit) => (
    <SavedOutfitCard key={outfit.id} outfit={outfit} pieces={pieces} onOpen={() => setOpenId(outfit.id)} apiUrl={apiUrl} />
  );

  return (
    <section className="SavedOutfits" aria-label="Saved outfits">
      {hasFilters && (
        <input
          type="search"
          className="SavedOutfits__search"
          aria-label="Search saved outfits"
          placeholder="Search items, colors, occasions"
          value={filter.search}
          onChange={event => changeFilter({ search: event.target.value })}
        />
      )}
      {hasGroups && (
        <CategoryTabs
          label="How dressy"
          counts={dressinessCounts}
          chosen={filter.dressiness}
          onChoose={dressiness => changeFilter({ dressiness })}
        />
      )}
      {hasFilters && <SavedOutfitFilters saved={saved} />}
      {hasGroups && !filter.dressiness ? (
        dressinessCounts
          .filter(({ count }) => count > 0)
          .map(({ value }) => (
            <CategoryRow
              key={value}
              category={value}
              cards={shown.filter(({ dressiness }) => dressiness === value).map(card)}
              onSeeAll={() => changeFilter({ dressiness: value })}
            />
          ))
      ) : (
        <div className="SavedOutfits__grid">{shown.map(card)}</div>
      )}
      {opened && (
        <SavedOutfitDialog
          key={opened.outfit.id}
          outfit={opened.outfit}
          pieces={opened.pieces}
          items={items}
          pictures={pictures}
          onDelete={remove}
          onChanged={setOpenId}
          onClose={() => setOpenId(null)}
          apiUrl={apiUrl}
        />
      )}
    </section>
  );
};

export default SavedOutfitList;
