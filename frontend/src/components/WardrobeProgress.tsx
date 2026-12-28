import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import { useSavedOutfits } from '../hooks/useSavedOutfits';
import { planRound, type RoundQuestion } from '../utils/detailRound';
import CompletenessBar from './CompletenessBar';
import DetailRound from './DetailRound';
import './WardrobeProgress.css';

interface WardrobeProgressProps {
  items: WardrobeItem[];
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  apiUrl: string;
}

/** How complete the wardrobe is, and a way to fill in a little more of it. */
const WardrobeProgress: React.FC<WardrobeProgressProps> = ({ items, onItemUpdated, apiUrl }) => {
  // Outfits the user saved are the best sign of what they wear. Without them, the order is only less useful.
  const { outfits } = useSavedOutfits();
  const [round, setRound] = useState<RoundQuestion[] | null>(null);
  const [roundCount, setRoundCount] = useState(0);
  const [passedKeys, setPassedKeys] = useState<string[]>([]);

  const wornCounts = new Map<string, number>();
  outfits.flatMap(({ itemIds }) => itemIds).forEach(id => wornCounts.set(id, (wornCounts.get(id) ?? 0) + 1));
  const upNext = planRound(items, wornCounts, passedKeys);

  const start = () => {
    setRound(upNext);
    setRoundCount(count => count + 1);
  };
  const close = () => {
    setRound(null);
    setPassedKeys([]);
  };

  if (upNext.length === 0 && !round) {
    return null;
  }

  return (
    <section className="WardrobeProgress" aria-label="Wardrobe details">
      <CompletenessBar items={items} />
      <p>The more we know about a piece, the better your outfits fit the weather and the plan.</p>
      <Button onClick={start}>
        {upNext.length === 1 ? 'Answer 1 quick question' : `Answer ${upNext.length} quick questions`}
      </Button>
      {round && (
        <DetailRound
          key={roundCount}
          items={items}
          questions={round}
          onItemUpdated={onItemUpdated}
          onPassed={({ key }) => setPassedKeys(keys => [...keys, key])}
          onNextRound={upNext.length > 0 ? start : undefined}
          onClose={close}
          apiUrl={apiUrl}
        />
      )}
    </section>
  );
};

export default WardrobeProgress;
