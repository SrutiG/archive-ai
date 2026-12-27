import React from 'react';
import { Link } from 'react-router-dom';
import type { WardrobeItem } from '../App';
import LoadError from '../components/LoadError';
import StockPhotoImage from '../components/StockPhotoImage';
import { useUser } from '../contexts/UserContext';
import { Button, Heading, PageHeader, Text } from '../design-system';
import { type ComparisonProgress, useOutfitComparison } from '../hooks/useOutfitComparison';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import './CompareOutfitsPage.css';

interface CompareOutfitsPageProps {
  apiUrl: string;
}

const CompareOutfitsPage: React.FC<CompareOutfitsPageProps> = ({ apiUrl }) => {
  const { currentUser } = useUser();
  const wardrobe = useWardrobeItems(currentUser?.id);
  const comparison = useOutfitComparison();

  return (
    <div className="CompareOutfitsPage">
      <PageHeader
        title="Compare outfits"
        description="Two ways of making outfits answer requests you made before. Pick the set you would rather wear. You find out which is which at the end."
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
    return <p role="status">Making two sets of outfits. This can take up to a minute.</p>;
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
        Request {progress.judged + 1} of {progress.total}
      </Text>
      <Heading level={2}>{open.prompt}</Heading>
      {error && <p role="alert">{error}</p>}
      <div className="compare-sides">
        <OutfitSet name="Set A" outfits={open.left} items={wardrobe.items} apiUrl={apiUrl} />
        <OutfitSet name="Set B" outfits={open.right} items={wardrobe.items} apiUrl={apiUrl} />
      </div>
      <div className="compare-choices">
        <Button disabled={isSaving} onClick={() => choose(open.id, 'left')}>Set A is better</Button>
        <Button disabled={isSaving} variant="secondary" onClick={() => choose(open.id, 'tie')}>About the same</Button>
        <Button disabled={isSaving} onClick={() => choose(open.id, 'right')}>Set B is better</Button>
      </div>
    </section>
  );
};

interface OutfitSetProps {
  name: string;
  outfits: string[][];
  items: WardrobeItem[];
  apiUrl: string;
}

const OutfitSet: React.FC<OutfitSetProps> = ({ name, outfits, items, apiUrl }) => (
  <section aria-label={name}>
    <Heading level={3}>{name}</Heading>
    {outfits.length === 0 && <Text>No outfits for this request.</Text>}
    {outfits.map((itemIds, index) => (
      <ul key={index} className="compare-outfit" aria-label={`${name}, outfit ${index + 1}`}>
        {items
          .filter(item => itemIds.includes(item.id))
          .map(item => (
            <li key={item.id}>
              <StockPhotoImage item={item} apiUrl={apiUrl} alt="" />
              <span>{item.title}</span>
            </li>
          ))}
      </ul>
    ))}
  </section>
);

const Results: React.FC<{ results: NonNullable<ComparisonProgress['results']> }> = ({ results }) => (
  <section>
    <Heading level={2}>Your result</Heading>
    <ul className="compare-results">
      <li>New version preferred: {results.stylist}</li>
      <li>Current version preferred: {results.original}</li>
      <li>About the same: {results.tie}</li>
    </ul>
  </section>
);

export default CompareOutfitsPage;
