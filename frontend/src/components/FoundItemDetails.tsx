import React from 'react';
import { FORMALITY_OPTIONS, SEASON_OPTIONS, WARMTH_OPTIONS } from '../constants/wardrobeAttributes';
import { Button } from '../design-system';
import { useItemForm } from '../hooks/useItemForm';
import type { FoundItem } from '../utils/findItems';
import type { ItemFormValues } from '../utils/itemForm';
import { canBeDressy, canBeWarm } from '../utils/questionFit';
import ChoiceChips from './ChoiceChips';
import ItemDescriptionFields from './ItemDescriptionFields';
import ItemNameFields from './ItemNameFields';
import MaterialPicker from './MaterialPicker';
import MultiChoiceChips from './MultiChoiceChips';
import WardrobeAttributeFields from './WardrobeAttributeFields';

interface FoundItemDetailsProps {
  item: FoundItem;
  onSave: (values: ItemFormValues) => void;
  onRemove: () => void;
  onBack: () => void;
}

/** One found item, to correct before it is added. */
const FoundItemDetails: React.FC<FoundItemDetailsProps> = ({ item, onSave, onRemove, onBack }) => {
  const { values, change } = useItemForm(item.values);
  const picture = item.photoUrl ?? item.imageUrl;

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    onSave(values);
  };

  return (
    <form className="AddClothes FoundItemDetails" onSubmit={save}>
      <button type="button" className="AddClothes__link" onClick={onBack}>Back to all pieces</button>
      {picture && <img src={picture} alt={values.title} />}
      <ItemNameFields values={values} onChange={change} disabled={false} />
      <MaterialPicker kind={values} materials={values.fabrics} onChange={fabrics => change({ fabrics })} />
      {canBeWarm(values) && (
        <ChoiceChips
          name="warmth"
          label="How warm it is"
          choices={WARMTH_OPTIONS}
          value={values.warmth}
          onChange={warmth => change({ warmth })}
          onClear={() => change({ warmth: '' })}
        />
      )}
      <MultiChoiceChips
        label="When you'd wear it"
        choices={SEASON_OPTIONS}
        values={values.seasons}
        onChange={seasons => change({ seasons })}
      />
      {canBeDressy(values) && (
        <MultiChoiceChips
          label="How dressy it is"
          choices={FORMALITY_OPTIONS}
          values={values.formalities}
          onChange={formalities => change({ formalities })}
        />
      )}
      <ItemDescriptionFields values={values} onChange={change} disabled={false} />
      <WardrobeAttributeFields values={values} onChange={change} />
      <button type="button" className="AddClothes__link" onClick={onRemove}>Leave this out</button>
      <div className="AddClothes__actions">
        <Button type="submit">Looks right</Button>
      </div>
    </form>
  );
};

export default FoundItemDetails;
