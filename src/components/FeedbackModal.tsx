import { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { FeedbackCategory } from '../lib/types.ts';

interface FeedbackModalProps {
  open: boolean;
  reportId?: string;
  onClose: () => void;
  onSubmit: (category: FeedbackCategory, message: string, reportId?: string) => void;
}

const CATEGORIES: FeedbackCategory[] = [
  'Extraction error',
  'Unclear explanation',
  'Safety concern',
  'Other',
];

export function FeedbackModal({
  open,
  reportId,
  onClose,
  onSubmit,
}: FeedbackModalProps) {
  const [category, setCategory] = useState<FeedbackCategory>('Unclear explanation');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSubmitted(false);
    setError('');
    setMessage('');

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please enter a short description before submitting.');
      return;
    }
    onSubmit(category, message.trim(), reportId);
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface rounded-xl border border-hairline shadow-lg w-full max-w-lg p-6 sm:p-8 animate-enter">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="feedback-modal-title"
              className="font-display text-2xl font-medium text-ink"
            >
              Give feedback
            </h2>
            <p className="text-sm text-ink-muted mt-1">
              Feedback is saved locally on this device to demonstrate the review
              workflow.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback modal"
            className="p-2 -mr-2 -mt-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2
              className="w-10 h-10 text-sage mx-auto"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-medium text-ink">Feedback recorded locally</p>
              <p className="text-sm text-ink-muted">
                Thank you. Your note ({category}) has been saved in this
                browser.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <fieldset>
              <legend className="text-sm font-medium text-ink mb-2.5">
                Category
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <label
                      key={cat}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors min-h-[44px] ${
                        selected
                          ? 'border-teal bg-teal-soft text-teal font-medium'
                          : 'border-hairline bg-surface text-ink hover:bg-surface-muted'
                      }`}
                    >
                      <input
                        type="radio"
                        name="feedback-category"
                        value={cat}
                        checked={selected}
                        onChange={() => setCategory(cat)}
                        className="accent-teal"
                      />
                      <span>{cat}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="feedback-message"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Details
              </label>
              <textarea
                id="feedback-message"
                rows={4}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Describe what looked incorrect, confusing, or concerning..."
                className="w-full rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
              />
              {error && (
                <p className="mt-1.5 text-xs text-crimson" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors min-h-[44px] cursor-pointer"
              >
                Submit feedback
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
