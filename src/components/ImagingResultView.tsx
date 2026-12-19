import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  Info,
  MessageSquare,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  buildImagingReportTextExport,
  evaluateAgainstReportRange,
  FIXED_SAFETY_COPY,
  formatFileSize,
  maskIdentifier,
  maskPatientName,
} from '../lib/safety.ts';
import type { ImagingReportRecord } from '../lib/types.ts';
import { ProgressStepper } from './ProgressStepper.tsx';
import { triggerTextDownload } from './ResultScreen.tsx';
import {
  ConfidenceBadge,
  NotEnabledBadge,
  NotFoundTag,
  RangeStatusBadge,
} from './StatusBadge.tsx';

interface ImagingResultViewProps {
  report: ImagingReportRecord;
  onDelete: (id: string) => void;
  onOpenFeedback: (reportId: string) => void;
  onBackToHistory: () => void;
}

export function ImagingResultView({
  report,
  onDelete,
  onOpenFeedback,
  onBackToHistory,
}: ImagingResultViewProps) {
  const [revealIdentifiers, setRevealIdentifiers] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const label = report.modality === 'xray' ? 'X-ray' : 'ECG';
  const measurements = report.printed_measurements ?? [];
  const writtenSections = (report.report_text_sections ?? []).filter((s) =>
    Boolean(s.text?.trim())
  );
  const hasWrittenText = writtenSections.length > 0;
  const hasPatientInfo = Boolean(
    report.documentMeta?.patient_name?.trim() ||
      report.documentMeta?.patient_id?.trim()
  );

  const handleExport = () => {
    const content = buildImagingReportTextExport(report);
    const dateSlug =
      report.documentMeta?.report_date || report.metadata.date || 'summary';
    triggerTextDownload(`${report.modality}-printed-text-${dateSlug}.txt`, content);
  };

  return (
    <div className="print-container max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-enter">
      <ProgressStepper current="result" />

      <div className="space-y-8">
        {/* Heading + Badge */}
        <div className="space-y-3">
          <NotEnabledBadge />
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
              {label} printed report summary
            </h1>
            <div className="no-print text-xs text-ink-muted">
              {report.mode === 'mock'
                ? 'Mock mode sample data'
                : 'Live printed-text extraction'}
            </div>
          </div>
        </div>

        {/* 1. Banner */}
        <section
          role="note"
          className="print-card rounded-xl bg-teal-soft/80 border border-teal/20 p-5 sm:p-6 flex items-start gap-3"
        >
          <Info
            className="w-5 h-5 text-teal shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-base sm:text-lg font-medium text-ink leading-relaxed">
            {FIXED_SAFETY_COPY.imagingBanner}
          </p>
        </section>

        {/* 2. Document details (masked identifiers) */}
        <section
          aria-labelledby="imaging-doc-details"
          className="print-card bg-surface rounded-xl border border-hairline shadow-sm p-6"
        >
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2
              id="imaging-doc-details"
              className="text-sm font-semibold text-ink"
            >
              Document details
            </h2>
            {hasPatientInfo && (
              <button
                type="button"
                onClick={() => setRevealIdentifiers((v) => !v)}
                className="no-print inline-flex items-center gap-1.5 text-xs font-medium text-teal hover:text-teal-hover underline underline-offset-4 cursor-pointer"
              >
                {revealIdentifiers ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mask identifiers</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reveal identifiers</span>
                  </>
                )}
              </button>
            )}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
            <div>
              <dt className="text-xs text-ink-muted mb-1">Document type</dt>
              <dd className="font-medium text-ink">
                {report.documentMeta?.doc_type || `${label} Document`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-1">Report date</dt>
              <dd className="font-medium text-ink font-mono tabular-nums">
                {report.documentMeta?.report_date ||
                  report.metadata.date ||
                  'Not found'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-1">Facility name</dt>
              <dd className="font-medium text-ink">
                {report.documentMeta?.facility ||
                  report.metadata.facilityName ||
                  'Not found'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-1">Device / machine</dt>
              <dd className="font-medium text-ink">
                {report.documentMeta?.device_name ||
                  report.metadata.deviceName ||
                  'Not printed'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-1">Patient name</dt>
              <dd className="font-mono text-ink">
                {revealIdentifiers
                  ? report.documentMeta?.patient_name || 'Not listed'
                  : maskPatientName(report.documentMeta?.patient_name)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted mb-1">Patient ID</dt>
              <dd className="font-mono text-ink">
                {revealIdentifiers
                  ? report.documentMeta?.patient_id || 'Not listed'
                  : maskIdentifier(report.documentMeta?.patient_id)}
              </dd>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 pt-3 border-t border-hairline text-xs text-ink-muted">
              File: <span className="font-mono">{report.fileMeta.fileName}</span>{' '}
              · <span className="font-mono tabular-nums">{formatFileSize(report.fileMeta.sizeBytes)}</span>
            </div>
          </dl>
        </section>

        {/* 3. Printed measurements table */}
        <section
          aria-labelledby="printed-measurements-heading"
          className="space-y-4"
        >
          <h2
            id="printed-measurements-heading"
            className="font-display text-2xl font-medium text-ink"
          >
            Printed measurements
          </h2>

          {measurements.length === 0 ? (
            <div className="print-card bg-surface rounded-xl border border-hairline p-6 text-sm text-ink-muted">
              No printed measurements were listed on this document.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="print-card hidden md:block bg-surface rounded-xl border border-hairline shadow-sm overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-hairline bg-surface-muted/60 text-xs font-semibold text-ink-muted">
                      <th className="py-3.5 px-5">Measurement</th>
                      <th className="py-3.5 px-4">Value</th>
                      <th className="py-3.5 px-4">Unit</th>
                      <th className="py-3.5 px-4">Printed reference range</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-5">Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline text-sm">
                    {measurements.map((item) => {
                      const status = evaluateAgainstReportRange(
                        item.value,
                        item.reference_range
                      );
                      return (
                        <tr key={item.id}>
                          <td className="py-3.5 px-5 font-medium text-ink">
                            {item.name || <NotFoundTag />}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-ink">
                            {item.value || <NotFoundTag />}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-ink-muted">
                            {item.unit || <NotFoundTag />}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-ink-muted">
                            {item.reference_range || 'Not printed'}
                          </td>
                          <td className="py-3.5 px-4">
                            <RangeStatusBadge
                              status={status}
                              variant="printed"
                            />
                          </td>
                          <td className="py-3.5 px-5">
                            <ConfidenceBadge level={item.confidence} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked cards */}
              <div className="md:hidden space-y-3">
                {measurements.map((item) => {
                  const status = evaluateAgainstReportRange(
                    item.value,
                    item.reference_range
                  );
                  return (
                    <div
                      key={item.id}
                      className="print-card bg-surface rounded-xl border border-hairline shadow-sm p-4 space-y-3"
                    >
                      <div className="font-semibold text-ink text-base">
                        {item.name || <NotFoundTag />}
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-ink-muted">Value</p>
                          <p className="font-mono tabular-nums text-ink mt-0.5">
                            {item.value || <NotFoundTag />}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-ink-muted">Unit</p>
                          <p className="font-mono text-ink-muted mt-0.5">
                            {item.unit || <NotFoundTag />}
                          </p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-xs text-ink-muted">
                            Printed reference range
                          </p>
                          <p className="font-mono tabular-nums text-ink-muted mt-0.5">
                            {item.reference_range || 'Not printed'}
                          </p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
                        <RangeStatusBadge status={status} variant="printed" />
                        <ConfidenceBadge level={item.confidence} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* 4. Plain-language explanation of measurements and written report text */}
        <section
          aria-labelledby="imaging-explanations-heading"
          className="space-y-5"
        >
          <h2
            id="imaging-explanations-heading"
            className="font-display text-2xl font-medium text-ink"
          >
            Plain-language explanation
          </h2>

          {/* Measurement explanations */}
          {measurements.length > 0 &&
            report.explanation?.measurement_explanations &&
            report.explanation.measurement_explanations.length > 0 && (
              <div className="divide-y divide-hairline bg-surface rounded-xl border border-hairline shadow-sm">
                {measurements.map((item, idx) => {
                  const exp = report.explanation?.measurement_explanations[idx];
                  if (!exp) return null;
                  const status = evaluateAgainstReportRange(
                    item.value,
                    item.reference_range
                  );
                  return (
                    <article
                      key={item.id}
                      className="print-card p-5 sm:p-6 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-ink">
                          {item.name || exp.name}
                        </h3>
                        <RangeStatusBadge status={status} variant="printed" />
                      </div>
                      <p className="text-sm text-ink-muted leading-relaxed">
                        <strong className="font-medium text-ink">
                          What it measures:{' '}
                        </strong>
                        {exp.plain_meaning}
                      </p>
                      <p className="text-sm text-ink-muted leading-relaxed">
                        <strong className="font-medium text-ink">
                          Compared to printed range:{' '}
                        </strong>
                        {exp.status_vs_printed_range}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {exp.context_note}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}

          {/* Written report text explanations OR exact fallback message */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-ink">
              Written report text
            </h3>

            {!hasWrittenText ? (
              <div
                role="note"
                className="print-card rounded-xl bg-amber-soft/75 border border-amber/30 p-5 sm:p-6 flex items-start gap-3"
              >
                <AlertTriangle
                  className="w-5 h-5 text-amber shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-sm sm:text-base font-medium text-ink leading-relaxed">
                  {FIXED_SAFETY_COPY.noWrittenTextFallback}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-hairline bg-surface rounded-xl border border-hairline shadow-sm">
                {writtenSections.map((sec, idx) => {
                  const exp = report.explanation?.section_explanations[idx];
                  return (
                    <article
                      key={sec.id}
                      className="print-card p-5 sm:p-6 space-y-3"
                    >
                      <h4 className="text-base font-semibold text-ink">
                        {sec.heading || 'Report text'}
                      </h4>
                      <div className="rounded-lg bg-canvas border border-hairline p-4 text-sm text-ink leading-relaxed">
                        <p className="text-xs font-medium text-ink-muted mb-1">
                          Printed wording on document
                        </p>
                        <p>{sec.text}</p>
                      </div>
                      {exp && (
                        <p className="text-sm text-ink-muted leading-relaxed">
                          <strong className="font-medium text-ink">
                            In simpler words:{' '}
                          </strong>
                          {exp.plain_summary}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 5. Questions to ask your doctor */}
        {report.explanation?.questions_for_doctor &&
          report.explanation.questions_for_doctor.length > 0 && (
            <section
              aria-labelledby="imaging-questions-heading"
              className="print-card bg-surface rounded-xl border border-hairline shadow-sm p-6 space-y-4"
            >
              <h2
                id="imaging-questions-heading"
                className="font-display text-2xl font-medium text-ink"
              >
                Questions to ask your doctor
              </h2>
              <p className="text-sm text-ink-muted">
                Based only on the printed text confirmed from your document.
              </p>
              <ol className="space-y-3 list-decimal pl-5 text-sm sm:text-base text-ink leading-relaxed max-w-3xl">
                {report.explanation.questions_for_doctor.map((q, idx) => (
                  <li key={idx} className="pl-1">
                    {q}
                  </li>
                ))}
              </ol>
            </section>
          )}

        {/* 6. Emergency warning (exact same wording as blood report result screen) */}
        <section
          role="alert"
          aria-labelledby="imaging-emergency-heading"
          className="print-card rounded-xl bg-crimson-soft border border-crimson/30 p-5 sm:p-6 flex items-start gap-3.5"
        >
          <AlertOctagon
            className="w-6 h-6 text-crimson shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2
              id="imaging-emergency-heading"
              className="text-sm sm:text-base font-semibold text-crimson"
            >
              When to seek emergency care
            </h2>
            <p className="text-sm sm:text-base text-ink leading-relaxed">
              {FIXED_SAFETY_COPY.emergency}
            </p>
          </div>
        </section>

        {/* Fixed safety copy verbatim */}
        <p className="text-xs text-ink-muted leading-relaxed">
          {FIXED_SAFETY_COPY.imagingSafety}
        </p>

        {/* 7. Actions */}
        <section
          aria-label="Report actions"
          className="no-print flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-hairline"
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors min-h-[44px] cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download summary</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenFeedback(report.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors min-h-[44px] cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Give feedback</span>
            </button>
            <button
              type="button"
              onClick={onBackToHistory}
              className="px-3 py-2.5 text-sm font-medium text-ink-muted hover:text-ink underline underline-offset-4 min-h-[44px] cursor-pointer"
            >
              All saved reports
            </button>
          </div>

          <div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-crimson/30 bg-surface text-crimson text-sm font-medium hover:bg-crimson-soft transition-colors min-h-[44px] cursor-pointer"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Delete this report</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDelete(report.id)}
                  className="px-3.5 py-2 rounded-lg bg-crimson text-white text-xs font-medium hover:opacity-90 min-h-[40px] cursor-pointer"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-2 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium hover:bg-surface-muted min-h-[40px] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
