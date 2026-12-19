import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute, UserSession } from '../lib/types.ts';

interface HeaderProps {
  route: AppRoute;
  session: UserSession | null;
  reviewerMode: boolean;
  onNavigate: (route: AppRoute) => void;
  onToggleReviewer: () => void;
  onSignOut: () => void;
  onOpenLogin: () => void;
}

export function Header({
  route,
  session,
  reviewerMode,
  onNavigate,
  onToggleReviewer,
  onSignOut,
  onOpenLogin,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const go = (target: AppRoute) => {
    setMenuOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-30 bg-canvas/95 backdrop-blur-sm border-b border-hairline">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => go('landing')}
          className="font-display text-lg sm:text-xl font-medium tracking-tight text-teal whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity cursor-pointer"
        >
          Medical Report Analyzer
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-muted"
        >
          <button
            type="button"
            onClick={() => go('landing')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route === 'landing'
                ? 'border-teal text-ink'
                : 'border-transparent hover:text-ink'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => go('upload')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route === 'upload' ||
              route === 'consent' ||
              route === 'review' ||
              route === 'result'
                ? 'border-teal text-ink'
                : 'border-transparent hover:text-ink'
            }`}
          >
            Analyze
          </button>
          <button
            type="button"
            onClick={() => go('history')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route === 'history'
                ? 'border-teal text-ink'
                : 'border-transparent hover:text-ink'
            }`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onToggleReviewer();
            }}
            aria-pressed={reviewerMode}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              reviewerMode || route === 'reviewer'
                ? 'border-teal text-teal font-semibold'
                : 'border-transparent hover:text-ink'
            }`}
          >
            Reviewer
          </button>
        </nav>

        {/* Zone 3: Single primary action (Sign out when signed in, Sign in when signed out) */}
        <div className="hidden md:flex items-center shrink-0">
          {session ? (
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-4 py-2 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          className="md:hidden p-2 -mr-2 rounded-lg text-ink hover:bg-surface-muted transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 cursor-pointer"
        >
          {menuOpen ? (
            <X className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Menu className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <div className="md:hidden border-t border-hairline bg-surface px-4 py-4 space-y-1">
          <button
            type="button"
            onClick={() => go('landing')}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] cursor-pointer ${
              route === 'landing'
                ? 'bg-teal-soft text-teal'
                : 'text-ink hover:bg-surface-muted'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => go('upload')}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] cursor-pointer ${
              route === 'upload' || route === 'consent' || route === 'review'
                ? 'bg-teal-soft text-teal'
                : 'text-ink hover:bg-surface-muted'
            }`}
          >
            Analyze
          </button>
          <button
            type="button"
            onClick={() => go('history')}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] cursor-pointer ${
              route === 'history'
                ? 'bg-teal-soft text-teal'
                : 'text-ink hover:bg-surface-muted'
            }`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onToggleReviewer();
            }}
            aria-pressed={reviewerMode}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] cursor-pointer ${
              reviewerMode || route === 'reviewer'
                ? 'bg-teal-soft text-teal'
                : 'text-ink hover:bg-surface-muted'
            }`}
          >
            Reviewer
          </button>
          <div className="pt-2">
            {session ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSignOut();
                }}
                className="w-full px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenLogin();
                }}
                className="w-full px-4 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors min-h-[44px] cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
