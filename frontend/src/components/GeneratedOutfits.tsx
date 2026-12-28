import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { SectionHeader } from '../design-system';
import { useBringIntoView } from '../hooks/useBringIntoView';
import type { GeneratedOutfit, useGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import { type FeedbackType, useOutfitFeedback } from '../hooks/useOutfitFeedback';
import { apiPost } from '../utils/api';
import { findOutfitItems } from '../utils/findOutfitItems';
import FeedbackHistory from './FeedbackHistory';
import FeedbackModal from './FeedbackModal';
import GeneratedOutfitCard from './GeneratedOutfitCard';

interface GeneratedOutfitsProps {
  generated: ReturnType<typeof useGeneratedOutfits>;
  items: WardrobeItem[];
  /** Goes up with each new set, which is then brought into view, because the form fills the screen. */
  setsMade: number;
  onSaved: () => void;
  apiUrl: string;
  /** Shown under the outfits, also once the user has saved or disliked them all. */
  children?: React.ReactNode;
}

async function saveOutfit(outfit: GeneratedOutfit, items: WardrobeItem[], prompt?: string): Promise<void> {
  const { justification, stylingSuggestions } = outfit;
  const response = await apiPost('/api/outfits/save', {
    ...findOutfitItems(outfit.items, items),
    prompt,
    justification,
    stylingSuggestions,
  });
  if (!response.ok) {
    const { error } = await response.json();
    throw new Error(error || 'Failed to save outfit');
  }
}

/** The latest outfits, to save or rate, and what the user said about earlier ones. */
const GeneratedOutfits: React.FC<GeneratedOutfitsProps> = ({ generated, items, setsMade, onSaved, apiUrl, children }) => {
  const { outfits, prompt, updateOutfits } = generated;
  const feedback = useOutfitFeedback();
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const [saveFailure, setSaveFailure] = useState<{ outfit: GeneratedOutfit; message: string } | null>(null);
  const [rating, setRating] = useState<{ index: number; type: FeedbackType } | null>(null);
  const section = useBringIntoView(setsMade);

  const takeOffList = (index: number) => updateOutfits(current => current.filter((_, i) => i !== index));

  const handleSave = async (index: number) => {
    setSavingIndex(index);
    setSaveFailure(null);
    try {
      await saveOutfit(outfits[index], items, prompt);
      takeOffList(index);
      onSaved();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save outfit';
      setSaveFailure({ outfit: outfits[index], message });
    } finally {
      setSavingIndex(null);
    }
  };

  const handleRate = async (reason: string) => {
    if (!rating) return;
    const { index, type } = rating;
    const rated = findOutfitItems(outfits[index].items, items);
    await feedback.send({ ...rated, type, feedback: reason.trim() || undefined, prompt });
    setRating(null);
    if (type === 'dislike') {
      takeOffList(index);
      return;
    }
    updateOutfits(current => current.map((outfit, i) => (i === index ? { ...outfit, liked: true } : outfit)));
  };

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this feedback?')) return;
    await feedback.remove(id);
  };

  return (
    <>
      {outfits.length > 0 && (
        <div className="generated-outfits-section" ref={section} tabIndex={-1}>
          <SectionHeader title={`Generated Outfits (${outfits.length})`} description={prompt} />
          <div className="outfits-list">
            {outfits.map((outfit, index) => (
              <GeneratedOutfitCard
                key={index}
                outfit={outfit}
                number={index + 1}
                items={items}
                isSaving={savingIndex === index}
                saveError={saveFailure?.outfit === outfit ? saveFailure.message : undefined}
                onRate={type => setRating({ index, type })}
                onSave={() => handleSave(index)}
                apiUrl={apiUrl}
              />
            ))}
          </div>
        </div>
      )}
      {children}

      <FeedbackModal
        isOpen={rating !== null}
        onClose={() => setRating(null)}
        onSubmit={handleRate}
        type={rating?.type ?? 'like'}
        outfitItems={rating ? outfits[rating.index]?.items ?? [] : []}
      />

      <FeedbackHistory history={feedback.history} items={items} onDelete={handleDeleteFeedback} />
    </>
  );
};

export default GeneratedOutfits;
