import React, { useMemo, useState } from 'react';
import { WardrobeItem } from '../App';
import { checkMissingFields } from '../utils/checkMissingFields';
import MissingFieldsQuiz from './MissingFieldsQuiz';
import './MissingFieldsButton.css';

interface MissingFieldsButtonProps {
  items: WardrobeItem[];
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  apiUrl: string;
}

const MissingFieldsButton: React.FC<MissingFieldsButtonProps> = ({ items, onItemUpdated, apiUrl }) => {
  const [showQuiz, setShowQuiz] = useState(false);
  const missingFields = useMemo(() => checkMissingFields(items), [items]);

  if (missingFields.length === 0) {
    return null;
  }

  return (
    <>
      <button
        className="missing-fields-button"
        onClick={() => setShowQuiz(true)}
        title="Fill in missing details to help generate better outfits"
      >
        <span className="missing-fields-icon">!</span>
        <span className="missing-fields-text">
          Fill in missing details ({missingFields.reduce((sum, { missingFields: fields }) => sum + fields.length, 0)})
        </span>
      </button>

      {showQuiz && (
        <MissingFieldsQuiz
          intro="Help us generate better outfits by filling in a few details about your wardrobe items."
          items={items}
          onItemUpdated={onItemUpdated}
          onClose={() => setShowQuiz(false)}
          apiUrl={apiUrl}
        />
      )}
    </>
  );
};

export default MissingFieldsButton;
