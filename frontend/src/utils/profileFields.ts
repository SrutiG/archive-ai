import type { UserProfile } from '../App';

/** What every group of profile questions gets. */
export interface ProfileFieldsProps {
  profile: UserProfile;
  onChange: (changes: Partial<UserProfile>) => void;
}
