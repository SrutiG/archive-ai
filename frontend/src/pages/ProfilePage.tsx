import React from 'react';
import './ProfilePage.css';
import LoadError from '../components/LoadError';
import ProfileForm from '../components/ProfileForm';
import StyleForm from '../components/StyleForm';
import StyleRules from '../components/StyleRules';
import { PageHeader } from '../design-system';
import { useProfile } from '../hooks/useProfile';

const ProfilePage: React.FC<{ apiUrl: string }> = ({ apiUrl }) => {
  const { profile, loadFailed, reload, save } = useProfile();

  return (
    <div className="ProfilePage">
      <PageHeader
        title="Your Profile"
        description="Your style, measurements and coloring. Everything here is optional."
      />
      {profile ? (
        <StyleForm saved={profile} onSave={save} />
      ) : (
        <ProfileNotLoaded loadFailed={loadFailed} onRetry={reload} />
      )}
      <StyleRules apiUrl={apiUrl} />
      {profile && <ProfileForm saved={profile} onSave={save} />}
    </div>
  );
};

const ProfileNotLoaded: React.FC<{ loadFailed: boolean; onRetry: () => void }> = ({ loadFailed, onRetry }) => {
  if (loadFailed) {
    return <LoadError message="We couldn't load your profile. What you saved is safe." onRetry={onRetry} />;
  }
  return (
    <div className="loading-container">
      <div className="loading-spinner"></div>
      <p className="loading-text">Loading your profile...</p>
    </div>
  );
};

export default ProfilePage;
