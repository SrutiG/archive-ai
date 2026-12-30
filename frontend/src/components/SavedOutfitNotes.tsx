import React from 'react';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import { shortenPlan } from '../utils/outfitPlan';

type OutfitNotes = Pick<SavedOutfit, 'prompt' | 'notes' | 'justification' | 'stylingSuggestions' | 'hairTip'>;

/** What the user asked for and wrote, and what the stylist said about the outfit. Older outfits have only some of these. */
const SavedOutfitNotes: React.FC<{ outfit: OutfitNotes }> = ({ outfit }) => {
  const { prompt, notes, justification, stylingSuggestions = [], hairTip } = outfit;

  return (
    <div className="SavedOutfitNotes">
      {prompt && (
        <section>
          <h4 className="ds-label">What you asked for</h4>
          <p>{shortenPlan(prompt)}</p>
        </section>
      )}
      {notes && (
        <section>
          <h4 className="ds-label">Your note</h4>
          <p>{notes}</p>
        </section>
      )}
      {justification && (
        <section>
          <h4 className="ds-label">Why it works</h4>
          <p>{justification}</p>
        </section>
      )}
      {stylingSuggestions.length > 0 && (
        <section>
          <h4 className="ds-label">Styling suggestions</h4>
          <ul>
            {stylingSuggestions.map(suggestion => (
              <li key={suggestion}>{suggestion}</li>
            ))}
          </ul>
        </section>
      )}
      {hairTip && (
        <section>
          <h4 className="ds-label">Hair</h4>
          <p>{hairTip}</p>
        </section>
      )}
    </div>
  );
};

export default SavedOutfitNotes;
