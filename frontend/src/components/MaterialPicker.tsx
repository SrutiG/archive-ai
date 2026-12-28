import React from 'react';
import type { WardrobeItem } from '../App';
import { getMaterialGroups, getMaterialOptions } from '../constants/materials';
import { MultiSelectAutocomplete } from './AttributeAutocomplete';
import MultiChoiceChips from './MultiChoiceChips';

interface MaterialPickerProps {
  kind: Pick<WardrobeItem, 'category' | 'subCategory'>;
  materials: string[];
  onChange: (materials: string[]) => void;
}

/** Lets the user tap what an item is made of, or search for it if it is a piece of clothing. */
const MaterialPicker: React.FC<MaterialPickerProps> = ({ kind, materials, onChange }) => {
  const options = getMaterialOptions(kind);
  const groups = getMaterialGroups(kind);

  if (!groups) {
    return <MultiSelectAutocomplete label="Materials" options={options} values={materials} onChange={onChange} />;
  }

  return (
    <div className="material-picker">
      {groups.map(({ heading, materials: offered }) => {
        const isOffered = (material: string) => offered.some(other => other === material);
        return (
          <MultiChoiceChips
            key={heading}
            label={heading}
            choices={options.filter(({ value }) => isOffered(value))}
            values={materials.filter(isOffered)}
            onChange={picked => onChange([...materials.filter(material => !isOffered(material)), ...picked])}
          />
        );
      })}
    </div>
  );
};

export default MaterialPicker;
