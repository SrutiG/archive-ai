import React from 'react';
import { Heading } from '../design-system';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import { shortenPlan } from '../utils/outfitPlan';

/** What the user asked for and wrote, and what the stylist said about the outfit. Older outfits have only some of these. */
const SavedOutfitNotes: React.FC<{ outfit: SavedOutfit }> = ({ outfit }) => {
  const { prompt, notes, justification, stylingSuggestions = [] } = outfit;

  return (
    <div className="SavedOutfitNotes">
      {prompt && (
        <section>
          <Heading level={4}>What you asked for</Heading>
          <p>{shortenPlan(prompt)}</p>
        </section>
      )}
      {notes && (
        <section>
          <Heading level={4}>Your note</Heading>
          <p>{notes}</p>
        </section>
      )}
      {justification && (
        <section>
          <Heading level={4}>Why this combination</Heading>
          <p>{justification}</p>
        </section>
      )}
      {stylingSuggestions.length > 0 && (
        <section>
          <Heading level={4}>Styling suggestions</Heading>
          <ul>
            {stylingSuggestions.map(suggestion => (
              <li key={suggestion}>{suggestion}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default SavedOutfitNotes;
