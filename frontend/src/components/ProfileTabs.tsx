import React, { useState } from 'react';
import type { UserProfile } from '../App';
import { useAutoSave } from '../hooks/useAutoSave';
import { withoutTypedAppearance } from '../utils/appearanceChoices';
import { inUnits, isMeasurement, measurementsOf, roundMeasurements, unitSystemOf } from '../utils/profileUnits';
import AppearanceFields from './AppearanceFields';
import BodyFields from './BodyFields';
import ComfortFields from './ComfortFields';
import SaveStatus from './SaveStatus';
import StyleFields from './StyleFields';
import StyleRules from './StyleRules';
import VisualizeFields from './VisualizeFields';
import './TabBar.css';

const TABS = ['Style', 'Comfort', 'Body', 'Attributes', 'Visualize', 'Rules'] as const;
type Tab = (typeof TABS)[number];

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

interface ProfileTabsProps {
  saved: UserProfile;
  /** Throws an error whose message can be shown. */
  onSave: (changes: Partial<UserProfile>) => Promise<void>;
  apiUrl: string;
}

const ProfileTabs: React.FC<ProfileTabsProps> = ({ saved, onSave, apiUrl }) => {
  const [openTab, setOpenTab] = useState<Tab>('Style');
  const [profile, setProfile] = useState(() => inUnits(withoutTypedAppearance(saved), unitSystemOf(saved)));
  const { saveState, saveSoon, saveAlone, retry } = useAutoSave(onSave);

  const change = (changes: Partial<UserProfile>) => {
    const changed = { ...profile, ...changes };
    setProfile(changed);
    const hasMeasurement = Object.keys(changes).some(isMeasurement);
    saveSoon(hasMeasurement ? { ...changes, ...measurementsOf(roundMeasurements(changed)) } : changes);
  };

  const fields = { profile, onChange: change };
  const panels: Record<Tab, React.ReactNode> = {
    Style: <StyleFields {...fields} />,
    Comfort: <ComfortFields {...fields} onSaveCity={city => saveAlone({ city })} />,
    Body: <BodyFields {...fields} />,
    Attributes: <AppearanceFields {...fields} />,
    Visualize: <VisualizeFields {...fields} apiUrl={apiUrl} />,
    Rules: <StyleRules apiUrl={apiUrl} />,
  };

  return (
    <>
      <TabList openTab={openTab} onOpen={setOpenTab} />
      {/* The closed ones stay, so that a half-written rule is still there after a look at another tab */}
      {TABS.map(tab => (
        <div
          key={tab}
          id={`profile-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`profile-tab-${tab}`}
          hidden={tab !== openTab}
        >
          {panels[tab]}
        </div>
      ))}
      <SaveStatus saveState={saveState} onRetry={retry} />
    </>
  );
};

const TabList: React.FC<{ openTab: Tab; onOpen: (tab: Tab) => void }> = ({ openTab, onOpen }) => {
  const open = (tab: Tab) => {
    onOpen(tab);
    window.scrollTo(0, 0);
  };

  const openWithArrowKey = (event: React.KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(openTab) + step + TABS.length) % TABS.length];
    open(next);
    document.getElementById(`profile-tab-${next}`)?.focus();
  };

  return (
    <div className="TabBar" role="tablist" aria-label="Profile" onKeyDown={openWithArrowKey}>
      {TABS.map(tab => (
        <button
          key={tab}
          type="button"
          id={`profile-tab-${tab}`}
          role="tab"
          aria-selected={tab === openTab}
          aria-controls={`profile-panel-${tab}`}
          tabIndex={tab === openTab ? 0 : -1}
          onClick={() => open(tab)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
};

export default ProfileTabs;
