import { NO_SHOES } from '../utils/styleChoices';
import { useSavedProfile } from './useSavedProfile';

/** Whether the user's outfits need shoes. They do until the profile has loaded. */
export function useWearsShoes(): { wearsShoes: boolean; loading: boolean } {
  const { profile, loading } = useSavedProfile();
  return { wearsShoes: !profile.comfortNeeds?.includes(NO_SHOES), loading };
}
