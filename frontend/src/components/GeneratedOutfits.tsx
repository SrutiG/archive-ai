import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { SectionHeader } from '../design-system';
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
  onSaved: () => void;
  apiUrl: string;
}

async function saveOutfit(outfit: GeneratedOutfit, items: WardrobeItem[], prompt?: string): Promise<void> {
  const response = await apiPost('/api/outfits/save', { ...findOutfitItems(outfit.items, items), prompt });
  if (!response.ok) {
    const { error } = await response.json();
    throw new Error(error || 'Failed to save outfit');
  }
}

/** The latest outfits, to save or rate, and what the user said about earlier ones. */
const GeneratedOutfits: React.FC<GeneratedOutfitsProps> = ({ generated, items, onSaved, apiUrl }) => {
  const { outfits, prompt, updateOutfits } = generated;
  const feedback = useOutfitFeedback();
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const [rating, setRating] = useState<{ index: number; type: FeedbackType } | null>(null);

  const takeOffList = (index: number) => updateOutfits(current => current.filter((_, i) => i !== index));

  const handleSave = async (index: number) => {
    setSavingIndex(index);
    try {
      await saveOutfit(outfits[index], items, prompt);
      takeOffList(index);
      onSaved();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to save outfit');
    } finally {
      setSavingIndex(null);
    }
  };

  const handleRate = async (reason: string) => {
    if (!rating) return;
    const { index, type } = rating;
    try {
      const rated = findOutfitItems(outfits[index].items, items);
      await feedback.send({ ...rated, type, feedback: reason.trim() || undefined, prompt });
      setRating(null);
      if (type === 'dislike') {
        takeOffList(index);
        return;
      }
      updateOutfits(current => current.map((outfit, i) => (i === index ? { ...outfit, liked: true } : outfit)));
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to save feedback');
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this feedback?')) return;
    try {
      await feedback.remove(id);
    } catch {
      alert('Failed to delete feedback');
    }
  };

  return (
    <>
      {outfits.length > 0 && (
        <div className="generated-outfits-section">
          <SectionHeader title={`Generated Outfits (${outfits.length})`} />
          <div className="outfits-list">
            {outfits.map((outfit, index) => (
              <GeneratedOutfitCard
                key={index}
                outfit={outfit}
                number={index + 1}
                items={items}
                isSaving={savingIndex === index}
                onRate={type => setRating({ index, type })}
                onSave={() => handleSave(index)}
                apiUrl={apiUrl}
              />
            ))}
          </div>
        </div>
      )}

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
