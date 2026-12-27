import React from 'react';
import type { WardrobeItem } from '../App';
import { Button, SectionHeader } from '../design-system';
import type { useOutfitRequest } from '../hooks/useOutfitRequest';
import type { OutfitTries } from '../hooks/useOutfitTries';
import ItemAutocomplete from './ItemAutocomplete';

interface OutfitRequestFormProps {
  items: WardrobeItem[];
  request: ReturnType<typeof useOutfitRequest>;
  tries?: OutfitTries;
  onGenerate: () => void;
  apiUrl: string;
}

const OutfitRequestForm: React.FC<OutfitRequestFormProps> = ({ items, request, tries, onGenerate, apiUrl }) => {
  const { prompt, setPrompt, selectedItems, setSelectedItems, isGenerating, error } = request;
  const isOutOfTries = tries?.remaining === 0;

  return (
    <div className="generate-section">
      <SectionHeader title="Outfit Generator" />
      <div className="generate-form">
        <div className="form-group">
          <label htmlFor="selectedItems">Build Outfit Around Specific Items (Optional, max 3)</label>
          <ItemAutocomplete
            id="selectedItems"
            items={items}
            selectedItems={selectedItems}
            onItemsChange={setSelectedItems}
            maxItems={3}
            disabled={isGenerating}
            apiUrl={apiUrl}
          />
          <small>Select up to 3 items to build outfits around. All item details (description, measurements) will be included in the generation context.</small>
        </div>

        <div className="form-group">
          <label htmlFor="prompt">Additional Context (Optional)</label>
          <textarea
            id="prompt"
            value={prompt}
            onChange={event => setPrompt(event.target.value)}
            placeholder="e.g., 'Temperature: 65°F, Occasion: casual dinner, Mood: relaxed and comfortable'"
            rows={3}
            disabled={isGenerating}
            className="prompt-textarea"
          />
          <small>Add details about weather, occasion, mood, or any specific requirements</small>
        </div>

        {tries && (
          <div className="status-badge">
            <span>
              {tries.remaining} / {tries.maxClicks} clicks remaining today
            </span>
          </div>
        )}

        {hasEnoughToCombine(items) ? (
          <Button
            variant="primary"
            size="medium"
            onClick={onGenerate}
            disabled={isGenerating || isOutOfTries}
            className="generate-btn"
          >
            {buttonLabel(isGenerating, isOutOfTries)}
          </Button>
        ) : (
          <TooFewItems items={items} />
        )}

        {error && <div className="error-message">{error}</div>}
      </div>
    </div>
  );
};

const countCategories = (items: WardrobeItem[]): number => new Set(items.map(item => item.category)).size;

const hasEnoughToCombine = (items: WardrobeItem[]): boolean => countCategories(items) >= 2;

const buttonLabel = (isGenerating: boolean, isOutOfTries: boolean): string => {
  if (isGenerating) return 'Generating Outfits...';
  return isOutOfTries ? 'Daily Limit Reached' : 'Generate 5 Outfits';
};

const TooFewItems: React.FC<{ items: WardrobeItem[] }> = ({ items }) => (
  <div className="info-message">
    <p>Need at least 2 different categories to generate outfits.</p>
    <p className="current-stats">
      Current: {items.length} items in {countCategories(items)} categories
    </p>
  </div>
);

export default OutfitRequestForm;
