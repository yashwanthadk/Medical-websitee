import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { itemRequiresConfirmation } from '../lib/safety.ts';
import type {
  AnalysisMode,
  ConfidenceLevel,
  ExtractedItem,
  PendingReviewSession,
} from '../lib/types.ts';
import { ProgressStepper } from './ProgressStepper.tsx';
import { ConfidenceBadge, NotFoundTag } from './StatusBadge.tsx';

interface ReviewScreenProps {
  session: PendingReviewSession;
  onUpdateItems: (items: ExtractedItem[]) => void;
  onConfirmAndExplain: () => Promise<void>;
  onBackToUpload: () => void;
  explaining: boolean;
  explainError: string;
  mode: AnalysisMode;
}

export function ReviewScreen({
  session,
  onUpdateItems,
  onConfirmAndExplain,
  onBackToUpload,
  explaining,
  explainError,
  mode,
}: ReviewScreenProps) {
  const [confirmAllChecked, setConfirmAllChecked] = useState(false);

  const items = session.items;
  const itemsNeedingCheck = items.filter(
    (item) => itemRequiresConfirmation(item) && !item.confirmed
  );
  const canProceed = items.length > 0 && itemsNeedingCheck.length === 0 && !explaining;

  const updateField = (
    id: string,
    field: keyof ExtractedItem,
    rawValue: string | number | boolean
  ) => {
    const updated = items.map((item) => {
      if (item.id !== id) return item;
      if (field === 'confirmed') {
        return { ...item, confirmed: Boolean(rawValue) };
      }
      if (field === 'page') {
        const n = Number(rawValue);
        return {
          ...item,
          page: Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1,
          confirmed: true,
        };
      }
      if (field === 'confidence') {
        return {
          ...item,
          confidence: rawValue as ConfidenceLevel,
          confirmed: true,
        };
      }
      const str = String(rawValue);
      return {
        ...item,
        [field]: str.trim().length === 0 ? null : str,
        confirmed: true,
      };
    });
    onUpdateItems(updated);
  };

  const addRow = () => {
    const next: ExtractedItem = {
      id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      test_name: null,
      value: null,
      unit: null,
      reference_range: null,
      page: 1,
      confidence: 'medium',
      confirmed: false,
    };
    onUpdateItems([...items, next]);
  };

  const removeRow = (id: string) => {
    onUpdateItems(items.filter((i) => i.id !== id));
  };

  const handleConfirmRemaining = () => {
    const nextChecked = !confirmAllChecked;
    setConfirmAllChecked(nextChecked);
    onUpdateItems(
      items.map((item) =>
        itemRequiresConfirmation(item) ? { ...item, confirmed: nextChecked } : item
      )
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <ProgressStepper current="review" />

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
              Review extracted values
            </h1>
            <p className="text-sm sm:text-base text-ink-muted max-w-2xl leading-relaxed">
              Check every line against your original blood report. Any missing
              value, unit, or reference range is shown as{' '}
              <strong className="text-ink font-medium">Not found</strong> and is
              never guessed. Low-confidence or missing rows must be edited or
              confirmed before continuing.
            </p>
          </div>
          <div className="text-xs text-ink-muted shrink-0">
            {session.fileMeta.fileName}
            <span aria-hidden="true"> · </span>
            {mode === 'mock' ? 'Mock mode sample' : 'Live extraction'}
          </div>
        </div>

        {/* Unreadable sections alert */}
        {session.extraction.unreadable_sections.length > 0 && (
          <div className="rounded-xl bg-amber-soft border border-amber/25 p-4 flex items-start gap-3">
            <AlertTriangle
              className="w-5 h-5 text-amber shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-ink">
                Unreadable sections flagged during extraction
              </p>
              <ul className="list-disc pl-5 text-ink-muted space-y-0.5">
                {session.extraction.unreadable_sections.map((section, idx) => (
                  <li key={idx}>{section}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Required confirmation banner */}
        {itemsNeedingCheck.length > 0 ? (
          <div className="rounded-xl bg-surface border border-amber/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-ink">
              <AlertTriangle
                className="w-4 h-4 text-amber shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold">
                  {itemsNeedingCheck.length}{' '}
                  {itemsNeedingCheck.length === 1 ? 'row needs' : 'rows need'}{' '}
                  your confirmation
                </strong>{' '}
                because a field is missing (“Not found”) or extraction
                confidence is low.
              </span>
            </div>
            <button
              type="button"
              onClick={handleConfirmRemaining}
              className="text-xs font-semibold text-teal underline underline-offset-4 hover:text-teal-hover self-start sm:self-center whitespace-nowrap cursor-pointer"
            >
              I checked these against my report — confirm all
            </button>
          </div>
        ) : (
          items.length > 0 && (
            <div className="rounded-xl bg-sage-soft border border-sage/20 p-3.5 flex items-center gap-2 text-sm text-sage">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                All flagged rows have been reviewed. Ready to generate
                plain-language explanations.
              </span>
            </div>
          )
        )}

        {/* Desktop Editable Table */}
        <div className="hidden lg:block bg-surface rounded-xl border border-hairline shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-hairline bg-surface-muted/60 text-xs font-semibold text-ink-muted">
                <th className="py-3 px-4">Test name</th>
                <th className="py-3 px-3 w-28">Value</th>
                <th className="py-3 px-3 w-28">Unit</th>
                <th className="py-3 px-3 w-36">Reference range</th>
                <th className="py-3 px-3 w-20">Page</th>
                <th className="py-3 px-3 w-28">Confidence</th>
                <th className="py-3 px-3 w-36">Check</th>
                <th className="py-3 px-3 w-12">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-sm">
              {items.map((item) => {
                const flagged = itemRequiresConfirmation(item);
                const needsConfirm = flagged && !item.confirmed;
                return (
                  <tr
                    key={item.id}
                    className={
                      needsConfirm
                        ? 'bg-amber-soft/50'
                        : 'hover:bg-canvas/60 transition-colors'
                    }
                  >
                    <td className="py-3 px-4 align-top">
                      <input
                        type="text"
                        aria-label="Test name"
                        value={item.test_name ?? ''}
                        placeholder="Not found"
                        onChange={(e) =>
                          updateField(item.id, 'test_name', e.target.value)
                        }
                        className={`w-full rounded-md border px-2.5 py-1.5 text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-teal/25 ${
                          !item.test_name
                            ? 'border-amber/60 placeholder:text-amber'
                            : 'border-hairline focus:border-teal'
                        }`}
                      />
                      {!item.test_name && (
                        <div className="mt-1">
                          <NotFoundTag />
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">
                      <input
                        type="text"
                        aria-label="Value"
                        value={item.value ?? ''}
                        placeholder="Not found"
                        onChange={(e) =>
                          updateField(item.id, 'value', e.target.value)
                        }
                        className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono tabular-nums bg-surface focus:outline-none focus:ring-2 focus:ring-teal/25 ${
                          !item.value
                            ? 'border-amber/60 placeholder:text-amber'
                            : 'border-hairline focus:border-teal'
                        }`}
                      />
                      {!item.value && (
                        <div className="mt-1">
                          <NotFoundTag />
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">
                      <input
                        type="text"
                        aria-label="Unit"
                        value={item.unit ?? ''}
                        placeholder="Not found"
                        onChange={(e) =>
                          updateField(item.id, 'unit', e.target.value)
                        }
                        className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono bg-surface focus:outline-none focus:ring-2 focus:ring-teal/25 ${
                          !item.unit
                            ? 'border-amber/60 placeholder:text-amber'
                            : 'border-hairline focus:border-teal'
                        }`}
                      />
                      {!item.unit && (
                        <div className="mt-1">
                          <NotFoundTag />
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">
                      <input
                        type="text"
                        aria-label="Reference range"
                        value={item.reference_range ?? ''}
                        placeholder="Not found"
                        onChange={(e) =>
                          updateField(
                            item.id,
                            'reference_range',
                            e.target.value
                          )
                        }
                        className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono tabular-nums bg-surface focus:outline-none focus:ring-2 focus:ring-teal/25 ${
                          !item.reference_range
                            ? 'border-amber/60 placeholder:text-amber'
                            : 'border-hairline focus:border-teal'
                        }`}
                      />
                      {!item.reference_range && (
                        <div className="mt-1">
                          <NotFoundTag />
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">
                      <input
                        type="number"
                        min={1}
                        aria-label="Source page"
                        value={item.page}
                        onChange={(e) =>
                          updateField(item.id, 'page', e.target.value)
                        }
                        className="w-full rounded-md border border-hairline px-2 py-1.5 text-sm font-mono tabular-nums bg-surface focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/25"
                      />
                    </td>

                    <td className="py-3 px-3 align-top pt-4">
                      <ConfidenceBadge level={item.confidence} />
                    </td>

                    <td className="py-3 px-3 align-top pt-3.5">
                      {flagged ? (
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(item.confirmed)}
                            onChange={(e) =>
                              updateField(
                                item.id,
                                'confirmed',
                                e.target.checked
                              )
                            }
                            className="w-4 h-4 accent-teal cursor-pointer"
                          />
                          <span>
                            {item.confirmed ? 'Confirmed' : 'Confirm row'}
                          </span>
                        </label>
                      ) : (
                        <span className="text-xs text-ink-muted">Verified</span>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top pt-3">
                      <button
                        type="button"
                        onClick={() => removeRow(item.id)}
                        aria-label={`Remove ${item.test_name || 'row'}`}
                        className="p-1.5 rounded-md text-ink-muted hover:text-crimson hover:bg-crimson-soft transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile / Tablet Stacked Cards */}
        <div className="lg:hidden space-y-4">
          {items.map((item) => {
            const flagged = itemRequiresConfirmation(item);
            const needsConfirm = flagged && !item.confirmed;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 space-y-4 shadow-sm ${
                  needsConfirm
                    ? 'bg-amber-soft/50 border-amber/40'
                    : 'bg-surface border-hairline'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ConfidenceBadge level={item.confidence} />
                    <span className="text-xs font-mono text-ink-muted tabular-nums">
                      Page {item.page}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRow(item.id)}
                    aria-label={`Remove ${item.test_name || 'row'}`}
                    className="p-2 -mr-2 rounded-md text-ink-muted hover:text-crimson min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-ink-muted">
                        Test name
                      </label>
                      {!item.test_name && <NotFoundTag />}
                    </div>
                    <input
                      type="text"
                      value={item.test_name ?? ''}
                      placeholder="Not found"
                      onChange={(e) =>
                        updateField(item.id, 'test_name', e.target.value)
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-sm bg-surface min-h-[44px] ${
                        !item.test_name
                          ? 'border-amber/60 placeholder:text-amber'
                          : 'border-hairline'
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-ink-muted">
                          Value
                        </label>
                        {!item.value && <NotFoundTag />}
                      </div>
                      <input
                        type="text"
                        value={item.value ?? ''}
                        placeholder="Not found"
                        onChange={(e) =>
                          updateField(item.id, 'value', e.target.value)
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-sm font-mono tabular-nums bg-surface min-h-[44px] ${
                          !item.value
                            ? 'border-amber/60 placeholder:text-amber'
                            : 'border-hairline'
                        }`}
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-ink-muted">
                          Unit
                        </label>
                        {!item.unit && <NotFoundTag />}
                      </div>
                      <input
                        type="text"
                        value={item.unit ?? ''}
                        placeholder="Not found"
                        onChange={(e) =>
                          updateField(item.id, 'unit', e.target.value)
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-sm font-mono bg-surface min-h-[44px] ${
                          !item.unit
                            ? 'border-amber/60 placeholder:text-amber'
                            : 'border-hairline'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-ink-muted">
                          Reference range
                        </label>
                        {!item.reference_range && <NotFoundTag />}
                      </div>
                      <input
                        type="text"
                        value={item.reference_range ?? ''}
                        placeholder="Not found"
                        onChange={(e) =>
                          updateField(
                            item.id,
                            'reference_range',
                            e.target.value
                          )
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-sm font-mono tabular-nums bg-surface min-h-[44px] ${
                          !item.reference_range
                            ? 'border-amber/60 placeholder:text-amber'
                            : 'border-hairline'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink-muted mb-1">
                        Page
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={item.page}
                        onChange={(e) =>
                          updateField(item.id, 'page', e.target.value)
                        }
                        className="w-full rounded-lg border border-hairline px-3 py-2 text-sm font-mono tabular-nums bg-surface min-h-[44px]"
                      />
                    </div>
                  </div>
                </div>

                {flagged && (
                  <label className="flex items-center gap-2.5 pt-2 border-t border-hairline/70 text-sm font-medium text-ink min-h-[44px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(item.confirmed)}
                      onChange={(e) =>
                        updateField(item.id, 'confirmed', e.target.checked)
                      }
                      className="w-5 h-5 accent-teal cursor-pointer"
                    />
                    <span>
                      {item.confirmed
                        ? 'Row confirmed'
                        : 'Confirm this row matches my report'}
                    </span>
                  </label>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-hairline bg-surface text-sm font-medium text-ink hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add missing row</span>
          </button>
        </div>

        {explainError && (
          <div
            role="alert"
            className="rounded-xl bg-crimson-soft border border-crimson/25 p-4 text-sm text-crimson"
          >
            {explainError}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-hairline">
          <button
            type="button"
            onClick={onBackToUpload}
            className="px-5 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
          >
            Upload a different file
          </button>

          <button
            type="button"
            disabled={!canProceed}
            onClick={() => void onConfirmAndExplain()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-teal text-white text-sm sm:text-base font-medium hover:bg-teal-hover transition-colors disabled:opacity-45 disabled:cursor-not-allowed min-h-[48px] cursor-pointer"
          >
            {explaining ? (
              <>
                <Loader2
                  className="w-4 h-4 animate-spin shrink-0"
                  aria-hidden="true"
                />
                <span>Generating plain-language guide...</span>
              </>
            ) : (
              <>
                <span>Confirm and explain</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
