import { FIXED_SAFETY_COPY } from '../lib/safety.ts';
import type { AnalysisMode, AppRoute } from '../lib/types.ts';

interface FooterProps {
  mode: AnalysisMode;
  onNavigate: (route: AppRoute) => void;
  onOpenFeedback: () => void;
}

export function Footer({ mode, onNavigate, onOpenFeedback }: FooterProps) {
  return (
    <footer className="mt-auto border-t border-hairline bg-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-8 space-y-3">
            <p className="font-display text-base font-medium text-teal">
              Medical Report Analyzer
            </p>
            <p className="text-sm text-ink-muted leading-relaxed max-w-2xl">
              {FIXED_SAFETY_COPY.footerAndLanding}
            </p>
            <p className="text-xs text-ink-muted">
              Reports and consent preferences are stored locally on this device
              only
              <span aria-hidden="true"> · </span>
              {mode === 'mock'
                ? 'Running in mock mode (sample data)'
                : 'Live extraction connected'}
            </p>
          </div>

          <div className="md:col-span-4 flex flex-wrap md:flex-col md:items-end gap-x-5 gap-y-2 text-sm text-ink-muted">
            <button
              type="button"
              onClick={() => onNavigate('consent')}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Consent & privacy details
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Saved reports
            </button>
            <button
              type="button"
              onClick={onOpenFeedback}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Give feedback
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
