import React, { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useUser } from '../contexts/UserContext';
import { Message } from '../design-system';
import { signInLocally } from '../utils/auth';
import './LoginPage.css';

type Mode = 'sign-in' | 'sign-up' | 'forgot';

const MIN_PASSWORD_LENGTH = 8;

const COPY: Record<Mode | 'new-password' | 'local', { subtitle: string; submit: string }> = {
  'sign-in': { subtitle: 'Sign in to continue', submit: 'Sign in' },
  'sign-up': { subtitle: 'Create your account', submit: 'Create account' },
  forgot: { subtitle: 'Reset your password', submit: 'Email me a link' },
  'new-password': { subtitle: 'Choose a new password', submit: 'Save password' },
  local: { subtitle: 'Local development sign-in', submit: 'Continue' },
};

const LoginPage: React.FC = () => {
  const { authClient, authError, isResettingPassword, finishPasswordReset, refreshUser } = useUser();
  const [mode, setMode] = useState<Mode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const view = authClient?.mode === 'local' ? 'local' : isResettingPassword ? 'new-password' : mode;
  const showName = view === 'local' || view === 'sign-up';
  const showEmail = view === 'sign-in' || view === 'sign-up' || view === 'forgot';
  const showPassword = view === 'sign-in' || view === 'sign-up' || view === 'new-password';

  const changeMode = (next: Mode) => {
    setMode(next);
    setPassword('');
    setError(null);
    setNotice(null);
  };

  const submitToSupabase = async ({ auth }: SupabaseClient) => {
    const redirectTo = window.location.origin;

    if (view === 'new-password') {
      const { error } = await auth.updateUser({ password });
      if (error) throw error;
      await refreshUser();
      finishPasswordReset();
    } else if (view === 'forgot') {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      setNotice('If that email has an account, a reset link is on its way.');
    } else if (view === 'sign-up') {
      const { data, error } = await auth.signUp({
        email,
        password,
        options: { data: { name: name.trim() }, emailRedirectTo: redirectTo },
      });
      if (error) throw error;
      if (data.session) {
        await refreshUser();
      } else {
        setNotice('Check your email for a link to confirm your account.');
      }
    } else {
      const { error } = await auth.signInWithPassword({ email, password });
      if (error) throw error;
      await refreshUser();
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!authClient) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      if (authClient.mode === 'local') {
        await signInLocally(name.trim());
        await refreshUser();
      } else {
        await submitToSupabase(authClient.supabase);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="LoginPage">
      <div className="login-container">
        <h1 className="login-title">ARCHIVE</h1>
        <p className="login-subtitle">{COPY[view].subtitle}</p>

        {(error || authError) && (
          <Message tone="error" className="login-error">{error || authError}</Message>
        )}
        {notice && (
          <div className="login-notice" role="status">
            {notice}
          </div>
        )}

        {authClient && (
          <form onSubmit={handleSubmit} className="login-form">
            {showName && (
              <label className="login-field">
                Name
                <input
                  className="login-input"
                  type="text"
                  value={name}
                  onChange={event => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={80}
                  required
                />
              </label>
            )}
            {showEmail && (
              <label className="login-field">
                Email
                <input
                  className="login-input"
                  type="email"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                />
              </label>
            )}
            {showPassword && (
              <label className="login-field">
                {view === 'new-password' ? 'New password' : 'Password'}
                <input
                  className="login-input"
                  type="password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  autoComplete={view === 'sign-in' ? 'current-password' : 'new-password'}
                  minLength={view === 'sign-in' ? undefined : MIN_PASSWORD_LENGTH}
                  required
                />
              </label>
            )}
            <button type="submit" className="login-submit" disabled={submitting}>
              {submitting ? 'Please wait...' : COPY[view].submit}
            </button>
          </form>
        )}

        {view === 'sign-in' && authClient && (
          <div className="login-links">
            <button type="button" className="login-link" onClick={() => changeMode('sign-up')}>
              Create an account
            </button>
            <button type="button" className="login-link" onClick={() => changeMode('forgot')}>
              Forgot password?
            </button>
          </div>
        )}
        {(view === 'sign-up' || view === 'forgot') && (
          <div className="login-links">
            <button type="button" className="login-link" onClick={() => changeMode('sign-in')}>
              Back to sign in
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LoginPage;
