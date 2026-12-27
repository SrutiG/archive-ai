import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { WardrobeItem } from '../App';
import LoadError from '../components/LoadError';
import StockPhotoImage from '../components/StockPhotoImage';
import { Button, Heading, Message, PageHeader, Text } from '../design-system';
import { type ComparisonChoice, type ComparisonProgress, useOutfitComparison } from '../hooks/useOutfitComparison';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import './CompareOutfitsPage.css';

interface CompareOutfitsPageProps {
  apiUrl: string;
}

const CompareOutfitsPage: React.FC<CompareOutfitsPageProps> = ({ apiUrl }) => {
  const wardrobe = useWardrobeItems();
  const comparison = useOutfitComparison();

  return (
    <div className="CompareOutfitsPage">
      <PageHeader
        title="Compare outfits"
        description="Two AI models, the one the app uses and a stronger one that costs more, answer requests you made before. Pick the outfit you would rather wear, and say why if you can. You find out which is which at the end."
      >
        <Link to="/outfits">Back to outfits</Link>
      </PageHeader>
      <ComparisonStep apiUrl={apiUrl} wardrobe={wardrobe} comparison={comparison} />
    </div>
  );
};

interface ComparisonStepProps {
  apiUrl: string;
  wardrobe: ReturnType<typeof useWardrobeItems>;
  comparison: ReturnType<typeof useOutfitComparison>;
}

const ComparisonStep: React.FC<ComparisonStepProps> = ({ apiUrl, wardrobe, comparison }) => {
  const { progress, error, isMakingOutfits, isSaving, load, makeNext, choose } = comparison;

  if (wardrobe.loadFailed) {
    return <LoadError message="We couldn't load your wardrobe. Your items are safe." onRetry={wardrobe.reload} />;
  }
  if (isMakingOutfits) {
    return <p role="status">Making outfits for the next request. This can take up to a minute.</p>;
  }
  if (!progress) {
    return error ? <LoadError message={error} onRetry={load} /> : <p role="status">Loading...</p>;
  }
  if (progress.results) {
    return <Results results={progress.results} />;
  }
  if (progress.total === 0) {
    return <Text>There is nothing to compare yet. Save or rate a few outfits that you made with a request first.</Text>;
  }

  const { open } = progress;
  if (!open) {
    return error ? (
      <LoadError message={error} onRetry={makeNext} />
    ) : (
      <Button onClick={makeNext}>{progress.judged > 0 ? 'Continue' : 'Start'}</Button>
    );
  }
  if (wardrobe.loading) {
    return <p role="status">Loading...</p>;
  }
  return (
    <section>
      <Text>
        Request {progress.judged + 1} of {progress.total}, outfit {open.outfitNumber} of {open.outfitCount}
      </Text>
      <Heading level={2}>{open.prompt}</Heading>
      {error && <Message tone="error" inline>{error}</Message>}
      <div className="compare-sides">
        <Outfit name="Outfit A" itemIds={open.left} items={wardrobe.items} apiUrl={apiUrl} />
        <Outfit name="Outfit B" itemIds={open.right} items={wardrobe.items} apiUrl={apiUrl} />
      </div>
      <Answer key={open.id} isSaving={isSaving} onChoose={(choice, notes) => choose(open.id, choice, notes)} />
    </section>
  );
};

interface AnswerProps {
  isSaving: boolean;
  onChoose: (choice: ComparisonChoice, notes: string) => void;
}

const Answer: React.FC<AnswerProps> = ({ isSaving, onChoose }) => {
  const [notes, setNotes] = useState('');
  return (
    <>
      <label className="compare-notes">
        What works, and what would you change? (optional)
        <textarea
          value={notes}
          onChange={event => setNotes(event.target.value)}
          placeholder="Example: A is too plain. I like the skirt in B, but not with those boots."
          maxLength={1000}
          rows={3}
        />
      </label>
      <div className="compare-choices">
        <Button disabled={isSaving} onClick={() => onChoose('left', notes)}>Outfit A is better</Button>
        <Button disabled={isSaving} variant="secondary" onClick={() => onChoose('tie', notes)}>About the same</Button>
        <Button disabled={isSaving} onClick={() => onChoose('right', notes)}>Outfit B is better</Button>
      </div>
    </>
  );
};

interface OutfitProps {
  name: string;
  itemIds: string[] | null;
  items: WardrobeItem[];
  apiUrl: string;
}

const Outfit: React.FC<OutfitProps> = ({ name, itemIds, items, apiUrl }) => (
  <section aria-label={name}>
    <Heading level={3}>{name}</Heading>
    {itemIds ? (
      <ul className="compare-outfit">
        {items
          .filter(item => itemIds.includes(item.id))
          .map(item => (
            <li key={item.id}>
              <StockPhotoImage item={item} apiUrl={apiUrl} alt="" />
              <span>{item.title}</span>
            </li>
          ))}
      </ul>
    ) : (
      <Text>No outfits for this request.</Text>
    )}
  </section>
);

const Results: React.FC<{ results: NonNullable<ComparisonProgress['results']> }> = ({ results }) => (
  <section>
    <Heading level={2}>Your result</Heading>
    <ul className="compare-results">
      <li>Stronger model preferred: {results.strongStylist}</li>
      <li>Current model preferred: {results.stylist}</li>
      <li>About the same: {results.tie}</li>
    </ul>
  </section>
);

export default CompareOutfitsPage;
