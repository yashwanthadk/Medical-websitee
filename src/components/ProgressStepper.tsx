import { Check } from 'lucide-react';

export type BloodStep = 'consent' | 'upload' | 'review' | 'result';

const STEPS: { id: BloodStep; label: string }[] = [
  { id: 'consent', label: 'Consent' },
  { id: 'upload', label: 'Upload' },
  { id: 'review', label: 'Review' },
  { id: 'result', label: 'Result' },
];

export function ProgressStepper({ current }: { current: BloodStep }) {
  const activeIndex = STEPS.findIndex((s) => s.id === current);

  return (
    <nav
      aria-label="Blood report progress"
      className="no-print mb-8 border-b border-hairline pb-5"
    >
      <ol className="flex items-center justify-between gap-2 sm:gap-4 max-w-2xl">
        {STEPS.map((step, index) => {
          const isCompleted = index < activeIndex;
          const isActive = index === activeIndex;
          return (
            <li
              key={step.id}
              className="flex items-center gap-2 sm:gap-3 flex-1 last:flex-none"
              aria-current={isActive ? 'step' : undefined}
            >
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono tabular-nums transition-colors ${
                    isCompleted
                      ? 'bg-teal text-white'
                      : isActive
                        ? 'bg-teal text-white font-medium'
                        : 'bg-surface-muted text-ink-muted border border-hairline'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={`text-xs sm:text-sm whitespace-nowrap ${
                    isActive
                      ? 'text-ink font-semibold'
                      : isCompleted
                        ? 'text-ink font-medium'
                        : 'text-ink-muted'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {index < STEPS.length - 1 && (
                <div
                  className={`hidden sm:block h-px flex-1 ${
                    isCompleted ? 'bg-teal' : 'bg-hairline'
                  }`}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
