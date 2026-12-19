import { Clock } from 'lucide-react';

interface SessionTimeoutModalProps {
  open: boolean;
  onContinue: () => void;
  onSignOut: () => void;
}

export function SessionTimeoutModal({
  open,
  onContinue,
  onSignOut,
}: SessionTimeoutModalProps) {
  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
      aria-describedby="session-timeout-desc"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
    >
      <div className="bg-surface rounded-xl border border-hairline shadow-lg w-full max-w-md p-6 sm:p-7 space-y-5 animate-enter">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-lg bg-amber-soft text-amber flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2
              id="session-timeout-title"
              className="font-display text-xl font-medium text-ink"
            >
              You will be signed out soon. Continue?
            </h2>
            <p
              id="session-timeout-desc"
              className="text-sm text-ink-muted leading-relaxed"
            >
              For your privacy, inactive sessions automatically sign out after
              30 minutes.
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted min-h-[44px] cursor-pointer"
          >
            Sign out
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover min-h-[44px] cursor-pointer"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
