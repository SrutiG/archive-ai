import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import './OutfitsPage.css';
import type { WardrobeItem } from '../App';
import ClearedLine from '../components/ClearedLine';
import GeneratedOutfits from '../components/GeneratedOutfits';
import GradeOutfits from '../components/GradeOutfits';
import LoadError from '../components/LoadError';
import OutfitAdjustments from '../components/OutfitAdjustments';
import OutfitRequestForm from '../components/OutfitRequestForm';
import PlanLine from '../components/PlanLine';
import ReadyOutfits from '../components/ReadyOutfits';
import SavedOutfits from '../components/SavedOutfits';
import { useUser } from '../contexts/UserContext';
import { Heading, PageHeader } from '../design-system';
import { useOutfitMaking } from '../hooks/useOutfitMaking';
import { useSavedOutfits } from '../hooks/useSavedOutfits';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import { useWearsShoes } from '../hooks/useWearsShoes';
import { findMissingClothes, listPieces } from '../utils/missingClothes';

interface OutfitsPageProps {
  apiUrl: string;
}

type Tab = 'create' | 'saved' | 'grade';

const DESCRIPTIONS: Record<Tab, string> = {
  create: 'Tell us the plan. Everything here is optional.',
  saved: 'The outfits you kept.',
  grade: 'Say what was right and wrong in the outfits, styling suggestions and pictures the app already made.',
};

function toTab(name: string | null, canGrade = false): Tab {
  if (name === 'grade' && canGrade) return name;
  return name === 'saved' ? name : 'create';
}

const OutfitsPage: React.FC<OutfitsPageProps> = ({ apiUrl }) => {
  const { currentUser } = useUser();
  const wardrobe = useWardrobeItems();
  const { wearsShoes } = useWearsShoes();
  const saved = useSavedOutfits();
  // Kept here, so that a look at the saved outfits does not lose the user's plan
  const making = useOutfitMaking(currentUser?.id ?? '');
  const { generated, request, tries } = making;
  const [searchParams] = useSearchParams();
  const tab = toTab(searchParams.get('tab'), currentUser?.canGrade);

  const renderRequestForm = () => {
    if (wardrobe.loadFailed) {
      return <LoadError message="We couldn't load your wardrobe. Your items are safe." onRetry={wardrobe.reload} />;
    }
    if (making.isFormFolded) {
      return null;
    }
    if (wardrobe.loading || making.triesLoading) {
      return <LoadingGenerator />;
    }
    if (findMissingClothes(wardrobe.items, wearsShoes).length > 0) {
      return <MissingClothes items={wardrobe.items} />;
    }
    return (
      <OutfitRequestForm
        items={wardrobe.items}
        request={request}
        takesFocus={making.isPlanReopened}
        onEdit={making.keepFormOpen}
        tries={tries}
        onGenerate={making.generate}
        onClear={making.clearAll}
        canClear={making.canClear}
        apiUrl={apiUrl}
      >
        <ReadyOutfits plan={request.plan} outfits={saved.outfits} items={wardrobe.items} onDelete={saved.remove} apiUrl={apiUrl} />
      </OutfitRequestForm>
    );
  };

  return (
    <div className="OutfitsPage">
      <OutfitsHeader tab={tab} savedCount={saved.outfits.length} canGrade={currentUser?.canGrade} />

      {tab === 'grade' && <GradeOutfits items={wardrobe.items} apiUrl={apiUrl} />}
      {tab === 'saved' && (
        <SavedOutfits {...saved} loading={saved.loading || wardrobe.loading} items={wardrobe.items} apiUrl={apiUrl} />
      )}
      {tab === 'create' && (
        <>
          {making.cleared && <ClearedLine hadOutfits={making.cleared.hadOutfits} onUndo={making.undoClear} />}
          {renderRequestForm()}
          <GeneratedOutfits
            generated={generated}
            items={wardrobe.items}
            setsMade={making.setsMade}
            planLine={making.isFormFolded && (
              <PlanLine
                prompt={generated.prompt}
                onChange={making.reopenPlan}
                onClear={making.clearAll}
                canClear={making.canClear}
              />
            )}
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
                onAdjust={making.adjust}
              />
            )}
          </GeneratedOutfits>
        </>
      )}
    </div>
  );
};

const OutfitsHeader: React.FC<{ tab: Tab; savedCount: number; canGrade?: boolean }> = ({ tab, savedCount, canGrade }) => (
  <>
    <PageHeader
      title="Outfits"
      description={DESCRIPTIONS[tab]}
    />
    <nav className="TabBar OutfitsPage__tabs" aria-label="Outfits">
      <Link to="?" aria-current={tab === 'create' ? 'page' : undefined}>
        Create
      </Link>
      <Link to="?tab=saved" aria-current={tab === 'saved' ? 'page' : undefined}>
        Saved{savedCount > 0 && ` (${savedCount})`}
      </Link>
      {canGrade && (
        <Link to="?tab=grade" aria-current={tab === 'grade' ? 'page' : undefined}>
          Grade
        </Link>
      )}
    </nav>
  </>
);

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
