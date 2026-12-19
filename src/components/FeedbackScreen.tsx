import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { FeedbackCategory } from '../lib/types.ts';

interface FeedbackScreenProps {
  onSubmit: (category: FeedbackCategory, message: string) => void;
  onBackHome: () => void;
}

const CATEGORIES: FeedbackCategory[] = [
  'Extraction error',
  'Unclear explanation',
  'Safety concern',
  'Other',
];

export function FeedbackScreen({ onSubmit, onBackHome }: FeedbackScreenProps) {
  const [category, setCategory] = useState<FeedbackCategory>('Unclear explanation');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please enter a short description before submitting.');
      return;
    }
    onSubmit(category, message.trim());
    setSubmitted(true);
    setMessage('');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <div className="bg-surface rounded-xl border border-hairline shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-medium text-ink">
            Give feedback
          </h1>
          <p className="text-sm text-ink-muted">
            Feedback is saved privately inside your local account on this
            device.
          </p>
        </div>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2
              className="w-10 h-10 text-sage mx-auto"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-medium text-ink">Feedback saved</p>
              <p className="text-sm text-ink-muted">
                Thank you. Your feedback ({category}) has been recorded locally
                for your account.
              </p>
            </div>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted min-h-[44px] cursor-pointer"
              >
                Send another note
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover min-h-[44px] cursor-pointer"
              >
                Back to home
              </button>
            </div>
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
                        name="feedback-page-category"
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
                htmlFor="feedback-page-message"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Details
              </label>
              <textarea
                id="feedback-page-message"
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
                onClick={onBackHome}
                className="px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted min-h-[44px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover min-h-[44px] cursor-pointer"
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
