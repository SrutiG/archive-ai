import React, { useState } from 'react';
import './StylingSuggestions.css';
import { HOW_TO_GUIDES } from '../constants/howToGuides';
import type { WornPiece } from '../hooks/useGeneratedOutfits';
import HowToDialog from './HowToDialog';

interface StylingSuggestionsProps {
  suggestions: string[];
  worn?: WornPiece[];
}

/** The server puts the words of `how` in the suggestion about that piece, without the full stop. */
const isAbout = (suggestion: string, { how }: WornPiece): boolean => suggestion.includes(how.replace(/[.\s]*$/, ''));

/** What the stylist says to do with the clothes, with a link to drawn steps where there are any. */
const StylingSuggestions: React.FC<StylingSuggestionsProps> = ({ suggestions, worn = [] }) => {
  const [openGuide, setOpenGuide] = useState<string>();
  const shownGuide = HOW_TO_GUIDES[openGuide ?? ''];

  return (
    <section className="StylingSuggestions">
      <h4 className="ds-label">Styling suggestions</h4>
      <ul>
        {suggestions.map(suggestion => {
          const name = worn.find(piece => piece.guide && isAbout(suggestion, piece))?.guide;
          const guide = name && HOW_TO_GUIDES[name];
          return (
            <li key={suggestion}>
              {suggestion}
              {guide && (
                <button type="button" onClick={() => setOpenGuide(name)} aria-label={`See how to do it: ${guide.title}`}>
                  See how to do it
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {openGuide && shownGuide && <HowToDialog name={openGuide} guide={shownGuide} onClose={() => setOpenGuide(undefined)} />}
    </section>
  );
};

export default StylingSuggestions;
