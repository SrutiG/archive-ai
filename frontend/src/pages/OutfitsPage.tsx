import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import './OutfitsPage.css';
import type { WardrobeItem } from '../App';
import GeneratedOutfits from '../components/GeneratedOutfits';
import LoadError from '../components/LoadError';
import OutfitAdjustments from '../components/OutfitAdjustments';
import OutfitRequestForm from '../components/OutfitRequestForm';
import ReadyOutfits from '../components/ReadyOutfits';
import SavedOutfits from '../components/SavedOutfits';
import { useUser } from '../contexts/UserContext';
import { Heading, PageHeader } from '../design-system';
import { useGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import { useOutfitRequest } from '../hooks/useOutfitRequest';
import { useOutfitTries } from '../hooks/useOutfitTries';
import { useSavedOutfits } from '../hooks/useSavedOutfits';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import { useWearsShoes } from '../hooks/useWearsShoes';
import { findMissingClothes, listPieces } from '../utils/missingClothes';
import type { OutfitPlan } from '../utils/outfitPlan';

interface OutfitsPageProps {
  apiUrl: string;
}

const OutfitsPage: React.FC<OutfitsPageProps> = ({ apiUrl }) => {
  const { currentUser } = useUser();
  const wardrobe = useWardrobeItems();
  const { wearsShoes } = useWearsShoes();
  const saved = useSavedOutfits();
  const { tries, loading: triesLoading, reload: reloadTries } = useOutfitTries();
  const generated = useGeneratedOutfits(currentUser?.id ?? '');
  const [setsMade, setSetsMade] = useState(0);
  // Kept here, so that a look at the saved outfits does not lose the user's plan
  const request = useOutfitRequest(outfits => {
    generated.setGenerated(outfits);
    setSetsMade(count => count + 1);
  });
  const [searchParams] = useSearchParams();
  const showSaved = searchParams.get('tab') === 'saved';

  const handleGenerate = async () => {
    await request.generate();
    reloadTries();
  };

  const handleAdjust = async (plan: OutfitPlan) => {
    await request.regenerate(plan, generated.selectedItemIds ?? []);
    reloadTries();
  };

  const renderRequestForm = () => {
    if (wardrobe.loading || triesLoading) {
      return <LoadingGenerator />;
    }
    if (wardrobe.loadFailed) {
      return <LoadError message="We couldn't load your wardrobe. Your items are safe." onRetry={wardrobe.reload} />;
    }
    if (findMissingClothes(wardrobe.items, wearsShoes).length > 0) {
      return <MissingClothes items={wardrobe.items} />;
    }
    return (
      <OutfitRequestForm items={wardrobe.items} request={request} tries={tries} onGenerate={handleGenerate} apiUrl={apiUrl}>
        <ReadyOutfits plan={request.plan} outfits={saved.outfits} items={wardrobe.items} onDelete={saved.remove} apiUrl={apiUrl} />
      </OutfitRequestForm>
    );
  };

  return (
    <div className="OutfitsPage">
      <PageHeader
        title="Outfits"
        description={showSaved ? 'The outfits you kept.' : 'Tell us the plan. Everything here is optional.'}
      />

      <nav className="outfits-tabs" aria-label="Outfits">
        <Link to="?" aria-current={showSaved ? undefined : 'page'}>
          Create
        </Link>
        <Link to="?tab=saved" aria-current={showSaved ? 'page' : undefined}>
          Saved{saved.outfits.length > 0 && ` (${saved.outfits.length})`}
        </Link>
      </nav>

      {showSaved ? (
        <SavedOutfits {...saved} loading={saved.loading || wardrobe.loading} items={wardrobe.items} apiUrl={apiUrl} />
      ) : (
        <>
          {renderRequestForm()}
          <GeneratedOutfits
            generated={generated}
            items={wardrobe.items}
            setsMade={setsMade}
            onSavedChange={saved.reload}
            onItemUpdated={wardrobe.replaceItem}
            apiUrl={apiUrl}
          >
            {generated.plan && (
              <OutfitAdjustments
                plan={generated.plan}
                tries={tries}
                isGenerating={request.isGenerating}
                error={request.error}
                onAdjust={handleAdjust}
              />
            )}
          </GeneratedOutfits>
        </>
      )}
    </div>
  );
};

const MissingClothes: React.FC<{ items: WardrobeItem[] }> = ({ items }) => {
  const { wearsShoes, loading } = useWearsShoes();
  // Until then it might ask for shoes that the user does not wear
  if (loading) return <LoadingGenerator />;

  return (
    <div className="OutfitsPage__missing">
      <Heading level={2}>Add {listPieces(findMissingClothes(items, wearsShoes))} first</Heading>
      <p>
        An outfit needs {wearsShoes ? 'a top, a bottom and a pair of shoes' : 'a top and a bottom'}. A dress counts as both a
        top and a bottom.
      </p>
      <Link className="ds-button ds-button--primary ds-button--medium" to="/wardrobe">Go to your wardrobe</Link>
    </div>
  );
};

const LoadingGenerator: React.FC = () => (
  <div className="loading-container">
    <div className="loading-spinner"></div>
    <p className="loading-text">Loading outfit generator...</p>
  </div>
);

export default OutfitsPage;
