import { useState } from 'react';
import { Eye, EyeOff, Info, X } from 'lucide-react';
import {
  createAccountDemo,
  FORGOT_PASSWORD_MESSAGE,
  GENERIC_LOGIN_ERROR,
  isSupabaseConfigured,
  isValidEmail,
  signInDemo,
} from '../lib/auth.ts';
import { FIXED_SAFETY_COPY } from '../lib/safety.ts';
import type { UserSession } from '../lib/types.ts';

export type AuthMode = 'signin' | 'signup';

interface LoginScreenProps {
  initialMode?: AuthMode;
  isMockMode: boolean;
  onSignedIn: (session: UserSession, isNewAccount: boolean) => void;
  onContinueAsGuest: () => void;
  onBackHome: () => void;
}

export function LoginScreen({
  initialMode = 'signin',
  isMockMode,
  onSignedIn,
  onContinueAsGuest,
  onBackHome,
}: LoginScreenProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setInfoMessage('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInDemo(email, password);
      if (!result.ok) {
        setError(GENERIC_LOGIN_ERROR);
        return;
      }
      setPassword('');
      onSignedIn(result.session, false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    setSubmitting(true);
    try {
      const result = await createAccountDemo(
        email,
        password,
        confirmPassword,
        agreedToPrivacy
      );
      if (!result.ok) {
        if (result.pendingVerification) {
          setInfoMessage(result.error);
          setMode('signin');
        } else {
          setError(result.error);
        }
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onSignedIn(result.session, true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-10 sm:py-14 bg-canvas animate-enter">
      <div className="w-full max-w-md space-y-6">
        {/* Product name + short safety line at the top */}
        <div className="text-center space-y-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-teal hover:opacity-85 transition-opacity cursor-pointer"
          >
            Medical Report Analyzer
          </button>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            {FIXED_SAFETY_COPY.footerAndLanding}
          </p>
        </div>

        {/* Centered auth card */}
        <div className="bg-surface rounded-xl border border-hairline shadow-sm p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-medium text-ink">
              {mode === 'signin' ? 'Sign in' : 'Create an account'}
            </h1>
            <p className="text-sm text-ink-muted">
              {mode === 'signin'
                ? 'Access your saved reports on this device.'
                : 'Use only an email and password. No other personal details are collected.'}
            </p>
          </div>

          {/* Auth mode notice */}
          <div className="rounded-lg bg-surface-muted border border-hairline px-3.5 py-2.5 flex items-start gap-2 text-xs text-ink-muted">
            <Info
              className="w-4 h-4 text-teal shrink-0 mt-0.5"
              aria-hidden="true"
            />
            {isSupabaseConfigured ? (
              <span>
                <strong className="font-medium text-ink">
                  Connected to Supabase.
                </strong>{' '}
                Your account, consent, reports, and feedback are saved to your
                Supabase database with per-user access control.
              </span>
            ) : (
              <span>
                <strong className="font-medium text-ink">
                  Demo sign-in. No real account is created.
                </strong>{' '}
                {isMockMode
                  ? 'Any valid email and 8+ character password works in this prototype.'
                  : 'Accounts stay local to this browser only. Passwords are never saved to localStorage.'}
              </span>
            )}
          </div>

          {/* ARIA live region for validation & auth errors */}
          <div aria-live="polite" aria-atomic="true">
            {error && (
              <div
                role="alert"
                className="rounded-lg bg-crimson-soft border border-crimson/25 px-3.5 py-2.5 text-sm text-crimson"
              >
                {error}
              </div>
            )}
            {infoMessage && !error && (
              <div
                role="status"
                className="rounded-lg bg-teal-soft border border-teal/20 px-3.5 py-2.5 text-sm text-teal"
              >
                {infoMessage}
              </div>
            )}
          </div>

          {mode === 'signin' ? (
            <form
              onSubmit={(e) => void handleSignIn(e)}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 min-h-[44px] focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-ink"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setInfoMessage(FORGOT_PASSWORD_MESSAGE);
                    }}
                    className="text-xs font-medium text-teal hover:text-teal-hover underline underline-offset-4 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="At least 8 characters"
                    className="w-full rounded-lg border border-hairline bg-surface pl-3.5 pr-11 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 min-h-[44px] focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-md text-ink-muted hover:text-ink transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full px-5 py-3 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors disabled:opacity-50 min-h-[48px] cursor-pointer"
              >
                {submitting ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => void handleCreateAccount(e)}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Email
                </label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 min-h-[44px] focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-lg border border-hairline bg-surface pl-3.5 pr-11 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 min-h-[44px] focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-md text-ink-muted hover:text-ink transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-confirm-password"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="signup-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter your password"
                  className="w-full rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 min-h-[44px] focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
                />
              </div>

              <label
                htmlFor="signup-privacy"
                className="flex items-start gap-2.5 pt-1 text-sm text-ink cursor-pointer"
              >
                <input
                  id="signup-privacy"
                  type="checkbox"
                  checked={agreedToPrivacy}
                  onChange={(e) => {
                    setAgreedToPrivacy(e.target.checked);
                    if (error) setError('');
                  }}
                  className="mt-0.5 w-4 h-4 accent-teal shrink-0 cursor-pointer"
                />
                <span className="leading-snug">
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setPrivacyOpen(true);
                    }}
                    className="text-teal font-medium underline underline-offset-4 hover:text-teal-hover cursor-pointer"
                  >
                    privacy notice
                  </button>
                  .
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full px-5 py-3 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors disabled:opacity-50 min-h-[48px] cursor-pointer"
              >
                {submitting ? 'Creating account...' : 'Create account'}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-hairline space-y-3 text-center">
            {mode === 'signin' ? (
              <p className="text-sm text-ink-muted">
                New here?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-medium text-teal hover:text-teal-hover underline underline-offset-4 cursor-pointer"
                >
                  Create an account
                </button>
              </p>
            ) : (
              <p className="text-sm text-ink-muted">
                Already have a demo account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-medium text-teal hover:text-teal-hover underline underline-offset-4 cursor-pointer"
                >
                  Sign in
                </button>
              </p>
            )}

            <div>
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="text-sm font-medium text-ink-muted hover:text-ink underline underline-offset-4 transition-colors min-h-[40px] cursor-pointer"
              >
                Continue as guest
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Privacy Notice Modal (uses same disclosure as Consent Screen) */}
      {privacyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-notice-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/45 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPrivacyOpen(false);
          }}
        >
          <div className="bg-surface rounded-xl border border-hairline shadow-lg w-full max-w-lg p-6 sm:p-7 space-y-4 animate-enter">
            <div className="flex items-start justify-between gap-3">
              <h2
                id="privacy-notice-title"
                className="font-display text-2xl font-medium text-ink"
              >
                Privacy notice
              </h2>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label="Close privacy notice"
                className="p-2 -mr-2 -mt-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-ink-muted leading-relaxed">
              <p>
                <strong className="text-ink font-medium">Purpose:</strong>{' '}
                Medical Report Analyzer helps adults read standard terminology
                printed inside their own medical reports. It is informational
                only and does not diagnose conditions or recommend medication
                changes.
              </p>
              <p>
                <strong className="text-ink font-medium">
                  What is collected:
                </strong>{' '}
                For demo sign-in, only your email is saved to identify your
                local workspace. No name, phone number, date of birth, or
                address is collected. Passwords are never written to local
                storage.
              </p>
              <p>
                <strong className="text-ink font-medium">
                  Storage, retention, and deletion:
                </strong>{' '}
                In this prototype, saved reports, consent records, and feedback
                are stored strictly in your browser’s local storage on this
                device, separated by user ID. You can delete individual reports
                or delete your entire local account at any time.
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover min-h-[44px] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
