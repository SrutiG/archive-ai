import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import './OutfitsPage.css';
import GeneratedOutfits from '../components/GeneratedOutfits';
import LoadError from '../components/LoadError';
import OutfitRequestForm from '../components/OutfitRequestForm';
import SavedOutfits from '../components/SavedOutfits';
import { useUser } from '../contexts/UserContext';
import { PageHeader, SectionHeader } from '../design-system';
import { useGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import { useOutfitRequest } from '../hooks/useOutfitRequest';
import { useOutfitTries } from '../hooks/useOutfitTries';
import { useSavedOutfits } from '../hooks/useSavedOutfits';
import { useWardrobeItems } from '../hooks/useWardrobeItems';

interface OutfitsPageProps {
  apiUrl: string;
}

const OutfitsPage: React.FC<OutfitsPageProps> = ({ apiUrl }) => {
  const { currentUser } = useUser();
  const wardrobe = useWardrobeItems();
  const saved = useSavedOutfits();
  const { tries, loading: triesLoading, reload: reloadTries } = useOutfitTries();
  const generated = useGeneratedOutfits(currentUser?.id ?? '');
  const [justSaved, setJustSaved] = useState(false);
  // Kept here, so that a look at the saved outfits does not lose what the user typed
  const request = useOutfitRequest(outfits => {
    generated.setGenerated(outfits);
    setJustSaved(false);
  });
  const [searchParams] = useSearchParams();
  const showSaved = searchParams.get('tab') === 'saved';

  const handleGenerate = async () => {
    await request.generate();
    reloadTries();
  };

  const handleSaved = () => {
    setJustSaved(true);
    saved.reload();
  };

  const renderRequestForm = () => {
    if (wardrobe.loading || triesLoading) {
      return <LoadingGenerator />;
    }
    if (wardrobe.loadFailed) {
      return <LoadError message="We couldn't load your wardrobe. Your items are safe." onRetry={wardrobe.reload} />;
    }
    return (
      <OutfitRequestForm items={wardrobe.items} request={request} tries={tries} onGenerate={handleGenerate} apiUrl={apiUrl} />
    );
  };

  return (
    <div className="OutfitsPage">
      <PageHeader
        title="Outfits"
        description="Generate personalized outfit combinations based on your wardrobe and style preferences"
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
        <SavedOutfits {...saved} items={wardrobe.items} apiUrl={apiUrl} />
      ) : (
        <>
          {renderRequestForm()}
          {justSaved && <p role="status">Outfit saved. <Link to="?tab=saved">See saved outfits</Link></p>}
          <GeneratedOutfits generated={generated} items={wardrobe.items} onSaved={handleSaved} apiUrl={apiUrl} />
        </>
      )}
    </div>
  );
};

const LoadingGenerator: React.FC = () => (
  <div className="generate-section">
    <SectionHeader title="Outfit Generator" />
    <div className="loading-container">
      <div className="loading-spinner"></div>
      <p className="loading-text">Loading outfit generator...</p>
    </div>
  </div>
);

export default OutfitsPage;
