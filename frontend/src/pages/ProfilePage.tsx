import React from 'react';
import './ProfilePage.css';
import LoadError from '../components/LoadError';
import NameField from '../components/NameField';
import ProfileTabs from '../components/ProfileTabs';
import { PageHeader } from '../design-system';
import { saveProfile, useProfile } from '../hooks/useProfile';

const ProfilePage: React.FC<{ apiUrl: string }> = ({ apiUrl }) => {
  const { profile, loadFailed, reload } = useProfile();

  return (
    <div className="ProfilePage">
      <PageHeader title="Your Profile" description="Everything here is optional, and saves as you go.">
        <NameField />
      </PageHeader>
      {profile ? (
        <ProfileTabs saved={profile} onSave={saveProfile} apiUrl={apiUrl} />
      ) : (
        <ProfileNotLoaded loadFailed={loadFailed} onRetry={reload} />
      )}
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
