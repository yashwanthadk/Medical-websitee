import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  FIXED_SAFETY_COPY,
  maskIdentifier,
  maskPatientName,
  measurementRequiresConfirmation,
} from '../lib/safety.ts';
import type {
  PendingDocumentReviewSession,
  PrintedMeasurement,
  ReportTextSection,
} from '../lib/types.ts';
import { ProgressStepper } from './ProgressStepper.tsx';
import {
  ConfidenceBadge,
  NotEnabledBadge,
  NotFoundTag,
} from './StatusBadge.tsx';

interface DocumentReviewScreenProps {
  session: PendingDocumentReviewSession;
  onUpdateMeasurements: (items: PrintedMeasurement[]) => void;
  onUpdateSections: (sections: ReportTextSection[]) => void;
  onConfirmAndExplain: () => Promise<void>;
  onBackToUpload: () => void;
  explaining: boolean;
  explainError: string;
}

export function DocumentReviewScreen({
  session,
  onUpdateMeasurements,
  onUpdateSections,
  onConfirmAndExplain,
  onBackToUpload,
  explaining,
  explainError,
}: DocumentReviewScreenProps) {
  const [confirmAllChecked, setConfirmAllChecked] = useState(false);

  const label = session.modality === 'xray' ? 'X-ray' : 'ECG';
  const measurements = session.measurements;
  const sections = session.sections;
  const unconfirmedCount = measurements.filter(
    (m) => measurementRequiresConfirmation(m) && !m.confirmed
  ).length;
  const hasWrittenText = sections.some((s) => Boolean(s.text?.trim()));
  const canContinue = unconfirmedCount === 0 && !explaining;

  const updateMeasurement = (
    id: string,
    field: keyof PrintedMeasurement,
    rawValue: string | boolean
  ) => {
    onUpdateMeasurements(
      measurements.map((item) => {
        if (item.id !== id) return item;
        if (field === 'confirmed') {
          return { ...item, confirmed: Boolean(rawValue) };
        }
        const str = String(rawValue);
        return {
          ...item,
          [field]: str.trim().length === 0 ? null : str,
          confirmed: true,
        };
      })
    );
  };

  const addMeasurement = () => {
    onUpdateMeasurements([
      ...measurements,
      {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: null,
        value: null,
        unit: null,
        reference_range: null,
        confidence: 'medium',
        confirmed: false,
      },
    ]);
  };

  const removeMeasurement = (id: string) => {
    onUpdateMeasurements(measurements.filter((m) => m.id !== id));
  };

  const updateSection = (
    id: string,
    field: 'heading' | 'text',
    value: string
  ) => {
    onUpdateSections(
      sections.map((sec) =>
        sec.id === id
          ? {
              ...sec,
              [field]: value.trim().length === 0 ? null : value,
              confirmed: true,
            }
          : sec
      )
    );
  };

  const addSection = () => {
    onUpdateSections([
      ...sections,
      {
        id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        heading: 'Written note',
        text: '',
        confirmed: true,
      },
    ]);
  };

  const removeSection = (id: string) => {
    onUpdateSections(sections.filter((s) => s.id !== id));
  };

  const handleConfirmAll = () => {
    const next = !confirmAllChecked;
    setConfirmAllChecked(next);
    onUpdateMeasurements(
      measurements.map((m) =>
        measurementRequiresConfirmation(m) ? { ...m, confirmed: next } : m
      )
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <ProgressStepper current="review" />

      <div className="space-y-7">
        <div className="space-y-3">
          <NotEnabledBadge compact />
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1.5">
              <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
                Review printed {label} text
              </h1>
              <p className="text-sm sm:text-base text-ink-muted max-w-2xl leading-relaxed">
                Check the printed measurements and written report text extracted
                from your document. Blurry or missing fields must be edited or
                confirmed before generating plain-language notes.
              </p>
            </div>
            <div className="text-xs text-ink-muted shrink-0">
              {session.fileMeta.fileName}
              <span aria-hidden="true"> · </span>
              {session.mode === 'mock' ? 'Mock mode sample' : 'Live text read'}
            </div>
          </div>
        </div>

        {/* Banner */}
        <div className="rounded-xl bg-teal-soft/75 border border-teal/20 px-4 py-3.5 text-sm font-medium text-ink">
          {FIXED_SAFETY_COPY.imagingBanner}
        </div>

        {/* Document details summary */}
        <section className="bg-surface rounded-xl border border-hairline shadow-sm p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink mb-3">
            Detected document details (identifiers masked)
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink-muted mb-0.5">Document type</dt>
              <dd className="font-medium text-ink">
                {session.extraction.doc_type || 'Not found'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-0.5">Report date</dt>
              <dd className="font-mono tabular-nums text-ink">
                {session.extraction.report_date || 'Not found'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-0.5">Facility</dt>
              <dd className="text-ink">
                {session.extraction.facility || 'Not found'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-0.5">Device / machine</dt>
              <dd className="text-ink">
                {session.extraction.device_name || 'Not printed'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-0.5">Patient / ID</dt>
              <dd className="font-mono text-xs text-ink">
                {maskPatientName(session.extraction.patient_name)}
                {session.extraction.patient_id
                  ? ` · ${maskIdentifier(session.extraction.patient_id)}`
                  : ''}
              </dd>
            </div>
          </dl>
        </section>

        {/* Unreadable sections */}
        {session.extraction.unreadable_sections.length > 0 && (
          <div className="rounded-xl bg-amber-soft border border-amber/25 p-4 flex items-start gap-3">
            <AlertTriangle
              className="w-5 h-5 text-amber shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-ink">
                Unclear or cropped print areas flagged
              </p>
              <ul className="list-disc pl-5 text-ink-muted space-y-0.5">
                {session.extraction.unreadable_sections.map((section, idx) => (
                  <li key={idx}>{section}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Confirmation status bar */}
        {unconfirmedCount > 0 ? (
          <div className="rounded-xl bg-surface border border-amber/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-ink">
              <AlertTriangle
                className="w-4 h-4 text-amber shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold">
                  {unconfirmedCount}{' '}
                  {unconfirmedCount === 1
                    ? 'measurement needs'
                    : 'measurements need'}{' '}
                  confirmation
                </strong>{' '}
                due to low confidence or missing printed fields.
              </span>
            </div>
            <button
              type="button"
              onClick={handleConfirmAll}
              className="text-xs font-semibold text-teal underline underline-offset-4 hover:text-teal-hover self-start sm:self-center whitespace-nowrap cursor-pointer"
            >
              Confirm all flagged rows
            </button>
          </div>
        ) : (
          <div className="rounded-xl bg-sage-soft border border-sage/20 p-3.5 flex items-center gap-2 text-sm text-sage">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Printed measurements are confirmed. Review the written report text
              below, then continue.
            </span>
          </div>
        )}

        {/* Printed measurements section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-medium text-ink">
              Printed measurements
            </h2>
            <button
              type="button"
              onClick={addMeasurement}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:bg-surface-muted min-h-[40px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add row</span>
            </button>
          </div>

          {measurements.length === 0 ? (
            <div className="bg-surface rounded-xl border border-hairline p-6 text-sm text-ink-muted">
              No printed measurements were found on this document.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden lg:block bg-surface rounded-xl border border-hairline shadow-sm overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-hairline bg-surface-muted/60 text-xs font-semibold text-ink-muted">
                      <th className="py-3 px-4">Measurement</th>
                      <th className="py-3 px-3 w-28">Value</th>
                      <th className="py-3 px-3 w-28">Unit</th>
                      <th className="py-3 px-3 w-40">Printed range</th>
                      <th className="py-3 px-3 w-28">Confidence</th>
                      <th className="py-3 px-3 w-36">Check</th>
                      <th className="py-3 px-3 w-12">
                        <span className="sr-only">Remove</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline text-sm">
                    {measurements.map((item) => {
                      const flagged = measurementRequiresConfirmation(item);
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
                              aria-label="Measurement name"
                              value={item.name ?? ''}
                              placeholder="Not found"
                              onChange={(e) =>
                                updateMeasurement(
                                  item.id,
                                  'name',
                                  e.target.value
                                )
                              }
                              className="w-full rounded-md border border-hairline px-2.5 py-1.5 text-sm bg-surface focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/25"
                            />
                            {!item.name && (
                              <div className="mt-1">
                                <NotFoundTag />
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 align-top">
                            <input
                              type="text"
                              aria-label="Printed value"
                              value={item.value ?? ''}
                              placeholder="Not found"
                              onChange={(e) =>
                                updateMeasurement(
                                  item.id,
                                  'value',
                                  e.target.value
                                )
                              }
                              className="w-full rounded-md border border-hairline px-2.5 py-1.5 text-sm font-mono tabular-nums bg-surface focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/25"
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
                              aria-label="Printed unit"
                              value={item.unit ?? ''}
                              placeholder="Not found"
                              onChange={(e) =>
                                updateMeasurement(
                                  item.id,
                                  'unit',
                                  e.target.value
                                )
                              }
                              className="w-full rounded-md border border-hairline px-2.5 py-1.5 text-sm font-mono bg-surface focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/25"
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
                              aria-label="Printed reference range"
                              value={item.reference_range ?? ''}
                              placeholder="Not printed"
                              onChange={(e) =>
                                updateMeasurement(
                                  item.id,
                                  'reference_range',
                                  e.target.value
                                )
                              }
                              className="w-full rounded-md border border-hairline px-2.5 py-1.5 text-sm font-mono tabular-nums bg-surface focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/25"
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
                                    updateMeasurement(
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
                              <span className="text-xs text-ink-muted">
                                Verified
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 align-top pt-3">
                            <button
                              type="button"
                              onClick={() => removeMeasurement(item.id)}
                              aria-label={`Remove ${item.name || 'row'}`}
                              className="p-1.5 rounded-md text-ink-muted hover:text-crimson hover:bg-crimson-soft cursor-pointer"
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

              {/* Mobile stacked cards */}
              <div className="lg:hidden space-y-3">
                {measurements.map((item) => {
                  const flagged = measurementRequiresConfirmation(item);
                  const needsConfirm = flagged && !item.confirmed;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 space-y-3 shadow-sm ${
                        needsConfirm
                          ? 'bg-amber-soft/50 border-amber/40'
                          : 'bg-surface border-hairline'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <ConfidenceBadge level={item.confidence} />
                        <button
                          type="button"
                          onClick={() => removeMeasurement(item.id)}
                          aria-label={`Remove ${item.name || 'row'}`}
                          className="p-2 -mr-2 text-ink-muted hover:text-crimson min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                      <input
                        type="text"
                        aria-label="Measurement name"
                        value={item.name ?? ''}
                        placeholder="Measurement name (Not found)"
                        onChange={(e) =>
                          updateMeasurement(item.id, 'name', e.target.value)
                        }
                        className="w-full rounded-lg border border-hairline px-3 py-2 text-sm bg-surface min-h-[44px]"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          aria-label="Printed value"
                          value={item.value ?? ''}
                          placeholder="Value"
                          onChange={(e) =>
                            updateMeasurement(item.id, 'value', e.target.value)
                          }
                          className="w-full rounded-lg border border-hairline px-3 py-2 text-sm font-mono tabular-nums bg-surface min-h-[44px]"
                        />
                        <input
                          type="text"
                          aria-label="Printed unit"
                          value={item.unit ?? ''}
                          placeholder="Unit"
                          onChange={(e) =>
                            updateMeasurement(item.id, 'unit', e.target.value)
                          }
                          className="w-full rounded-lg border border-hairline px-3 py-2 text-sm font-mono bg-surface min-h-[44px]"
                        />
                      </div>
                      <input
                        type="text"
                        aria-label="Printed reference range"
                        value={item.reference_range ?? ''}
                        placeholder="Printed reference range (optional)"
                        onChange={(e) =>
                          updateMeasurement(
                            item.id,
                            'reference_range',
                            e.target.value
                          )
                        }
                        className="w-full rounded-lg border border-hairline px-3 py-2 text-sm font-mono tabular-nums bg-surface min-h-[44px]"
                      />
                      {flagged && (
                        <label className="flex items-center gap-2.5 pt-2 border-t border-hairline/70 text-sm font-medium text-ink min-h-[44px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(item.confirmed)}
                            onChange={(e) =>
                              updateMeasurement(
                                item.id,
                                'confirmed',
                                e.target.checked
                              )
                            }
                            className="w-5 h-5 accent-teal cursor-pointer"
                          />
                          <span>
                            {item.confirmed
                              ? 'Confirmed'
                              : 'Confirm this printed measurement'}
                          </span>
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Written report text sections */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-medium text-ink">
              Written report text
            </h2>
            <button
              type="button"
              onClick={addSection}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:bg-surface-muted min-h-[40px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add section</span>
            </button>
          </div>

          {!hasWrittenText && (
            <div className="rounded-xl bg-surface-muted border border-hairline p-5 text-sm text-ink-muted leading-relaxed">
              {FIXED_SAFETY_COPY.noWrittenTextFallback}
            </div>
          )}

          {sections.length > 0 && (
            <div className="space-y-4">
              {sections.map((sec) => (
                <div
                  key={sec.id}
                  className="bg-surface rounded-xl border border-hairline shadow-sm p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <input
                      type="text"
                      aria-label="Section heading"
                      value={sec.heading ?? ''}
                      placeholder="Section heading (e.g., Findings, Impression)"
                      onChange={(e) =>
                        updateSection(sec.id, 'heading', e.target.value)
                      }
                      className="flex-1 rounded-md border border-hairline px-3 py-2 text-sm font-semibold text-ink bg-surface focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/25"
                    />
                    <button
                      type="button"
                      onClick={() => removeSection(sec.id)}
                      aria-label={`Remove ${sec.heading || 'section'}`}
                      className="p-2 rounded-md text-ink-muted hover:text-crimson hover:bg-crimson-soft cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    aria-label="Printed section text"
                    value={sec.text ?? ''}
                    placeholder="Printed text from this section..."
                    onChange={(e) =>
                      updateSection(sec.id, 'text', e.target.value)
                    }
                    className="w-full rounded-md border border-hairline px-3 py-2.5 text-sm text-ink bg-surface leading-relaxed focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/25"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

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
            disabled={!canContinue}
            onClick={() => void onConfirmAndExplain()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-teal text-white text-sm sm:text-base font-medium hover:bg-teal-hover transition-colors disabled:opacity-45 disabled:cursor-not-allowed min-h-[48px] cursor-pointer"
          >
            {explaining ? (
              <>
                <Loader2
                  className="w-4 h-4 animate-spin shrink-0"
                  aria-hidden="true"
                />
                <span>Explaining printed text...</span>
              </>
            ) : (
              <>
                <span>Confirm and explain printed text</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
