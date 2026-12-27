import React from 'react';
import './ProfilePage.css';
import LoadError from '../components/LoadError';
import ProfileForm from '../components/ProfileForm';
import StyleRules from '../components/StyleRules';
import { PageHeader } from '../design-system';
import { useProfile } from '../hooks/useProfile';

const ProfilePage: React.FC<{ apiUrl: string }> = ({ apiUrl }) => {
  const { profile, loadFailed, reload, save } = useProfile();

  const renderForm = () => {
    if (profile) {
      return <ProfileForm saved={profile} onSave={save} />;
    }
    if (loadFailed) {
      return <LoadError message="We couldn't load your profile. What you saved is safe." onRetry={reload} />;
    }
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">Loading your profile...</p>
      </div>
    );
  };

  return (
    <div className="ProfilePage">
      <PageHeader
        title="Your Profile"
        description="Your measurements, style and coloring. Everything here is optional."
      />
      {renderForm()}
      <StyleRules apiUrl={apiUrl} />
    </div>
  );
};

export default ProfilePage;
