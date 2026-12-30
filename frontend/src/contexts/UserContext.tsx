import React, { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { forgetGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import { apiGet, SESSION_EXPIRED_EVENT } from '../utils/api';
import {
  forgetLegacyUser,
  getAccessToken,
  getAuthClient,
  signOut as endSession,
  type AuthClient,
} from '../utils/auth';
import { reportFailure } from '../utils/errorReports';

export interface User {
  id: string;
  name: string;
  createdAt: string;
  /** Shows the Grade tab. */
  canGrade?: boolean;
}

interface UserContextType {
  currentUser: User | null;
  /** Null until the server has said how people sign in. */
  authClient: AuthClient | null;
  /** True after someone opens a password reset link, until they choose a new password. */
  isResettingPassword: boolean;
  finishPasswordReset: () => void;
  /** Loads the account for the current session. */
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  isLoading: boolean;
  /** Why the app could not connect to sign-in or load the account. */
  authError: string | null;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authClient, setAuthClient] = useState<AuthClient | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    if (!(await getAccessToken())) {
      setCurrentUser(null);
      return;
    }
    const response = await apiGet('/api/me');
    if (response.status === 401) {
      setCurrentUser(null);
      return;
    }
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to load your account');
    }
    setAuthError(null);
    setCurrentUser(data);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    const start = async () => {
      forgetLegacyUser();
      try {
        const client = await getAuthClient();
        if (cancelled) {
          return;
        }
        setAuthClient(client);
        if (client.mode === 'supabase') {
          // Supabase holds a lock while this runs, so it must not call back into the client.
          const { data } = client.supabase.auth.onAuthStateChange(event => {
            if (event === 'PASSWORD_RECOVERY') {
              setIsResettingPassword(true);
            } else if (event === 'SIGNED_OUT') {
              setCurrentUser(null);
            }
          });
          unsubscribe = () => data.subscription.unsubscribe();
        }
        await refreshUser();
      } catch (error) {
        reportFailure('Could not start sign-in', error);
        if (!cancelled) {
          setAuthError('Could not connect to sign-in. Please reload the page to try again.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };
    start();

    const handleExpired = () => setCurrentUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () => {
      cancelled = true;
      unsubscribe?.();
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    };
  }, [refreshUser]);

  const signOut = useCallback(async () => {
    await endSession();
    if (currentUser) {
      forgetGeneratedOutfits(currentUser.id);
    }
    setCurrentUser(null);
  }, [currentUser]);

  const finishPasswordReset = useCallback(() => setIsResettingPassword(false), []);

  return (
    <UserContext.Provider
      value={{
        currentUser,
        authClient,
        isResettingPassword,
        finishPasswordReset,
        refreshUser,
        signOut,
        isLoading,
        authError,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};
